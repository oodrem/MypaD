use tauri::WebviewWindow;

/// Windows 11 네이티브 8px 둥근 모서리(DWMWCP_ROUND)와 그림자를 적용한다.
pub fn apply_window_style(window: &WebviewWindow) {
    let _ = window.set_shadow(true);

    #[cfg(target_os = "windows")]
    {
        use std::ffi::c_void;
        use std::mem::size_of;
        use windows_sys::Win32::Graphics::Dwm::{
            DwmSetWindowAttribute, DWMWCP_ROUND, DWMWA_WINDOW_CORNER_PREFERENCE,
        };

        if let Ok(hwnd) = window.hwnd() {
            let preference = DWMWCP_ROUND as u32;
            unsafe {
                let _ = DwmSetWindowAttribute(
                    hwnd.0 as *mut c_void,
                    DWMWA_WINDOW_CORNER_PREFERENCE as u32,
                    &preference as *const u32 as *const c_void,
                    size_of::<u32>() as u32,
                );
            }
        }
    }
}
