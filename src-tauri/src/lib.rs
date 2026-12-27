use serde::{Deserialize, Serialize};
use std::process::Command;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::Emitter;

#[derive(Clone, Serialize, Deserialize)]
struct AppConfig {
    strata_path: Option<String>,
    api_key: Option<String>,
    port: u16,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self { strata_path: None, api_key: None, port: 8080 }
    }
}

impl AppConfig {
    fn config_path() -> Option<std::path::PathBuf> {
        let dir = if cfg!(windows) { std::env::var("APPDATA").ok()? } else { std::env::var("HOME").ok()? };
        Some(std::path::Path::new(&dir).join("com.strata.control").join("config.json"))
    }

    fn load() -> Self {
        if let Some(p) = Self::config_path() {
            if let Ok(s) = std::fs::read_to_string(&p) {
                if let Ok(cfg) = serde_json::from_str::<AppConfig>(&s) { return cfg; }
            }
        }
        Self::default()
    }

    fn save(&self) {
        if let Some(p) = Self::config_path() {
            if let Some(dir) = p.parent() { let _ = std::fs::create_dir_all(dir); }
            if let Ok(s) = serde_json::to_string_pretty(self) { let _ = std::fs::write(&p, s); }
        }
    }

    fn new() -> Self {
        Self { strata_path: None, api_key: None, port: 8080 }
    }
}

/// Tracks whether the /metrics poller is running.
#[derive(Default)]
struct MonitorState {
    running: Arc<AtomicBool>,
}

#[derive(Clone, Serialize, Deserialize)]
struct CmdOut {
    success: bool,
    stdout: String,
    stderr: String,
}

#[derive(Clone, Serialize, Deserialize)]
struct HealthStatus {
    connected: bool,
    loaded: bool,
    max_context: Option<u64>,
    images: Option<bool>,
    engine_version: Option<String>,
}

fn find_candidates() -> Vec<String> {
    let mut v = Vec::new();
    if cfg!(windows) {
        if let Ok(ld) = std::env::var("LOCALAPPDATA") {
            let ld = std::path::Path::new(&ld);
            // Real Strata CLI (Python-based terminal install):
            // %LOCALAPPDATA%\Strata\terminal\current\bin\strata.cmd
            // Must come first: engine binaries (components\engine) do not know CLI commands.
            let term_current = ld.join("Strata").join("terminal").join("current").join("bin").join("strata.cmd");
            if term_current.exists() { v.push(term_current.to_string_lossy().into_owned()); }
            // Other terminal versions (newest wins)
            let term_root = ld.join("Strata").join("terminal");
            if let Ok(entries) = std::fs::read_dir(&term_root) {
                let mut best: Option<(u64, String)> = None;
                for e in entries.flatten() {
                    let name = e.file_name().to_string_lossy().to_string();
                    if name == "current" { continue; }
                    let c = e.path().join("bin").join("strata.cmd");
                    if c.is_file() {
                        let mtime = e.path().metadata().and_then(|m| m.modified()).ok()
                            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                            .map(|d| d.as_secs()).unwrap_or(0);
                        if best.as_ref().map_or(true, |(t, _)| mtime >= *t) {
                            best = Some((mtime, c.to_string_lossy().into_owned()));
                        }
                    }
                }
                if let Some((_, p)) = best { v.push(p); }
            }
            for s in &["Programs\\strata\\bin\\strata.exe", "Strata\\strata.exe", "Local\\Strata\\strata.exe"] {
                let p = ld.join(s);
                if p.exists() { v.push(p.to_string_lossy().into_owned()); }
            }
            // Versioned engine installs: %LOCALAPPDATA%\Strata\components\engine\<version>\strata.exe (newest wins)
            let engine_root = ld.join("Strata").join("components").join("engine");
            if let Ok(entries) = std::fs::read_dir(&engine_root) {
                let mut best: Option<(u64, String)> = None;
                for e in entries.flatten() {
                    let exe = e.path().join("strata.exe");
                    if exe.is_file() {
                        let mtime = exe.metadata().and_then(|m| m.modified()).ok()
                            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                            .map(|d| d.as_secs()).unwrap_or(0);
                        if best.as_ref().map_or(true, |(t, _)| mtime >= *t) {
                            best = Some((mtime, exe.to_string_lossy().into_owned()));
                        }
                    }
                }
                if let Some((_, p)) = best { v.push(p); }
            }
            if let Ok(pf) = std::env::var("ProgramFiles") {
                let p = std::path::Path::new(&pf).join("Strata").join("strata.exe");
                if p.exists() { v.push(p.to_string_lossy().into_owned()); }
            }
            if std::path::Path::new("strata.exe").exists() { v.push("strata.exe".into()); }
        }
    } else {
        if std::path::Path::new("strata").exists() { v.push("strata".into()); }
    }
    v
}

fn path(state: &AppConfig) -> String {
    if let Some(ref p) = state.strata_path {
        if !p.is_empty() { return p.clone(); }
    }
    // Dynamic override from config file (Settings apply without restart)
    if let Some(p) = load_file_strata_path() {
        if !p.is_empty() { return p; }
    }
    find_candidates().into_iter().next().unwrap_or_else(|| if cfg!(windows) { "strata.exe".into() } else { "strata".into() })
}

fn load_file_strata_path() -> Option<String> {
    let p = AppConfig::config_path()?;
    let s = std::fs::read_to_string(&p).ok()?;
    serde_json::from_str::<AppConfig>(&s).ok()?.strata_path
}

fn resolve_bin(bin: &str) -> Option<String> {
    if std::path::Path::new(bin).is_file() { return Some(bin.to_string()); }
    // Bare name: search PATH so we never CreateProcess a missing .exe (Windows toast).
    if !bin.contains(std::path::MAIN_SEPARATOR) {
        if let Ok(paths) = std::env::var("PATH") {
            let exts: Vec<&str> = if cfg!(windows) { vec![".exe", ".cmd", ".bat"] } else { vec![""] };
            for dir in paths.split(if cfg!(windows) { ';' } else { ':' }) {
                if dir.is_empty() { continue; }
                for ext in &exts {
                    let cand = std::path::Path::new(dir).join(format!("{}{}", bin, ext));
                    if cand.is_file() { return Some(cand.to_string_lossy().into_owned()); }
                }
            }
        }
    }
    None
}

/// Spawn helper: on Windows a GUI app launching a console app would otherwise
/// make Windows allocate a visible console for the child (window flicker on
/// every poll). CREATE_NO_WINDOW keeps children console-less; stdout/stderr
/// still arrive through the piped streams.
fn new_cmd(bin: &str) -> Command {
    let mut c = Command::new(bin);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        c.creation_flags(CREATE_NO_WINDOW);
    }
    c
}

/// Spawn a CLI child. .cmd/.bat launchers must run through cmd.exe
/// (CreateProcess does not execute batch files directly).
fn spawn_cli(bin: &str, args: &[String]) -> Command {
    let lower = bin.to_lowercase();
    if lower.ends_with(".cmd") || lower.ends_with(".bat") {
        let mut c = new_cmd("cmd.exe");
        c.arg("/c").arg(bin);
        c.args(args);
        c
    } else {
        let mut c = new_cmd(bin);
        c.args(args);
        c
    }
}

fn run_cmd(args: Vec<String>) -> CmdOut {
    let bin = args[0].clone();
    let out = spawn_cli(&bin, &args[1..]).output();
    match out {
        Ok(o) => CmdOut {
            success: o.status.success(),
            stdout: String::from_utf8_lossy(&o.stdout).into(),
            stderr: String::from_utf8_lossy(&o.stderr).into(),
        },
        Err(e) => CmdOut { success: false, stdout: String::new(), stderr: e.to_string() },
    }
}

fn cmd(state: &AppConfig, rest: Vec<String>) -> CmdOut {
    let bin = path(state);
    match resolve_bin(&bin) {
        Some(full) => {
            let mut a = vec![full];
            a.extend(rest);
            run_cmd(a)
        }
        None => CmdOut {
            success: false,
            stdout: String::new(),
            stderr: format!("strata.exe not found (tried '{}'). Set the correct path in Settings or install Strata first.", bin),
        },
    }
}

// Build CLI args from launch options. Only flags of the current CLI (v0.2.44) are emitted:
// unknown flags make `strata launch` fail, so the set is kept in sync with docs/TERMINAL_LAUNCH.md.
fn build_launch_args(opts: &LaunchOptions) -> Vec<String> {
    let mut a: Vec<String> = vec!["launch".into()];
    macro_rules! op { ($f:expr, $v:expr) => {{ a.push(format!("--{}", $f)); a.push($v.clone()); }}; }
    macro_rules! off { ($f:expr) => {{ a.push(format!("--{}", $f)); }}; }
    macro_rules! opn { ($f:expr, $v:expr) => {{ a.push(format!("--{}", $f)); a.push($v.to_string()); }}; }

    if let Some(ref v) = opts.preset { op!("preset", v); }
    if let Some(ref v) = opts.family { op!("family", v); }
    if let Some(ref v) = opts.model { op!("model", v); }
    if let Some(ref v) = opts.model_path { op!("model-path", v); }
    if let Some(ref v) = opts.custom_label { op!("custom-label", v); }
    if let Some(ref v) = opts.data_dir { op!("data-dir", v); }
    if let Some(ref v) = opts.context { op!("context", v); }
    if let Some(ref v) = opts.kv { op!("kv", v); }
    if let Some(ref v) = opts.vision { op!("vision", v); }
    if let Some(v) = opts.parallel { opn!("parallel", v); }
    if let Some(ref v) = opts.mtp { op!("mtp", v); }
    if let Some(ref v) = opts.drafting { op!("drafting", v); }
    if let Some(ref v) = opts.gpu { op!("gpu", v); }
    if let Some(ref v) = opts.gpu_roles { op!("gpu-roles", v); }
    if let Some(ref v) = opts.tune { op!("tune", v); }
    if let Some(true) = opts.tune_allow_small { off!("tune-allow-small"); }
    if let Some(true) = opts.retune { off!("retune"); }
    if let Some(v) = opts.vram_reserve_mib { opn!("vram-reserve-mib", v); }
    if let Some(ref v) = opts.pool_cores { op!("pool-cores", v); }
    if let Some(ref v) = opts.access { op!("access", v); }
    if let Some(v) = opts.port { opn!("port", v); }
    if let Some(ref v) = opts.api_key { op!("api-key", v); }
    if let Some(true) = opts.new_key { off!("new-key"); }
    if let Some(true) = opts.no_api_key { off!("no-api-key"); }
    if let Some(ref v) = opts.save_preset { op!("save-preset", v); }
    if let Some(true) = opts.open { off!("open"); }
    if let Some(true) = opts.plan { off!("plan"); }
    if let Some(true) = opts.restart { off!("restart"); }
    if let Some(true) = opts.no_tui { off!("no-tui"); }
    if let Some(true) = opts.yes { off!("yes"); }
    if let Some(ref sets) = opts.custom_sets {
        for s in sets { a.push("--set".into()); a.push(s.clone()); }
    }
    a
}

#[derive(Clone, Serialize, Deserialize)]
struct LaunchOptions {
    preset: Option<String>, family: Option<String>, model: Option<String>,
    model_path: Option<String>, custom_label: Option<String>, data_dir: Option<String>,
    context: Option<String>, kv: Option<String>, vision: Option<String>,
    parallel: Option<usize>, mtp: Option<String>, drafting: Option<String>,
    gpu: Option<String>, gpu_roles: Option<String>,
    tune: Option<String>, tune_allow_small: Option<bool>, retune: Option<bool>,
    vram_reserve_mib: Option<usize>, pool_cores: Option<String>,
    access: Option<String>, port: Option<u16>, api_key: Option<String>,
    new_key: Option<bool>, no_api_key: Option<bool>,
    save_preset: Option<String>, open: Option<bool>, plan: Option<bool>, restart: Option<bool>,
    no_tui: Option<bool>, yes: Option<bool>, custom_sets: Option<Vec<String>>,
}

// --- Commands ---
#[tauri::command]
async fn get_health(state: tauri::State<'_, AppConfig>) -> Result<HealthStatus, String> {
    let c = reqwest::Client::builder().timeout(Duration::from_secs(3)).build().map_err(|e| e.to_string())?;
    let url = format!("http://127.0.0.1:{}/health", state.port);
    match c.get(&url).send().await {
        Ok(r) if r.status().is_success() => {
            let j: serde_json::Value = r.json().await.unwrap_or(serde_json::json!({}));
            Ok(HealthStatus {
                connected: true,
                loaded: j.get("loaded").and_then(|v| v.as_bool()).unwrap_or(false),
                max_context: j.get("max_context").and_then(|v| v.as_u64()),
                images: j.get("images").and_then(|v| v.as_bool()),
                engine_version: j.get("engine").and_then(|v| v.as_str()).map(|s| s.to_string()),
            })
        }
        Ok(_) => Ok(HealthStatus { connected: true, loaded: false, max_context: None, images: None, engine_version: None }),
        Err(_) => Ok(HealthStatus { connected: false, loaded: false, max_context: None, images: None, engine_version: None }),
    }
}

#[tauri::command]
async fn launch_strata(state: tauri::State<'_, AppConfig>, options: LaunchOptions) -> Result<CmdOut, String> {
    let args = build_launch_args(&options);
    let bin = path(&state);
    let full_bin = match resolve_bin(&bin) {
        Some(p) => p,
        None => return Ok(CmdOut {
            success: false,
            stdout: String::new(),
            stderr: format!("strata.exe not found (tried '{}'). Set the correct path in Settings or install Strata first.", bin),
        }),
    };
    let mut full = vec![full_bin];
    full.extend(args);
    let out = spawn_cli(&full[0], &full[1..]).output().map_err(|e| e.to_string())?;
    Ok(CmdOut {
        success: out.status.success(),
        stdout: String::from_utf8_lossy(&out.stdout).into(),
        stderr: String::from_utf8_lossy(&out.stderr).into(),
    })
}

#[tauri::command]
async fn stop_strata(state: tauri::State<'_, AppConfig>, preset: Option<String>) -> Result<CmdOut, String> {
    let mut a = vec!["launch".into(), "--stop".into()];
    if let Some(p) = preset { a.push("--preset".into()); a.push(p); }
    let bin = path(&state);
    let full_bin = match resolve_bin(&bin) {
        Some(p) => p,
        None => return Ok(CmdOut {
            success: false,
            stdout: String::new(),
            stderr: format!("strata.exe not found (tried '{}'). Set the correct path in Settings or install Strata first.", bin),
        }),
    };
    let mut full = vec![full_bin]; full.extend(a);
    let out = spawn_cli(&full[0], &full[1..]).output().map_err(|e| e.to_string())?;
    Ok(CmdOut { success: out.status.success(), stdout: String::from_utf8_lossy(&out.stdout).into(), stderr: String::from_utf8_lossy(&out.stderr).into() })
}

#[tauri::command]
async fn get_status(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["launch".into(), "--status".into()]))
}

#[tauri::command]
async fn list_presets(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["launch".into(), "--list-presets".into()]))
}

#[tauri::command]
async fn list_models(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["models".into(), "list".into()]))
}

#[tauri::command]
async fn list_engines(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["components".into(), "engines".into()]))
}

#[tauri::command]
async fn get_monitor(state: tauri::State<'_, AppConfig>) -> Result<serde_json::Value, String> {
    let c = reqwest::Client::builder().timeout(Duration::from_secs(5)).build().map_err(|e| e.to_string())?;
    let url = format!("http://127.0.0.1:{}/v1/models", state.port);
    let mut req = c.get(&url);
    if let Some(ref k) = state.api_key { req = req.header("Authorization", format!("Bearer {}", k)); }
    match req.send().await {
        Ok(r) if r.status().is_success() => r.json().await.map_err(|e| e.to_string()),
        _ => Ok(serde_json::json!({"error": "unavailable"})),
    }
}

#[tauri::command]
async fn get_logs(state: tauri::State<'_, AppConfig>, lines: Option<usize>) -> Result<CmdOut, String> {
    let out = cmd(&state, vec!["logs".into()]);
    match lines {
        Some(n) => {
            let kept: Vec<&str> = out.stdout.lines().collect::<Vec<_>>().into_iter().rev().take(n).rev().collect();
            Ok(CmdOut { stdout: kept.join("\n"), ..out })
        }
        None => Ok(out),
    }
}

#[tauri::command]
async fn bench_run(state: tauri::State<'_, AppConfig>, profile: Option<String>) -> Result<CmdOut, String> {
    let mut a = vec!["bench".into(), "run".into()];
    if let Some(p) = profile { a.push(p); }
    Ok(cmd(&state, a))
}

#[tauri::command]
async fn bench_report(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["bench".into(), "report".into()]))
}

#[tauri::command]
async fn preset_show(state: tauri::State<'_, AppConfig>, name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "show".into(), name]))
}

#[tauri::command]
async fn preset_rename(state: tauri::State<'_, AppConfig>, old_name: String, new_name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "rename".into(), old_name, new_name]))
}

#[tauri::command]
async fn preset_delete(state: tauri::State<'_, AppConfig>, name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "delete".into(), name]))
}

#[tauri::command]
async fn preset_export(state: tauri::State<'_, AppConfig>, name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "export".into(), name]))
}

#[tauri::command]
async fn preset_apply(state: tauri::State<'_, AppConfig>, name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "apply".into(), name]))
}

#[tauri::command]
async fn preset_recheck(state: tauri::State<'_, AppConfig>, name: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["presets".into(), "recheck".into(), name]))
}

#[tauri::command]
async fn get_topo(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["topo".into()]))
}

#[tauri::command]
async fn get_doctor(state: tauri::State<'_, AppConfig>, live: bool) -> Result<CmdOut, String> {
    let mut a = vec!["doctor".into()];
    if live { a.push("--live".into()); }
    Ok(cmd(&state, a))
}

#[tauri::command]
async fn check_update(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    // Read-only update check. Bare `update` would download & install!
    Ok(cmd(&state, vec!["components".into(), "update".into(), "--check".into()]))
}

/// All strata CLI candidates found on this system (for the Settings UI).
#[tauri::command]
async fn find_strata_candidates() -> Result<Vec<String>, String> {
    Ok(find_candidates())
}

#[tauri::command]
async fn engine_use(state: tauri::State<'_, AppConfig>, version: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["components".into(), "use".into(), version]))
}

#[tauri::command]
async fn engine_rollback(state: tauri::State<'_, AppConfig>) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["components".into(), "rollback".into()]))
}

#[tauri::command]
async fn engine_remove(state: tauri::State<'_, AppConfig>, version: String) -> Result<CmdOut, String> {
    Ok(cmd(&state, vec!["components".into(), "remove".into(), version]))
}

#[tauri::command]
async fn get_strata_path(state: tauri::State<'_, AppConfig>) -> Result<String, String> {
    Ok(path(&state))
}

#[tauri::command]
async fn set_strata_path(_state: tauri::State<'_, AppConfig>, p: String) -> Result<String, String> {
    let p = p.trim().to_string();
    let mut cfg = AppConfig::load();
    cfg.strata_path = Some(p.clone());
    cfg.save();
    Ok(format!("Path set to {}", p))
}

#[tauri::command]
async fn get_config(state: tauri::State<'_, AppConfig>) -> Result<serde_json::Value, String> {
    Ok(serde_json::json!({ "port": state.port, "has_api_key": state.api_key.is_some() }))
}

#[tauri::command]
async fn set_config(_state: tauri::State<'_, AppConfig>, key: String, value: String) -> Result<String, String> {
    let mut cfg = AppConfig::load();
    return match key.as_str() {
        "api_key" => {
            cfg.api_key = Some(value);
            cfg.save();
            Ok("API key set".into())
        }
        "port" => match value.parse::<u16>() {
            Ok(p) => { cfg.port = p; cfg.save(); Ok(format!("Port set to {} (restart to apply to health check)", p)) }
            Err(_) => Err("Invalid port".into()),
        }
        "strata_path" => {
            cfg.strata_path = Some(value.clone());
            cfg.save();
            Ok(format!("Path set to {}", value))
        }
        _ => Err(format!("Unknown key: {}", key)),
    };
}

/// Auto-detect Strata; if not found, run the official installer script.
#[tauri::command]
async fn install_strata() -> Result<String, String> {
    // 1. Check if already available
    let candidates = find_candidates();
    if !candidates.is_empty() {
        return Ok(format!("Strata already found at: {}", candidates[0]));
    }

    // 2. Download and run the official PowerShell installer
    let ps = r#"irm https://github.com/Niko1221/Strata/releases/latest/download/install.ps1 | iex"#;
    let output = new_cmd("powershell")
        .arg("-Command")
        .arg(ps)
        .output()
        .map_err(|e| format!("Failed to run PowerShell: {}", e))?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let stderr = String::from_utf8_lossy(&output.stderr);

    if output.status.success() {
        Ok(format!("Strata installed successfully.\n{}", stdout.trim()))
    } else {
        Err(format!("Installer failed (code {:?}):\n{}", output.status.code(), stderr.trim()))
    }
}

/// Start the background poller: every 2 s fetch the server /metrics endpoint
/// (Prometheus text format) and emit it as a flat JSON map on "monitor-update".
#[tauri::command]
async fn start_monitor(
    app: tauri::AppHandle,
    config: tauri::State<'_, AppConfig>,
    monitor: tauri::State<'_, MonitorState>,
) -> Result<String, String> {
    if monitor.running.swap(true, Ordering::SeqCst) {
        return Ok("monitor already running".into());
    }
    let port = config.port;
    let running = monitor.running.clone();
    tauri::async_runtime::spawn(async move {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(4))
            .build()
            .unwrap_or_default();
        loop {
            tokio::time::sleep(Duration::from_secs(2)).await;
            if !running.load(Ordering::SeqCst) { break; }
            let url = format!("http://127.0.0.1:{}/metrics", port);
            let body = match client.get(&url).send().await {
                Ok(r) if r.status().is_success() => r.text().await.unwrap_or_default(),
                _ => continue,
            };
            let mut map = serde_json::Map::new();
            for line in body.lines() {
                let line = line.trim();
                if line.is_empty() || line.starts_with('#') { continue; }
                if let Some(pos) = line.rfind(' ') {
                    let (name_part, val) = line.split_at(pos);
                    let name = name_part.split('{').next().unwrap_or(name_part).trim();
                    if name.is_empty() { continue; }
                    if let Ok(v) = val.trim().parse::<f64>() {
                        map.entry(name.to_string()).or_insert(serde_json::json!(v));
                    }
                }
            }
            if !map.is_empty() {
                let _ = app.emit("monitor-update", serde_json::Value::Object(map));
            }
        }
    });
    Ok("monitor started".into())
}

#[tauri::command]
async fn stop_monitor(monitor: tauri::State<'_, MonitorState>) -> Result<String, String> {
    monitor.running.store(false, Ordering::SeqCst);
    Ok("monitor stopped".into())
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_process::init())
        .manage(AppConfig::load())
        .manage(MonitorState::default())
        .invoke_handler(tauri::generate_handler![
            get_health, launch_strata, stop_strata, get_status,
            list_presets, list_models, list_engines, get_monitor,
            get_logs, bench_run, bench_report,
            preset_show, preset_rename, preset_delete, preset_export, preset_apply, preset_recheck,
            get_topo, get_doctor, check_update,
            engine_use, engine_rollback, engine_remove,
            get_strata_path, set_strata_path, get_config, set_config,
            install_strata, find_strata_candidates,
            start_monitor, stop_monitor,
        ])
        .run(tauri::generate_context!())
        .expect("error running tauri");
}
