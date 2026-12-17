use super::*;

fn fixture() -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().to_str().unwrap();
    run_git_stdout(root, &["init", "--quiet"]).unwrap();
    run_git_stdout(root, &["config", "core.autocrlf", "false"]).unwrap();
    dir
}

#[test]
fn local_repo_is_readable_with_or_without_a_named_remote() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let summary = get_repo_summary("local", root);
    assert!(summary.is_git_repo);
    assert!(!summary.has_remote);
    assert!(get_branches_and_tags(root).unwrap().remote.is_empty());
    assert!(get_commit_log(root, None, None, None, 10, 0).unwrap().commits.is_empty());

    run_git_stdout(root, &["remote", "add", "upstream", "../upstream.git"]).unwrap();
    assert!(get_repo_summary("local", root).has_remote);
}

#[test]
fn subdirectory_resolves_on_add_but_is_refused_as_saved_root() {
    let dir = fixture();
    let child = dir.path().join("src");
    fs::create_dir(&child).unwrap();
    let child = child.to_str().unwrap();
    let root = repo_root(child).unwrap();
    assert_eq!(
        fs::canonicalize(&root).unwrap(),
        dir.path().canonicalize().unwrap()
    );
    assert!(require_root(&root).is_ok());
    assert!(require_root(child).is_err());
}

#[test]
fn discard_never_removes_an_ignored_file_or_directory() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let folder = dir.path().join("nested");
    fs::create_dir(&folder).unwrap();
    fs::write(dir.path().join(".gitignore"), "*.local\n").unwrap();
    fs::write(folder.join("secret.local"), "private").unwrap();
    fs::write(folder.join("new.txt"), "new").unwrap();
    let status = get_working_tree_status(root).unwrap();
    assert!(status.untracked.iter().any(|f| f.path == "nested/new.txt"));
    assert!(!status.untracked.iter().any(|f| f.path == "nested/"));
    for path in [
        "nested/",
        "nested",
        "nested/secret.local",
        "../new.txt",
        ".git/config",
        "",
    ] {
        assert!(discard_file(root, path, true).is_err());
    }
    assert!(discard_file(root, "nested/new.txt", true).unwrap().success);
    assert!(folder.join("secret.local").is_file());
    assert!(!folder.join("new.txt").exists());
}

#[test]
fn discard_rechecks_stale_status() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let file = dir.path().join("notes.txt");
    fs::write(&file, "staged").unwrap();
    assert!(stage_files(root, &["notes.txt".into()]).unwrap().success);
    fs::write(&file, "edited").unwrap();
    assert!(discard_file(root, "notes.txt", true).is_err());
    assert_eq!(fs::read_to_string(file).unwrap(), "edited");
}

#[test]
fn file_operations_use_literal_names_even_before_the_first_commit() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let names = ["[ab].txt", "a.txt", "b.txt"];
    for name in names {
        fs::write(dir.path().join(name), "original\n").unwrap();
    }
    let selected = ["[ab].txt".to_owned()];
    assert!(stage_files(root, &selected).unwrap().success);
    assert_eq!(get_working_tree_status(root).unwrap().staged.len(), 1);
    assert!(stage_files(root, &[]).unwrap().success);
    for name in names {
        fs::write(dir.path().join(name), "edited\n").unwrap();
    }
    let diff = get_working_file_diff(root, &selected[0], false).unwrap();
    assert_eq!(diff.additions, 1);
    assert!(discard_file(root, &selected[0], false).unwrap().success);
    assert_eq!(
        fs::read_to_string(dir.path().join(names[0])).unwrap(),
        "original\n"
    );
    for name in &names[1..] {
        assert_eq!(
            fs::read_to_string(dir.path().join(name)).unwrap(),
            "edited\n"
        );
    }
    assert!(unstage_files(root, &selected).unwrap().success);
    assert_eq!(get_working_tree_status(root).unwrap().staged.len(), 2);
}

#[test]
fn stale_branch_name_cannot_restore_a_same_named_file() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let file = dir.path().join("feature");
    fs::write(&file, "original").unwrap();
    run_git_stdout(root, &["add", "feature"]).unwrap();
    fs::write(&file, "local edits").unwrap();
    assert!(!checkout_branch(root, "feature", false).unwrap().success);
    assert!(
        !checkout_branch(root, "origin/feature", true)
            .unwrap()
            .success
    );
    assert_eq!(fs::read_to_string(file).unwrap(), "local edits");
}

#[test]
fn unstage_rename_resets_both_paths() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    fs::write(dir.path().join("before.txt"), "original").unwrap();
    run_git_stdout(root, &["add", "before.txt"]).unwrap();
    run_git_stdout(
        root,
        &[
            "-c",
            "user.name=Fixture",
            "-c",
            "user.email=fixture@example.invalid",
            "-c",
            "core.hooksPath=.git/no-hooks",
            "commit",
            "--no-gpg-sign",
            "-qm",
            "fixture",
        ],
    )
    .unwrap();
    run_git_stdout(root, &["config", "status.renames", "true"]).unwrap();
    run_git_stdout(root, &["mv", "before.txt", "after.txt"]).unwrap();
    assert!(unstage_files(root, &["after.txt".into()]).unwrap().success);
    let status = get_working_tree_status(root).unwrap();
    assert!(status.staged.is_empty());
    assert_eq!(status.untracked[0].path, "after.txt");
    assert_eq!(status.unstaged[0].path, "before.txt");
}

#[test]
fn sync_clears_managed_keys_and_preserves_custom_commands() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    let apply = |key| apply_account_to_repo(root, "Test", "test@example.invalid", key);
    let key = "C:/users/a b/it's-a-key";
    assert!(apply(Some(key)).unwrap().success);
    assert_eq!(
        managed_key(&local_ssh_command(root).unwrap().unwrap()).as_deref(),
        Some(key)
    );
    assert!(apply(None).unwrap().success);
    assert_eq!(local_ssh_command(root).unwrap(), None);
    run_git_stdout(
        root,
        &[
            "config",
            "core.sshCommand",
            "ssh -i \"old\" -o IdentitiesOnly=yes",
        ],
    )
    .unwrap();
    assert!(apply(None).unwrap().success);
    assert_eq!(local_ssh_command(root).unwrap(), None);
    run_git_stdout(root, &["config", "core.sshCommand", "ssh -F custom"]).unwrap();
    assert!(apply(None).unwrap().success);
    assert!(apply(Some(key)).is_err());
    assert_eq!(
        local_ssh_command(root).unwrap().as_deref(),
        Some("ssh -F custom")
    );
}

#[test]
fn apply_account_with_empty_email_preserves_existing_repo_email() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    run_git_stdout(root, &["config", "--local", "user.name", "OldName"]).unwrap();
    run_git_stdout(
        root,
        &["config", "--local", "user.email", "keep@example.invalid"],
    )
    .unwrap();
    assert!(apply_account_to_repo(root, "NewName", "   ", None)
        .unwrap()
        .success);
    let summary = get_repo_summary("local", root);
    assert_eq!(summary.local_user_name.as_deref(), Some("NewName"));
    assert_eq!(
        summary.local_user_email.as_deref(),
        Some("keep@example.invalid")
    );
}

#[test]
fn parses_gh_hosts() {
    let hosts = "\
github.com:
    git_protocol: https
    users:
        Fasels:
            oauth_token: ignored
        SecondUser:
    user: Fasels
enterprise.github.local:
    user: CorpDev
";
    let parsed = parse_gh_hosts_yml(hosts);
    assert_eq!(
        parsed,
        vec![
            ("github.com".to_string(), "Fasels".to_string()),
            ("github.com".to_string(), "SecondUser".to_string()),
            ("enterprise.github.local".to_string(), "CorpDev".to_string()),
        ]
    );
}

#[test]
fn infers_provider_from_remote_urls() {
    assert_eq!(
        infer_provider_from_remote_url("https://github.com/org/repo.git"),
        Some("github")
    );
    assert_eq!(
        infer_provider_from_remote_url("git@gitlab.corp-tech.io:team/service.git"),
        Some("gitlab")
    );
    assert_eq!(
        infer_provider_from_remote_url("ssh://git@gitee.com:22/user/demo.git"),
        Some("gitee")
    );
    assert_eq!(
        infer_provider_from_remote_url("git@bitbucket.org:team/app.git"),
        Some("bitbucket")
    );
    assert_eq!(
        infer_provider_from_remote_url("https://codeup.aliyun.com/org/repo.git"),
        None
    );
    assert_eq!(infer_provider_from_remote_url("C:\\local\\bare.git"), None);
}

#[test]
fn scans_git_accounts_across_directory_and_aggregates_repos() {
    let workspace = tempfile::tempdir().unwrap();
    let repo_a = workspace.path().join("alpha");
    let repo_b = workspace.path().join("team").join("beta");
    let repo_c = workspace.path().join("gamma");
    fs::create_dir_all(&repo_a).unwrap();
    fs::create_dir_all(&repo_b).unwrap();
    fs::create_dir_all(&repo_c).unwrap();

    for repo in [&repo_a, &repo_b, &repo_c] {
        let p = repo.to_str().unwrap();
        run_git_stdout(p, &["init", "--quiet"]).unwrap();
    }

    let a = repo_a.to_str().unwrap();
    run_git_stdout(a, &["config", "--local", "user.name", "Alice Work"]).unwrap();
    run_git_stdout(a, &["config", "--local", "user.email", "alice@corp.example"]).unwrap();
    run_git_stdout(
        a,
        &["remote", "add", "origin", "git@gitlab.corp.example:team/alpha.git"],
    )
    .unwrap();
    apply_account_to_repo(a, "Alice Work", "alice@corp.example", Some("C:/keys/id_work")).unwrap();

    let b = repo_b.to_str().unwrap();
    run_git_stdout(b, &["config", "--local", "user.name", "Alice Work"]).unwrap();
    run_git_stdout(b, &["config", "--local", "user.email", "ALICE@corp.example"]).unwrap();
    // Custom non-managed sshCommand should not override the managed SSH key.
    run_git_stdout(b, &["config", "--local", "core.sshCommand", "ssh -F custom"]).unwrap();

    let c = repo_c.to_str().unwrap();
    run_git_stdout(c, &["config", "--local", "user.name", "Personal Dev"]).unwrap();
    run_git_stdout(c, &["config", "--local", "user.email", "dev@personal.example"]).unwrap();
    run_git_stdout(
        c,
        &["remote", "add", "origin", "https://github.com/dev/gamma.git"],
    )
    .unwrap();

    let result = scan_git_accounts_in_dir(workspace.path().to_str().unwrap(), 3).unwrap();
    assert_eq!(result.scanned_repo_count, 3);
    assert_eq!(result.accounts.len(), 2);

    // Account with more matched repos is listed first.
    let work = &result.accounts[0];
    assert_eq!(work.name, "Alice Work");
    assert_eq!(work.email, "alice@corp.example");
    assert_eq!(work.provider, "gitlab");
    assert_eq!(work.ssh_key_path.as_deref(), Some("C:/keys/id_work"));
    assert_eq!(work.repos.len(), 2);
    assert_eq!(work.repos[0].name, "alpha");
    assert_eq!(work.repos[1].name, "beta");

    let personal = &result.accounts[1];
    assert_eq!(personal.name, "Personal Dev");
    assert_eq!(personal.email, "dev@personal.example");
    assert_eq!(personal.provider, "github");
    assert_eq!(personal.ssh_key_path, None);
    assert_eq!(personal.repos.len(), 1);
    assert_eq!(personal.repos[0].name, "gamma");
}

#[test]
fn scans_git_accounts_from_repo_subdirectory_and_standalone_gitconfig() {
    let dir = fixture();
    let root = dir.path().to_str().unwrap();
    run_git_stdout(root, &["config", "--local", "user.name", "SubDir User"]).unwrap();
    run_git_stdout(
        root,
        &["config", "--local", "user.email", "subdir@gitee.com"],
    )
    .unwrap();
    let nested = dir.path().join("src").join("nested");
    fs::create_dir_all(&nested).unwrap();

    let sub_result = scan_git_accounts_in_dir(nested.to_str().unwrap(), 3).unwrap();
    assert_eq!(sub_result.scanned_repo_count, 1);
    assert_eq!(sub_result.accounts.len(), 1);
    assert_eq!(sub_result.accounts[0].name, "SubDir User");
    assert_eq!(sub_result.accounts[0].email, "subdir@gitee.com");
    assert_eq!(sub_result.accounts[0].provider, "gitee");

    let cfg_dir = tempfile::tempdir().unwrap();
    fs::write(
        cfg_dir.path().join(".gitconfig"),
        "[user]\n\tname = Config Only\n\temail = cfg@github.com\n",
    )
    .unwrap();
    let cfg_result = scan_git_accounts_in_dir(cfg_dir.path().to_str().unwrap(), 3).unwrap();
    assert_eq!(cfg_result.scanned_repo_count, 0);
    assert_eq!(cfg_result.accounts.len(), 1);
    assert_eq!(cfg_result.accounts[0].name, "Config Only");
    assert_eq!(cfg_result.accounts[0].email, "cfg@github.com");
    assert_eq!(cfg_result.accounts[0].provider, "github");

    let missing = cfg_dir.path().join("does-not-exist");
    assert!(scan_git_accounts_in_dir(missing.to_str().unwrap(), 3).is_err());
}
