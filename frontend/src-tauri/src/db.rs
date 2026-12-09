use rusqlite::{params, Connection};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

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

        // Initialize SQLite tables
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
                is_preset INTEGER NOT NULL DEFAULT 0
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
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| format!("Failed to initialize tables: {}", e))?;

        // Run non-destructive column migration for existing DB
        let _ = conn.execute("ALTER TABLE voices ADD COLUMN reference_text TEXT", []);

        // Seed preset voices if empty
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM voices", [], |row| row.get(0))
            .unwrap_or(0);

        if count == 0 {
            let _ = conn.execute(
                "INSERT INTO voices (id, name, language, reference_file_path, reference_text, duration_seconds, sample_rate, consent_acknowledged, is_preset)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
                params![
                    "voice_narrator_01",
                    "Alex - Studio Narrator",
                    "English",
                    "sample_narrator.wav",
                    "Okay. Yeah. I resent you. I love you. I respect you. But you know what? You blew it! And thanks to you.",
                    8.08,
                    24000,
                    1,
                    1
                ],
            );
        }

        Ok(Self {
            conn: Mutex::new(conn),
        })
    }

    pub fn get_setting_sync(&self, key: &str) -> Option<String> {
        let lock = self.conn.lock().ok()?;
        lock.query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
            .ok()
    }
}

// ─── Tauri Commands for Database Operations ──────────────────────────────────

#[tauri::command]
pub fn db_get_voices(state: tauri::State<'_, DbState>) -> Result<Vec<VoiceProfile>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, language, reference_file_path, reference_text, duration_seconds, sample_rate, consent_acknowledged, is_preset FROM voices ORDER BY is_preset DESC, name ASC")
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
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
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO voices (id, name, language, reference_file_path, reference_text, duration_seconds, sample_rate, consent_acknowledged, is_preset)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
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
        ],
    )
    .map_err(|e| format!("Failed to save voice: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_delete_voice(id: String, state: tauri::State<'_, DbState>) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM voices WHERE id = ?1", params![id])
        .map_err(|e| format!("Failed to delete voice: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_get_history(state: tauri::State<'_, DbState>) -> Result<Vec<GenerationHistoryItem>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, input_text, voice_name, model_name, provider, audio_url, audio_duration, generation_time, rtf, vram_used, created_at FROM history ORDER BY rowid DESC LIMIT 200")
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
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
    for r in rows {
        if let Ok(item) = r {
            list.push(item);
        }
    }
    Ok(list)
}

#[tauri::command]
pub fn db_save_history(
    item: GenerationHistoryItem,
    state: tauri::State<'_, DbState>,
) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    conn.execute(
        "INSERT OR REPLACE INTO history (id, input_text, voice_name, model_name, provider, audio_url, audio_duration, generation_time, rtf, vram_used, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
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
        ],
    )
    .map_err(|e| format!("Failed to save history: {}", e))?;
    Ok(())
}

#[tauri::command]
pub fn db_get_setting(key: String, state: tauri::State<'_, DbState>) -> Result<Option<String>, String> {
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
