use super::*;

fn fixture() -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    let root = dir.path().to_str().unwrap();
    run_git_stdout(root, &["init", "--quiet"]).unwrap();
    run_git_stdout(root, &["config", "core.autocrlf", "false"]).unwrap();
    dir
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
fn parses_gh_hosts_and_windows_credentials() {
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

    let (host, provider, source, user) =
        parse_credential_target("git:https://github.com", "Fasels").unwrap();
    assert_eq!(host, "github.com");
    assert_eq!(provider, "github");
    assert!(source.contains("git:https://github.com"));
    assert_eq!(user, "Fasels");

    let (host2, provider2, _, user2) =
        parse_credential_target("LegacyGeneric:target=git:https://git.openserver.cn:8089", "dev@example.com").unwrap();
    assert_eq!(host2, "git.openserver.cn:8089");
    assert_eq!(provider2, "custom");
    assert_eq!(user2, "dev@example.com");

    assert!(parse_credential_target("gh:github.com:", "").is_none());
    assert!(parse_credential_target("git:https://github.com", "PersonalAccessToken").is_none());
    assert!(parse_credential_target("MicrosoftAccount:target=SSO", "a@b.com").is_none());
}
