import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  FolderGit2,
  FolderSearch,
  Pencil,
  Trash2,
  GitBranch,
  AlertTriangle,
  ScanSearch,
  Globe,
  Check,
  ArrowRightLeft,
  ShieldCheck,
} from "lucide-react";
import type { Account, RepoEntry, RepoSummary } from "../types/git";
import { getInitials, identityMismatch } from "../utils/format";

interface AccountRepoSidebarProps {
  accounts: Account[];
  repos: RepoEntry[];
  summaries: Record<string, RepoSummary>;
  selectedAccountId: string | null;
  selectedRepoId: string | null;
  onSelectAccount: (accountId: string) => void;
  onSelectRepo: (repoId: string) => void;
  onOpenAddAccount: () => void;
  onOpenEditAccount: (account: Account) => void;
  onDeleteAccount: (account: Account) => void;
  onApplyAccountGlobal: (account: Account) => void;
  onOpenDetectAccounts: () => void;
  onAddRepo: () => void;
  onOpenScanRepos: () => void;
  onRemoveRepo: (repo: RepoEntry) => void;
  onMoveRepo: (repo: RepoEntry, targetAccountId: string) => void;
  onSyncRepoIdentity: (repo: RepoEntry, account: Account) => void;
}

const PROVIDER_LABELS: Record<string, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  gitee: "Gitee",
  bitbucket: "Bitbucket",
  custom: "Git",
};

export const AccountRepoSidebar: React.FC<AccountRepoSidebarProps> = ({
  accounts,
  repos,
  summaries,
  selectedAccountId,
  selectedRepoId,
  onSelectAccount,
  onSelectRepo,
  onOpenAddAccount,
  onOpenEditAccount,
  onDeleteAccount,
  onApplyAccountGlobal,
  onOpenDetectAccounts,
  onAddRepo,
  onOpenScanRepos,
  onRemoveRepo,
  onMoveRepo,
  onSyncRepoIdentity,
}) => {
  const [repoSearch, setRepoSearch] = useState("");
  const [movingRepoId, setMovingRepoId] = useState<string | null>(null);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.id === selectedAccountId) ?? null,
    [accounts, selectedAccountId]
  );

  const accountRepos = useMemo(() => {
    const list = repos.filter((r) => r.accountId === selectedAccountId);
    const q = repoSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) => r.name.toLowerCase().includes(q) || r.path.toLowerCase().includes(q)
    );
  }, [repos, selectedAccountId, repoSearch]);

  const repoCountByAccount = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of repos) {
      counts[r.accountId] = (counts[r.accountId] ?? 0) + 1;
    }
    return counts;
  }, [repos]);

  return (
    <aside
      className="h-full flex flex-col min-h-0 select-none"
      style={{ backgroundColor: "var(--jb-bg-panel)" }}
    >
      {/* Section 1: Multi-Account List */}
      <div className="flex flex-col border-b border-[var(--jb-border)] max-h-[44%] min-h-[150px]">
        <div
          className="h-8 px-2.5 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: "var(--jb-border-subtle)" }}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-secondary)]">
            Git Accounts ({accounts.length})
          </span>
          <div className="flex items-center gap-0.5">
            <button
              onClick={onOpenDetectAccounts}
              title="从本机 Git 配置自动检测账号"
              className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[#548AF7] cursor-pointer"
            >
              <ScanSearch size={13} />
            </button>
            <button
              onClick={onOpenAddAccount}
              title="添加 Git 账号"
              className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
            >
              <Plus size={13} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {accounts.length === 0 ? (
            <div className="p-3 text-center space-y-2">
              <p className="text-[12px] text-[var(--jb-text-muted)]">暂未配置 Git 账号</p>
              <div className="flex justify-center gap-1.5">
                <button
                  onClick={onOpenDetectAccounts}
                  className="px-2 py-1 rounded text-[11px] border border-[var(--jb-border)] hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)] cursor-pointer"
                >
                  自动检测
                </button>
                <button
                  onClick={onOpenAddAccount}
                  className="px-2 py-1 rounded text-[11px] text-white cursor-pointer"
                  style={{ backgroundColor: "var(--jb-accent)" }}
                >
                  新建账号
                </button>
              </div>
            </div>
          ) : (
            accounts.map((acc) => {
              const isSelected = acc.id === selectedAccountId;
              const count = repoCountByAccount[acc.id] ?? 0;
              return (
                <div
                  key={acc.id}
                  onClick={() => onSelectAccount(acc.id)}
                  className={`group px-2 py-1.5 rounded-[5px] cursor-pointer transition-colors border ${
                    isSelected
                      ? "bg-[var(--jb-bg-selected)] border-[var(--jb-border-focus)]/50"
                      : "border-transparent hover:bg-[var(--jb-bg-hover)]"
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="w-6 h-6 rounded-[5px] flex items-center justify-center text-[10.5px] font-bold text-white shrink-0 shadow-xs"
                      style={{ backgroundColor: acc.color }}
                    >
                      {getInitials(acc.name)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[12.5px] font-medium text-[var(--jb-text-primary)] truncate">
                          {acc.name}
                        </span>
                        <span className="text-[9.5px] px-1 py-0.2 rounded bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] shrink-0">
                          {PROVIDER_LABELS[acc.provider] ?? acc.provider}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono-jb text-[var(--jb-text-muted)] truncate">
                        {acc.email}
                      </div>
                    </div>

                    {/* Repo Count or Hover Actions */}
                    <span className="text-[10.5px] font-mono-jb px-1.5 py-0.5 rounded bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] shrink-0 group-hover:hidden">
                      {count}
                    </span>

                    <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onApplyAccountGlobal(acc);
                        }}
                        title="设为全局 Git 默认身份 (git config --global)"
                        className="p-1 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#6AAB73] cursor-pointer"
                      >
                        <Globe size={12} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenEditAccount(acc);
                        }}
                        title="编辑账号"
                        className="p-1 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
                      >
                        <Pencil size={12} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (
                            window.confirm(
                              `确定删除账号 "${acc.name}" 及其关联的 ${count} 个仓库索引吗？（不会删除本地磁盘文件）`
                            )
                          ) {
                            onDeleteAccount(acc);
                          }
                        }}
                        title="删除账号"
                        className="p-1 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#F75464] cursor-pointer"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Section 2: Repositories Under Selected Account */}
      <div className="flex-1 flex flex-col min-h-0">
        <div
          className="h-8 px-2.5 flex items-center justify-between border-b shrink-0"
          style={{ borderColor: "var(--jb-border-subtle)" }}
        >
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-secondary)] truncate">
            Repositories ({accountRepos.length})
          </span>
          {selectedAccount && (
            <div className="flex items-center gap-0.5 shrink-0">
              <button
                onClick={onOpenScanRepos}
                title="扫描目录批量导入 Git 仓库"
                className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[#548AF7] cursor-pointer"
              >
                <FolderSearch size={13} />
              </button>
              <button
                onClick={onAddRepo}
                title="添加本地 Git 仓库到此账号"
                className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
              >
                <Plus size={13} />
              </button>
            </div>
          )}
        </div>

        {/* Repo Search */}
        {selectedAccount && (
          <div className="px-2 py-1.5 border-b border-[var(--jb-border-subtle)] shrink-0">
            <div className="relative">
              <Search
                size={12}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)]"
              />
              <input
                value={repoSearch}
                onChange={(e) => setRepoSearch(e.target.value)}
                placeholder={`搜索 ${selectedAccount.name} 的仓库...`}
                className="w-full h-6.5 pl-6 pr-2 rounded border text-[11.5px]"
                style={{
                  backgroundColor: "var(--jb-bg-input)",
                  borderColor: "var(--jb-border)",
                  color: "var(--jb-text-primary)",
                }}
              />
            </div>
          </div>
        )}

        {/* Repo List */}
        <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
          {!selectedAccount ? (
            <div className="p-4 text-center text-[12px] text-[var(--jb-text-muted)]">
              请先选择或创建一个 Git 账号
            </div>
          ) : accountRepos.length === 0 ? (
            <div className="p-4 text-center space-y-2">
              <FolderGit2 size={24} strokeWidth={1.4} className="mx-auto text-[var(--jb-text-muted)] opacity-50" />
              <p className="text-[12px] text-[var(--jb-text-muted)]">
                该账号下暂无仓库
              </p>
              <div className="flex justify-center gap-1.5">
                <button
                  onClick={onAddRepo}
                  className="px-2.5 py-1 rounded text-[11.5px] text-white cursor-pointer"
                  style={{ backgroundColor: "var(--jb-accent)" }}
                >
                  添加仓库
                </button>
                <button
                  onClick={onOpenScanRepos}
                  className="px-2.5 py-1 rounded text-[11.5px] border border-[var(--jb-border)] hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)] cursor-pointer"
                >
                  扫描目录
                </button>
              </div>
            </div>
          ) : (
            accountRepos.map((repo) => {
              const summary = summaries[repo.id];
              const isSelected = repo.id === selectedRepoId;
              const mismatch = identityMismatch(selectedAccount, summary);

              return (
                <div
                  key={repo.id}
                  onClick={() => onSelectRepo(repo.id)}
                  className={`group px-2 py-1.5 rounded-[5px] cursor-pointer transition-colors border ${
                    isSelected
                      ? "bg-[var(--jb-bg-selected)] border-[var(--jb-border-focus)]/50"
                      : "border-transparent hover:bg-[var(--jb-bg-hover)]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <FolderGit2
                        size={14}
                        className="shrink-0"
                        style={{
                          color: summary && !summary.isGitRepo ? "#F75464" : selectedAccount.color,
                        }}
                      />
                      <span className="text-[12.5px] font-medium text-[var(--jb-text-primary)] truncate">
                        {repo.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {summary && summary.dirtyCount > 0 && (
                        <span
                          className="text-[10px] font-mono-jb px-1.5 rounded-full font-semibold group-hover:hidden"
                          style={{
                            backgroundColor: "var(--jb-accent-soft)",
                            color: "var(--jb-accent)",
                          }}
                          title={`${summary.dirtyCount} 个本地变更`}
                        >
                          {summary.dirtyCount}
                        </span>
                      )}

                      <div className="hidden group-hover:flex items-center gap-0.5">
                        {accounts.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setMovingRepoId((cur) => (cur === repo.id ? null : repo.id));
                            }}
                            title="移动到其他账号"
                            className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
                          >
                            <ArrowRightLeft size={12} />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`从列表移除仓库 "${repo.name}"？（不会删除磁盘文件）`)) {
                              onRemoveRepo(repo);
                            }
                          }}
                          title="从列表移除"
                          className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#F75464] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Branch + Ahead/Behind + Identity Status */}
                  <div className="mt-1 flex items-center justify-between gap-1.5 text-[11px]">
                    <div className="flex items-center gap-1 min-w-0 text-[var(--jb-text-secondary)]">
                      <GitBranch size={11} className="text-[#548AF7] shrink-0" />
                      <span className="font-mono-jb truncate">
                        {summary?.isGitRepo
                          ? summary.currentBranch
                          : summary
                          ? "无效仓库路径"
                          : "读取中..."}
                      </span>
                      {summary && (summary.ahead > 0 || summary.behind > 0) && (
                        <span className="font-mono-jb text-[10px] shrink-0 ml-0.5">
                          {summary.ahead > 0 && (
                            <span className="text-[#6AAB73]">↑{summary.ahead}</span>
                          )}
                          {summary.behind > 0 && (
                            <span className="text-[#548AF7] ml-0.5">↓{summary.behind}</span>
                          )}
                        </span>
                      )}
                    </div>

                    {mismatch ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSyncRepoIdentity(repo, selectedAccount);
                        }}
                        title={`同步 ${selectedAccount.name} 的 Git 身份与 SSH 密钥`}
                        className="inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[10px] border shrink-0 cursor-pointer"
                        style={{
                          backgroundColor: "var(--jb-ref-head-bg)",
                          borderColor: "var(--jb-ref-head-border)",
                          color: "var(--jb-ref-head-text)",
                        }}
                      >
                        <AlertTriangle size={9} />
                        同步
                      </button>
                    ) : summary?.isGitRepo ? (
                      <span
                        title={`已匹配账号身份 ${summary.effectiveUserEmail}`}
                        className="text-[#6AAB73] opacity-75 shrink-0"
                      >
                        <ShieldCheck size={12} />
                      </span>
                    ) : null}
                  </div>

                  <div
                    className="mt-0.5 text-[10.5px] font-mono-jb text-[var(--jb-text-muted)] truncate"
                    title={repo.path}
                  >
                    {repo.path}
                  </div>

                  {/* Quick move account picker */}
                  {movingRepoId === repo.id && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1.5 pt-1.5 border-t border-[var(--jb-border)] space-y-1"
                    >
                      <div className="text-[10.5px] text-[var(--jb-text-muted)]">
                        移动仓库至账号：
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {accounts
                          .filter((a) => a.id !== repo.accountId)
                          .map((target) => (
                            <button
                              key={target.id}
                              onClick={() => {
                                onMoveRepo(repo, target.id);
                                setMovingRepoId(null);
                              }}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] border border-[var(--jb-border)] hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-primary)] cursor-pointer"
                            >
                              <span
                                className="w-2 h-2 rounded-full"
                                style={{ backgroundColor: target.color }}
                              />
                              <span>{target.name}</span>
                              <Check size={10} />
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </aside>
  );
};
