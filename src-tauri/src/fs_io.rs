use chardetng::EncodingDetector;
use encoding_rs::{Encoding, EUC_KR, UTF_16BE, UTF_16LE};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileReadResult {
    pub path: String,
    pub name: String,
    pub text: String,
    pub encoding: String,
    pub bom: bool,
    pub eol: String,
    pub last_modified: u64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FileWriteRequest {
    pub path: String,
    pub text: String,
    pub encoding: String,
    pub bom: bool,
    pub eol: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileWriteResult {
    pub path: String,
    pub name: String,
    pub last_modified: u64,
}

fn modified_ms(path: &Path) -> u64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn decode_bytes(bytes: &[u8]) -> (String, &'static str, bool) {
    if let Some((enc, bom_len)) = Encoding::for_bom(bytes) {
        let name = if enc == UTF_16LE {
            "utf-16le"
        } else if enc == UTF_16BE {
            "utf-16be"
        } else {
            "utf-8"
        };
        let (cow, _, _) = enc.decode(&bytes[bom_len..]);
        return (cow.into_owned(), name, true);
    }

    if let Ok(s) = std::str::from_utf8(bytes) {
        return (s.to_owned(), "utf-8", false);
    }

    let mut detector = EncodingDetector::new();
    detector.feed(bytes, true);
    let guessed = detector.guess(None, true);
    let enc = if guessed == EUC_KR || guessed.name().eq_ignore_ascii_case("euc-kr") {
        EUC_KR
    } else {
        guessed
    };
    let (cow, _, _) = enc.decode(bytes);
    let label = if enc == EUC_KR { "euc-kr" } else { "utf-8" };
    (cow.into_owned(), label, false)
}

fn encode_string(text: &str, encoding: &str, bom: bool, eol: &str) -> Vec<u8> {
    let normalized = if eol == "\r\n" {
        text.replace("\r\n", "\n").replace('\n', "\r\n")
    } else {
        text.replace("\r\n", "\n")
    };

    match encoding {
        "utf-16le" => {
            let mut out = Vec::with_capacity(normalized.len() * 2 + 2);
            if bom {
                out.extend_from_slice(&[0xFF, 0xFE]);
            }
            for unit in normalized.encode_utf16() {
                out.extend_from_slice(&unit.to_le_bytes());
            }
            out
        }
        "utf-16be" => {
            let mut out = Vec::with_capacity(normalized.len() * 2 + 2);
            if bom {
                out.extend_from_slice(&[0xFE, 0xFF]);
            }
            for unit in normalized.encode_utf16() {
                out.extend_from_slice(&unit.to_be_bytes());
            }
            out
        }
        "euc-kr" => {
            let (cow, _, _) = EUC_KR.encode(&normalized);
            cow.into_owned()
        }
        _ => {
            let mut out = Vec::with_capacity(normalized.len() + 3);
            if bom {
                out.extend_from_slice(&[0xEF, 0xBB, 0xBF]);
            }
            out.extend_from_slice(normalized.as_bytes());
            out
        }
    }
}

fn detect_eol(text: &str) -> &'static str {
    if text.contains("\r\n") {
        "\r\n"
    } else {
        "\n"
    }
}

fn atomic_write(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let parent = path.parent().unwrap_or_else(|| Path::new("."));
    let file_name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("mypad");
    let tmp_path: PathBuf = parent.join(format!(".{file_name}.mypad.tmp"));

    fs::write(&tmp_path, bytes).map_err(|e| format!("임시 파일 쓰기 실패: {e}"))?;
    if let Err(e) = fs::rename(&tmp_path, path) {
        // Windows에서는 대상 파일이 이미 있을 때 rename 실패 가능 → 덮어쓰기 폴백
        let write_res = fs::write(path, bytes);
        let _ = fs::remove_file(&tmp_path);
        write_res.map_err(|e2| format!("파일 저장 실패: {e} / {e2}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<FileReadResult, String> {
    let file_path = Path::new(&path);
    let bytes = fs::read(file_path).map_err(|e| format!("파일 읽기 실패: {e}"))?;
    let (raw_text, encoding, bom) = decode_bytes(&bytes);
    let eol = detect_eol(&raw_text).to_string();
    let text = raw_text.replace("\r\n", "\n");
    let name = file_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("untitled.md")
        .to_string();
    let last_modified = modified_ms(file_path);

    Ok(FileReadResult {
        path,
        name,
        text,
        encoding: encoding.to_string(),
        bom,
        eol,
        last_modified,
    })
}

#[tauri::command]
pub fn write_text_file(req: FileWriteRequest) -> Result<FileWriteResult, String> {
    let file_path = Path::new(&req.path);
    let bytes = encode_string(&req.text, &req.encoding, req.bom, &req.eol);
    atomic_write(file_path, &bytes)?;
    let name = file_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("untitled.md")
        .to_string();
    let last_modified = modified_ms(file_path);

    Ok(FileWriteResult {
        path: req.path,
        name,
        last_modified,
    })
}

/// 클립보드 이미지를 문서 옆 `assets/` 폴더에 저장하고 상대 경로(`assets/파일명`)를 반환한다.
#[tauri::command]
pub fn save_image_asset(doc_path: String, file_name: String, bytes: Vec<u8>) -> Result<String, String> {
    let parent = Path::new(&doc_path)
        .parent()
        .ok_or_else(|| "문서 폴더를 찾을 수 없습니다".to_string())?;
    let assets_dir = parent.join("assets");
    fs::create_dir_all(&assets_dir).map_err(|e| format!("assets 폴더 생성 실패: {e}"))?;

    let safe_name: String = file_name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' { c } else { '_' })
        .collect();
    let target = assets_dir.join(&safe_name);
    fs::write(&target, &bytes).map_err(|e| format!("이미지 저장 실패: {e}"))?;
    Ok(format!("assets/{safe_name}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_utf8_and_eol() {
        let input = "안녕하세요\nMypaD";
        let bytes = encode_string(input, "utf-8", true, "\r\n");
        let (decoded, enc, bom) = decode_bytes(&bytes);
        assert_eq!(enc, "utf-8");
        assert!(bom);
        assert_eq!(detect_eol(&decoded), "\r\n");
        assert_eq!(decoded.replace("\r\n", "\n"), input);
    }

    #[test]
    fn roundtrip_euc_kr() {
        let input = "리갈패드 마크다운";
        let bytes = encode_string(input, "euc-kr", false, "\n");
        let (decoded, enc, bom) = decode_bytes(&bytes);
        assert_eq!(enc, "euc-kr");
        assert!(!bom);
        assert_eq!(decoded, input);
    }
}
