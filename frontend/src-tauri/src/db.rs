use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

/// Profile key used when no cloud account is signed in. Legacy rows migrate to this value.
pub const DEFAULT_PROFILE_ID: &str = "local";

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct VoiceProfile {
    pub id: String,
    pub name: String,
    pub language: String,
    pub reference_file_path: String,
    pub reference_text: Option<String>,
    pub duration_seconds: f64,
    pub sample_rate: i64,
    pub consent_acknowledged: bool,
    pub is_preset: Option<bool>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GenerationHistoryItem {
    pub id: String,
    pub input_text: String,
    pub voice_name: String,
    pub model_name: String,
    pub provider: String,
    pub audio_url: String,
    pub audio_duration: f64,
    pub generation_time: f64,
    pub rtf: f64,
    pub vram_used: f64,
    pub created_at: String,
}

pub struct DbState {
    pub conn: Mutex<Connection>,
    data_root: PathBuf,
}

impl DbState {
    #[allow(dead_code)]
    pub fn new() -> Result<Self, String> {
        Self::new_with_fallback(None)
    }

    pub fn new_with_fallback(fallback_root: Option<PathBuf>) -> Result<Self, String> {
        // Use local repo app-data during development; otherwise fall back to Tauri per-user AppData
        let candidates = vec![
            PathBuf::from("../../app-data"),
            PathBuf::from("../app-data"),
            PathBuf::from("app-data"),
        ];

        let mut root_app_data: Option<PathBuf> = None;
        for cand in candidates {
            if cand.exists() {
                root_app_data = Some(cand);
                break;
            }
        }

        let resolved_root = root_app_data
            .or(fallback_root)
            .unwrap_or_else(|| std::env::temp_dir().join("voicey-app-data"));

        let db_dir = resolved_root.join("database");
        fs::create_dir_all(&db_dir)
            .map_err(|e| format!("Failed to create DB directory {:?}: {}", db_dir, e))?;
        let db_path = db_dir.join("app.db");

        let conn = Connection::open(&db_path).map_err(|e| format!("Failed to open DB: {}", e))?;
        init_schema(&conn)?;
        seed_default_voice(&conn)?;

        Ok(Self {
            conn: Mutex::new(conn),
            data_root: resolved_root,
        })
    }

    pub fn data_root(&self) -> PathBuf {
        self.data_root.clone()
    }

    pub fn get_setting_sync(&self, key: &str) -> Option<String> {
        let lock = self.conn.lock().ok()?;
        lock.query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
            .ok()
    }
}

fn init_schema(conn: &Connection) -> Result<(), String> {
    conn.execute_batch(
        "
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;

        CREATE TABLE IF NOT EXISTS voices (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'English',
            reference_file_path TEXT NOT NULL,
            reference_text TEXT,
            duration_seconds REAL NOT NULL,
            sample_rate INTEGER NOT NULL,
            consent_acknowledged INTEGER NOT NULL DEFAULT 1,
            is_preset INTEGER NOT NULL DEFAULT 0,
            profile_id TEXT NOT NULL DEFAULT 'local'
        );

        CREATE TABLE IF NOT EXISTS history (
            id TEXT PRIMARY KEY,
            input_text TEXT NOT NULL,
            voice_name TEXT NOT NULL,
            model_name TEXT NOT NULL,
            provider TEXT NOT NULL,
            audio_url TEXT NOT NULL,
            audio_duration REAL NOT NULL,
            generation_time REAL NOT NULL,
            rtf REAL NOT NULL,
            vram_used REAL NOT NULL,
            created_at TEXT NOT NULL,
            profile_id TEXT NOT NULL DEFAULT 'local'
        );

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );
        ",
    )
    .map_err(|e| format!("Failed to initialize tables: {}", e))?;

    // Non-destructive migrations for databases created by earlier builds.
    let _ = conn.execute("ALTER TABLE voices ADD COLUMN reference_text TEXT", []);
    let _ = conn.execute(
        "ALTER TABLE voices ADD COLUMN profile_id TEXT NOT NULL DEFAULT 'local'",
        [],
    );
    let _ = conn.execute(
        "ALTER TABLE history ADD COLUMN profile_id TEXT NOT NULL DEFAULT 'local'",
        [],
    );
    let _ = conn.execute(
        "CREATE INDEX IF NOT EXISTS idx_history_profile ON history (profile_id, created_at)",
        [],
    );

    Ok(())
}

fn seed_default_voice(conn: &Connection) -> Result<(), String> {
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM voices", [], |row| row.get(0))
        .unwrap_or(0);
    if count > 0 {
        return Ok(());
    }

    let _ = conn.execute(
        "INSERT INTO voices (id, name, language, reference_file_path, reference_text, duration_seconds, sample_rate, consent_acknowledged, is_preset, profile_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            "voice_narrator_01",
            "Alex - Studio Narrator",
            "English",
            "sample_narrator.wav",
            "Okay. Yeah. I resent you. I love you. I respect you. But you know what? You blew it! And thanks to you.",
            8.08,
            24000,
            1,
            1,
            DEFAULT_PROFILE_ID
        ],
    );
    Ok(())
}

/// One-time migration: the first signed-in profile inherits rows written before profile scoping.
/// Presets stay shared, so they are never moved.
pub fn claim_legacy_rows(conn: &Connection, profile_id: &str) -> Result<(), String> {
    if profile_id == DEFAULT_PROFILE_ID {
        return Ok(());
    }

    let count_for = |id: &str| -> i64 {
        conn.query_row(
            "SELECT (SELECT COUNT(*) FROM history WHERE profile_id = ?1)
                  + (SELECT COUNT(*) FROM voices WHERE profile_id = ?1 AND is_preset = 0)",
            params![id],
            |row| row.get(0),
        )
        .unwrap_or(0)
    };

    if count_for(profile_id) > 0 || count_for(DEFAULT_PROFILE_ID) == 0 {
        return Ok(());
    }

    conn.execute(
        "UPDATE history SET profile_id = ?1 WHERE profile_id = ?2",
        params![profile_id, DEFAULT_PROFILE_ID],
    )
    .map_err(|e| format!("Failed to claim legacy history: {}", e))?;
    conn.execute(
        "UPDATE voices SET profile_id = ?1 WHERE profile_id = ?2 AND is_preset = 0",
        params![profile_id, DEFAULT_PROFILE_ID],
    )
    .map_err(|e| format!("Failed to claim legacy voices: {}", e))?;

    Ok(())
}

pub fn list_history(
    conn: &Connection,
    profile_id: &str,
    limit: i64,
) -> Result<Vec<GenerationHistoryItem>, String> {
    let mut stmt = conn
        .prepare(
            "SELECT id, input_text, voice_name, model_name, provider, audio_url, audio_duration,
                    generation_time, rtf, vram_used, created_at
             FROM history
             WHERE profile_id = ?1
             ORDER BY rowid DESC
             LIMIT ?2",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![profile_id, limit], |row| {
            Ok(GenerationHistoryItem {
                id: row.get(0)?,
                input_text: row.get(1)?,
                voice_name: row.get(2)?,
                model_name: row.get(3)?,
                provider: row.get(4)?,
                audio_url: row.get(5)?,
                audio_duration: row.get(6)?,
                generation_time: row.get(7)?,
                rtf: row.get(8)?,
                vram_used: row.get(9)?,
                created_at: row.get(10)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for row in rows {
        if let Ok(item) = row {
            list.push(item);
        }
    }
    Ok(list)
}

pub fn delete_history_row(
    conn: &Connection,
    profile_id: &str,
    id: &str,
) -> Result<usize, String> {
    conn.execute(
        "DELETE FROM history WHERE id = ?1 AND profile_id = ?2",
        params![id, profile_id],
    )
    .map_err(|e| format!("Failed to delete history item: {}", e))
}

pub fn clear_history_rows(conn: &Connection, profile_id: &str) -> Result<usize, String> {
    conn.execute("DELETE FROM history WHERE profile_id = ?1", params![profile_id])
        .map_err(|e| format!("Failed to clear history: {}", e))
}

// ─── Tauri Commands for Database Operations ──────────────────────────────────

#[tauri::command]
pub fn db_get_voices(
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<Vec<VoiceProfile>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    claim_legacy_rows(&conn, &profile_id)?;

    let mut stmt = conn
        .prepare(
            "SELECT id, name, language, reference_file_path, reference_text, duration_seconds,
                    sample_rate, consent_acknowledged, is_preset
             FROM voices
             WHERE profile_id = ?1 OR is_preset = 1
             ORDER BY is_preset DESC, name ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map(params![profile_id], |row| {
            let consent_int: i64 = row.get(7)?;
            let preset_int: i64 = row.get(8)?;
            Ok(VoiceProfile {
                id: row.get(0)?,
                name: row.get(1)?,
                language: row.get(2)?,
                reference_file_path: row.get(3)?,
                reference_text: row.get(4)?,
                duration_seconds: row.get(5)?,
                sample_rate: row.get(6)?,
                consent_acknowledged: consent_int != 0,
                is_preset: Some(preset_int != 0),
            })
        })
        .map_err(|e| e.to_string())?;

    let mut list = Vec::new();
    for r in rows {
        if let Ok(v) = r {
            list.push(v);
        }
    }
    Ok(list)
}

#[tauri::command]
pub fn db_save_voice(
    voice: VoiceProfile,
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO voices (id, name, language, reference_file_path, reference_text,
            duration_seconds, sample_rate, consent_acknowledged, is_preset, profile_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
        params![
            voice.id,
            voice.name,
            voice.language,
            voice.reference_file_path,
            voice.reference_text,
            voice.duration_seconds,
            voice.sample_rate,
            if voice.consent_acknowledged { 1 } else { 0 },
            if voice.is_preset.unwrap_or(false) { 1 } else { 0 },
            profile_id,
        ],
    )
    .map_err(|e| format!("Failed to save voice: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_delete_voice(
    id: String,
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM voices WHERE id = ?1 AND profile_id = ?2",
        params![id, profile_id],
    )
    .map_err(|e| format!("Failed to delete voice: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_get_history(
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<Vec<GenerationHistoryItem>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    claim_legacy_rows(&conn, &profile_id)?;
    list_history(&conn, &profile_id, 200)
}

#[tauri::command]
pub fn db_save_history(
    item: GenerationHistoryItem,
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO history (id, input_text, voice_name, model_name, provider,
            audio_url, audio_duration, generation_time, rtf, vram_used, created_at, profile_id)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)",
        params![
            item.id,
            item.input_text,
            item.voice_name,
            item.model_name,
            item.provider,
            item.audio_url,
            item.audio_duration,
            item.generation_time,
            item.rtf,
            item.vram_used,
            item.created_at,
            profile_id,
        ],
    )
    .map_err(|e| format!("Failed to save history: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_delete_history(
    id: String,
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<usize, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    delete_history_row(&conn, &profile_id, &id)
}

#[tauri::command]
pub fn db_clear_history(
    profile_id: String,
    state: tauri::State<'_, DbState>,
) -> Result<usize, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    clear_history_rows(&conn, &profile_id)
}

#[tauri::command]
pub fn db_get_setting(
    key: String,
    state: tauri::State<'_, DbState>,
) -> Result<Option<String>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT value FROM settings WHERE key = ?1")
        .map_err(|e| e.to_string())?;

    let mut rows = stmt.query(params![key]).map_err(|e| e.to_string())?;
    if let Some(row) = rows.next().map_err(|e| e.to_string())? {
        let val: String = row.get(0).map_err(|e| e.to_string())?;
        Ok(Some(val))
    } else {
        Ok(None)
    }
}

#[tauri::command]
pub fn db_set_setting(
    key: String,
    value: String,
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO settings (key, value) VALUES (?1, ?2)",
        params![key, value],
    )
    .map_err(|e| format!("Failed to set setting: {}", e))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_conn() -> Connection {
        let conn = Connection::open_in_memory().unwrap();
        init_schema(&conn).unwrap();
        conn
    }

    fn insert_history(conn: &Connection, id: &str, profile: &str) {
        conn.execute(
            "INSERT INTO history (id, input_text, voice_name, model_name, provider, audio_url,
                audio_duration, generation_time, rtf, vram_used, created_at, profile_id)
             VALUES (?1, 'text', 'voice', 'model', 'provider', 'url', 1.0, 1.0, 1.0, 0.0,
                     '2026-01-01T00:00:00Z', ?2)",
            params![id, profile],
        )
        .unwrap();
    }

    #[test]
    fn deleting_history_only_touches_the_current_profile() {
        let conn = test_conn();
        insert_history(&conn, "h_a", "user_a");
        insert_history(&conn, "h_b", "user_b");

        let removed = delete_history_row(&conn, "user_a", "h_a").unwrap();
        assert_eq!(removed, 1);

        assert_eq!(list_history(&conn, "user_a", 50).unwrap().len(), 0);
        assert_eq!(list_history(&conn, "user_b", 50).unwrap().len(), 1);
    }

    #[test]
    fn deleting_another_profiles_row_is_a_no_op() {
        let conn = test_conn();
        insert_history(&conn, "h_b", "user_b");

        let removed = delete_history_row(&conn, "user_a", "h_b").unwrap();
        assert_eq!(removed, 0);
        assert_eq!(list_history(&conn, "user_b", 50).unwrap().len(), 1);
    }

    #[test]
    fn clearing_history_is_scoped() {
        let conn = test_conn();
        insert_history(&conn, "h_a1", "user_a");
        insert_history(&conn, "h_a2", "user_a");
        insert_history(&conn, "h_b1", "user_b");

        let cleared = clear_history_rows(&conn, "user_a").unwrap();
        assert_eq!(cleared, 2);
        assert_eq!(list_history(&conn, "user_a", 50).unwrap().len(), 0);
        assert_eq!(list_history(&conn, "user_b", 50).unwrap().len(), 1);
    }

    #[test]
    fn first_signed_in_profile_claims_legacy_rows_exactly_once() {
        let conn = test_conn();
        insert_history(&conn, "legacy", DEFAULT_PROFILE_ID);

        claim_legacy_rows(&conn, "user_a").unwrap();
        assert_eq!(list_history(&conn, "user_a", 50).unwrap().len(), 1);
        assert_eq!(list_history(&conn, DEFAULT_PROFILE_ID, 50).unwrap().len(), 0);

        // A second profile must not steal rows that already belong to user_a.
        claim_legacy_rows(&conn, "user_b").unwrap();
        assert_eq!(list_history(&conn, "user_b", 50).unwrap().len(), 0);
        assert_eq!(list_history(&conn, "user_a", 50).unwrap().len(), 1);
    }

    #[test]
    fn seeded_preset_voice_is_shared_but_legacy_voices_are_claimed() {
        let conn = test_conn();
        seed_default_voice(&conn).unwrap();
        conn.execute(
            "INSERT INTO voices (id, name, language, reference_file_path, duration_seconds,
                sample_rate, consent_acknowledged, is_preset, profile_id)
             VALUES ('v_legacy', 'My Clone', 'English', 'sample.wav', 5.0, 24000, 1, 0, 'local')",
            [],
        )
        .unwrap();

        claim_legacy_rows(&conn, "user_a").unwrap();

        let presets: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM voices WHERE profile_id = 'local' AND is_preset = 1",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(presets, 1, "preset stays shared");

        let claimed: String = conn
            .query_row(
                "SELECT profile_id FROM voices WHERE id = 'v_legacy'",
                [],
                |r| r.get(0),
            )
            .unwrap();
        assert_eq!(claimed, "user_a");
    }
}
