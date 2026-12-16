use crate::models::{
    BranchInfo, BranchesAndTags, ChangedFile, CommitDetail, CommitLogPage, CommitNode, CommitRef,
    DetectedGitAccount, DiffHunk, DiffLine, FileDiff, GitCommandResult, RepoSummary, ScannedRepo,
    TagInfo, WorkingFile, WorkingTreeStatus,
};
use std::collections::{BTreeMap, HashMap};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(test)]
mod tests;

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x08000000;

fn build_git_cmd(repo_path: Option<&str>) -> Command {
    let mut cmd = Command::new("git");
    cmd.arg("--literal-pathspecs");
    cmd.arg("-c").arg("core.quotepath=false");
    cmd.arg("-c").arg("color.ui=false");
    if let Some(path) = repo_path {
        cmd.current_dir(path);
    }
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    cmd
}

pub fn run_git(repo_path: Option<&str>, args: &[&str]) -> Result<GitCommandResult, String> {
    let mut cmd = build_git_cmd(repo_path);
    cmd.args(args);
    let output = cmd
        .output()
        .map_err(|e| format!("Failed to execute git: {}", e))?;
    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();
    let command = format!("git {}", args.join(" "));
    Ok(GitCommandResult {
        success: output.status.success(),
        command,
        stdout,
        stderr,
    })
}

fn run_git_stdout(repo_path: &str, args: &[&str]) -> Result<String, String> {
    let res = run_git(Some(repo_path), args)?;
    if !res.success {
        let msg = if res.stderr.trim().is_empty() {
            res.stdout.trim().to_string()
        } else {
            res.stderr.trim().to_string()
        };
        return Err(msg);
    }
    Ok(res.stdout)
}

pub fn repo_root(path: &str) -> Result<String, String> {
    let out = run_git_stdout(path, &["rev-parse", "--show-toplevel"])?;
    let root = out.trim_end_matches(['\r', '\n']);
    if !Path::new(root).is_absolute() || root.contains('\u{fffd}') {
        return Err("无法识别 Git 仓库根目录".into());
    }
    Ok(root.to_owned())
}

// A saved checkout may have moved, or an older workspace may contain a subdirectory.
// Never silently redirect an existing entry to a different working tree.
pub fn require_root(path: &str) -> Result<(), String> {
    let root = repo_root(path)?;
    if fs::canonicalize(path).map_err(|e| e.to_string())?
        != fs::canonicalize(root).map_err(|e| e.to_string())?
    {
        return Err("仓库路径不是工作树根目录，请重新添加仓库".into());
    }
    Ok(())
}

fn infer_provider_from_host(host: &str) -> &'static str {
    let lower = host
        .split(':')
        .next()
        .unwrap_or(host)
        .trim()
        .to_ascii_lowercase();
    if lower == "github.com" || lower.ends_with(".github.com") || lower.contains("github") {
        "github"
    } else if lower == "gitlab.com" || lower.ends_with(".gitlab.com") || lower.contains("gitlab") {
        "gitlab"
    } else if lower == "gitee.com" || lower.ends_with(".gitee.com") || lower.contains("gitee") {
        "gitee"
    } else if lower == "bitbucket.org"
        || lower.ends_with(".bitbucket.org")
        || lower.contains("bitbucket")
    {
        "bitbucket"
    } else {
        "custom"
    }
}

fn infer_provider_from_email(email: &str) -> &'static str {
    let lower = email.to_ascii_lowercase();
    if lower.contains("github") {
        "github"
    } else if lower.contains("gitlab") {
        "gitlab"
    } else if lower.contains("gitee") {
        "gitee"
    } else if lower.contains("bitbucket") {
        "bitbucket"
    } else {
        "custom"
    }
}

fn fallback_email_for_host(login: &str, host: &str, provider: &str) -> String {
    if login.contains('@') {
        return login.to_string();
    }
    let clean_host = host.split(':').next().unwrap_or(host).trim();
    match provider {
        "github" => format!("{}@users.noreply.{}", login, clean_host),
        "gitee" => format!("{}@users.noreply.gitee.com", login),
        "gitlab" => format!("{}@users.noreply.gitlab.com", login),
        _ => format!("{}@{}", login, clean_host),
    }
}

fn parse_gh_hosts_yml(content: &str) -> Vec<(String, String)> {
    let mut results: Vec<(String, String)> = Vec::new();
    let mut seen = std::collections::HashSet::new();
    let mut current_host: Option<String> = None;
    let mut in_users = false;
    let mut users_indent: usize = 0;
    let mut user_entry_indent: Option<usize> = None;

    for raw_line in content.lines() {
        let line = raw_line.trim_end_matches('\r');
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let indent = line.len() - line.trim_start_matches(' ').len();

        if indent == 0 {
            in_users = false;
            user_entry_indent = None;
            if let Some(host) = trimmed.strip_suffix(':') {
                let h = host.trim().trim_matches('"').trim_matches('\'');
                if !h.is_empty() {
                    current_host = Some(h.to_string());
                } else {
                    current_host = None;
                }
            } else {
                current_host = None;
            }
            continue;
        }

        let Some(host) = current_host.clone() else {
            continue;
        };

        if in_users && indent <= users_indent {
            in_users = false;
            user_entry_indent = None;
        }

        if in_users {
            if let Some(expected_indent) = user_entry_indent {
                if indent != expected_indent {
                    continue;
                }
            } else {
                user_entry_indent = Some(indent);
            }
            if let Some(user_key) = trimmed.strip_suffix(':') {
                let u = user_key.trim().trim_matches('"').trim_matches('\'');
                if !u.is_empty() && seen.insert((host.to_ascii_lowercase(), u.to_ascii_lowercase())) {
                    results.push((host, u.to_string()));
                }
            }
            continue;
        }

        if trimmed == "users:" {
            in_users = true;
            users_indent = indent;
            user_entry_indent = None;
        } else if let Some(rest) = trimmed.strip_prefix("user:") {
            let u = rest.trim().trim_matches('"').trim_matches('\'');
            if !u.is_empty() && seen.insert((host.to_ascii_lowercase(), u.to_ascii_lowercase())) {
                results.push((host, u.to_string()));
            }
        }
    }

    results
}

fn read_gh_hosts_file() -> Vec<(String, String)> {
    let path = {
        #[cfg(target_os = "windows")]
        {
            std::env::var_os("APPDATA")
                .map(|p| PathBuf::from(p).join("GitHub CLI").join("hosts.yml"))
        }
        #[cfg(not(target_os = "windows"))]
        {
            std::env::var_os("XDG_CONFIG_HOME")
                .map(|p| PathBuf::from(p).join("gh").join("hosts.yml"))
                .or_else(|| {
                    std::env::var_os("HOME")
                        .map(|p| PathBuf::from(p).join(".config").join("gh").join("hosts.yml"))
                })
        }
    };

    let Some(path) = path else {
        return Vec::new();
    };
    let Ok(content) = fs::read_to_string(path) else {
        return Vec::new();
    };
    parse_gh_hosts_yml(&content)
}

fn query_gh_user_email(host: &str, login: &str) -> Option<String> {
    use std::io::Read;
    use std::process::Stdio;
    use std::time::{Duration, Instant};

    let mut cmd = Command::new("gh");
    cmd.arg("api").arg("user");
    if !host.eq_ignore_ascii_case("github.com") {
        cmd.arg("--hostname").arg(host);
    }
    cmd.stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::null());
    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = cmd.spawn().ok()?;
    let deadline = Instant::now() + Duration::from_millis(2500);
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    return None;
                }
                std::thread::sleep(Duration::from_millis(40));
            }
            Err(_) => {
                let _ = child.kill();
                return None;
            }
        }
    };

    if !status.success() {
        return None;
    }

    let mut buf = String::new();
    if let Some(mut stdout) = child.stdout.take() {
        let _ = stdout.read_to_string(&mut buf);
    }

    let v: serde_json::Value = serde_json::from_str(&buf).ok()?;
    let api_login = v.get("login")?.as_str()?;
    if !api_login.eq_ignore_ascii_case(login) {
        return None;
    }
    if let Some(email) = v
        .get("email")
        .and_then(|e| e.as_str())
        .map(str::trim)
        .filter(|e| !e.is_empty())
    {
        return Some(email.to_string());
    }
    if let Some(id) = v.get("id").and_then(|i| i.as_u64()) {
        let clean_host = host.split(':').next().unwrap_or(host).trim();
        return Some(format!("{}+{}@users.noreply.{}", id, api_login, clean_host));
    }
    None
}

fn parse_credential_target(target: &str, user_name: &str) -> Option<(String, String, String, String)> {
    let clean_target = target
        .trim()
        .strip_prefix("LegacyGeneric:target=")
        .unwrap_or(target.trim());

    let (host, raw_user, provider) = if let Some(rest) = clean_target
        .strip_prefix("git:https://")
        .or_else(|| clean_target.strip_prefix("git:http://"))
    {
        let host = rest.split('/').next().unwrap_or("").trim();
        (host.to_string(), user_name.trim().to_string(), infer_provider_from_host(host).to_string())
    } else if let Some(rest) = clean_target.strip_prefix("gh:") {
        let mut parts = rest.splitn(2, ':');
        let host = parts.next().unwrap_or("").trim();
        let target_user = parts.next().unwrap_or("").trim();
        let effective_user = if !user_name.trim().is_empty() {
            user_name.trim()
        } else {
            target_user
        };
        let provider = if infer_provider_from_host(host) == "custom" {
            "github"
        } else {
            infer_provider_from_host(host)
        };
        (host.to_string(), effective_user.to_string(), provider.to_string())
    } else {
        return None;
    };

    if host.is_empty() || raw_user.is_empty() {
        return None;
    }

    let lower_user = raw_user.to_ascii_lowercase();
    if matches!(
        lower_user.as_str(),
        "personalaccesstoken" | "oauth2" | "x-access-token" | "token" | "git"
    ) {
        return None;
    }

    Some((
        host,
        provider,
        format!("Windows 凭据管理器 ({})", clean_target),
        raw_user,
    ))
}

#[cfg(target_os = "windows")]
fn read_windows_git_credentials() -> Vec<(String, String)> {
    use std::ffi::OsString;
    use std::os::windows::ffi::OsStringExt;

    #[repr(C)]
    struct CredW {
        flags: u32,
        cred_type: u32,
        target_name: *const u16,
        comment: *const u16,
        last_written: [u32; 2],
        credential_blob_size: u32,
        credential_blob: *const u8,
        persist: u32,
        attribute_count: u32,
        attributes: *const std::ffi::c_void,
        target_alias: *const u16,
        user_name: *const u16,
    }

    #[link(name = "advapi32")]
    extern "system" {
        fn CredEnumerateW(
            filter: *const u16,
            flags: u32,
            count: *mut u32,
            credentials: *mut *mut *mut CredW,
        ) -> i32;
        fn CredFree(buffer: *mut std::ffi::c_void);
    }

    unsafe fn wide_to_string(ptr: *const u16) -> Option<String> {
        if ptr.is_null() {
            return None;
        }
        let mut len = 0usize;
        while len < 4096 && *ptr.add(len) != 0 {
            len += 1;
        }
        let slice = std::slice::from_raw_parts(ptr, len);
        let s = OsString::from_wide(slice).to_string_lossy().trim().to_string();
        if s.is_empty() {
            None
        } else {
            Some(s)
        }
    }

    let mut count: u32 = 0;
    let mut creds: *mut *mut CredW = std::ptr::null_mut();
    let ok = unsafe { CredEnumerateW(std::ptr::null(), 0, &mut count, &mut creds) };
    if ok == 0 || creds.is_null() {
        return Vec::new();
    }

    let mut entries = Vec::new();
    unsafe {
        let slice = std::slice::from_raw_parts(creds, count as usize);
        for &cred_ptr in slice {
            if cred_ptr.is_null() {
                continue;
            }
            let target = wide_to_string((*cred_ptr).target_name).unwrap_or_default();
            let user = wide_to_string((*cred_ptr).user_name).unwrap_or_default();
            if !target.is_empty() {
                entries.push((target, user));
            }
        }
        CredFree(creds as *mut std::ffi::c_void);
    }
    entries
}

#[cfg(not(target_os = "windows"))]
fn read_windows_git_credentials() -> Vec<(String, String)> {
    Vec::new()
}

pub fn detect_git_accounts() -> Result<Vec<DetectedGitAccount>, String> {
    let mut accounts = Vec::new();
    let mut seen_email = std::collections::HashSet::new();
    let mut seen_provider_login = std::collections::HashSet::new();

    // 1. Git config (--list --show-origin --includes)
    if let Ok(res) = run_git(None, &["config", "--list", "--show-origin", "--includes"]) {
        if res.success {
            let mut by_origin: BTreeMap<String, (Option<String>, Option<String>)> = BTreeMap::new();
            for line in res.stdout.lines() {
                let mut parts = line.splitn(2, '\t');
                let origin = match parts.next() {
                    Some(o) => o.trim().trim_start_matches("file:").to_string(),
                    None => continue,
                };
                let kv = match parts.next() {
                    Some(v) => v,
                    None => continue,
                };
                if let Some((key, value)) = kv.split_once('=') {
                    let entry = by_origin.entry(origin).or_insert((None, None));
                    match key.trim() {
                        "user.name" => entry.0 = Some(value.trim().to_string()),
                        "user.email" => entry.1 = Some(value.trim().to_string()),
                        _ => {}
                    }
                }
            }

            for (origin, (name_opt, email_opt)) in by_origin {
                if let Some(email) = email_opt {
                    if email.is_empty() {
                        continue;
                    }
                    let name = name_opt
                        .filter(|n| !n.is_empty())
                        .unwrap_or_else(|| email.split('@').next().unwrap_or("Git User").to_string());
                    let provider = infer_provider_from_email(&email);
                    if seen_email.insert(email.to_ascii_lowercase()) {
                        seen_provider_login
                            .insert((provider.to_string(), name.to_ascii_lowercase()));
                        accounts.push(DetectedGitAccount {
                            name,
                            email,
                            source: origin,
                            provider: Some(provider.to_string()),
                        });
                    }
                }
            }
        }
    }

    // 2. GitHub CLI (hosts.yml + fast optional `gh api user` lookup)
    for (host, login) in read_gh_hosts_file() {
        let provider = if infer_provider_from_host(&host) == "custom" {
            "github"
        } else {
            infer_provider_from_host(&host)
        };
        if !seen_provider_login.insert((provider.to_string(), login.to_ascii_lowercase())) {
            continue;
        }
        let email = query_gh_user_email(&host, &login)
            .unwrap_or_else(|| fallback_email_for_host(&login, &host, provider));
        if seen_email.insert(email.to_ascii_lowercase()) {
            accounts.push(DetectedGitAccount {
                name: login,
                email,
                source: format!("GitHub CLI ({})", host),
                provider: Some(provider.to_string()),
            });
        }
    }

    // 3. Windows Credential Manager (git:https://... and gh:...)
    for (target, user_name) in read_windows_git_credentials() {
        let Some((host, provider, source, raw_user)) = parse_credential_target(&target, &user_name)
        else {
            continue;
        };

        let (name, email) = if raw_user.contains('@') {
            let derived_name = raw_user
                .split('@')
                .next()
                .filter(|s| !s.is_empty())
                .unwrap_or(&raw_user)
                .to_string();
            (derived_name, raw_user.clone())
        } else {
            (
                raw_user.clone(),
                fallback_email_for_host(&raw_user, &host, &provider),
            )
        };

        let login_key = (provider.clone(), raw_user.to_ascii_lowercase());
        if !seen_provider_login.insert(login_key) {
            continue;
        }
        if seen_email.insert(email.to_ascii_lowercase()) {
            accounts.push(DetectedGitAccount {
                name,
                email,
                source,
                provider: Some(provider),
            });
        }
    }

    Ok(accounts)
}

pub fn scan_git_repos(root_dir: &str, max_depth: usize) -> Result<Vec<ScannedRepo>, String> {
    let root = PathBuf::from(root_dir);
    if !root.exists() || !root.is_dir() {
        return Err(format!("Directory does not exist: {}", root_dir));
    }
    let mut found = Vec::new();
    scan_dir_recursive(&root, 0, max_depth.min(5), &mut found);
    found.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(found)
}

fn scan_dir_recursive(dir: &Path, depth: usize, max_depth: usize, out: &mut Vec<ScannedRepo>) {
    let git_dir = dir.join(".git");
    if git_dir.exists() {
        let path_str = dir.to_string_lossy().to_string();
        let name = dir
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| path_str.clone());
        let remote_url = run_git(Some(&path_str), &["config", "--get", "remote.origin.url"])
            .ok()
            .filter(|r| r.success && !r.stdout.trim().is_empty())
            .map(|r| r.stdout.trim().to_string());
        let user_email = run_git(Some(&path_str), &["config", "--get", "user.email"])
            .ok()
            .filter(|r| r.success && !r.stdout.trim().is_empty())
            .map(|r| r.stdout.trim().to_string());
        let current_branch = get_current_branch_name(&path_str).0;

        out.push(ScannedRepo {
            name,
            path: path_str,
            remote_url,
            user_email,
            current_branch,
        });
        return;
    }

    if depth >= max_depth {
        return;
    }

    let entries = match fs::read_dir(dir) {
        Ok(e) => e,
        Err(_) => return,
    };

    for entry in entries.flatten() {
        let p = entry.path();
        if !p.is_dir() {
            continue;
        }
        if let Some(name) = p.file_name().and_then(|s| s.to_str()) {
            if name.starts_with('.')
                || matches!(
                    name,
                    "node_modules" | "target" | "dist" | "build" | "vendor" | ".venv" | "venv"
                )
            {
                continue;
            }
        }
        scan_dir_recursive(&p, depth + 1, max_depth, out);
    }
}

fn get_current_branch_name(repo_path: &str) -> (String, bool) {
    if let Ok(r) = run_git(Some(repo_path), &["symbolic-ref", "--short", "HEAD"]) {
        if r.success && !r.stdout.trim().is_empty() {
            return (r.stdout.trim().to_string(), false);
        }
    }
    if let Ok(r) = run_git(Some(repo_path), &["rev-parse", "--short", "HEAD"]) {
        if r.success && !r.stdout.trim().is_empty() {
            return (format!("DETACHED@{}", r.stdout.trim()), true);
        }
    }
    ("main (unborn)".to_string(), false)
}

pub fn get_repo_summary(repo_id: &str, path: &str) -> RepoSummary {
    let p = Path::new(path);
    let exists = p.exists() && p.is_dir();
    if !exists || require_root(path).is_err() {
        return RepoSummary {
            repo_id: repo_id.to_string(),
            path: path.to_string(),
            exists,
            is_git_repo: false,
            current_branch: String::new(),
            detached_head: false,
            head_hash: String::new(),
            dirty_count: 0,
            staged_count: 0,
            unstaged_count: 0,
            untracked_count: 0,
            ahead: 0,
            behind: 0,
            remote_url: None,
            local_user_name: None,
            local_user_email: None,
            managed_ssh_key_path: None,
            effective_user_name: String::new(),
            effective_user_email: String::new(),
            last_commit_subject: String::new(),
            last_commit_time: 0,
        };
    }

    let (current_branch, detached_head) = get_current_branch_name(path);
    let head_hash = run_git(Some(path), &["rev-parse", "--short", "HEAD"])
        .ok()
        .filter(|r| r.success)
        .map(|r| r.stdout.trim().to_string())
        .unwrap_or_default();

    let mut staged_count = 0usize;
    let mut unstaged_count = 0usize;
    let mut untracked_count = 0usize;
    let entries = working_files(path).unwrap_or_default();
    let dirty_count = entries.len();
    for wf in entries {
        if wf.untracked {
            untracked_count += 1;
        }
        if wf.staged {
            staged_count += 1;
        }
        if wf.unstaged || wf.conflicted {
            unstaged_count += 1;
        }
    }

    let (ahead, behind) = run_git(
        Some(path),
        &["rev-list", "--left-right", "--count", "HEAD...@{upstream}"],
    )
    .ok()
    .filter(|r| r.success)
    .map(|r| parse_ahead_behind(&r.stdout))
    .unwrap_or((0, 0));

    let remote_url = run_git(Some(path), &["config", "--get", "remote.origin.url"])
        .ok()
        .filter(|r| r.success && !r.stdout.trim().is_empty())
        .map(|r| r.stdout.trim().to_string());

    let local_user_name = run_git(Some(path), &["config", "--local", "--get", "user.name"])
        .ok()
        .filter(|r| r.success && !r.stdout.trim().is_empty())
        .map(|r| r.stdout.trim().to_string());

    let local_user_email = run_git(Some(path), &["config", "--local", "--get", "user.email"])
        .ok()
        .filter(|r| r.success && !r.stdout.trim().is_empty())
        .map(|r| r.stdout.trim().to_string());

    let effective_user_name = run_git(Some(path), &["config", "--get", "user.name"])
        .ok()
        .filter(|r| r.success)
        .map(|r| r.stdout.trim().to_string())
        .unwrap_or_default();

    let effective_user_email = run_git(Some(path), &["config", "--get", "user.email"])
        .ok()
        .filter(|r| r.success)
        .map(|r| r.stdout.trim().to_string())
        .unwrap_or_default();

    let (last_commit_subject, last_commit_time) =
        run_git(Some(path), &["log", "-1", "--format=%s%x1f%ct"])
            .ok()
            .filter(|r| r.success)
            .and_then(|r| {
                let trimmed = r.stdout.trim();
                let mut parts = trimmed.splitn(2, '\x1f');
                let subj = parts.next()?.to_string();
                let ts = parts.next()?.parse::<i64>().unwrap_or(0);
                Some((subj, ts))
            })
            .unwrap_or_else(|| (String::new(), 0));

    RepoSummary {
        repo_id: repo_id.to_string(),
        path: path.to_string(),
        exists: true,
        is_git_repo: true,
        current_branch,
        detached_head,
        head_hash,
        dirty_count,
        staged_count,
        unstaged_count,
        untracked_count,
        ahead,
        behind,
        remote_url,
        local_user_name,
        local_user_email,
        managed_ssh_key_path: local_ssh_command(path)
            .ok()
            .flatten()
            .and_then(|cmd| managed_key(&cmd)),
        effective_user_name,
        effective_user_email,
        last_commit_subject,
        last_commit_time,
    }
}

fn parse_ahead_behind(stdout: &str) -> (u32, u32) {
    let mut parts = stdout.split_whitespace();
    let ahead = parts
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    let behind = parts
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(0);
    (ahead, behind)
}

pub fn get_branches_and_tags(repo_path: &str) -> Result<BranchesAndTags, String> {
    let (current_branch, detached) = get_current_branch_name(repo_path);

    let local_fmt = "%(refname:short)%00%(refname)%00%(HEAD)%00%(objectname:short)%00%(contents:subject)%00%(upstream:short)%00%(upstream:track)%00%(committerdate:unix)";
    let local_out = run_git(
        Some(repo_path),
        &[
            "for-each-ref",
            "--sort=-committerdate",
            &format!("--format={}", local_fmt),
            "refs/heads",
        ],
    )?;

    let mut local = Vec::new();
    if local_out.success {
        for line in local_out.stdout.lines() {
            if line.trim().is_empty() {
                continue;
            }
            let cols: Vec<&str> = line.split('\0').collect();
            if cols.len() < 8 {
                continue;
            }
            let (ahead, behind) = parse_track_counts(cols[6]);
            local.push(BranchInfo {
                name: cols[0].to_string(),
                full_name: cols[1].to_string(),
                is_remote: false,
                remote_name: None,
                is_current: cols[2].trim() == "*",
                commit_hash: cols[3].to_string(),
                commit_subject: cols[4].to_string(),
                upstream: if cols[5].is_empty() {
                    None
                } else {
                    Some(cols[5].to_string())
                },
                ahead,
                behind,
                last_commit_timestamp: cols[7].parse::<i64>().unwrap_or(0),
            });
        }
    }

    let remote_fmt = "%(refname:short)%00%(refname)%00%(objectname:short)%00%(contents:subject)%00%(committerdate:unix)";
    let remote_out = run_git(
        Some(repo_path),
        &[
            "for-each-ref",
            "--sort=-committerdate",
            &format!("--format={}", remote_fmt),
            "refs/remotes",
        ],
    )?;

    let mut remote = Vec::new();
    if remote_out.success {
        for line in remote_out.stdout.lines() {
            if line.trim().is_empty() {
                continue;
            }
            let cols: Vec<&str> = line.split('\0').collect();
            if cols.len() < 5 {
                continue;
            }
            let short = cols[0];
            if short.ends_with("/HEAD") || short == "origin" {
                continue;
            }
            let remote_name = short.split('/').next().map(|s| s.to_string());
            remote.push(BranchInfo {
                name: short.to_string(),
                full_name: cols[1].to_string(),
                is_remote: true,
                remote_name,
                is_current: false,
                commit_hash: cols[2].to_string(),
                commit_subject: cols[3].to_string(),
                upstream: None,
                ahead: 0,
                behind: 0,
                last_commit_timestamp: cols[4].parse::<i64>().unwrap_or(0),
            });
        }
    }

    let tag_fmt =
        "%(refname:short)%00%(objectname:short)%00%(contents:subject)%00%(creatordate:unix)";
    let tag_out = run_git(
        Some(repo_path),
        &[
            "for-each-ref",
            "--sort=-creatordate",
            &format!("--format={}", tag_fmt),
            "refs/tags",
        ],
    )?;

    let mut tags = Vec::new();
    if tag_out.success {
        for line in tag_out.stdout.lines() {
            if line.trim().is_empty() {
                continue;
            }
            let cols: Vec<&str> = line.split('\0').collect();
            if cols.len() < 4 {
                continue;
            }
            tags.push(TagInfo {
                name: cols[0].to_string(),
                commit_hash: cols[1].to_string(),
                message: cols[2].to_string(),
                timestamp: cols[3].parse::<i64>().unwrap_or(0),
            });
        }
    }

    Ok(BranchesAndTags {
        current_branch,
        detached,
        local,
        remote,
        tags,
    })
}

fn parse_track_counts(track: &str) -> (u32, u32) {
    let mut ahead = 0u32;
    let mut behind = 0u32;
    let inner = track.trim().trim_start_matches('[').trim_end_matches(']');
    for part in inner.split(',') {
        let p = part.trim();
        if let Some(rest) = p.strip_prefix("ahead ") {
            ahead = rest.trim().parse().unwrap_or(0);
        } else if let Some(rest) = p.strip_prefix("behind ") {
            behind = rest.trim().parse().unwrap_or(0);
        }
    }
    (ahead, behind)
}

fn parse_decorations(raw: &str) -> Vec<CommitRef> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return vec![];
    }
    let mut refs = Vec::new();
    for item in trimmed.split(", ") {
        let s = item.trim();
        if s.is_empty() {
            continue;
        }
        if let Some(target) = s.strip_prefix("HEAD -> ") {
            let name = target
                .strip_prefix("refs/heads/")
                .unwrap_or(target)
                .to_string();
            refs.push(CommitRef {
                name,
                kind: "local".to_string(),
                is_head: true,
            });
        } else if s == "HEAD" {
            refs.push(CommitRef {
                name: "HEAD".to_string(),
                kind: "head".to_string(),
                is_head: true,
            });
        } else if let Some(tag) = s.strip_prefix("tag: ") {
            let name = tag.strip_prefix("refs/tags/").unwrap_or(tag).to_string();
            refs.push(CommitRef {
                name,
                kind: "tag".to_string(),
                is_head: false,
            });
        } else if let Some(local) = s.strip_prefix("refs/heads/") {
            refs.push(CommitRef {
                name: local.to_string(),
                kind: "local".to_string(),
                is_head: false,
            });
        } else if let Some(remote) = s.strip_prefix("refs/remotes/") {
            if remote.ends_with("/HEAD") {
                continue;
            }
            refs.push(CommitRef {
                name: remote.to_string(),
                kind: "remote".to_string(),
                is_head: false,
            });
        } else if let Some(tag) = s.strip_prefix("refs/tags/") {
            refs.push(CommitRef {
                name: tag.to_string(),
                kind: "tag".to_string(),
                is_head: false,
            });
        }
    }
    refs
}

pub fn get_commit_log(
    repo_path: &str,
    branch: Option<String>,
    author: Option<String>,
    search: Option<String>,
    limit: usize,
    skip: usize,
) -> Result<CommitLogPage, String> {
    let fetch_count = limit.clamp(10, 500) + 1;
    let format =
        "--format=%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%cn%x1f%ce%x1f%ct%x1f%s%x1f%b%x1f%D%x1e";
    let mut args: Vec<String> = vec![
        "log".to_string(),
        "--topo-order".to_string(),
        "--decorate=full".to_string(),
        format.to_string(),
        format!("-n{}", fetch_count),
        format!("--skip={}", skip),
    ];

    match branch.as_deref() {
        None | Some("") | Some("__ALL__") => args.push("--all".to_string()),
        Some(b) => args.push(b.to_string()),
    }

    if let Some(a) = author.as_deref() {
        if !a.trim().is_empty() {
            args.push(format!("--author={}", a.trim()));
        }
    }

    if let Some(q) = search.as_deref() {
        let trimmed = q.trim();
        if !trimmed.is_empty() {
            // Check if query matches an exact commit hash
            let is_hex = trimmed.len() >= 4
                && trimmed.len() <= 40
                && trimmed.chars().all(|c| c.is_ascii_hexdigit());
            let mut matched_hash = false;
            if is_hex {
                if let Ok(r) = run_git(
                    Some(repo_path),
                    &["rev-parse", "--verify", &format!("{}^{{commit}}", trimmed)],
                ) {
                    if r.success {
                        matched_hash = true;
                        let exact_hash = r.stdout.trim().to_string();
                        args.retain(|a| a != "--all");
                        args.push("-n1".to_string());
                        args.push(exact_hash);
                    }
                }
            }
            if !matched_hash {
                args.push("--regexp-ignore-case".to_string());
                args.push(format!("--grep={}", trimmed));
            }
        }
    }

    let arg_refs: Vec<&str> = args.iter().map(|s| s.as_str()).collect();
    let res = run_git(Some(repo_path), &arg_refs)?;
    if !res.success {
        // Empty repo with no commits yet
        if res.stderr.contains("does not have any commits yet")
            || res.stderr.contains("your current branch")
            || res.stderr.contains("bad default revision")
        {
            return Ok(CommitLogPage {
                commits: vec![],
                has_more: false,
            });
        }
        return Err(res.stderr);
    }

    let mut commits = Vec::new();
    for record in res.stdout.split('\x1e') {
        let rec = record.trim_start_matches(['\n', '\r']);
        if rec.is_empty() {
            continue;
        }
        let cols: Vec<&str> = rec.split('\x1f').collect();
        if cols.len() < 12 {
            continue;
        }
        let parents: Vec<String> = cols[2]
            .split_whitespace()
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string())
            .collect();
        commits.push(CommitNode {
            hash: cols[0].to_string(),
            short_hash: cols[1].to_string(),
            parents,
            author_name: cols[3].to_string(),
            author_email: cols[4].to_string(),
            author_timestamp: cols[5].parse::<i64>().unwrap_or(0),
            committer_name: cols[6].to_string(),
            committer_email: cols[7].to_string(),
            committer_timestamp: cols[8].parse::<i64>().unwrap_or(0),
            subject: cols[9].to_string(),
            body: cols[10].trim().to_string(),
            refs: parse_decorations(cols[11]),
        });
    }

    let has_more = commits.len() > limit;
    if has_more {
        commits.truncate(limit);
    }

    Ok(CommitLogPage { commits, has_more })
}

pub fn get_commit_detail(repo_path: &str, hash: &str) -> Result<CommitDetail, String> {
    let fmt = "--format=%H%x1f%h%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%cn%x1f%ce%x1f%ct%x1f%s%x1f%b%x1f%D";
    let meta_out = run_git_stdout(
        repo_path,
        &["show", "--no-patch", "--decorate=full", fmt, hash],
    )?;
    let cols: Vec<&str> = meta_out
        .trim_end_matches(['\n', '\r'])
        .split('\x1f')
        .collect();
    if cols.len() < 12 {
        return Err("Unable to parse commit metadata".to_string());
    }

    let parents: Vec<String> = cols[2]
        .split_whitespace()
        .filter(|s| !s.is_empty())
        .map(|s| s.to_string())
        .collect();

    // Parse changed files with status
    let status_out = run_git_stdout(
        repo_path,
        &[
            "diff-tree",
            "--no-commit-id",
            "-r",
            "--root",
            "-m",
            "--first-parent",
            "-M",
            "-C",
            "--name-status",
            "-z",
            hash,
        ],
    )
    .unwrap_or_default();

    let numstat_out = run_git_stdout(
        repo_path,
        &[
            "diff-tree",
            "--no-commit-id",
            "-r",
            "--root",
            "-m",
            "--first-parent",
            "-M",
            "-C",
            "--numstat",
            "-z",
            hash,
        ],
    )
    .unwrap_or_default();

    let stats_map = parse_numstat_z(&numstat_out);
    let mut files = parse_name_status_z(&status_out, &stats_map);

    let mut total_additions = 0u32;
    let mut total_deletions = 0u32;
    for f in &files {
        total_additions = total_additions.saturating_add(f.additions);
        total_deletions = total_deletions.saturating_add(f.deletions);
    }
    files.sort_by(|a, b| a.path.cmp(&b.path));

    Ok(CommitDetail {
        hash: cols[0].to_string(),
        short_hash: cols[1].to_string(),
        parents,
        author_name: cols[3].to_string(),
        author_email: cols[4].to_string(),
        author_timestamp: cols[5].parse::<i64>().unwrap_or(0),
        committer_name: cols[6].to_string(),
        committer_email: cols[7].to_string(),
        committer_timestamp: cols[8].parse::<i64>().unwrap_or(0),
        subject: cols[9].to_string(),
        body: cols[10].trim().to_string(),
        refs: parse_decorations(cols[11]),
        files,
        total_additions,
        total_deletions,
    })
}

fn parse_numstat_z(raw: &str) -> HashMap<String, (u32, u32, bool)> {
    let mut map = HashMap::new();
    let tokens: Vec<&str> = raw.split('\0').collect();
    let mut i = 0;
    while i < tokens.len() {
        let tok = tokens[i];
        if tok.is_empty() {
            i += 1;
            continue;
        }
        let parts: Vec<&str> = tok.splitn(3, '\t').collect();
        if parts.len() == 3 {
            let is_binary = parts[0] == "-" && parts[1] == "-";
            let add = parts[0].parse::<u32>().unwrap_or(0);
            let del = parts[1].parse::<u32>().unwrap_or(0);
            let path = if parts[2].is_empty() {
                // Rename entry: next two NUL-separated tokens are old_path and new_path
                i += 2;
                tokens.get(i).copied().unwrap_or("")
            } else {
                parts[2]
            };
            if !path.is_empty() {
                map.insert(path.to_string(), (add, del, is_binary));
            }
        }
        i += 1;
    }
    map
}

fn parse_name_status_z(raw: &str, stats: &HashMap<String, (u32, u32, bool)>) -> Vec<ChangedFile> {
    let mut files = Vec::new();
    let tokens: Vec<&str> = raw.split('\0').collect();
    let mut i = 0;
    while i < tokens.len() {
        let status_tok = tokens[i];
        if status_tok.is_empty() {
            i += 1;
            continue;
        }
        let code = status_tok.chars().next().unwrap_or('M').to_string();
        if code == "R" || code == "C" {
            let old_path = tokens.get(i + 1).copied().unwrap_or("").to_string();
            let new_path = tokens.get(i + 2).copied().unwrap_or("").to_string();
            let (add, del, is_bin) = stats.get(&new_path).copied().unwrap_or((0, 0, false));
            if !new_path.is_empty() {
                files.push(ChangedFile {
                    path: new_path,
                    old_path: Some(old_path),
                    status: code,
                    additions: add,
                    deletions: del,
                    is_binary: is_bin,
                });
            }
            i += 3;
        } else {
            let path = tokens.get(i + 1).copied().unwrap_or("").to_string();
            let (add, del, is_bin) = stats.get(&path).copied().unwrap_or((0, 0, false));
            if !path.is_empty() {
                files.push(ChangedFile {
                    path,
                    old_path: None,
                    status: code,
                    additions: add,
                    deletions: del,
                    is_binary: is_bin,
                });
            }
            i += 2;
        }
    }
    files
}

pub fn get_commit_file_diff(
    repo_path: &str,
    hash: &str,
    file_path: &str,
) -> Result<FileDiff, String> {
    let raw = run_git_stdout(
        repo_path,
        &[
            "show",
            "--first-parent",
            "-m",
            "--format=",
            "--patch",
            "--unified=3",
            hash,
            "--",
            file_path,
        ],
    )?;
    Ok(parse_unified_diff(file_path, &raw))
}

fn working_files(repo_path: &str) -> Result<Vec<WorkingFile>, String> {
    let out = run_git_stdout(
        repo_path,
        &[
            "--no-optional-locks",
            "status",
            "--porcelain=v1",
            "-z",
            "-uall",
        ],
    )?;
    Ok(parse_porcelain_z(&out))
}

pub fn get_working_tree_status(repo_path: &str) -> Result<WorkingTreeStatus, String> {
    let (branch, _) = get_current_branch_name(repo_path);
    let all = working_files(repo_path)?;

    let mut staged = Vec::new();
    let mut unstaged = Vec::new();
    let mut untracked = Vec::new();
    let mut conflicted = Vec::new();

    for f in all {
        if f.conflicted {
            conflicted.push(f);
        } else if f.untracked {
            untracked.push(f);
        } else {
            if f.staged {
                let mut sf = f.clone();
                sf.unstaged = false;
                staged.push(sf);
            }
            if f.unstaged {
                let mut uf = f;
                uf.staged = false;
                unstaged.push(uf);
            }
        }
    }

    let user_name = run_git(Some(repo_path), &["config", "--get", "user.name"])
        .ok()
        .filter(|r| r.success)
        .map(|r| r.stdout.trim().to_string())
        .unwrap_or_default();
    let user_email = run_git(Some(repo_path), &["config", "--get", "user.email"])
        .ok()
        .filter(|r| r.success)
        .map(|r| r.stdout.trim().to_string())
        .unwrap_or_default();

    Ok(WorkingTreeStatus {
        branch,
        staged,
        unstaged,
        untracked,
        conflicted,
        user_name,
        user_email,
    })
}

fn parse_porcelain_z(raw: &str) -> Vec<WorkingFile> {
    let mut result = Vec::new();
    let tokens: Vec<&str> = raw.split('\0').collect();
    let mut i = 0;
    while i < tokens.len() {
        let tok = tokens[i];
        if tok.len() < 4 {
            i += 1;
            continue;
        }
        let bytes = tok.as_bytes();
        let x = bytes[0] as char;
        let y = bytes[1] as char;
        let path = tok[3..].to_string();

        let mut old_path = None;
        if x == 'R' || x == 'C' || y == 'R' || y == 'C' {
            if let Some(prev) = tokens.get(i + 1) {
                if !prev.is_empty() {
                    old_path = Some(prev.to_string());
                }
            }
            i += 1;
        }

        let untracked = x == '?' && y == '?';
        let conflicted = matches!(
            (x, y),
            ('D', 'D')
                | ('A', 'U')
                | ('U', 'D')
                | ('U', 'A')
                | ('D', 'U')
                | ('A', 'A')
                | ('U', 'U')
        );
        let staged = !untracked && !conflicted && x != ' ' && x != '!';
        let unstaged = !untracked && !conflicted && y != ' ' && y != '!';

        let status = if untracked {
            "?".to_string()
        } else if conflicted {
            "U".to_string()
        } else if staged && !unstaged {
            x.to_string()
        } else if unstaged && !staged {
            y.to_string()
        } else {
            x.to_string()
        };

        result.push(WorkingFile {
            path,
            old_path,
            status,
            staged,
            unstaged,
            untracked,
            conflicted,
        });
        i += 1;
    }
    result
}

pub fn get_working_file_diff(
    repo_path: &str,
    file_path: &str,
    staged: bool,
) -> Result<FileDiff, String> {
    let args: Vec<&str> = if staged {
        vec!["diff", "--cached", "--unified=3", "--", file_path]
    } else {
        vec!["diff", "--unified=3", "--", file_path]
    };
    let raw = run_git_stdout(repo_path, &args)?;
    if !raw.trim().is_empty() {
        return Ok(parse_unified_diff(file_path, &raw));
    }

    // Fallback for untracked files: read file directly as added lines
    if !staged
        && working_files(repo_path)?
            .iter()
            .any(|f| f.untracked && f.path == file_path)
    {
        let full_path = checked_file(repo_path, file_path)?;
        if fs::symlink_metadata(&full_path).is_ok_and(|m| m.is_file() && !is_link(&m)) {
            let metadata = fs::metadata(&full_path).map_err(|e| e.to_string())?;
            if metadata.len() > 512 * 1024 {
                return Ok(FileDiff {
                    file_path: file_path.to_string(),
                    old_path: None,
                    is_binary: false,
                    is_truncated: true,
                    additions: 0,
                    deletions: 0,
                    hunks: vec![],
                    raw: "File too large to preview (>512KB)".to_string(),
                });
            }
            let bytes = fs::read(&full_path).map_err(|e| e.to_string())?;
            if bytes.iter().take(8000).any(|&b| b == 0) {
                return Ok(FileDiff {
                    file_path: file_path.to_string(),
                    old_path: None,
                    is_binary: true,
                    is_truncated: false,
                    additions: 0,
                    deletions: 0,
                    hunks: vec![],
                    raw: "Binary file".to_string(),
                });
            }
            let text = String::from_utf8_lossy(&bytes).to_string();
            let mut lines = Vec::new();
            for (idx, line) in text.lines().enumerate() {
                lines.push(DiffLine {
                    kind: "add".to_string(),
                    old_line: None,
                    new_line: Some((idx + 1) as u32),
                    content: line.to_string(),
                });
            }
            let count = lines.len() as u32;
            let hunk = DiffHunk {
                header: format!("@@ -0,0 +1,{} @@ (New untracked file)", count),
                old_start: 0,
                old_lines: 0,
                new_start: 1,
                new_lines: count,
                lines,
            };
            return Ok(FileDiff {
                file_path: file_path.to_string(),
                old_path: None,
                is_binary: false,
                is_truncated: false,
                additions: count,
                deletions: 0,
                hunks: vec![hunk],
                raw: text,
            });
        }
    }

    Ok(FileDiff {
        file_path: file_path.to_string(),
        old_path: None,
        is_binary: false,
        is_truncated: false,
        additions: 0,
        deletions: 0,
        hunks: vec![],
        raw: String::new(),
    })
}

fn parse_unified_diff(file_path: &str, raw: &str) -> FileDiff {
    let max_bytes = 600_000;
    let is_truncated = raw.len() > max_bytes;
    let slice = if is_truncated {
        let mut end = max_bytes;
        while end > 0 && !raw.is_char_boundary(end) {
            end -= 1;
        }
        &raw[..end]
    } else {
        raw
    };

    let mut is_binary = false;
    let mut old_path: Option<String> = None;
    let mut hunks: Vec<DiffHunk> = Vec::new();
    let mut current_hunk: Option<DiffHunk> = None;
    let mut old_cursor: u32 = 0;
    let mut new_cursor: u32 = 0;
    let mut additions: u32 = 0;
    let mut deletions: u32 = 0;

    for line in slice.lines() {
        if line.starts_with("Binary files ") || line == "GIT binary patch" {
            is_binary = true;
            continue;
        }
        if let Some(rest) = line.strip_prefix("rename from ") {
            old_path = Some(rest.to_string());
            continue;
        }
        if line.starts_with("@@ ") {
            if let Some(h) = current_hunk.take() {
                hunks.push(h);
            }
            let (os, ol, ns, nl) = parse_hunk_header(line);
            old_cursor = os;
            new_cursor = ns;
            current_hunk = Some(DiffHunk {
                header: line.to_string(),
                old_start: os,
                old_lines: ol,
                new_start: ns,
                new_lines: nl,
                lines: Vec::new(),
            });
            continue;
        }
        if let Some(ref mut hunk) = current_hunk {
            if let Some(content) = line.strip_prefix('+') {
                additions += 1;
                hunk.lines.push(DiffLine {
                    kind: "add".to_string(),
                    old_line: None,
                    new_line: Some(new_cursor),
                    content: content.to_string(),
                });
                new_cursor += 1;
            } else if let Some(content) = line.strip_prefix('-') {
                deletions += 1;
                hunk.lines.push(DiffLine {
                    kind: "del".to_string(),
                    old_line: Some(old_cursor),
                    new_line: None,
                    content: content.to_string(),
                });
                old_cursor += 1;
            } else if let Some(content) = line.strip_prefix(' ') {
                hunk.lines.push(DiffLine {
                    kind: "context".to_string(),
                    old_line: Some(old_cursor),
                    new_line: Some(new_cursor),
                    content: content.to_string(),
                });
                old_cursor += 1;
                new_cursor += 1;
            } else if line.starts_with('\\') {
                hunk.lines.push(DiffLine {
                    kind: "meta".to_string(),
                    old_line: None,
                    new_line: None,
                    content: line.to_string(),
                });
            }
        }
    }

    if let Some(h) = current_hunk {
        hunks.push(h);
    }

    FileDiff {
        file_path: file_path.to_string(),
        old_path,
        is_binary,
        is_truncated,
        additions,
        deletions,
        hunks,
        raw: slice.to_string(),
    }
}

fn parse_hunk_header(header: &str) -> (u32, u32, u32, u32) {
    // Format: @@ -old_start,old_lines +new_start,new_lines @@ optional context
    let mut old_start = 1;
    let mut old_lines = 1;
    let mut new_start = 1;
    let mut new_lines = 1;
    let parts: Vec<&str> = header.split_whitespace().collect();
    if parts.len() >= 3 {
        if let Some(old_part) = parts[1].strip_prefix('-') {
            let mut it = old_part.split(',');
            old_start = it.next().and_then(|s| s.parse().ok()).unwrap_or(1);
            old_lines = it.next().and_then(|s| s.parse().ok()).unwrap_or(1);
        }
        if let Some(new_part) = parts[2].strip_prefix('+') {
            let mut it = new_part.split(',');
            new_start = it.next().and_then(|s| s.parse().ok()).unwrap_or(1);
            new_lines = it.next().and_then(|s| s.parse().ok()).unwrap_or(1);
        }
    }
    (old_start, old_lines, new_start, new_lines)
}

fn local_ssh_command(path: &str) -> Result<Option<String>, String> {
    let result = run_git(
        Some(path),
        &["config", "--local", "--get", "core.sshCommand"],
    )?;
    if result.success {
        Ok(Some(
            result.stdout.trim_end_matches(['\n', '\r']).to_owned(),
        ))
    } else if result.stderr.is_empty() {
        Ok(None)
    } else {
        Err(result.stderr)
    }
}

fn ssh_command(key: &str) -> String {
    let quoted = key.replace('\'', "'\\''");
    format!("ssh -i '{}' -o IdentitiesOnly=yes", quoted)
}

fn managed_key(cmd: &str) -> Option<String> {
    let arg = cmd
        .strip_prefix("ssh -i ")?
        .strip_suffix(" -o IdentitiesOnly=yes")?;
    // Also recognize the double-quoted template written by older GitLite versions.
    if let Some(key) = arg.strip_prefix('"').and_then(|s| s.strip_suffix('"')) {
        return (!key.contains('"')).then(|| key.to_owned());
    }
    let key = arg
        .strip_prefix('\'')?
        .strip_suffix('\'')?
        .replace("'\\''", "'");
    (ssh_command(&key) == cmd).then_some(key)
}

pub fn apply_account_to_repo(
    repo_path: &str,
    name: &str,
    email: &str,
    ssh_key_path: Option<&str>,
) -> Result<GitCommandResult, String> {
    let current = local_ssh_command(repo_path)?;
    let managed = current.as_deref().and_then(managed_key);
    let key = ssh_key_path.map(str::trim).filter(|key| !key.is_empty());
    if key.is_some() && current.is_some() && managed.is_none() {
        return Err("仓库已设置自定义 core.sshCommand，请先确认 SSH 配置".into());
    }
    let r1 = run_git(Some(repo_path), &["config", "--local", "user.name", name])?;
    if !r1.success {
        return Ok(r1);
    }
    let r2 = run_git(Some(repo_path), &["config", "--local", "user.email", email])?;
    if !r2.success {
        return Ok(r2);
    }
    if let Some(key) = key {
        let cmd = ssh_command(&key.replace('\\', "/"));
        run_git_stdout(repo_path, &["config", "--local", "core.sshCommand", &cmd])?;
    } else if managed.is_some() {
        run_git_stdout(
            repo_path,
            &["config", "--local", "--unset", "core.sshCommand"],
        )?;
    }
    Ok(GitCommandResult {
        success: true,
        command: format!(
            "git config --local user.name \"{}\" & user.email \"{}\"",
            name, email
        ),
        stdout: format!("Applied {} <{}> to repository", name, email),
        stderr: String::new(),
    })
}

pub fn apply_account_global(name: &str, email: &str) -> Result<GitCommandResult, String> {
    let r1 = run_git(None, &["config", "--global", "user.name", name])?;
    if !r1.success {
        return Ok(r1);
    }
    let r2 = run_git(None, &["config", "--global", "user.email", email])?;
    if !r2.success {
        return Ok(r2);
    }
    Ok(GitCommandResult {
        success: true,
        command: format!(
            "git config --global user.name \"{}\" & user.email \"{}\"",
            name, email
        ),
        stdout: format!("Set global Git identity to {} <{}>", name, email),
        stderr: String::new(),
    })
}

pub fn stage_files(repo_path: &str, paths: &[String]) -> Result<GitCommandResult, String> {
    if paths.is_empty() {
        return run_git(Some(repo_path), &["add", "-A"]);
    }
    let mut args = vec!["add", "--"];
    for p in paths {
        args.push(p.as_str());
    }
    run_git(Some(repo_path), &args)
}

pub fn unstage_files(repo_path: &str, paths: &[String]) -> Result<GitCommandResult, String> {
    // Path-limited reset also works on an unborn branch and preserves merge state.
    if paths.is_empty() {
        return run_git(Some(repo_path), &["reset", "--", "."]);
    }
    let files = working_files(repo_path)?;
    let mut args = vec!["reset", "--"];
    for path in paths {
        args.push(path.as_str());
        if let Some(rename) = files
            .iter()
            .find(|f| f.staged && f.status == "R" && f.path == *path)
        {
            if let Some(old) = rename.old_path.as_deref() {
                args.push(old);
            }
        }
    }
    run_git(Some(repo_path), &args)
}

fn is_link(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // Includes directory junctions as well as symbolic links.
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
    }
    #[cfg(not(windows))]
    {
        meta.is_symlink()
    }
}

fn checked_file(repo_path: &str, file_path: &str) -> Result<PathBuf, String> {
    use std::path::Component;
    let mut full = PathBuf::from(repo_path);
    if file_path.is_empty() || file_path.ends_with('/') || file_path.contains('\u{fffd}') {
        return Err("请选择单个有效文件".into());
    }
    let mut components = Path::new(file_path).components().peekable();
    while let Some(part) = components.next() {
        let Component::Normal(name) = part else {
            return Err("文件路径必须位于工作树内".into());
        };
        full.push(name);
        if components.peek().is_some() {
            let meta = match fs::symlink_metadata(&full) {
                Ok(meta) => meta,
                // Restoring a deleted file may need to recreate its missing parents.
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => continue,
                Err(e) => return Err(e.to_string()),
            };
            if !meta.is_dir() || is_link(&meta) {
                return Err("拒绝通过链接目录访问文件".into());
            }
        }
    }
    Ok(full)
}

pub fn discard_file(
    repo_path: &str,
    file_path: &str,
    untracked: bool,
) -> Result<GitCommandResult, String> {
    // Never trust a cached UI classification, even when the path still exists.
    let file = working_files(repo_path)?
        .into_iter()
        .find(|f| f.path == file_path)
        .ok_or("文件状态已变化，请刷新后重试")?;
    if file.untracked != untracked || (!untracked && !file.unstaged) || file.conflicted {
        return Err("文件状态已变化或存在冲突，已取消回滚".into());
    }
    let full = checked_file(repo_path, file_path)?;
    if untracked {
        let meta = fs::symlink_metadata(&full).map_err(|e| e.to_string())?;
        if !meta.is_file() || is_link(&meta) {
            return Err("只能删除未跟踪的普通文件".into());
        }
        fs::remove_file(&full).map_err(|e| e.to_string())?;
        return Ok(GitCommandResult {
            success: true,
            command: format!("rm {}", file_path),
            stdout: format!("Removed untracked file {}", file_path),
            stderr: String::new(),
        });
    }
    if fs::symlink_metadata(full).is_ok_and(|m| m.is_dir() || is_link(&m)) {
        return Err("拒绝覆盖目录或链接".into());
    }
    run_git(Some(repo_path), &["restore", "--worktree", "--", file_path])
}

pub fn create_commit(
    repo_path: &str,
    message: &str,
    amend: bool,
) -> Result<GitCommandResult, String> {
    if message.trim().is_empty() {
        return Err("Commit message cannot be empty".to_string());
    }
    if amend {
        run_git(Some(repo_path), &["commit", "--amend", "-m", message])
    } else {
        run_git(Some(repo_path), &["commit", "-m", message])
    }
}

pub fn checkout_branch(
    repo_path: &str,
    branch_name: &str,
    is_remote: bool,
) -> Result<GitCommandResult, String> {
    if is_remote {
        let local_name = branch_name
            .split_once('/')
            .map(|(_, rest)| rest)
            .unwrap_or(branch_name);
        let local_ref = format!("refs/heads/{}", local_name);
        if run_git(
            Some(repo_path),
            &["show-ref", "--verify", "--quiet", &local_ref],
        )?
        .success
        {
            return run_git(Some(repo_path), &["switch", "--no-guess", "--", local_name]);
        }
        return run_git(
            Some(repo_path),
            &["switch", "-c", local_name, "--track", "--", branch_name],
        );
    }
    // checkout also accepts filenames and can discard edits for a stale branch name.
    run_git(
        Some(repo_path),
        &["switch", "--no-guess", "--", branch_name],
    )
}

pub fn create_branch(
    repo_path: &str,
    name: &str,
    start_point: Option<&str>,
    checkout: bool,
) -> Result<GitCommandResult, String> {
    let mut args = if checkout {
        vec!["checkout", "-b", name]
    } else {
        vec!["branch", name]
    };
    if let Some(sp) = start_point {
        if !sp.trim().is_empty() {
            args.push(sp.trim());
        }
    }
    run_git(Some(repo_path), &args)
}

pub fn delete_branch(repo_path: &str, name: &str, force: bool) -> Result<GitCommandResult, String> {
    let flag = if force { "-D" } else { "-d" };
    run_git(Some(repo_path), &["branch", flag, name])
}

pub fn merge_branch(repo_path: &str, name: &str) -> Result<GitCommandResult, String> {
    run_git(Some(repo_path), &["merge", name])
}

pub fn git_fetch(repo_path: &str) -> Result<GitCommandResult, String> {
    run_git(Some(repo_path), &["fetch", "--all", "--prune"])
}

pub fn git_pull(repo_path: &str) -> Result<GitCommandResult, String> {
    run_git(Some(repo_path), &["pull"])
}

pub fn git_push(repo_path: &str) -> Result<GitCommandResult, String> {
    let res = run_git(Some(repo_path), &["push"])?;
    if !res.success && res.stderr.contains("has no upstream branch") {
        let (branch, detached) = get_current_branch_name(repo_path);
        if !detached && !branch.is_empty() {
            return run_git(Some(repo_path), &["push", "-u", "origin", &branch]);
        }
    }
    Ok(res)
}
