use crate::git;
use crate::models::{
    Account, BranchesAndTags, CommitDetail, CommitLogPage, DetectedGitAccount,
    DirectoryAccountScanResult, FileDiff, GitCommandResult, RepoSummary, ScannedRepo,
    WorkingTreeStatus, WorkspaceStore,
};
use crate::storage;
use tauri::AppHandle;

// Git and directory traversal block. Keep both the UI thread and async workers free.
async fn blocking<T: Send + 'static>(
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(task)
        .await
        .map_err(|e| e.to_string())?
}

async fn in_repo<T: Send + 'static>(
    path: String,
    task: impl FnOnce(&str) -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    blocking(move || {
        git::require_root(&path)?;
        task(&path)
    })
    .await
}

#[tauri::command]
pub fn get_workspace_store(app: AppHandle) -> Result<WorkspaceStore, String> {
    storage::load_store(&app)
}

#[tauri::command]
pub fn upsert_account(app: AppHandle, account: Account) -> Result<WorkspaceStore, String> {
    storage::upsert_account(&app, account)
}

#[tauri::command]
pub fn delete_account(app: AppHandle, account_id: String) -> Result<WorkspaceStore, String> {
    storage::delete_account(&app, &account_id)
}

#[tauri::command]
pub async fn add_repo(
    app: AppHandle,
    account_id: String,
    name: String,
    path: String,
) -> Result<(WorkspaceStore, String), String> {
    blocking(move || {
        let root = git::repo_root(&path)?;
        let root_name = std::path::Path::new(&root)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or(&name)
            .to_string();
        storage::add_repo(&app, account_id, root_name, root)
    })
    .await
}

#[tauri::command]
pub fn remove_repo(app: AppHandle, repo_id: String) -> Result<WorkspaceStore, String> {
    storage::remove_repo(&app, &repo_id)
}

#[tauri::command]
pub fn move_repo_to_account(
    app: AppHandle,
    repo_id: String,
    target_account_id: String,
) -> Result<WorkspaceStore, String> {
    storage::move_repo_to_account(&app, &repo_id, &target_account_id)
}

#[tauri::command]
pub async fn detect_git_accounts() -> Result<Vec<DetectedGitAccount>, String> {
    blocking(move || git::detect_git_accounts()).await
}

#[tauri::command]
pub async fn scan_git_accounts_in_dir(
    root_dir: String,
    max_depth: Option<usize>,
) -> Result<DirectoryAccountScanResult, String> {
    blocking(move || git::scan_git_accounts_in_dir(&root_dir, max_depth.unwrap_or(3))).await
}

#[tauri::command]
pub async fn scan_git_repos(
    root_dir: String,
    max_depth: Option<usize>,
) -> Result<Vec<ScannedRepo>, String> {
    blocking(move || git::scan_git_repos(&root_dir, max_depth.unwrap_or(3))).await
}

#[tauri::command]
pub async fn get_repo_summary(repo_id: String, path: String) -> Result<RepoSummary, String> {
    blocking(move || Ok(git::get_repo_summary(&repo_id, &path))).await
}

#[tauri::command]
pub async fn get_branches_and_tags(repo_path: String) -> Result<BranchesAndTags, String> {
    in_repo(repo_path, move |root| git::get_branches_and_tags(root)).await
}

#[tauri::command]
pub async fn get_commit_log(
    repo_path: String,
    branch: Option<String>,
    author: Option<String>,
    search: Option<String>,
    limit: Option<usize>,
    skip: Option<usize>,
) -> Result<CommitLogPage, String> {
    in_repo(repo_path, move |root| {
        git::get_commit_log(
            root,
            branch,
            author,
            search,
            limit.unwrap_or(150),
            skip.unwrap_or(0),
        )
    })
    .await
}

#[tauri::command]
pub async fn get_commit_detail(repo_path: String, hash: String) -> Result<CommitDetail, String> {
    in_repo(repo_path, move |root| git::get_commit_detail(root, &hash)).await
}

#[tauri::command]
pub async fn get_commit_file_diff(
    repo_path: String,
    hash: String,
    file_path: String,
) -> Result<FileDiff, String> {
    in_repo(repo_path, move |root| {
        git::get_commit_file_diff(root, &hash, &file_path)
    })
    .await
}

#[tauri::command]
pub async fn get_working_tree_status(repo_path: String) -> Result<WorkingTreeStatus, String> {
    in_repo(repo_path, move |root| git::get_working_tree_status(root)).await
}

#[tauri::command]
pub async fn get_working_file_diff(
    repo_path: String,
    file_path: String,
    staged: bool,
) -> Result<FileDiff, String> {
    in_repo(repo_path, move |root| {
        git::get_working_file_diff(root, &file_path, staged)
    })
    .await
}

#[tauri::command]
pub async fn apply_account_to_repo(
    repo_path: String,
    name: String,
    email: String,
    ssh_key_path: Option<String>,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::apply_account_to_repo(root, &name, &email, ssh_key_path.as_deref())
    })
    .await
}

#[tauri::command]
pub async fn apply_account_global(name: String, email: String) -> Result<GitCommandResult, String> {
    blocking(move || git::apply_account_global(&name, &email)).await
}

#[tauri::command]
pub async fn stage_files(
    repo_path: String,
    paths: Vec<String>,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::stage_files(root, &paths)).await
}

#[tauri::command]
pub async fn unstage_files(
    repo_path: String,
    paths: Vec<String>,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::unstage_files(root, &paths)).await
}

#[tauri::command]
pub async fn discard_file(
    repo_path: String,
    file_path: String,
    untracked: bool,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::discard_file(root, &file_path, untracked)
    })
    .await
}

#[tauri::command]
pub async fn create_commit(
    repo_path: String,
    message: String,
    amend: bool,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::create_commit(root, &message, amend)
    })
    .await
}

#[tauri::command]
pub async fn checkout_branch(
    repo_path: String,
    branch_name: String,
    is_remote: bool,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::checkout_branch(root, &branch_name, is_remote)
    })
    .await
}

#[tauri::command]
pub async fn create_branch(
    repo_path: String,
    name: String,
    start_point: Option<String>,
    checkout: bool,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::create_branch(root, &name, start_point.as_deref(), checkout)
    })
    .await
}

#[tauri::command]
pub async fn delete_branch(
    repo_path: String,
    name: String,
    force: bool,
) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| {
        git::delete_branch(root, &name, force)
    })
    .await
}

#[tauri::command]
pub async fn merge_branch(repo_path: String, name: String) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::merge_branch(root, &name)).await
}

#[tauri::command]
pub async fn git_fetch(repo_path: String) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::git_fetch(root)).await
}

#[tauri::command]
pub async fn git_pull(repo_path: String) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::git_pull(root)).await
}

#[tauri::command]
pub async fn git_push(repo_path: String) -> Result<GitCommandResult, String> {
    in_repo(repo_path, move |root| git::git_push(root)).await
}
