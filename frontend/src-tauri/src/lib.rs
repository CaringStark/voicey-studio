mod db;
mod supervisor;

use db::{
    db_clear_history, db_delete_history, db_delete_voice, db_get_history, db_get_setting,
    db_get_voices, db_save_history, db_save_voice, db_set_setting, DbState,
};
use supervisor::{get_local_engine_status, start_local_engine, SupervisorState};
use std::sync::Arc;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let supervisor = Arc::new(SupervisorState::new());
    let supervisor_clone = Arc::clone(&supervisor);

    tauri::Builder::default()
        .manage(supervisor)
        .setup(move |app| {
            let app_data_root = app.path().app_data_dir().ok();
            let db_state = DbState::new_with_fallback(app_data_root)
                .map_err(|e| std::io::Error::new(std::io::ErrorKind::Other, e))?;

            let custom_server_dir = db_state.get_setting_sync("local_server_dir");
            let data_root = db_state.data_root();
            // Record/read the daemon PID next to the local DB so a crashed session can be adopted.
            supervisor_clone.set_pid_file(data_root.join("supervisor.pid"));
            app.manage(db_state);

            // Auto-start local PyTorch daemon only when server-ml runtime is present
            supervisor_clone.ensure_daemon_running_if_found(custom_server_dir.as_deref());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_get_voices,
            db_save_voice,
            db_delete_voice,
            db_get_history,
            db_save_history,
            db_delete_history,
            db_clear_history,
            db_get_setting,
            db_set_setting,
            get_local_engine_status,
            start_local_engine,
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(move |app_handle, event| {
            if let tauri::RunEvent::ExitRequested { .. } = event {
                // Window closed / App exit: Cleanly terminate Python daemon and release VRAM
                if let Some(sup) = app_handle.try_state::<Arc<SupervisorState>>() {
                    sup.shutdown();
                }
            }
        });
}
