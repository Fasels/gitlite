import React, { useState, useEffect } from "react";
import {
  X, Check, FolderSearch, Loader2, GitBranch, UserPlus, Sparkles,
  FileCog, Terminal, KeyRound, FolderGit2,
} from "lucide-react";
import type {
  Account,
  DetectedGitAccount,
  DirectoryAccountScanResult,
  DirectoryScannedAccount,
  ScannedRepo,
} from "../types/git";
import { ACCOUNT_COLORS } from "../utils/format";

interface ModalShellProps {
  title: string;
  onClose: () => void;
  widthClass?: string;
  children: React.ReactNode;
}

const ModalShell: React.FC<ModalShellProps> = ({
  title,
  onClose,
  widthClass = "w-[440px]",
  children,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`${widthClass} max-w-[92vw] rounded-lg border shadow-2xl overflow-hidden flex flex-col`}
        style={{
          backgroundColor: "var(--jb-bg-panel)",
          borderColor: "var(--jb-border)",
        }}
      >
        <div
          className="h-10 px-4 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: "var(--jb-border)" }}
        >
          <span className="font-semibold text-[13px] text-[var(--jb-text-primary)]">
            {title}
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
};

/* ---------------- Account Create / Edit Modal ---------------- */

interface AccountModalProps {
  initial?: Account | null;
  onClose: () => void;
  onSave: (account: Account) => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({ initial, onClose, onSave }) => {
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [provider, setProvider] = useState(initial?.provider ?? "github");
  const [color, setColor] = useState(initial?.color ?? ACCOUNT_COLORS[0]);
  const [sshKeyPath, setSshKeyPath] = useState(initial?.sshKeyPath ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      id: initial?.id ?? "",
      name: name.trim(),
      email: email.trim(),
      provider,
      color,
      sshKeyPath: sshKeyPath.trim() || null,
      notes: notes.trim() || null,
      createdAt: initial?.createdAt ?? Date.now(),
    });
  };

  return (
    <ModalShell title={initial ? "编辑 Git 账号" : "添加 Git 账号"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3 text-[12px]">
        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">
            用户名 (git user.name) *
          </label>
          <input
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：Fasels"
            className="w-full h-8 px-2.5 rounded border"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">
            邮箱 (git user.email，可选)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="例如：fasels@users.noreply.github.com"
            className="w-full h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block mb-1 text-[var(--jb-text-secondary)]">托管平台</label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full h-8 px-2 rounded border"
              style={{
                backgroundColor: "var(--jb-bg-input)",
                borderColor: "var(--jb-border)",
                color: "var(--jb-text-primary)",
              }}
            >
              <option value="github">GitHub</option>
              <option value="gitlab">GitLab</option>
              <option value="gitee">Gitee</option>
              <option value="bitbucket">Bitbucket</option>
              <option value="custom">Custom / Self-Hosted</option>
            </select>
          </div>

          <div>
            <label className="block mb-1 text-[var(--jb-text-secondary)]">标识颜色</label>
            <div className="flex items-center gap-1.5 h-8">
              {ACCOUNT_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setColor(c)}
                  className="w-5 h-5 rounded-full flex items-center justify-center cursor-pointer transition-transform hover:scale-110"
                  style={{
                    backgroundColor: c,
                    outline: color === c ? "2px solid var(--jb-text-primary)" : "none",
                    outlineOffset: 1,
                  }}
                >
                  {color === c && <Check size={11} className="text-white" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">
            SSH 私钥路径（可选，同步仓库身份时写入 core.sshCommand）
          </label>
          <input
            value={sshKeyPath}
            onChange={(e) => setSshKeyPath(e.target.value)}
            placeholder="例如：C:/Users/You/.ssh/id_ed25519_work"
            className="w-full h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">备注（可选）</label>
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="例如：个人开源 / 公司主账号"
            className="w-full h-8 px-2.5 rounded border"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <div className="pt-2 flex justify-end gap-2 border-t border-[var(--jb-border)]">
          <button
            type="button"
            onClick={onClose}
            className="h-7.5 px-3 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
            style={{ borderColor: "var(--jb-border)" }}
          >
            取消
          </button>
          <button
            type="submit"
            className="h-7.5 px-3.5 rounded text-white font-medium flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            <UserPlus size={13} />
            <span>{initial ? "保存修改" : "创建账号"}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};

/* ---------------- Auto-Detect Git Accounts Modal ---------------- */

interface DetectAccountsModalProps {
  detected: DetectedGitAccount[];
  existingAccounts: Account[];
  loading: boolean;
  onClose: () => void;
  onImport: (items: DetectedGitAccount[]) => Promise<void>;
  onOpenImportFromDir?: () => void;
}

const DETECTED_PROVIDER_LABELS: Record<string, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  gitee: "Gitee",
  bitbucket: "Bitbucket",
  custom: "Git",
};

const DETECTION_SOURCES = [
  { kind: "gitConfig", label: "Git 配置", icon: FileCog },
  { kind: "githubCli", label: "GitHub CLI", icon: Terminal },
  { kind: "windowsCredentials", label: "Windows 凭据管理器", icon: KeyRound },
] as const;

export const DetectAccountsModal: React.FC<DetectAccountsModalProps> = ({
  detected,
  existingAccounts,
  loading,
  onClose,
  onImport,
  onOpenImportFromDir,
}) => {
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setSelected({});
    setEdits({});
  }, [detected]);

  // The backend lists configured identities first. Reserve their emails even
  // when unchecked so a login cannot replace a configured commit identity.
  const existingEmails = new Set(
    existingAccounts
      .map((account) => account.email.trim().toLowerCase())
      .filter(Boolean)
  );
  const existingNoEmailNames = new Set(
    existingAccounts
      .filter((account) => !account.email.trim())
      .map((account) => account.name.trim().toLowerCase())
      .filter(Boolean)
  );
  const seenEmails = new Set<string>();
  const seenNoEmail = new Set<string>();
  const rows = detected.map((item) => {
    const id = JSON.stringify([item.sourceKind, item.loginHost, item.name, item.email]);
    const value = edits[id] ?? item.email;
    const email = value.trim();
    const key = email.toLowerCase();
    const nameKey = item.name.trim().toLowerCase();
    const noEmailKey = JSON.stringify([nameKey, (item.loginHost ?? "").toLowerCase()]);
    let reason = "";
    if (email) {
      if (!/^[^\s@]+@[^\s@]+$/.test(email)) reason = "邮箱格式不正确";
      else if (existingEmails.has(key)) reason = "已存在";
      else if (seenEmails.has(key)) reason = "邮箱重复";
      else seenEmails.add(key);
    } else {
      if (existingNoEmailNames.has(nameKey)) reason = "已存在";
      else if (seenNoEmail.has(noEmailKey)) reason = "账号重复";
      else seenNoEmail.add(noEmailKey);
    }
    const checked = !reason && (selected[id] ?? (item.sourceKind === "gitConfig"));
    return { item, id, value, email, reason, checked };
  });
  const selectedItems = rows.filter((row) => row.checked)
    .map(({ item, email }) => ({ ...item, email }));

  const renderRow = ({ item, id, value, reason, checked }: (typeof rows)[number]) => (
    <div key={id} className="px-3 py-2">
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          disabled={!!reason || importing}
          checked={checked}
          onChange={(e) => setSelected({ ...selected, [id]: e.target.checked })}
          className="accent-[#3574F0]"
        />
        <span className="font-medium truncate">{item.name}</span>
        {item.provider && item.provider !== "custom" && (
          <span className="text-[10px] px-1.5 rounded bg-[var(--jb-bg-badge)]">
            {DETECTED_PROVIDER_LABELS[item.provider] ?? item.provider}
          </span>
        )}
        {item.loginHost && (
          <span className="text-[11px] text-[var(--jb-text-secondary)] truncate" title={item.loginHost}>
            {item.loginHost === "codeup.aliyun.com" ? "阿里云 Codeup · " : ""}{item.loginHost}
          </span>
        )}
        {reason && (
          <span className="ml-auto shrink-0 text-[11px] text-[var(--jb-text-secondary)]">
            {reason}
          </span>
        )}
      </label>
      <div className="pl-5 mt-1 space-y-1">
        {item.loginHost ? (
          <input
            type="email"
            aria-label={`${item.name} 的提交邮箱`}
            placeholder="提交邮箱（可选，可导入后再补充）"
            disabled={importing}
            value={value}
            onChange={(e) => {
              setEdits({ ...edits, [id]: e.target.value });
            }}
            className="w-full h-7 px-2 rounded border border-[var(--jb-border)] bg-[var(--jb-bg-input)]"
          />
        ) : (
          <>
            <div className="font-mono-jb text-[11px] truncate">{item.email || "未设置提交邮箱"}</div>
            <div className="text-[11px] text-[var(--jb-text-secondary)] truncate" title={item.source}>
              {item.source}
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <ModalShell title="自动检测本机 Git 账号" onClose={onClose} widthClass="w-[540px]">
      <div className="space-y-3 text-[12px]">
        <p className="text-[var(--jb-text-secondary)]">
          按来源分组显示检测结果。Git 配置中的提交身份默认勾选，远程登录可直接勾选导入，也可先补填提交邮箱。
        </p>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[var(--jb-text-muted)]">
            <Loader2 size={15} className="animate-spin" />
            <span>正在检测...</span>
          </div>
        ) : detected.length === 0 ? (
          <div className="py-8 text-center text-[var(--jb-text-muted)]">
            未检测到账号。可在左侧 Git Accounts 栏点击「+」手动添加。
          </div>
        ) : (
          <div className="max-h-[min(60vh,calc(100vh-230px))] overflow-y-auto space-y-3">
            {DETECTION_SOURCES.map(({ kind, label, icon: Icon }) => {
              const group = rows.filter(({ item }) => item.sourceKind === kind);
              if (!group.length) return null;
              return (
                <section key={kind} aria-label={label}>
                  <h3 className="flex items-center gap-1.5 mb-1.5 font-semibold">
                    <Icon size={14} className="text-[var(--jb-diff-hunk-text)]" />
                    {label}
                    <span className="text-[11px] font-normal text-[var(--jb-text-secondary)]">
                      ({group.length})
                    </span>
                  </h3>
                  <div className="rounded border border-[var(--jb-border)] divide-y divide-[var(--jb-border)]">
                    {group.map(renderRow)}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        <div className="pt-2 flex items-center justify-between gap-2 border-t border-[var(--jb-border)]">
          {onOpenImportFromDir ? (
            <button
              type="button"
              disabled={importing}
              onClick={onOpenImportFromDir}
              className="h-7.5 px-2.5 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] hover:text-[var(--jb-text-primary)] flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              style={{ borderColor: "var(--jb-border)" }}
            >
              <FolderSearch size={13} className="text-[#548AF7]" />
              <span>从目录导入...</span>
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="h-7.5 px-3 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
              style={{ borderColor: "var(--jb-border)" }}
            >
              关闭
            </button>
            <button
              disabled={loading || importing || selectedItems.length === 0}
              onClick={async () => {
                setImporting(true);
                try {
                  await onImport(selectedItems);
                } finally {
                  setImporting(false);
                }
              }}
              className="h-7.5 px-3.5 rounded text-white font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
              style={{ backgroundColor: "var(--jb-accent)" }}
            >
              <Sparkles size={13} />
              <span>导入选中 ({selectedItems.length})</span>
            </button>
          </div>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Import Git Accounts From Directory Modal ---------------- */

interface ImportAccountsFromDirModalProps {
  existingAccounts: Account[];
  onClose: () => void;
  onPickRoot: () => Promise<string | null>;
  onScan: (rootDir: string) => Promise<DirectoryAccountScanResult>;
  onImport: (items: DirectoryScannedAccount[], alsoImportRepos: boolean) => Promise<void>;
}

export const ImportAccountsFromDirModal: React.FC<ImportAccountsFromDirModalProps> = ({
  existingAccounts,
  onClose,
  onPickRoot,
  onScan,
  onImport,
}) => {
  const [rootDir, setRootDir] = useState("");
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [scanResult, setScanResult] = useState<DirectoryAccountScanResult | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [alsoImportRepos, setAlsoImportRepos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runScan = async (dir: string) => {
    const trimmed = dir.trim();
    if (!trimmed) return;
    setScanning(true);
    setError(null);
    setSelected({});
    setEdits({});
    try {
      const result = await onScan(trimmed);
      setScanResult(result);
    } catch (e) {
      setError(String(e));
      setScanResult(null);
    } finally {
      setScanning(false);
    }
  };

  const handleBrowse = async () => {
    const picked = await onPickRoot();
    if (picked) {
      setRootDir(picked);
      await runScan(picked);
    }
  };

  const existingEmails = new Set(
    existingAccounts
      .map((account) => account.email.trim().toLowerCase())
      .filter(Boolean)
  );
  const existingNoEmailNames = new Set(
    existingAccounts
      .filter((account) => !account.email.trim())
      .map((account) => account.name.trim().toLowerCase())
      .filter(Boolean)
  );
  const seenEmails = new Set<string>();
  const seenNoEmail = new Set<string>();

  const rows = (scanResult?.accounts ?? []).map((item, idx) => {
    const id = JSON.stringify([idx, item.name, item.email, item.configSource]);
    const value = edits[id] ?? item.email;
    const email = value.trim();
    const key = email.toLowerCase();
    const nameKey = item.name.trim().toLowerCase();
    let reason = "";
    if (email) {
      if (!/^[^\s@]+@[^\s@]+$/.test(email)) reason = "邮箱格式不正确";
      else if (existingEmails.has(key)) reason = "已存在";
      else if (seenEmails.has(key)) reason = "邮箱重复";
      else seenEmails.add(key);
    } else {
      if (existingNoEmailNames.has(nameKey)) reason = "已存在";
      else if (seenNoEmail.has(nameKey)) reason = "账号重复";
      else seenNoEmail.add(nameKey);
    }
    const checked = !reason && (selected[id] ?? true);
    return { item, id, value, email, reason, checked };
  });

  const selectedItems = rows
    .filter((row) => row.checked)
    .map(({ item, email }) => ({ ...item, email }));
  const selectedRepoCount = selectedItems.reduce((sum, item) => sum + item.repos.length, 0);

  return (
    <ModalShell
      title="从目录导入 Git 账号"
      onClose={() => !importing && onClose()}
      widthClass="w-[560px]"
    >
      <div className="space-y-3 text-[12px]">
        <p className="text-[var(--jb-text-secondary)]">
          选择单个 Git 仓库或工作区父目录，自动读取目录内仓库及条件配置（includeIf / .gitconfig）中的 Git 账号身份。
        </p>

        <div className="flex gap-2">
          <input
            value={rootDir}
            disabled={scanning || importing}
            onChange={(e) => {
              setRootDir(e.target.value);
              setScanResult(null);
              setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && rootDir.trim() && !scanning && !importing) {
                e.preventDefault();
                void runScan(rootDir);
              }
            }}
            placeholder="输入或选择 Git 仓库或工作区目录，例如 D:/Work"
            className="flex-1 h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
          <button
            type="button"
            onClick={handleBrowse}
            disabled={scanning || importing}
            className="h-8 px-3 rounded border hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)] cursor-pointer shrink-0 disabled:opacity-45"
            style={{ borderColor: "var(--jb-border)" }}
          >
            浏览...
          </button>
          <button
            type="button"
            disabled={!rootDir.trim() || scanning || importing}
            onClick={() => runScan(rootDir)}
            className="h-8 px-3 rounded text-white flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            {scanning ? <Loader2 size={13} className="animate-spin" /> : <FolderSearch size={13} />}
            <span>扫描</span>
          </button>
        </div>

        {error && <div className="text-[#F75464] text-[11.5px]">{error}</div>}

        {scanning ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[var(--jb-text-muted)]">
            <Loader2 size={15} className="animate-spin" />
            <span>正在扫描目录中的 Git 账号配置...</span>
          </div>
        ) : scanResult ? (
          scanResult.accounts.length === 0 ? (
            <div className="py-8 text-center text-[var(--jb-text-muted)]">
              {scanResult.scannedRepoCount === 0
                ? "未在该目录中找到 Git 仓库或 .gitconfig 文件。"
                : `已扫描 ${scanResult.scannedRepoCount} 个 Git 仓库，未检测到 user.name 或 user.email 配置。`}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-[11px] text-[var(--jb-text-secondary)]">
                {scanResult.scannedRepoCount > 0
                  ? `已扫描 ${scanResult.scannedRepoCount} 个 Git 仓库，检测到 ${scanResult.accounts.length} 个账号`
                  : `检测到 ${scanResult.accounts.length} 个 Git 账号`}
              </div>
              <div className="max-h-[min(52vh,320px)] overflow-y-auto rounded border border-[var(--jb-border)] divide-y divide-[var(--jb-border)]">
                {rows.map(({ item, id, value, reason, checked }) => (
                  <div key={id} className="px-3 py-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!!reason || importing}
                        checked={checked}
                        onChange={(e) => setSelected({ ...selected, [id]: e.target.checked })}
                        className="accent-[#3574F0]"
                      />
                      <span className="font-medium truncate">{item.name}</span>
                      {item.provider && item.provider !== "custom" && (
                        <span className="text-[10px] px-1.5 rounded bg-[var(--jb-bg-badge)] shrink-0">
                          {DETECTED_PROVIDER_LABELS[item.provider] ?? item.provider}
                        </span>
                      )}
                      {reason && (
                        <span className="ml-auto shrink-0 text-[11px] text-[var(--jb-text-secondary)]">
                          {reason}
                        </span>
                      )}
                    </label>

                    <div className="pl-5 mt-1 space-y-1">
                      {!item.email ? (
                        <input
                          type="email"
                          aria-label={`${item.name} 的提交邮箱`}
                          placeholder="提交邮箱（可选，可导入后再补充）"
                          disabled={importing}
                          value={value}
                          onChange={(e) => setEdits({ ...edits, [id]: e.target.value })}
                          className="w-full h-7 px-2 rounded border border-[var(--jb-border)] bg-[var(--jb-bg-input)]"
                        />
                      ) : (
                        <div className="font-mono-jb text-[11px] truncate">{item.email}</div>
                      )}

                      {item.configSource && (
                        <div
                          className="text-[11px] text-[var(--jb-text-secondary)] truncate"
                          title={item.configSource}
                        >
                          配置来源：{item.configSource}
                        </div>
                      )}

                      {item.sshKeyPath && (
                        <div
                          className="text-[11px] font-mono-jb text-[var(--jb-text-secondary)] truncate"
                          title={item.sshKeyPath}
                        >
                          SSH 密钥：{item.sshKeyPath}
                        </div>
                      )}

                      {item.repos.length > 0 && (
                        <div
                          className="flex items-center gap-1 text-[11px] text-[var(--jb-text-muted)] truncate"
                          title={item.repos.map((r) => `${r.name} (${r.path})`).join("\n")}
                        >
                          <FolderGit2 size={11} className="shrink-0 text-[#548AF7]" />
                          <span className="truncate">
                            匹配仓库 ({item.repos.length})：
                            {item.repos.map((r) => r.name).join("、")}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        ) : null}

        {selectedRepoCount > 0 && (
          <label className="flex items-center gap-2 text-[11.5px] text-[var(--jb-text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={alsoImportRepos}
              disabled={importing}
              onChange={(e) => setAlsoImportRepos(e.target.checked)}
              className="accent-[#3574F0]"
            />
            <span>同时将匹配到的 {selectedRepoCount} 个仓库导入到对应账号分组</span>
          </label>
        )}

        <div className="pt-2 flex justify-end gap-2 border-t border-[var(--jb-border)]">
          <button
            onClick={onClose}
            disabled={importing}
            className="h-7.5 px-3 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer disabled:opacity-45"
            style={{ borderColor: "var(--jb-border)" }}
          >
            取消
          </button>
          <button
            disabled={scanning || importing || selectedItems.length === 0}
            onClick={async () => {
              setImporting(true);
              try {
                await onImport(selectedItems, alsoImportRepos);
              } finally {
                setImporting(false);
              }
            }}
            className="h-7.5 px-3.5 rounded text-white font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            <Sparkles size={13} />
            <span>{importing ? "正在导入…" : `导入选中 (${selectedItems.length})`}</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Scan Workspace Directory for Repos Modal ---------------- */

interface ScanReposModalProps {
  accountName: string;
  onClose: () => void;
  onPickRoot: () => Promise<string | null>;
  onScan: (rootDir: string) => Promise<ScannedRepo[]>;
  onImport: (repos: ScannedRepo[]) => Promise<void>;
}

export const ScanReposModal: React.FC<ScanReposModalProps> = ({
  accountName,
  onClose,
  onPickRoot,
  onScan,
  onImport,
}) => {
  const [rootDir, setRootDir] = useState("");
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ScannedRepo[]>([]);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);

  const runScan = async (dir: string) => {
    if (!dir.trim()) return;
    setScanning(true);
    setError(null);
    try {
      const found = await onScan(dir.trim());
      setResults(found);
      const map: Record<string, boolean> = {};
      for (const r of found) map[r.path] = true;
      setSelected(map);
    } catch (e) {
      setError(String(e));
      setResults([]);
    } finally {
      setScanning(false);
    }
  };

  const handleBrowse = async () => {
    const picked = await onPickRoot();
    if (picked) {
      setRootDir(picked);
      await runScan(picked);
    }
  };

  const chosen = results.filter((r) => selected[r.path]);

  return (
    <ModalShell
      title={`扫描目录批量导入仓库 → ${accountName}`}
      onClose={() => !importing && onClose()}
      widthClass="w-[540px]"
    >
      <div className="space-y-3 text-[12px]">
        <div className="flex gap-2">
          <input
            value={rootDir}
            disabled={scanning || importing}
            onChange={(e) => {
              setRootDir(e.target.value);
              setResults([]);
              setError(null);
            }}
            placeholder="输入或选择工作区父目录，例如 D:/Project"
            className="flex-1 h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
          <button
            type="button"
            onClick={handleBrowse}
            disabled={scanning || importing}
            className="h-8 px-3 rounded border hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)] cursor-pointer shrink-0"
            style={{ borderColor: "var(--jb-border)" }}
          >
            浏览...
          </button>
          <button
            type="button"
            disabled={!rootDir.trim() || scanning || importing}
            onClick={() => runScan(rootDir)}
            className="h-8 px-3 rounded text-white flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            {scanning ? <Loader2 size={13} className="animate-spin" /> : <FolderSearch size={13} />}
            <span>扫描</span>
          </button>
        </div>

        {error && <div className="text-[#F75464] text-[11.5px]">{error}</div>}

        <div className="max-h-64 overflow-y-auto space-y-1.5">
          {results.map((r) => (
            <label
              key={r.path}
              className="flex items-center gap-2.5 p-2 rounded border border-[var(--jb-border)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
            >
              <input
                type="checkbox"
                checked={!!selected[r.path]}
                disabled={scanning || importing}
                onChange={(e) =>
                  setSelected((prev) => ({ ...prev, [r.path]: e.target.checked }))
                }
                className="accent-[#3574F0]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--jb-text-primary)] truncate">
                    {r.name}
                  </span>
                  <span className="font-mono-jb text-[10.5px] text-[#548AF7] shrink-0">
                    {r.currentBranch}
                  </span>
                </div>
                <div className="font-mono-jb text-[10.5px] text-[var(--jb-text-muted)] truncate">
                  {r.path}
                </div>
                {r.userEmail && (
                  <div className="font-mono-jb text-[10px] text-[var(--jb-text-secondary)]">
                    git user.email: {r.userEmail}
                  </div>
                )}
              </div>
            </label>
          ))}
        </div>

        <div className="pt-2 flex justify-end gap-2 border-t border-[var(--jb-border)]">
          <button
            onClick={onClose}
            disabled={importing}
            className="h-7.5 px-3 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
            style={{ borderColor: "var(--jb-border)" }}
          >
            取消
          </button>
          <button
            disabled={!chosen.length || scanning || importing}
            onClick={async () => {
              setImporting(true);
              try {
                await onImport(chosen);
              } finally {
                setImporting(false);
              }
            }}
            className="h-7.5 px-3.5 rounded text-white font-medium cursor-pointer disabled:opacity-45"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            {importing ? "正在导入…" : `导入选中仓库 (${chosen.length})`}
          </button>
        </div>
      </div>
    </ModalShell>
  );
};

/* ---------------- Create Branch Modal ---------------- */

interface CreateBranchModalProps {
  defaultStartPoint?: string | null;
  onClose: () => void;
  onCreate: (name: string, startPoint: string | null, checkout: boolean) => void;
}

export const CreateBranchModal: React.FC<CreateBranchModalProps> = ({
  defaultStartPoint,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState("");
  const [startPoint, setStartPoint] = useState(defaultStartPoint ?? "");
  const [checkout, setCheckout] = useState(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name.trim(), startPoint.trim() || null, checkout);
  };

  return (
    <ModalShell title="新建分支 (New Branch)" onClose={onClose} widthClass="w-[400px]">
      <form onSubmit={handleSubmit} className="space-y-3 text-[12px]">
        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">分支名称 *</label>
          <input
            required
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="例如：feat/diff-search"
            className="w-full h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <div>
          <label className="block mb-1 text-[var(--jb-text-secondary)]">
            起点提交 / 分支（留空则基于当前 HEAD）
          </label>
          <input
            value={startPoint}
            onChange={(e) => setStartPoint(e.target.value)}
            placeholder="HEAD"
            className="w-full h-8 px-2.5 rounded border font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
        </div>

        <label className="flex items-center gap-2 cursor-pointer text-[var(--jb-text-primary)]">
          <input
            type="checkbox"
            checked={checkout}
            onChange={(e) => setCheckout(e.target.checked)}
            className="accent-[#3574F0]"
          />
          <span>创建后立即检出分支 (Checkout branch)</span>
        </label>

        <div className="pt-2 flex justify-end gap-2 border-t border-[var(--jb-border)]">
          <button
            type="button"
            onClick={onClose}
            className="h-7.5 px-3 rounded border text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
            style={{ borderColor: "var(--jb-border)" }}
          >
            取消
          </button>
          <button
            type="submit"
            className="h-7.5 px-3.5 rounded text-white font-medium flex items-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: "var(--jb-accent)" }}
          >
            <GitBranch size={13} />
            <span>创建</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
};
