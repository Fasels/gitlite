mod commands;
mod git;
mod models;
mod storage;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            commands::get_workspace_store,
            commands::upsert_account,
            commands::delete_account,
            commands::add_repo,
            commands::remove_repo,
            commands::move_repo_to_account,
            commands::detect_git_accounts,
            commands::scan_git_accounts_in_dir,
            commands::scan_git_repos,
            commands::get_repo_summary,
            commands::get_branches_and_tags,
            commands::get_commit_log,
            commands::get_commit_detail,
            commands::get_commit_file_diff,
            commands::get_working_tree_status,
            commands::get_working_file_diff,
            commands::apply_account_to_repo,
            commands::apply_account_global,
            commands::stage_files,
            commands::unstage_files,
            commands::discard_file,
            commands::create_commit,
            commands::checkout_branch,
            commands::create_branch,
            commands::delete_branch,
            commands::merge_branch,
            commands::git_fetch,
            commands::git_pull,
            commands::git_push,
        ])
        .run(tauri::generate_context!())
        .expect("error while running GitLite Tauri application");
}
