// Lado Rust do app: aplica os ajustes, cuida da janela, da bandeja e do HUD,
// e repassa ao framelode-service, que roda como administrador, o que a tela pede.

use framelode_core::{
    call_service, came_from_beta, migrate_beta_data, read_settings, settings_path, write_json, AppSettings,
    BenchmarkSession, BottleneckDiagnosis, GameEntry, Preset, ServiceRequest, ServiceResponse, SystemInfo,
    TelemetrySnapshot, SERVICE_OFFLINE,
};
use std::os::windows::io::AsRawHandle;
use std::process::Child;
use std::sync::Mutex;
use std::time::Duration;
use tauri::menu::{CheckMenuItem, Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, Wry};
use uuid::Uuid;
use windows::Win32::Foundation::HANDLE;
use windows::Win32::System::JobObjects::{
    AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation, SetInformationJobObject,
    JOBOBJECT_EXTENDED_LIMIT_INFORMATION, JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
};
use windows::Win32::System::Registry::{
    HKEY, HKEY_CURRENT_USER, KEY_WRITE, REG_SZ, RegCloseKey, RegDeleteValueW,
    RegOpenKeyExW, RegSetValueExW,
};

const WATCH_INTERVAL: Duration = Duration::from_secs(2);

struct AppState {
    settings: Mutex<AppSettings>,
    hud: Mutex<Hud>,
}

// ─── Tauri Entry Point ────────────────────────────────────────────────────────

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Antes de ler os ajustes, que já podem ser os da beta.
    if let Err(e) = migrate_beta_data() {
        tracing::warn!("Beta data not fully copied, will retry on next start: {e}");
    }
    let settings = read_settings(&settings_path());
    let hud = Hud::new().expect("Windows refused a job object for the HUD");

    tauri::Builder::default()
        // Precisa ser o primeiro: a segunda abertura só mostra a janela da primeira.
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_window(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppState { settings: Mutex::new(settings), hud: Mutex::new(hud) })
        .setup(|app| {
            let settings = lock(&app.state::<AppState>().settings).clone();
            // Quem vem da beta tem a entrada antiga no Windows, que abriria o Sable.
            if settings.launch_on_startup && !cfg!(debug_assertions) {
                if let Err(e) = set_launch_on_startup(true) {
                    tracing::warn!("Failed to refresh launch_on_startup: {e}");
                }
            }
            build_tray(app.handle(), settings.overlay.enabled)?;
            if !settings.start_minimized {
                show_window(app.handle());
            }
            let handle = app.handle().clone();
            std::thread::spawn(move || watch_service(handle));
            Ok(())
        })
        // O X guarda o app na bandeja; sair de verdade é pelo menu dela.
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .invoke_handler(tauri::generate_handler![
            cmd_ping,
            cmd_get_telemetry,
            cmd_get_system_info,
            cmd_get_games,
            cmd_get_presets,
            cmd_apply_preset,
            cmd_rollback_preset,
            cmd_get_benchmark_sessions,
            cmd_start_benchmark,
            cmd_stop_benchmark,
            cmd_get_bottleneck_report,
            cmd_get_settings,
            cmd_came_from_beta,
            cmd_save_settings,
            cmd_launch_service,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Framelode application");
}

// ─── Janela e bandeja ─────────────────────────────────────────────────────────

fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

struct HudMenuItem(CheckMenuItem<Wry>);

fn build_tray(app: &AppHandle, hud_enabled: bool) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Abrir Framelode", true, None::<&str>)?;
    let hud = CheckMenuItem::with_id(app, "hud", "Mostrar o HUD", true, hud_enabled, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Sair", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&open, &hud, &quit])?;
    app.manage(HudMenuItem(hud));

    let mut tray = TrayIconBuilder::new()
        .tooltip("Framelode")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            "open" => show_window(app),
            "hud" => toggle_hud(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show_window(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        tray = tray.icon(icon.clone());
    }
    tray.build(app)?;
    Ok(())
}

fn toggle_hud(app: &AppHandle) {
    let app = app.clone();
    // Fora da linha principal: gravar e falar com o serviço travaria o menu.
    std::thread::spawn(move || {
        let state = app.state::<AppState>();
        let mut current = lock(&state.settings);
        let mut settings = current.clone();
        settings.overlay.enabled = !settings.overlay.enabled;
        if let Err(e) = apply_settings(&app, &mut current, settings) {
            tracing::warn!("Failed to toggle the HUD from the tray: {e}");
        }
        let enabled = current.overlay.enabled;
        // O Windows marca o item sozinho no clique; aqui vale o que foi salvo.
        let _ = app.state::<HudMenuItem>().0.set_checked(enabled);
        let _ = app.emit("hud-enabled", enabled);
    });
}

// ─── HUD ──────────────────────────────────────────────────────────────────────

struct Hud {
    /// Fecha junto com o app, mesmo se ele cair, e leva o HUD com ele.
    job: isize,
    process: Option<Child>,
}

impl Hud {
    fn new() -> windows::core::Result<Self> {
        unsafe {
            let job = CreateJobObjectW(None, None)?;
            let mut limits = JOBOBJECT_EXTENDED_LIMIT_INFORMATION::default();
            limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
            SetInformationJobObject(
                job,
                JobObjectExtendedLimitInformation,
                &limits as *const _ as *const _,
                std::mem::size_of_val(&limits) as u32,
            )?;
            Ok(Self { job: job.0 as isize, process: None })
        }
    }

    fn open(&mut self) -> anyhow::Result<()> {
        if let Some(process) = &mut self.process {
            if process.try_wait()?.is_none() {
                return Ok(());
            }
        }
        let mut child = std::process::Command::new(sibling_exe("framelode-overlay.exe")?).spawn()?;
        let assigned = unsafe { AssignProcessToJobObject(HANDLE(self.job as *mut _), HANDLE(child.as_raw_handle())) };
        if let Err(e) = assigned {
            // Solto, ele ficaria na tela depois de o app fechar.
            let _ = child.kill();
            return Err(e.into());
        }
        self.process = Some(child);
        Ok(())
    }

    fn close(&mut self) {
        if let Some(mut process) = self.process.take() {
            let _ = process.kill();
            let _ = process.wait();
        }
    }
}

fn sibling_exe(name: &str) -> anyhow::Result<std::path::PathBuf> {
    let path = std::env::current_exe()?.with_file_name(name);
    anyhow::ensure!(path.exists(), "{name} not found next to the app");
    Ok(path)
}

// ─── Ajustes ──────────────────────────────────────────────────────────────────

fn lock<T>(mutex: &Mutex<T>) -> std::sync::MutexGuard<'_, T> {
    mutex.lock().unwrap_or_else(|p| p.into_inner())
}

/// Único caminho de mudança: grava, avisa o serviço e abre ou fecha o HUD.
/// Quem chama segura `current`, então duas mudanças nunca se cruzam.
fn apply_settings(app: &AppHandle, current: &mut AppSettings, new: AppSettings) -> anyhow::Result<()> {
    if new.launch_on_startup != current.launch_on_startup {
        set_launch_on_startup(new.launch_on_startup)?;
    }
    write_json(&settings_path(), &new)?;
    *current = new;
    let online = push_settings(current);
    sync_hud(app, current, online)
}

/// Falso com o serviço desligado; `watch_service` manda de novo quando ele voltar.
fn push_settings(settings: &AppSettings) -> bool {
    call_service(&ServiceRequest::SetSettings(settings.clone())).is_ok()
}

fn sync_hud(app: &AppHandle, settings: &AppSettings, online: bool) -> anyhow::Result<()> {
    let state = app.state::<AppState>();
    let mut hud = lock(&state.hud);
    if !settings.overlay.enabled {
        hud.close();
    } else if online {
        hud.open()?;
    }
    Ok(())
}

/// Religa o HUD que caiu e reenvia os ajustes quando o serviço volta.
fn watch_service(app: AppHandle) {
    let mut was_online = false;
    let mut hud_failed = false;
    loop {
        let online = matches!(call_service(&ServiceRequest::Ping), Ok(ServiceResponse::Pong));
        let state = app.state::<AppState>();
        let settings = lock(&state.settings);
        if online && !was_online {
            push_settings(&settings);
        }
        let result = sync_hud(&app, &settings, online);
        drop(settings);
        if let (Err(e), false) = (&result, hud_failed) {
            tracing::warn!("Failed to open the HUD: {e}");
        }
        hud_failed = result.is_err();
        // Sempre, e não só na mudança: a tela pode ter perdido o aviso enquanto abria.
        let _ = app.emit("service-online", online);
        was_online = online;
        std::thread::sleep(WATCH_INTERVAL);
    }
}

/// Write or delete the Framelode entry in HKCU Run to control startup with Windows.
fn set_launch_on_startup(enabled: bool) -> anyhow::Result<()> {
    use windows::core::PCWSTR;

    let run_key: Vec<u16> = "SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Run\0"
        .encode_utf16()
        .collect();
    let value_name: Vec<u16> = "Framelode\0".encode_utf16().collect();
    let mut hkey = HKEY::default();

    unsafe {
        let open_err = RegOpenKeyExW(
            HKEY_CURRENT_USER,
            PCWSTR(run_key.as_ptr()),
            Some(0),
            KEY_WRITE,
            &mut hkey,
        );
        if open_err != windows::Win32::Foundation::ERROR_SUCCESS {
            anyhow::bail!("Failed to open Run registry key: {:?}", open_err);
        }

        if enabled {
            // Aspas: o caminho pode ter espaço.
            let exe_path = format!("\"{}\"", std::env::current_exe()?.display());
            let exe_wide: Vec<u16> = exe_path.encode_utf16().chain(Some(0)).collect();
            let set_err = RegSetValueExW(
                hkey,
                PCWSTR(value_name.as_ptr()),
                Some(0),
                REG_SZ,
                Some(std::slice::from_raw_parts(
                    exe_wide.as_ptr() as *const u8,
                    exe_wide.len() * 2,
                )),
            );
            if set_err != windows::Win32::Foundation::ERROR_SUCCESS {
                let _ = RegCloseKey(hkey);
                anyhow::bail!("Failed to write Run registry value: {set_err:?}");
            }
        } else {
            // Ignore error if the value doesn't exist
            let _ = RegDeleteValueW(hkey, PCWSTR(value_name.as_ptr()));
        }
        // Entrada da beta, que abriria o Sable.
        let beta: Vec<u16> = "Sable\0".encode_utf16().collect();
        let _ = RegDeleteValueW(hkey, PCWSTR(beta.as_ptr()));
        let _ = RegCloseKey(hkey).ok();
    }
    Ok(())
}

// ─── Comandos da tela ─────────────────────────────────────────────────────────
// `tests/contract.test.mjs` compara nomes, argumentos e retornos com `src/lib/api.ts`.

/// Pede ao serviço e desembrulha a resposta esperada.
fn ask<T>(request: ServiceRequest, expected: fn(ServiceResponse) -> Option<T>) -> Result<T, String> {
    match call_service(&request) {
        Ok(ServiceResponse::Error(message)) => Err(message),
        Ok(response) => expected(response).ok_or_else(|| "Unexpected answer from the service".to_string()),
        Err(e) => {
            tracing::debug!("Service did not answer: {e}");
            Err(SERVICE_OFFLINE.to_string())
        }
    }
}

macro_rules! expect {
    ($pattern:pat => $value:expr) => {
        |response| match response {
            $pattern => Some($value),
            _ => None,
        }
    };
}

#[tauri::command]
async fn cmd_ping() -> Result<bool, String> {
    Ok(matches!(call_service(&ServiceRequest::Ping), Ok(ServiceResponse::Pong)))
}

#[tauri::command]
async fn cmd_get_telemetry() -> Result<TelemetrySnapshot, String> {
    ask(ServiceRequest::GetTelemetry, expect!(ServiceResponse::Telemetry(v) => v))
}

#[tauri::command]
async fn cmd_get_system_info() -> Result<SystemInfo, String> {
    ask(ServiceRequest::GetSystemInfo, expect!(ServiceResponse::SystemInfo(v) => v))
}

#[tauri::command]
async fn cmd_get_games() -> Result<Vec<GameEntry>, String> {
    ask(ServiceRequest::GetGames, expect!(ServiceResponse::Games(v) => v))
}

#[tauri::command]
async fn cmd_get_presets() -> Result<Vec<Preset>, String> {
    ask(ServiceRequest::GetPresets, expect!(ServiceResponse::Presets(v) => v))
}

#[tauri::command]
async fn cmd_apply_preset(preset_id: Uuid) -> Result<(), String> {
    ask(ServiceRequest::ApplyPreset { preset_id }, expect!(ServiceResponse::PresetApplied { .. } => ()))
}

#[tauri::command]
async fn cmd_rollback_preset(preset_id: Uuid) -> Result<(), String> {
    ask(ServiceRequest::RollbackPreset { preset_id }, expect!(ServiceResponse::PresetRolledBack { .. } => ()))
}

#[tauri::command]
async fn cmd_get_benchmark_sessions() -> Result<Vec<BenchmarkSession>, String> {
    ask(ServiceRequest::GetBenchmarkSessions, expect!(ServiceResponse::BenchmarkSessions(v) => v))
}

#[tauri::command]
async fn cmd_start_benchmark(game_id: Option<Uuid>) -> Result<(), String> {
    ask(ServiceRequest::StartBenchmark { game_id }, expect!(ServiceResponse::BenchmarkStarted => ()))
}

#[tauri::command]
async fn cmd_stop_benchmark() -> Result<(), String> {
    ask(ServiceRequest::StopBenchmark, expect!(ServiceResponse::BenchmarkStopped => ()))
}

#[tauri::command]
async fn cmd_get_bottleneck_report(session_id: Uuid) -> Result<Vec<BottleneckDiagnosis>, String> {
    ask(ServiceRequest::GetBottleneckReport { session_id }, expect!(ServiceResponse::BottleneckReport(v) => v))
}

#[tauri::command]
async fn cmd_get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    Ok(lock(&state.settings).clone())
}

#[tauri::command]
async fn cmd_came_from_beta() -> Result<bool, String> {
    Ok(came_from_beta())
}

#[tauri::command]
async fn cmd_save_settings(settings: AppSettings, app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    let mut current = lock(&state.settings);
    let result = apply_settings(&app, &mut current, settings);
    let _ = app.state::<HudMenuItem>().0.set_checked(current.overlay.enabled);
    result.map_err(|e| e.to_string())
}

/// Request elevation and launch framelode-service.exe using ShellExecuteW runas.
#[tauri::command]
async fn cmd_launch_service() -> Result<(), String> {
    use windows::Win32::UI::Shell::ShellExecuteW;
    use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;
    use windows::core::PCWSTR;

    let service_path = sibling_exe("framelode-service.exe").map_err(|e| e.to_string())?;

    let path_wide: Vec<u16> = service_path
        .to_string_lossy()
        .encode_utf16()
        .chain(Some(0))
        .collect();
    let verb: Vec<u16> = "runas\0".encode_utf16().collect();

    unsafe {
        let result = ShellExecuteW(
            None,
            PCWSTR(verb.as_ptr()),
            PCWSTR(path_wide.as_ptr()),
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        );
        // HINSTANCE values > 32 indicate success
        if result.0 as usize <= 32 {
            return Err(format!("ShellExecuteW failed with code {}", result.0 as usize));
        }
    }
    Ok(())
}
