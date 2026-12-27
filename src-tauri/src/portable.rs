use std::path::PathBuf;

/// 실행 파일 옆에 `MypaDData` 폴더가 있으면 포터블 모드로 동작한다.
pub fn portable_data_dir() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?.join("MypaDData");
    if dir.is_dir() {
        Some(dir)
    } else {
        None
    }
}

pub fn is_portable() -> bool {
    portable_data_dir().is_some()
}
