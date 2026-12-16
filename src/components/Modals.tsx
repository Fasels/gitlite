import React, { useState, useEffect } from "react";
import { X, Check, FolderSearch, Loader2, GitBranch, UserPlus, Sparkles } from "lucide-react";
import type { Account, DetectedGitAccount, ScannedRepo } from "../types/git";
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
    if (!name.trim() || !email.trim()) return;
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
            邮箱 (git user.email) *
          </label>
          <input
            required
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
  existingEmails: Set<string>;
  loading: boolean;
  onClose: () => void;
  onImport: (items: DetectedGitAccount[]) => Promise<void>;
}

const DETECTED_PROVIDER_LABELS: Record<string, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  gitee: "Gitee",
  bitbucket: "Bitbucket",
  custom: "Git",
};

export const DetectAccountsModal: React.FC<DetectAccountsModalProps> = ({
  detected,
  existingEmails,
  loading,
  onClose,
  onImport,
}) => {
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setSelected({});
    setEdits({});
  }, [detected]);

  // The backend lists configured identities first. Reserve their emails even
  // when unchecked so a login cannot replace a configured commit identity.
  const seen = new Set<string>();
  const rows = detected.map((item, index) => {
    const value = edits[index] ?? item.email;
    const email = value.trim();
    const key = email.toLowerCase();
    let reason = "";
    if (!email) reason = "待补充邮箱";
    else if (!/^[^\s@]+@[^\s@]+$/.test(email)) reason = "邮箱格式不正确";
    else if (existingEmails.has(key)) reason = "已存在";
    else if (seen.has(key)) reason = "邮箱重复";
    else seen.add(key);
    const checked = !reason && (selected[index] ?? !item.loginHost);
    return { item, value, email, reason, checked };
  });
  const selectedItems = rows.filter((row) => row.checked)
    .map(({ item, email }) => ({ ...item, email }));

  return (
    <ModalShell title="自动检测本机 Git 账号" onClose={onClose} widthClass="w-[520px]">
      <div className="space-y-3 text-[12px]">
        <p className="text-[var(--jb-text-secondary)]">
          Git 配置中的提交身份优先。远程登录名仅供参考，请确认或补充提交邮箱后手动勾选。
        </p>

        {loading ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[var(--jb-text-muted)]">
            <Loader2 size={15} className="animate-spin" />
            <span>正在检测...</span>
          </div>
        ) : detected.length === 0 ? (
          <div className="py-8 text-center text-[var(--jb-text-muted)]">
            未找到可导入的邮箱。请关闭此窗口，选择「新建 Git 账号」手动填写提交身份。
          </div>
        ) : (
          <div className="max-h-[50vh] overflow-y-auto space-y-1.5">
            {rows.map(({ item, value, reason, checked }, index) => {
              const isLogin = !!item.loginHost;
              const groupStart = index === 0 || isLogin !== !!detected[index - 1].loginHost;
              const providerLabel = item.loginHost === "codeup.aliyun.com"
                ? "阿里云 Codeup"
                : DETECTED_PROVIDER_LABELS[(item.provider ?? "custom").toLowerCase()] ?? "Git";
              return (
                <React.Fragment key={index}>
                  {groupStart && (
                    <h3 className="font-medium pt-1 text-[var(--jb-text-secondary)]">
                      {isLogin ? "远程登录（可选）" : "Git 提交身份"}
                    </h3>
                  )}
                  <div className="p-2 rounded border border-[var(--jb-border)]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!!reason || importing}
                        checked={checked}
                        onChange={(e) => setSelected({ ...selected, [index]: e.target.checked })}
                        className="accent-[#3574F0]"
                      />
                      <span className="font-medium truncate">{item.name}</span>
                      <span className="text-[10px] px-1.5 rounded bg-[var(--jb-bg-badge)]">
                        {providerLabel}
                      </span>
                      {reason && (
                        <span className="ml-auto text-[11px] text-[var(--jb-text-secondary)]">
                          {reason}
                        </span>
                      )}
                    </label>
                    <div className="pl-5 mt-1 space-y-1">
                      {isLogin ? (
                        <input
                          type="email"
                          aria-label={`${item.name} 的提交邮箱`}
                          placeholder="填写提交邮箱后勾选"
                          disabled={importing}
                          value={value}
                          onChange={(e) => {
                            setEdits({ ...edits, [index]: e.target.value });
                            setSelected({ ...selected, [index]: false });
                          }}
                          className="w-full h-7 px-2 rounded border border-[var(--jb-border)] bg-[var(--jb-bg-input)]"
                        />
                      ) : (
                        <div className="font-mono-jb text-[11px] truncate">{item.email}</div>
                      )}
                      <div className="text-[10px] text-[var(--jb-text-muted)] truncate" title={item.source}>
                        {item.source}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}

        <div className="pt-2 flex justify-end gap-2 border-t border-[var(--jb-border)]">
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
