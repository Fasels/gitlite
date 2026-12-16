use crate::models::{Account, RepoEntry, WorkspaceStore};
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Manager};

// add_repo runs off the UI thread. Serialize each complete read/modify/write.
static STORE_WRITE: std::sync::Mutex<()> = std::sync::Mutex::new(());

pub fn now_millis() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn generate_id(prefix: &str) -> String {
    let ts = now_millis();
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.subsec_nanos())
        .unwrap_or(0);
    format!("{}_{}_{:x}", prefix, ts, nanos)
}

fn store_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {}", e))?;
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {}", e))?;
    }
    Ok(dir.join("workspace.json"))
}

pub fn load_store(app: &AppHandle) -> Result<WorkspaceStore, String> {
    let path = store_path(app)?;
    if !path.exists() {
        return Ok(WorkspaceStore::default());
    }
    let content =
        fs::read_to_string(&path).map_err(|e| format!("Failed to read workspace store: {}", e))?;
    serde_json::from_str(&content).map_err(|e| format!("Failed to parse workspace store: {}", e))
}

pub fn save_store(app: &AppHandle, store: &WorkspaceStore) -> Result<(), String> {
    let path = store_path(app)?;
    let tmp_path = path.with_extension("json.tmp");
    let json = serde_json::to_string_pretty(store)
        .map_err(|e| format!("Failed to serialize workspace store: {}", e))?;
    fs::write(&tmp_path, json)
        .map_err(|e| format!("Failed to write temp workspace store: {}", e))?;
    fs::rename(&tmp_path, &path).map_err(|e| format!("Failed to commit workspace store: {}", e))
}

pub fn upsert_account(app: &AppHandle, mut account: Account) -> Result<WorkspaceStore, String> {
    let _guard = STORE_WRITE.lock().map_err(|e| e.to_string())?;
    let mut store = load_store(app)?;
    if account.id.trim().is_empty() {
        account.id = generate_id("acc");
    }
    if account.created_at == 0 {
        account.created_at = now_millis();
    }
    if let Some(existing) = store.accounts.iter_mut().find(|a| a.id == account.id) {
        *existing = account;
    } else {
        store.accounts.push(account);
    }
    save_store(app, &store)?;
    Ok(store)
}

pub fn delete_account(app: &AppHandle, account_id: &str) -> Result<WorkspaceStore, String> {
    let _guard = STORE_WRITE.lock().map_err(|e| e.to_string())?;
    let mut store = load_store(app)?;
    store.accounts.retain(|a| a.id != account_id);
    store.repos.retain(|r| r.account_id != account_id);
    save_store(app, &store)?;
    Ok(store)
}

pub fn add_repo(
    app: &AppHandle,
    account_id: String,
    name: String,
    path: String,
) -> Result<(WorkspaceStore, String), String> {
    let _guard = STORE_WRITE.lock().map_err(|e| e.to_string())?;
    let mut store = load_store(app)?;
    let normalized = path.replace('\\', "/");
    if let Some(existing) = store.repos.iter().find(|r| {
        let saved = r.path.replace('\\', "/");
        r.account_id == account_id
            && (saved == normalized || (cfg!(windows) && saved.eq_ignore_ascii_case(&normalized)))
    }) {
        let id = existing.id.clone();
        return Ok((store, id));
    }
    let id = generate_id("repo");
    store.repos.push(RepoEntry {
        id: id.clone(),
        account_id,
        name,
        path,
        added_at: now_millis(),
    });
    save_store(app, &store)?;
    Ok((store, id))
}

pub fn remove_repo(app: &AppHandle, repo_id: &str) -> Result<WorkspaceStore, String> {
    let _guard = STORE_WRITE.lock().map_err(|e| e.to_string())?;
    let mut store = load_store(app)?;
    store.repos.retain(|r| r.id != repo_id);
    save_store(app, &store)?;
    Ok(store)
}

pub fn move_repo_to_account(
    app: &AppHandle,
    repo_id: &str,
    target_account_id: &str,
) -> Result<WorkspaceStore, String> {
    let _guard = STORE_WRITE.lock().map_err(|e| e.to_string())?;
    let mut store = load_store(app)?;
    if let Some(repo) = store.repos.iter_mut().find(|r| r.id == repo_id) {
        repo.account_id = target_account_id.to_string();
    }
    save_store(app, &store)?;
    Ok(store)
}
