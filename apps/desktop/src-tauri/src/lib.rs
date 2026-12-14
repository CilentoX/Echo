// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
mod config_store;
mod desktop_capturer;
mod keyring_cmds;
mod sso;

use tauri::{Emitter, Manager};
use tauri_plugin_global_shortcut::GlobalShortcutExt;
#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

/// Retorna o código de convite recebido via CLI arguments no primeiro boot (se houver).
#[tauri::command]
fn get_launch_invite_code() -> Option<String> {
    for arg in std::env::args() {
        if let Some(pos) = arg.find("echo://invite/") {
            let code = &arg[pos + "echo://invite/".len()..];
            let clean = code.trim_matches(|c: char| c == '/' || c == '"' || c == '\'');
            if !clean.is_empty() {
                return Some(clean.to_string());
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn register_custom_scheme() {
    if let Ok(exe) = std::env::current_exe() {
        let exe_path = exe.to_string_lossy();
        let cmd = format!("\"{}\" \"%1\"", exe_path);
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = std::process::Command::new("reg")
            .args(&[
                "add",
                "HKCU\\Software\\Classes\\echo",
                "/f",
                "/ve",
                "/t",
                "REG_SZ",
                "/d",
                "URL:Echo Protocol",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        let _ = std::process::Command::new("reg")
            .args(&[
                "add",
                "HKCU\\Software\\Classes\\echo",
                "/f",
                "/v",
                "URL Protocol",
                "/t",
                "REG_SZ",
                "/d",
                "",
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
        let _ = std::process::Command::new("reg")
            .args(&[
                "add",
                "HKCU\\Software\\Classes\\echo\\shell\\open\\command",
                "/f",
                "/ve",
                "/t",
                "REG_SZ",
                "/d",
                &cmd,
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
}

#[cfg(target_os = "windows")]
fn setup_webview2_flags() {
    let current_args = std::env::var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").unwrap_or_default();

    // Habilita captura de tela e auto-concede permissões de microfone/mídia sem exibir o popup nativo do navegador WebView2
    let echo_args = "--disable-infobars --use-fake-ui-for-media-stream --autoplay-policy=no-user-gesture-required --disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,PreloadMediaEngagementData --enable-usermedia-screen-capturing";
    let combined = if current_args.is_empty() {
        echo_args.to_string()
    } else {
        format!("{} {}", current_args, echo_args)
    };
    // Configura flags nativas do WebView2 antes da inicialização do runtime Edge
    unsafe {
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", combined);
    }
}

/// Opens the one-shot loopback listener for the SSO callback; returns its port.
#[tauri::command]
async fn begin_sso_listener() -> Result<u16, String> {
    sso::begin_sso_listener().await
}

/// Waits for the `loginToken` captured by the listener on `port` (5 min timeout).
#[tauri::command]
async fn finish_sso_listener(port: u16) -> Result<String, String> {
    sso::finish_sso_listener(port).await
}

/// Stores the full session in the OS keyring (service "eco", entry = userId).
#[tauri::command]
fn store_token(
    user_id: String,
    token: String,
    refresh_token: Option<String>,
    device_id: Option<String>,
    api_base_url: Option<String>,
    expires_at: Option<u64>,
) -> Result<(), String> {
    keyring_cmds::store_token(
        &user_id,
        &token,
        refresh_token.as_deref(),
        device_id.as_deref(),
        api_base_url.as_deref(),
        expires_at,
    )
}

/// Loads the persisted session, if any.
#[tauri::command]
fn load_token() -> Result<Option<keyring_cmds::StoredToken>, String> {
    keyring_cmds::load_token()
}

/// Removes the persisted session from the keyring (idempotent).
#[tauri::command]
fn clear_token() -> Result<(), String> {
    keyring_cmds::clear_token()
}

/// Ajusta o tamanho da janela para o modo splash do updater (312x380).
#[tauri::command]
async fn set_splash_mode(window: tauri::Window) -> Result<(), String> {
    let _ = window.set_decorations(false);
    let _ = window.set_resizable(false);
    let _ = window.set_min_size(Some(tauri::LogicalSize::new(312.0, 380.0)));
    let _ = window.set_size(tauri::LogicalSize::new(312.0, 380.0));
    let _ = window.center();
    Ok(())
}

/// Ajusta o tamanho da janela para o modo aplicativo principal (após splash/updater).
#[tauri::command]
async fn set_main_mode(window: tauri::Window) -> Result<(), String> {
    let _ = window.set_resizable(true);
    let _ = window.set_min_size(Some(tauri::LogicalSize::new(800.0, 600.0)));
    let _ = window.set_size(tauri::LogicalSize::new(1200.0, 800.0));
    let _ = window.set_decorations(true);
    let _ = window.center();
    Ok(())
}


/// Contador atômico de operações pendentes (uploads, gravações, etc).
/// Frontend incrementa/decrementa via IPC para evitar encerramento prematuro.
static PENDING_OPS: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);

static IS_CLOSING: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);

/// Chamado pelo frontend assim que o cleanup assíncrono (WebRTC leave, sync stop) for concluído.
/// Encerra o processo Tauri de forma limpa e imediata, destruindo a janela e garantindo
/// que nenhum processo WebView2 fique órfão em segundo plano.
#[tauri::command]
fn ack_close_and_exit(app: tauri::AppHandle, window: tauri::Window) -> Result<(), String> {
    let _ = config_store::flush_all();
    let _ = window.destroy();
    for (_, w) in app.webview_windows() {
        let _ = w.destroy();
    }
    app.exit(0);
    std::process::exit(0);
}

/// Registra um atalho global que emite evento para o frontend quando pressionado.
/// O atalho deve estar no formato aceito pelo tauri-plugin-global-shortcut (ex: "CommandOrControl+Shift+V").
#[tauri::command]
async fn register_global_shortcut(app: tauri::AppHandle, shortcut: String, event_name: String) -> Result<(), String> {
    use tauri_plugin_global_shortcut::ShortcutState;

    let event_clone = event_name.clone();
    let gs = app.global_shortcut();
    gs.on_shortcut(shortcut.as_str(), move |_app_handle, _shortcut, pressed| {
        if pressed.state == ShortcutState::Pressed {
            let _ = _app_handle.emit(&event_clone, ());
        }
    })
    .map_err(|e| format!("Failed to register shortcut '{}': {}", shortcut, e))?;

    Ok(())
}

/// Remove um atalho global previamente registrado.
#[tauri::command]
async fn unregister_global_shortcut(app: tauri::AppHandle, shortcut: String) -> Result<(), String> {
    let gs = app.global_shortcut();
    gs.unregister(shortcut.as_str())
        .map_err(|e| format!("Failed to unregister shortcut '{}': {}", shortcut, e))?;
    Ok(())
}


/// Incrementa o contador de operações pendentes. Chamado pelo frontend ao iniciar upload/gravação.
#[tauri::command]
fn increment_pending_ops() {
    PENDING_OPS.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
}

/// Decrementa o contador de operações pendentes. Chamado pelo frontend ao completar upload/gravação.
#[tauri::command]
fn decrement_pending_ops() {
    PENDING_OPS.fetch_sub(1, std::sync::atomic::Ordering::SeqCst);
}

/// Retorna true se há operações pendentes em andamento.
#[tauri::command]
fn has_pending_ops() -> bool {
    PENDING_OPS.load(std::sync::atomic::Ordering::SeqCst) > 0
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    register_custom_scheme();

    #[cfg(target_os = "windows")]
    setup_webview2_flags();

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            // Se outra instância for iniciada (ex: link echo://invite/ clicado no navegador),
            // traz a janela já aberta para frente sem abrir uma janela fantasma
            for (_, window) in app.webview_windows() {
                let _ = window.show();
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
            let _ = app.emit("single-instance", argv);
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if IS_CLOSING.swap(true, std::sync::atomic::Ordering::SeqCst) {
                    api.prevent_close();
                    let _ = window.destroy();
                    std::process::exit(0);
                }
                api.prevent_close();

                // Oculta imediatamente a janela para feedback visual de 0ms ao clicar no [X]
                let _ = window.hide();

                // Notifica o frontend para fechar WebRTC e parar syncs
                let _ = window.emit("echo://close-requested", ());

                let app_handle = window.app_handle().clone();
                let win_clone = window.clone();
                std::thread::spawn(move || {
                    let _ = config_store::flush_all();

                    // Timeout defensivo de 400ms para encerramento gracioso do processo;
                    // se o frontend chamar ack_close_and_exit antes, o app já sai imediatamente.
                    std::thread::sleep(std::time::Duration::from_millis(400));
                    let _ = win_clone.destroy();
                    for (_, w) in app_handle.webview_windows() {
                        let _ = w.destroy();
                    }
                    app_handle.exit(0);
                    std::process::exit(0);
                });
            }
        })
        .invoke_handler(tauri::generate_handler![
            ack_close_and_exit,
            begin_sso_listener,
            finish_sso_listener,
            store_token,
            load_token,
            clear_token,
            set_splash_mode,
            set_main_mode,
            get_launch_invite_code,
            increment_pending_ops,
            decrement_pending_ops,
            has_pending_ops,
            register_global_shortcut,
            unregister_global_shortcut,
            config_store::read_app_config,
            config_store::write_app_config,
            config_store::update_app_config_key,
            config_store::read_app_cache,
            config_store::write_app_cache,
            config_store::update_app_cache_key,
            config_store::clear_app_cache,
            config_store::get_app_storage_info,
            desktop_capturer::get_desktop_sources,
            desktop_capturer::get_desktop_source_thumbnail
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}


