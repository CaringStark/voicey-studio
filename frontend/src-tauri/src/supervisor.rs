use serde::Serialize;
use std::fs;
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
    /// PID of a daemon this process did not spawn (e.g. it survived an app crash).
    adopted_pid: Mutex<Option<u32>>,
    pid_file: Mutex<Option<PathBuf>>,
}

impl SupervisorState {
    pub fn new() -> Self {
        Self {
            child: Mutex::new(None),
            adopted_pid: Mutex::new(None),
            pid_file: Mutex::new(None),
        }
    }

    /// Where the spawned daemon PID is recorded so a later launch can adopt and stop it.
    pub fn set_pid_file(&self, path: PathBuf) {
        if let Ok(mut lock) = self.pid_file.lock() {
            *lock = Some(path);
        }
    }

    fn pid_file_path(&self) -> Option<PathBuf> {
        self.pid_file.lock().ok().and_then(|guard| guard.clone())
    }

    fn write_pid(&self, pid: u32) {
        if let Some(path) = self.pid_file_path() {
            let _ = fs::write(path, pid.to_string());
        }
    }

    fn read_pid(&self) -> Option<u32> {
        let path = self.pid_file_path()?;
        fs::read_to_string(path).ok()?.trim().parse::<u32>().ok()
    }

    fn clear_pid_file(&self) {
        if let Some(path) = self.pid_file_path() {
            let _ = fs::remove_file(path);
        }
    }

    /// Refuses to adopt a PID that does not look like our Python runtime, so we never kill an
    /// unrelated process that happens to have reused the number.
    fn pid_looks_like_daemon(pid: u32) -> bool {
        #[cfg(windows)]
        {
            let output = Command::new("tasklist")
                .args(["/FI", &format!("PID eq {}", pid), "/FO", "CSV", "/NH"])
                .creation_flags(CREATE_NO_WINDOW)
                .output();
            if let Ok(out) = output {
                let text = String::from_utf8_lossy(&out.stdout).to_lowercase();
                return text.contains("python");
            }
            return false;
        }
        #[cfg(not(windows))]
        {
            std::path::Path::new(&format!("/proc/{}/cmdline", pid)).exists()
        }
    }

    /// If port 8000 is already serving Voicey, remember its PID so shutdown can release VRAM.
    fn adopt_existing(&self) {
        if let Some(pid) = self.read_pid() {
            if Self::pid_looks_like_daemon(pid) {
                if let Ok(mut lock) = self.adopted_pid.lock() {
                    *lock = Some(pid);
                }
                println!("[Supervisor] Adopting existing Voicey daemon PID {}.", pid);
                return;
            }
        }
        println!(
            "[Supervisor] Port 8000 is served by a daemon Voicey did not spawn; leaving it alone."
        );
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
            self.adopt_existing();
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
        self.write_pid(child_proc.id());
        if let Ok(mut lock) = self.adopted_pid.lock() {
            *lock = None;
        }
        if let Ok(mut lock) = self.child.lock() {
            *lock = Some(child_proc);
        }

        Ok(LocalEngineStatus {
            daemon_alive: self.is_alive(),
            local_runtime_found: true,
            server_dir: Some(server_dir.to_string_lossy().to_string()),
        })
    }

    /// Cleanly terminates the background Python daemon and releases VRAM.
    ///
    /// Handles both cases: a child this process spawned, and a daemon adopted from a previous
    /// run (e.g. the app was killed and the Python process survived).
    pub fn shutdown(&self) {
        let mut killed = false;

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
                killed = true;
            }
        }

        if !killed {
            if let Ok(mut lock) = self.adopted_pid.lock() {
                if let Some(pid) = lock.take() {
                    println!("[Supervisor] Terminating adopted Python daemon PID: {}...", pid);

                    #[cfg(windows)]
                    {
                        let _ = Command::new("taskkill")
                            .args(["/F", "/PID", &pid.to_string()])
                            .creation_flags(CREATE_NO_WINDOW)
                            .output();
                    }
                    #[cfg(not(windows))]
                    {
                        let _ = Command::new("kill").args(["-9", &pid.to_string()]).status();
                    }

                    println!("[Supervisor] Adopted daemon terminated. VRAM released.");
                }
            }
        }

        self.clear_pid_file();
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
