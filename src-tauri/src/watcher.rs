use notify::{Config, Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

/// 열려 있는 파일들의 부모 디렉터리를 감시하고, 변경 이벤트를 디바운스해 프론트엔드에 알린다.
pub struct FileWatcherState {
    inner: Mutex<WatcherInner>,
}

struct WatcherInner {
    watcher: Option<RecommendedWatcher>,
    watched_dirs: HashSet<PathBuf>,
    watched_files: Arc<Mutex<HashSet<PathBuf>>>,
    last_emit: Arc<Mutex<HashMap<PathBuf, Instant>>>,
}

impl FileWatcherState {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(WatcherInner {
                watcher: None,
                watched_dirs: HashSet::new(),
                watched_files: Arc::new(Mutex::new(HashSet::new())),
                last_emit: Arc::new(Mutex::new(HashMap::new())),
            }),
        }
    }

    pub fn sync_paths(&self, app: &AppHandle, paths: Vec<String>) -> Result<(), String> {
        let mut inner = self.inner.lock().unwrap_or_else(|e| e.into_inner());

        let mut target_files = HashSet::new();
        let mut target_dirs = HashSet::new();
        for p in paths {
            let pb = PathBuf::from(&p);
            if pb.exists() {
                let canon = pb.canonicalize().unwrap_or(pb);
                if let Some(parent) = canon.parent() {
                    target_dirs.insert(parent.to_path_buf());
                }
                target_files.insert(canon);
            }
        }

        {
            let mut wf = inner.watched_files.lock().unwrap_or_else(|e| e.into_inner());
            *wf = target_files;
        }

        if inner.watcher.is_none() && !target_dirs.is_empty() {
            let app_handle = app.clone();
            let files_ref = Arc::clone(&inner.watched_files);
            let emit_ref = Arc::clone(&inner.last_emit);

            let watcher = RecommendedWatcher::new(
                move |res: Result<Event, notify::Error>| {
                    let Ok(event) = res else { return };
                    if !matches!(
                        event.kind,
                        notify::EventKind::Modify(_)
                            | notify::EventKind::Create(_)
                            | notify::EventKind::Remove(_)
                    ) {
                        return;
                    }

                    let tracked = files_ref.lock().unwrap_or_else(|e| e.into_inner());
                    if tracked.is_empty() {
                        return;
                    }

                    let mut changed: Vec<String> = Vec::new();
                    let now = Instant::now();
                    let mut recent = emit_ref.lock().unwrap_or_else(|e| e.into_inner());

                    for ev_path in event.paths {
                        let matched = match_tracked(&ev_path, &tracked);
                        if let Some(canon) = matched {
                            let should_emit = recent
                                .get(&canon)
                                .map(|t| now.duration_since(*t) > Duration::from_millis(250))
                                .unwrap_or(true);
                            if should_emit {
                                recent.insert(canon.clone(), now);
                                changed.push(canon.to_string_lossy().into_owned());
                            }
                        }
                    }

                    if !changed.is_empty() {
                        let _ = app_handle.emit("mypad://files-changed", changed);
                    }
                },
                Config::default(),
            )
            .map_err(|e| format!("파일 감시기 생성 실패: {e}"))?;

            inner.watcher = Some(watcher);
        }

        let WatcherInner {
            watcher,
            watched_dirs,
            ..
        } = &mut *inner;

        let to_unwatch: Vec<PathBuf> = watched_dirs
            .difference(&target_dirs)
            .cloned()
            .collect();
        let to_watch: Vec<PathBuf> = target_dirs
            .difference(watched_dirs)
            .cloned()
            .collect();

        if let Some(watcher) = watcher.as_mut() {
            for dir in to_unwatch {
                let _ = watcher.unwatch(&dir);
                watched_dirs.remove(&dir);
            }
            for dir in to_watch {
                if watcher.watch(&dir, RecursiveMode::NonRecursive).is_ok() {
                    watched_dirs.insert(dir);
                }
            }
        }

        Ok(())
    }
}

fn match_tracked(ev_path: &Path, tracked: &HashSet<PathBuf>) -> Option<PathBuf> {
    if let Ok(c) = ev_path.canonicalize() {
        if tracked.contains(&c) {
            return Some(c);
        }
    }
    let name = ev_path.file_name()?;
    let parent = ev_path.parent()?;
    for item in tracked {
        if item.file_name() == Some(name) && item.parent() == Some(parent) {
            return Some(item.clone());
        }
    }
    None
}
