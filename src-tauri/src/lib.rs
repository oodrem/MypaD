mod folder;
mod fs_io;
mod pdf;
mod portable;
mod watcher;
mod window;

use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager};

pub struct StartupFiles(pub Mutex<Vec<String>>);

#[tauri::command]
fn take_startup_files(state: tauri::State<'_, StartupFiles>) -> Vec<String> {
    let mut guard = state.0.lock().unwrap_or_else(|e| e.into_inner());
    std::mem::take(&mut *guard)
}

#[tauri::command]
fn is_portable_mode() -> bool {
    portable::is_portable()
}

#[tauri::command]
fn sync_watched_files(
    app: AppHandle,
    state: tauri::State<'_, watcher::FileWatcherState>,
    paths: Vec<String>,
) -> Result<(), String> {
    state.sync_paths(&app, paths)
}

#[tauri::command]
fn open_default_apps_settings() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", "ms-settings:defaultapps"])
            .spawn()
            .map_err(|e| format!("기본 앱 설정 열기 실패: {e}"))?;
        Ok(())
    }
    #[cfg(not(target_os = "windows"))]
    {
        Err("Windows 전용 기능입니다".to_string())
    }
}

fn extract_markdown_args<I: IntoIterator<Item = String>>(args: I) -> Vec<String> {
    args.into_iter()
        .skip(1)
        .filter(|arg| !arg.starts_with('-') && std::path::Path::new(arg).is_file())
        .collect()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[cfg(target_os = "windows")]
    {
        std::env::set_var(
            "WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS",
            "--enable-features=SmoothScrolling",
        );
    }

    let initial_files = extract_markdown_args(std::env::args());

    tauri::Builder::default()
        .manage(StartupFiles(Mutex::new(initial_files)))
        .manage(watcher::FileWatcherState::new())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_single_instance::init(|app, argv, _cwd| {
            let paths = extract_markdown_args(argv);
            if let Some(win) = app.get_webview_window("main") {
                let _ = win.unminimize();
                let _ = win.show();
                let _ = win.set_focus();
                if !paths.is_empty() {
                    let _ = win.emit("mypad://open-files", paths);
                }
            }
        }))
        .setup(|app| {
            if let Some(win) = app.get_webview_window("main") {
                window::apply_window_style(&win);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            take_startup_files,
            is_portable_mode,
            sync_watched_files,
            open_default_apps_settings,
            folder::scan_markdown_folder,
            fs_io::read_text_file,
            fs_io::write_text_file,
            fs_io::save_image_asset,
            pdf::export_pdf,
        ])
        .run(tauri::generate_context!())
        .expect("error while running MypaD");
}
