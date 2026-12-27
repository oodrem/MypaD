use serde::Deserialize;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PdfExportRequest {
    pub path: String,
    pub paper_size: String,   // "a4" | "letter"
    pub landscape: bool,
    pub margin: String,       // "narrow" | "normal" | "wide"
    pub print_backgrounds: bool,
    pub header_footer: bool,
}

#[tauri::command]
pub async fn export_pdf(window: tauri::WebviewWindow, req: PdfExportRequest) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::sync::mpsc::sync_channel;
        use std::time::Duration;
        use webview2_com::{
            Microsoft::Web::WebView2::Win32::{
                ICoreWebView2Environment6, ICoreWebView2_7,
                COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE, COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT,
            },
            PrintToPdfCompletedHandler,
        };
        use windows::core::{Interface, HSTRING};

        let (sender, receiver) = sync_channel(1);
        window
            .with_webview(move |platform_webview| unsafe {
                let result = (|| -> Result<(), String> {
                    let controller = platform_webview.controller();
                    let webview = controller
                        .CoreWebView2()
                        .map_err(|e| format!("WebView2 접근 실패: {e}"))?
                        .cast::<ICoreWebView2_7>()
                        .map_err(|e| format!("WebView2 PDF 출력 미지원: {e}"))?;
                    let settings = platform_webview
                        .environment()
                        .cast::<ICoreWebView2Environment6>()
                        .map_err(|e| format!("WebView2 인쇄 설정 미지원: {e}"))?
                        .CreatePrintSettings()
                        .map_err(|e| format!("인쇄 설정 생성 실패: {e}"))?;

                    let (w, h) = if req.paper_size == "letter" {
                        (8.5_f64, 11.0_f64)
                    } else {
                        (8.27_f64, 11.69_f64)
                    };
                    let _ = settings.SetPageWidth(w);
                    let _ = settings.SetPageHeight(h);
                    let _ = settings.SetOrientation(if req.landscape {
                        COREWEBVIEW2_PRINT_ORIENTATION_LANDSCAPE
                    } else {
                        COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT
                    });

                    let m = match req.margin.as_str() {
                        "narrow" => 0.35_f64,
                        "wide" => 0.9_f64,
                        _ => 0.6_f64,
                    };
                    let _ = settings.SetMarginTop(m);
                    let _ = settings.SetMarginBottom(m);
                    let _ = settings.SetMarginLeft(m);
                    let _ = settings.SetMarginRight(m);
                    let _ = settings.SetShouldPrintBackgrounds(req.print_backgrounds);
                    let _ = settings.SetShouldPrintHeaderAndFooter(req.header_footer);

                    let callback_sender = sender.clone();
                    let completion =
                        PrintToPdfCompletedHandler::create(Box::new(move |status, succeeded| {
                            let res = status
                                .map_err(|e| format!("PDF 생성 실패: {e}"))
                                .and_then(|_| {
                                    succeeded
                                        .then_some(())
                                        .ok_or_else(|| "PDF 파일이 생성되지 않았습니다".to_string())
                                });
                            let _ = callback_sender.send(res);
                            Ok(())
                        }));

                    webview
                        .PrintToPdf(&HSTRING::from(req.path), &settings, &completion)
                        .map_err(|e| format!("PDF 출력 시작 실패: {e}"))
                })();

                if let Err(err) = result {
                    let _ = sender.send(Err(err));
                }
            })
            .map_err(|e| format!("PDF 출력 예약 실패: {e}"))?;

        tauri::async_runtime::spawn_blocking(move || receiver.recv_timeout(Duration::from_secs(60)))
            .await
            .map_err(|e| format!("PDF 작업 실패: {e}"))?
            .map_err(|e| format!("PDF 출력 시간 초과 또는 오류: {e}"))?
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = (window, req);
        Err("네이티브 PDF 출력은 Windows에서 지원됩니다".to_string())
    }
}
