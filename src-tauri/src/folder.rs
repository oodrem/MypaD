use serde::Serialize;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub children: Vec<FolderEntry>,
}

const IGNORED_DIRS: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    "dist",
    "build",
    ".svelte-kit",
    ".vscode",
    "__pycache__",
];

fn is_markdown_file(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|ext| {
            matches!(
                ext.to_ascii_lowercase().as_str(),
                "md" | "markdown" | "mdown" | "mkd"
            )
        })
        .unwrap_or(false)
}

fn scan_dir_recursive(dir: &Path, depth: usize, count: &mut usize, max_files: usize) -> Vec<FolderEntry> {
    if depth > 5 || *count >= max_files {
        return Vec::new();
    }
    let Ok(read_dir) = fs::read_dir(dir) else {
        return Vec::new();
    };

    let mut dirs = Vec::new();
    let mut files = Vec::new();

    for entry in read_dir.flatten() {
        if *count >= max_files {
            break;
        }
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') {
            continue;
        }
        if path.is_dir() {
            if IGNORED_DIRS.iter().any(|d| d.eq_ignore_ascii_case(&name)) {
                continue;
            }
            let children = scan_dir_recursive(&path, depth + 1, count, max_files);
            if !children.is_empty() {
                dirs.push(FolderEntry {
                    name,
                    path: path.to_string_lossy().into_owned(),
                    is_dir: true,
                    children,
                });
            }
        } else if is_markdown_file(&path) {
            *count += 1;
            files.push(FolderEntry {
                name,
                path: path.to_string_lossy().into_owned(),
                is_dir: false,
                children: Vec::new(),
            });
        }
    }

    dirs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    files.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    dirs.extend(files);
    dirs
}

#[tauri::command]
pub fn scan_markdown_folder(dir: String) -> Result<Vec<FolderEntry>, String> {
    let root = Path::new(&dir);
    if !root.is_dir() {
        return Err("유효한 폴더가 아닙니다".to_string());
    }
    let mut count = 0;
    Ok(scan_dir_recursive(root, 0, &mut count, 400))
}
