use serde::Serialize;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::{Arc, Mutex};
use std::time::Duration;

#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

#[derive(Debug, Serialize, Clone)]
pub struct LocalEngineStatus {
    pub daemon_alive: bool,
    pub local_runtime_found: bool,
    pub server_dir: Option<String>,
}

pub struct SupervisorState {
    pub child: Mutex<Option<Child>>,
}

impl SupervisorState {
    pub fn new() -> Self {
        Self {
            child: Mutex::new(None),
        }
    }

    /// Checks if port 8000 is open and verifies that it is specifically the Voicey daemon
    pub fn is_alive(&self) -> bool {
        let addr: SocketAddr = match "127.0.0.1:8000".parse() {
            Ok(a) => a,
            Err(_) => return false,
        };

        if let Ok(mut stream) = TcpStream::connect_timeout(&addr, Duration::from_millis(450)) {
            let _ = stream.set_read_timeout(Some(Duration::from_millis(550)));
            let _ = stream.set_write_timeout(Some(Duration::from_millis(350)));

            let request = "GET / HTTP/1.1\r\nHost: 127.0.0.1:8000\r\nConnection: close\r\n\r\n";
            if stream.write_all(request.as_bytes()).is_ok() {
                let mut buffer = [0u8; 1024];
                if let Ok(bytes_read) = stream.read(&mut buffer) {
                    let response = String::from_utf8_lossy(&buffer[..bytes_read]);
                    if response.contains("Voicey") || response.contains("Qwen3-TTS") {
                        return true;
                    }
                }
            }
        }
        false
    }

    /// Searches explicit path, repo development directories, and per-user AppData for server-ml/main.py
    pub fn resolve_local_runtime(custom_dir: Option<&str>) -> Option<(PathBuf, PathBuf)> {
        let mut dir_candidates: Vec<PathBuf> = Vec::new();

        if let Some(raw) = custom_dir {
            let trimmed = raw.trim();
            if !trimmed.is_empty() {
                dir_candidates.push(PathBuf::from(trimmed));
            }
        }

        dir_candidates.push(PathBuf::from("../server-ml"));
        dir_candidates.push(PathBuf::from("../../server-ml"));
        dir_candidates.push(PathBuf::from("server-ml"));

        #[cfg(windows)]
        if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
            dir_candidates.push(PathBuf::from(local_app_data).join("Voicey").join("server-ml"));
        }

        for dir in dir_candidates {
            if !dir.join("main.py").exists() {
                continue;
            }

            let venv_win = dir.join(".venv").join("Scripts").join("python.exe");
            let venv_unix = dir.join(".venv").join("bin").join("python");

            let py_bin = if venv_win.exists() {
                venv_win
            } else if venv_unix.exists() {
                venv_unix
            } else {
                PathBuf::from("python")
            };

            return Some((py_bin, dir));
        }

        None
    }

    pub fn status(&self, custom_dir: Option<&str>) -> LocalEngineStatus {
        let runtime = Self::resolve_local_runtime(custom_dir);
        LocalEngineStatus {
            daemon_alive: self.is_alive(),
            local_runtime_found: runtime.is_some(),
            server_dir: runtime.map(|(_, d)| d.to_string_lossy().to_string()),
        }
    }

    /// Passively starts server-ml on desktop launch ONLY when a local runtime is actually present
    pub fn ensure_daemon_running_if_found(&self, custom_dir: Option<&str>) {
        if self.is_alive() {
            println!("[Supervisor] Verified Voicey ML daemon is active on port 8000.");
            return;
        }

        if Self::resolve_local_runtime(custom_dir).is_none() {
            println!("[Supervisor] No local server-ml runtime present; skipping auto-spawn.");
            return;
        }

        if let Err(err) = self.spawn_local_runtime(custom_dir) {
            eprintln!("[Supervisor] Optional local auto-spawn skipped: {}", err);
        }
    }

    /// Spawns local PyTorch daemon explicitly (used by Desktop Settings "Start Local Engine")
    pub fn spawn_local_runtime(&self, custom_dir: Option<&str>) -> Result<LocalEngineStatus, String> {
        if self.is_alive() {
            return Ok(self.status(custom_dir));
        }

        let (py_bin, server_dir) = Self::resolve_local_runtime(custom_dir).ok_or_else(|| {
            "Local Python GPU runtime (server-ml/main.py) was not found on this machine.".to_string()
        })?;

        println!("[Supervisor] Launching local ML daemon: {:?} in {:?}", py_bin, server_dir);

        let mut cmd = Command::new(&py_bin);
        cmd.arg("main.py").current_dir(&server_dir);

        #[cfg(windows)]
        {
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let child_proc = cmd
            .spawn()
            .map_err(|e| format!("Failed to start Python runtime ({:?}): {}", py_bin, e))?;

        println!("[Supervisor] Spawned Python daemon PID: {}", child_proc.id());
        if let Ok(mut lock) = self.child.lock() {
            *lock = Some(child_proc);
        }

        Ok(LocalEngineStatus {
            daemon_alive: self.is_alive(),
            local_runtime_found: true,
            server_dir: Some(server_dir.to_string_lossy().to_string()),
        })
    }

    /// Cleanly terminates the background Python daemon and releases VRAM
    pub fn shutdown(&self) {
        if let Ok(mut lock) = self.child.lock() {
            if let Some(mut child) = lock.take() {
                let pid = child.id();
                println!("[Supervisor] Terminating Python daemon PID: {}...", pid);

                let _ = child.kill();

                #[cfg(windows)]
                {
                    let _ = Command::new("taskkill")
                        .args(["/F", "/T", "/PID", &pid.to_string()])
                        .creation_flags(CREATE_NO_WINDOW)
                        .output();
                }

                println!("[Supervisor] Python daemon terminated. VRAM released.");
            }
        }
    }
}

#[tauri::command]
pub fn get_local_engine_status(
    supervisor: tauri::State<'_, Arc<SupervisorState>>,
    custom_dir: Option<String>,
) -> LocalEngineStatus {
    supervisor.status(custom_dir.as_deref())
}

#[tauri::command]
pub fn start_local_engine(
    supervisor: tauri::State<'_, Arc<SupervisorState>>,
    custom_dir: Option<String>,
) -> Result<LocalEngineStatus, String> {
    supervisor.spawn_local_runtime(custom_dir.as_deref())
}
