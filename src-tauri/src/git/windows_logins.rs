use super::Login;
use windows::core::w;
use windows::Win32::Security::Credentials::{CredEnumerateW, CredFree, CRED_TYPE_GENERIC};

fn login_from_target(target: &str, username: &str) -> Option<Login> {
    let target = target.strip_prefix("LegacyGeneric:target=").unwrap_or(target);
    let (host, name, provider) = if let Some(value) = target.strip_prefix("git:") {
        let url = tauri::Url::parse(value).ok()?;
        if !matches!(url.scheme(), "http" | "https") || url.password().is_some() {
            return None;
        }
        let domain = url.host_str()?;
        let provider = match domain {
            "github.com" => "github",
            "gitee.com" => "gitee",
            "bitbucket.org" => "bitbucket",
            "gitlab.com" => "gitlab",
            _ => "custom",
        };
        let host = match url.port() {
            Some(port) => format!("{domain}:{port}"),
            None => domain.to_string(),
        };
        let name = if Login::usable_name(username) {
            username
        } else {
            url.username()
        };
        (host, name.to_string(), provider)
    } else {
        let value = target.strip_prefix("gh:")?;
        let (host, login) = value.split_once(':').unwrap_or((value, ""));
        if host.is_empty()
            || !host.bytes().all(|b| b.is_ascii_alphanumeric() || b".-".contains(&b))
        {
            return None;
        }
        let name = if login.is_empty() { username } else { login };
        (host.to_ascii_lowercase(), name.to_string(), "github")
    };

    // Never expose the raw credential target, which may include URL userinfo.
    Some(Login {
        host,
        name,
        provider,
        via_cli: false,
    })
}

pub(super) fn read() -> Vec<Login> {
    let mut logins = Vec::new();
    for filter in [w!("git:https://*"), w!("git:http://*"), w!("gh:*")] {
        let mut count = 0;
        let mut entries = std::ptr::null_mut();
        // SAFETY: Windows owns the returned array and its NUL-terminated strings
        // until CredFree. Copy only the Git target and login, never the secret.
        unsafe {
            if CredEnumerateW(filter, None, &mut count, &mut entries).is_err() || entries.is_null() {
                continue;
            }
            for &entry in std::slice::from_raw_parts(entries, count as usize) {
                let Some(entry) = entry.as_ref() else { continue };
                if entry.Type != CRED_TYPE_GENERIC || entry.TargetName.is_null() {
                    continue;
                }
                let Ok(target) = entry.TargetName.to_string() else { continue };
                let username = if entry.UserName.is_null() {
                    String::new()
                } else {
                    entry.UserName.to_string().unwrap_or_default()
                };
                if let Some(login) = login_from_target(&target, username.trim()) {
                    logins.push(login);
                }
            }
            CredFree(entries.cast());
        }
    }
    logins
}
