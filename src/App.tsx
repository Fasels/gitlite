import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  GitCommitHorizontal,
  FileDiff as FileDiffIcon,
  FolderGit2,
  ScanSearch,
} from "lucide-react";
import type {
  Account,
  BranchesAndTags,
  CommitDetail,
  CommitNode,
  ConsoleEntry,
  DetectedGitAccount,
  DirectoryScannedAccount,
  FileDiff,
  GitCommandResult,
  RepoEntry,
  RepoSummary,
  ScannedRepo,
  TagInfo,
  WorkingTreeStatus,
  WorkspaceStore,
} from "./types/git";
import { LOCAL_ACCOUNT } from "./types/git";
import { gitService, isTauriRuntime } from "./services/gitService";
import { ACCOUNT_COLORS } from "./utils/format";
import { TopToolbar } from "./components/TopToolbar";
import { AccountRepoSidebar } from "./components/AccountRepoSidebar";
import { GitLogView } from "./components/GitLogView";
import { LocalChangesView } from "./components/LocalChangesView";
import { StatusBarAndConsole } from "./components/StatusBarAndConsole";
import {
  AccountModal,
  CreateBranchModal,
  DetectAccountsModal,
  ImportAccountsFromDirModal,
  ScanReposModal,
} from "./components/Modals";

type MainTab = "log" | "changes";

export function App() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("gitlite_theme");
    return saved === "light" ? "light" : "dark";
  });
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [sidebarWidth, setSidebarWidth] = useState(265);
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MainTab>("log");

  // Workspace state
  const [store, setStore] = useState<WorkspaceStore>({ accounts: [], repos: [] });
  const [selectedAccountId, setSelectedAccountId] = useState<string>(LOCAL_ACCOUNT.id);
  const [selectedRepoId, setSelectedRepoId] = useState<string | null>(null);
  const [summaries, setSummaries] = useState<Record<string, RepoSummary>>({});

  // Active repo data
  const [branches, setBranches] = useState<BranchesAndTags | null>(null);
  const [commits, setCommits] = useState<CommitNode[]>([]);
  const [hasMoreCommits, setHasMoreCommits] = useState(false);
  const [loadingCommits, setLoadingCommits] = useState(false);

  // Filters
  const [branchFilter, setBranchFilter] = useState<string>("__ALL__");
  const [selectedTag, setSelectedTag] = useState<TagInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [authorFilter, setAuthorFilter] = useState<string>("");

  // Commit detail & diff
  const [selectedCommitHash, setSelectedCommitHash] = useState<string | null>(null);
  const [commitDetail, setCommitDetail] = useState<CommitDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [selectedCommitFile, setSelectedCommitFile] = useState<string | null>(null);
  const [commitFileDiff, setCommitFileDiff] = useState<FileDiff | null>(null);
  const [loadingCommitDiff, setLoadingCommitDiff] = useState(false);

  // Local changes
  const [workingStatus, setWorkingStatus] = useState<WorkingTreeStatus | null>(null);
  const [selectedWorkingFile, setSelectedWorkingFile] = useState<{
    path: string;
    staged: boolean;
  } | null>(null);
  const [workingDiff, setWorkingDiff] = useState<FileDiff | null>(null);
  const [loadingWorkingDiff, setLoadingWorkingDiff] = useState(false);

  // Console logs & toast
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; kind: "info" | "error" } | null>(null);

  // Modals
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [detectModalOpen, setDetectModalOpen] = useState(false);
  const [detectedAccounts, setDetectedAccounts] = useState<DetectedGitAccount[]>([]);
  const [loadingDetect, setLoadingDetect] = useState(false);
  const [importDirAccountsModalOpen, setImportDirAccountsModalOpen] = useState(false);
  const [scanModalOpen, setScanModalOpen] = useState(false);
  const [createBranchModal, setCreateBranchModal] = useState<{
    open: boolean;
    startPoint?: string;
  }>({ open: false });

  const isPreviewMode = !isTauriRuntime();

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    localStorage.setItem("gitlite_theme", theme);
  }, [theme]);

  const showToast = useCallback((text: string, kind: "info" | "error" = "info") => {
    setToast({ text, kind });
    window.setTimeout(() => {
      setToast((cur) => (cur?.text === text ? null : cur));
    }, 3200);
  }, []);

  const recordCommand = useCallback(
    (res: GitCommandResult) => {
      const output = [res.stdout.trim(), res.stderr.trim()].filter(Boolean).join("\n");
      setConsoleLogs((prev) => [
        {
          id: `${Date.now()}_${Math.random()}`,
          timestamp: Date.now(),
          command: res.command,
          success: res.success,
          output,
        },
        ...prev.slice(0, 99),
      ]);
      if (!res.success) {
        showToast(res.stderr.trim() || res.stdout.trim() || "Git 操作失败", "error");
      }
    },
    [showToast]
  );

  const activeAccount = useMemo(
    () => store.accounts.find((a) => a.id === selectedAccountId) ?? null,
    [store.accounts, selectedAccountId]
  );

  const activeRepo = useMemo(
    () => store.repos.find((r) => r.id === selectedRepoId && r.accountId === selectedAccountId) ?? null,
    [store.repos, selectedRepoId, selectedAccountId]
  );

  const activeSummary = activeRepo ? summaries[activeRepo.id] ?? null : null;

  const currentRepo = useRef<RepoEntry | null>(null);
  const repoRequest = useRef(0);
  const logRequest = useRef(0);
  const actionRunning = useRef(false);
  const [loadedRepoId, setLoadedRepoId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const repoReady = !!activeRepo && loadedRepoId === activeRepo.id;

  // Limit background Git processes and discard superseded summaries.
  const summaryRequests = useRef(new Map<string, symbol>());
  const refreshSummaries = useCallback(async (repos: RepoEntry[]) => {
    const token = Symbol();
    const pending = repos.filter((r) => r.id !== currentRepo.current?.id);
    for (const r of pending) summaryRequests.current.set(r.id, token);
    const worker = async () => {
      while (pending.length) {
        const { id, path } = pending.pop()!;
        if (summaryRequests.current.get(id) !== token) continue;
        try {
          const summary = await gitService.getRepoSummary(id, path);
          if (summaryRequests.current.get(id) === token) {
            setSummaries((prev) => ({ ...prev, [id]: summary }));
          }
        } catch {
          // Other repositories should still refresh if this path is unavailable.
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, pending.length) }, worker));
  }, []);

  // Load workspace store on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const ws = await gitService.getWorkspaceStore();
        if (cancelled) return;
        setStore(ws);
        const firstRepo = ws.repos.find((r) => r.accountId === LOCAL_ACCOUNT.id);
        setSelectedRepoId(firstRepo?.id ?? null);
        refreshSummaries(ws.repos.filter((r) => r.id !== firstRepo?.id));
      } catch (e) {
        showToast(`加载工作区失败: ${String(e)}`, "error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshSummaries, showToast]);

  // Status is independent of the log filter. A bad filter must not hide merge conflicts.
  const loadRepoData = useCallback(async (repo: RepoEntry) => {
    const request = ++repoRequest.current;
    summaryRequests.current.delete(repo.id);
    setLoadError("");
    try {
      const [summary, branchData, wt] = await Promise.all([
        gitService.getRepoSummary(repo.id, repo.path),
        gitService.getBranchesAndTags(repo.path),
        gitService.getWorkingTreeStatus(repo.path),
      ]);
      if (request !== repoRequest.current) return;
      if (!summary.isGitRepo) throw new Error("无效的仓库根目录，请重新添加仓库");
      setSummaries((prev) => ({ ...prev, [repo.id]: summary }));
      setBranches(branchData);
      setWorkingStatus(wt);
      const files = [...wt.staged, ...wt.unstaged, ...wt.untracked, ...wt.conflicted];
      setSelectedWorkingFile((cur) => {
        const next = files.find((f) => f.path === cur?.path && f.staged === cur.staged) ?? files[0];
        return next ? { path: next.path, staged: next.staged } : null;
      });
      setWorkingDiff(null);
      setLoadedRepoId(repo.id);
      setRevision((value) => value + 1);
    } catch (e) {
      if (request !== repoRequest.current) return;
      setLoadedRepoId(null);
      setBranches(null);
      setWorkingStatus(null);
      setLoadError("读取仓库失败：" + String(e));
    }
  }, []);

  // Invalidate the old session before any controls for the next repository can be used.
  useLayoutEffect(() => {
    currentRepo.current = activeRepo;
    setLoadedRepoId(null);
    setLoadError("");
    setBranches(null);
    setWorkingStatus(null);
    setSelectedWorkingFile(null);
    setWorkingDiff(null);
    setCommits([]);
    setHasMoreCommits(false);
    setSelectedCommitHash(null);
    setCommitDetail(null);
    setSelectedCommitFile(null);
    setCommitFileDiff(null);
    setBranchFilter("__ALL__");
    setSelectedTag(null);
    setSearchQuery("");
    setAuthorFilter("");
    setCreateBranchModal({ open: false });
    if (activeRepo) void loadRepoData(activeRepo);
    return () => {
      ++repoRequest.current;
      ++logRequest.current;
      currentRepo.current = null;
    };
  }, [activeRepo?.id, activeRepo?.path, loadRepoData]);

  // Log reloads and pagination share one generation so old pages cannot be appended.
  useEffect(() => {
    if (!activeRepo || !repoReady) return;
    const request = ++logRequest.current;
    setLoadingCommits(true);
    const timer = window.setTimeout(async () => {
      try {
        const page = await gitService.getCommitLog({
          repoPath: activeRepo.path,
          branch: branchFilter,
          search: searchQuery,
          author: authorFilter,
          limit: 150,
          skip: 0,
        });
        if (request !== logRequest.current) return;
        setCommits(page.commits);
        setHasMoreCommits(page.hasMore);
        setSelectedCommitHash((cur) =>
          cur && page.commits.some((c) => c.hash === cur)
            ? cur
            : page.commits[0]?.hash ?? null
        );
      } catch (e) {
        if (request !== logRequest.current) return;
        setCommits([]);
        setHasMoreCommits(false);
        setSelectedCommitHash(null);
        showToast("读取提交失败：" + String(e), "error");
      } finally {
        if (request === logRequest.current) setLoadingCommits(false);
      }
    }, searchQuery || authorFilter ? 180 : 0);
    return () => {
      window.clearTimeout(timer);
      ++logRequest.current;
    };
  }, [activeRepo, repoReady, revision, branchFilter, searchQuery, authorFilter, showToast]);

  // Load commit detail when selectedCommitHash changes
  useEffect(() => {
    if (!repoReady || !activeRepo || !selectedCommitHash) {
      setCommitDetail(null);
      setLoadingDetail(false);
      return;
    }
    let cancelled = false;
    setCommitDetail(null);
    setLoadingDetail(true);
    gitService
      .getCommitDetail(activeRepo.path, selectedCommitHash)
      .then((d) => {
        if (!cancelled) {
          setCommitDetail(d);
          setSelectedCommitFile((prev) =>
            prev && d.files.some((f) => f.path === prev) ? prev : null
          );
        }
      })
      .catch((e) => {
        if (!cancelled) showToast(`加载提交详情失败: ${String(e)}`, "error");
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeRepo, repoReady, revision, selectedCommitHash, showToast]);

  // Load commit file diff when selectedCommitFile changes
  useEffect(() => {
    if (!repoReady || !activeRepo || !selectedCommitHash || !selectedCommitFile) {
      setCommitFileDiff(null);
      setLoadingCommitDiff(false);
      return;
    }
    let cancelled = false;
    setCommitFileDiff(null);
    setLoadingCommitDiff(true);
    gitService
      .getCommitFileDiff(activeRepo.path, selectedCommitHash, selectedCommitFile)
      .then((diff) => {
        if (!cancelled) setCommitFileDiff(diff);
      })
      .catch((e) => {
        if (!cancelled) showToast(`加载文件差异失败: ${String(e)}`, "error");
      })
      .finally(() => {
        if (!cancelled) setLoadingCommitDiff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeRepo, repoReady, revision, selectedCommitHash, selectedCommitFile, showToast]);

  // Load working file diff when selectedWorkingFile changes
  useEffect(() => {
    if (!repoReady || !activeRepo || !selectedWorkingFile) {
      setWorkingDiff(null);
      setLoadingWorkingDiff(false);
      return;
    }
    let cancelled = false;
    setWorkingDiff(null);
    setLoadingWorkingDiff(true);
    gitService
      .getWorkingFileDiff(activeRepo.path, selectedWorkingFile.path, selectedWorkingFile.staged)
      .then((diff) => {
        if (!cancelled) setWorkingDiff(diff);
      })
      .catch(() => {
        if (!cancelled) setWorkingDiff(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingWorkingDiff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeRepo, repoReady, selectedWorkingFile]);

  const refresh = useCallback(async () => {
    if (actionRunning.current) return;
    actionRunning.current = true;
    setBusyAction("refresh");
    try {
      void refreshSummaries(store.repos);
      if (activeRepo) await loadRepoData(activeRepo);
    } finally {
      actionRunning.current = false;
      setBusyAction(null);
    }
  }, [activeRepo, loadRepoData, refreshSummaries, store.repos]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F5") {
        e.preventDefault();
        void refresh();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [refresh]);

  // Sync selected commit to the tag's commit when selectedTag or commits updates
  useEffect(() => {
    if (!selectedTag || commits.length === 0) return;
    const match = commits.find(
      (c) =>
        c.refs.some((r) => r.kind === "tag" && r.name === selectedTag.name) ||
        c.shortHash === selectedTag.commitHash ||
        c.hash.startsWith(selectedTag.commitHash)
    );
    if (match) {
      setSelectedCommitHash(match.hash);
    }
  }, [selectedTag, commits]);

  // Handlers
  const handleBranchFilterChange = (branch: string) => {
    setSelectedTag(null);
    setBranchFilter(branch);
  };

  const handleSelectTag = (tag: TagInfo | null) => {
    setSelectedTag(tag);
    if (tag) {
      if (branchFilter !== "__ALL__") {
        setBranchFilter("__ALL__");
      }
      const match = commits.find(
        (c) =>
          c.refs.some((r) => r.kind === "tag" && r.name === tag.name) ||
          c.shortHash === tag.commitHash ||
          c.hash.startsWith(tag.commitHash)
      );
      if (match) {
        setSelectedCommitHash(match.hash);
      }
    }
  };

  const handleSelectAccount = (accountId: string) => {
    setSelectedAccountId(accountId);
    const reposOfAcc = store.repos.filter((r) => r.accountId === accountId);
    if (!reposOfAcc.some((r) => r.id === selectedRepoId)) {
      setSelectedRepoId(reposOfAcc[0]?.id ?? null);
    }
  };

  const handleSaveAccount = async (account: Account) => {
    try {
      const next = await gitService.upsertAccount(account);
      setStore(next);
      const saved =
        (account.id ? next.accounts.find((a) => a.id === account.id) : undefined) ??
        next.accounts.find((a) => a.email === account.email && a.name === account.name) ??
        next.accounts[next.accounts.length - 1];
      if (saved && saved.id !== selectedAccountId) {
        setSelectedAccountId(saved.id);
        setSelectedRepoId(next.repos.find((r) => r.accountId === saved.id)?.id ?? null);
      }
      setAccountModalOpen(false);
      setEditingAccount(null);
      showToast(account.id ? "账号已更新" : `已添加账号 ${account.name}`);
    } catch (e) {
      showToast(`保存账号失败: ${String(e)}`, "error");
    }
  };

  const handleDeleteAccount = async (acc: Account) => {
    try {
      const next = await gitService.deleteAccount(acc.id);
      setStore(next);
      if (selectedAccountId === acc.id) {
        setSelectedAccountId(LOCAL_ACCOUNT.id);
        setSelectedRepoId(next.repos.find((r) => r.accountId === LOCAL_ACCOUNT.id)?.id ?? null);
      }
      showToast(`已删除账号 ${acc.name}`);
    } catch (e) {
      showToast(`删除账号失败: ${String(e)}`, "error");
    }
  };

  const handleApplyAccountGlobal = (acc: Account) =>
    runRepoAction("global-identity", () => gitService.applyAccountGlobal(acc.name, acc.email),
      "已设置全局 Git 身份 " + acc.name, null);

  const handleOpenDetectAccounts = async () => {
    setDetectedAccounts([]);
    setDetectModalOpen(true);
    setLoadingDetect(true);
    try {
      const list = await gitService.detectGitAccounts();
      setDetectedAccounts(list);
    } catch (e) {
      showToast(`检测失败: ${String(e)}`, "error");
      setDetectedAccounts([]);
    } finally {
      setLoadingDetect(false);
    }
  };

  const handleImportDetectedAccounts = async (items: DetectedGitAccount[]) => {
    let latest = store;
    for (let i = 0; i < items.length; i++) {
      const d = items[i];
      const provider =
        d.provider && d.provider !== "custom"
          ? d.provider
          : d.email.toLowerCase().includes("github")
          ? "github"
          : d.email.toLowerCase().includes("gitlab")
          ? "gitlab"
          : d.email.toLowerCase().includes("gitee")
          ? "gitee"
          : d.email.toLowerCase().includes("bitbucket")
          ? "bitbucket"
          : d.provider || "custom";
      latest = await gitService.upsertAccount({
        id: "",
        name: d.name,
        email: d.email,
        provider,
        color: ACCOUNT_COLORS[(latest.accounts.length + i) % ACCOUNT_COLORS.length],
        notes: `导入自 ${d.source}`,
        createdAt: Date.now(),
      });
    }
    setStore(latest);
    setDetectModalOpen(false);
    showToast(`成功导入 ${items.length} 个 Git 账号`);
  };

  const handleImportAccountsFromDir = async (
    items: DirectoryScannedAccount[],
    alsoImportRepos: boolean
  ) => {
    let latest = store;
    let firstCreatedAccountId: string | null = null;
    let firstAddedRepoId: string | null = null;
    const addedRepoIds = new Set<string>();
    const knownRepoIds = new Set(store.repos.map((repo) => repo.id));
    let failedRepos = 0;

    try {
      for (let i = 0; i < items.length; i++) {
        const d = items[i];
        const prevAccountIds = new Set(latest.accounts.map((a) => a.id));
        const provider =
          d.provider && d.provider !== "custom"
            ? d.provider
            : d.email.toLowerCase().includes("github")
            ? "github"
            : d.email.toLowerCase().includes("gitlab")
            ? "gitlab"
            : d.email.toLowerCase().includes("gitee")
            ? "gitee"
            : d.email.toLowerCase().includes("bitbucket")
            ? "bitbucket"
            : d.provider || "custom";
        latest = await gitService.upsertAccount({
          id: "",
          name: d.name,
          email: d.email,
          provider,
          color: ACCOUNT_COLORS[latest.accounts.length % ACCOUNT_COLORS.length],
          sshKeyPath: d.sshKeyPath ?? null,
          notes: d.configSource ? `导入自 ${d.configSource}` : "导入自目录扫描",
          createdAt: Date.now(),
        });

        const createdAccount =
          latest.accounts.find((a) => !prevAccountIds.has(a.id)) ??
          latest.accounts[latest.accounts.length - 1];
        if (!createdAccount) continue;
        if (!firstCreatedAccountId) firstCreatedAccountId = createdAccount.id;

        if (alsoImportRepos) {
          for (const repo of d.repos) {
            try {
              const [next, addedId] = await gitService.addRepo(
                createdAccount.id,
                repo.name,
                repo.path
              );
              latest = next;
              if (!knownRepoIds.has(addedId)) {
                addedRepoIds.add(addedId);
                if (createdAccount.id === firstCreatedAccountId && !firstAddedRepoId) {
                  firstAddedRepoId = addedId;
                }
              }
            } catch {
              failedRepos++;
            }
          }
        }
      }

      setStore(latest);
      if (firstCreatedAccountId) {
        setSelectedAccountId(firstCreatedAccountId);
        setSelectedRepoId(
          firstAddedRepoId ??
            latest.repos.find((r) => r.accountId === firstCreatedAccountId)?.id ??
            null
        );
      }
      if (addedRepoIds.size > 0) {
        void refreshSummaries(
          latest.repos.filter((r) => r.id !== firstAddedRepoId && addedRepoIds.has(r.id))
        );
      }
      setImportDirAccountsModalOpen(false);

      const parts = [`成功导入 ${items.length} 个 Git 账号`];
      if (alsoImportRepos && addedRepoIds.size > 0) {
        parts.push(`同时导入 ${addedRepoIds.size} 个仓库`);
      }
      if (failedRepos > 0) {
        parts.push(`${failedRepos} 个仓库导入失败`);
      }
      showToast(parts.join("，"), failedRepos > 0 ? "error" : "info");
    } catch (e) {
      if (latest !== store) setStore(latest);
      showToast(`导入账号失败: ${String(e)}`, "error");
    }
  };

  const handleAddRepo = async () => {
    const picked = await gitService.pickDirectory("选择本地 Git 仓库目录");
    if (!picked) return;
    const name = picked.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || "repository";
    try {
      const [next, addedId] = await gitService.addRepo(selectedAccountId, name, picked);
      setStore(next);
      setSelectedAccountId(selectedAccountId);
      setSelectedRepoId(addedId);
      const added = next.repos.find((r) => r.id === addedId);
      showToast("已打开仓库 " + (added?.path ?? name));
    } catch (e) {
      showToast(String(e), "error");
    }
  };

  const handleImportScannedRepos = async (repos: ScannedRepo[]) => {
    let latest = store;
    const knownIds = new Set(store.repos.map((repo) => repo.id));
    const added = new Set<string>();
    let failed = 0;
    for (const r of repos) {
      try {
        const [next, id] = await gitService.addRepo(selectedAccountId, r.name, r.path);
        latest = next;
        if (!knownIds.has(id)) added.add(id);
      } catch {
        failed++;
      }
    }
    setStore(latest);
    const first = !selectedRepoId ? added.values().next().value : undefined;
    if (first) setSelectedRepoId(first);
    void refreshSummaries(latest.repos.filter((r) => r.id !== first && added.has(r.id)));
    setScanModalOpen(false);
    const skipped = repos.length - added.size - failed;
    const report = [`已导入 ${added.size} 个仓库`];
    if (skipped) report.push(`${skipped} 个已存在`);
    if (failed) report.push(`${failed} 个失败`);
    showToast(report.join("，"), failed ? "error" : "info");
  };

  const handleRemoveRepo = async (repo: RepoEntry) => {
    const next = await gitService.removeRepo(repo.id);
    setStore(next);
    if (selectedRepoId === repo.id) {
      const fallback = next.repos.find((r) => r.accountId === selectedAccountId) ?? null;
      setSelectedRepoId(fallback?.id ?? null);
    }
    showToast(`已从列表移除 ${repo.name}`);
  };

  const handleMoveRepo = async (repo: RepoEntry, targetAccountId: string) => {
    try {
      const next = await gitService.moveRepoToAccount(repo.id, targetAccountId);
      setStore(next);
      if (selectedRepoId === repo.id) {
        const fallback = next.repos.find((r) => r.accountId === selectedAccountId);
        setSelectedRepoId(fallback?.id ?? null);
      }
      const group = next.accounts.find((a) => a.id === targetAccountId) ?? LOCAL_ACCOUNT;
      showToast(`已将 ${repo.name} 移动到「${group.name}」`);
    } catch (e) {
      showToast(`移动仓库失败：${String(e)}`, "error");
    }
  };

  const handleSyncRepoIdentity = (repo: RepoEntry, acc: Account) =>
    runRepoAction("sync-identity",
      () => gitService.applyAccountToRepo(repo.path, acc.name, acc.email, acc.sshKeyPath),
      "已为 " + repo.name + " 应用身份 " + acc.name, repo);

  // A lock also covers keyboard shortcuts, sidebar actions and Commit & Push.
  // A failed merge or pull may have changed the index and working tree.
  const runRepoAction = async (
    actionName: string,
    fn: () => Promise<GitCommandResult>,
    successMsg?: string,
    target: RepoEntry | null = activeRepo
  ): Promise<boolean> => {
    if (actionRunning.current) return false;
    if (target && target.id === currentRepo.current?.id && !repoReady) return false;
    if (target && target.id !== currentRepo.current?.id && actionName !== "sync-identity") return false;
    actionRunning.current = true;
    setBusyAction(actionName);
    try {
      const res = await fn();
      recordCommand(res);
      if (res.success && successMsg) showToast(successMsg);
      return res.success;
    } catch (e) {
      showToast(String(e), "error");
      return false;
    } finally {
      const current = currentRepo.current;
      if (current && (!target || current.path === target.path)) await loadRepoData(current);
      void refreshSummaries(target ? store.repos.filter((r) => r.path === target.path) : store.repos);
      actionRunning.current = false;
      setBusyAction(null);
    }
  };

  const handleLoadMoreCommits = async () => {
    if (!repoReady || !activeRepo || loadingCommits) return;
    const request = logRequest.current;
    setLoadingCommits(true);
    try {
      const page = await gitService.getCommitLog({
        repoPath: activeRepo.path,
        branch: branchFilter,
        search: searchQuery,
        author: authorFilter,
        limit: 150,
        skip: commits.length,
      });
      if (request !== logRequest.current) return;
      setCommits((prev) => [...prev, ...page.commits]);
      setHasMoreCommits(page.hasMore);
    } catch (e) {
      if (request === logRequest.current) showToast(String(e), "error");
    } finally {
      if (request === logRequest.current) setLoadingCommits(false);
    }
  };

  const startResizeSidebar = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initial = sidebarWidth;
    const onMove = (ev: MouseEvent) => {
      setSidebarWidth(Math.min(400, Math.max(200, initial + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const totalWorkingChanges =
    (workingStatus?.staged.length ?? 0) +
    (workingStatus?.unstaged.length ?? 0) +
    (workingStatus?.untracked.length ?? 0) +
    (workingStatus?.conflicted.length ?? 0);

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden"
      style={{ backgroundColor: "var(--jb-bg-root)", color: "var(--jb-text-primary)" }}
    >
      {/* Top JetBrains Toolbar */}
      <TopToolbar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        consoleOpen={consoleOpen}
        onToggleConsole={() => setConsoleOpen((v) => !v)}
        isPreviewMode={isPreviewMode}
        activeAccount={activeAccount}
        activeRepo={activeRepo}
        activeSummary={activeSummary}
        busyAction={busyAction}
        repoReady={repoReady}
        onRefresh={refresh}
        onFetch={() =>
          runRepoAction("fetch", () => gitService.gitFetch(activeRepo!.path), "Fetch 完成")
        }
        onPull={() =>
          runRepoAction("pull", () => gitService.gitPull(activeRepo!.path), "Pull 更新完成")
        }
        onPush={() =>
          runRepoAction("push", () => gitService.gitPush(activeRepo!.path), "Push 推送完成")
        }
        onOpenInExplorer={() => activeRepo && gitService.openInExplorer(activeRepo.path)}
      />

      {/* Middle Area: Left Account/Repo Sidebar + Main JetBrains Git Tool Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {sidebarOpen && (
          <>
            <div style={{ width: sidebarWidth }} className="shrink-0 h-full min-h-0">
              <AccountRepoSidebar
                key={selectedAccountId}
                accounts={store.accounts}
                repos={store.repos}
                summaries={summaries}
                selectedAccountId={selectedAccountId}
                selectedRepoId={selectedRepoId}
                onSelectAccount={handleSelectAccount}
                onSelectRepo={(id) => setSelectedRepoId(id)}
                onOpenAddAccount={() => {
                  setEditingAccount(null);
                  setAccountModalOpen(true);
                }}
                onOpenEditAccount={(acc) => {
                  setEditingAccount(acc);
                  setAccountModalOpen(true);
                }}
                onDeleteAccount={handleDeleteAccount}
                onApplyAccountGlobal={handleApplyAccountGlobal}
                onOpenDetectAccounts={handleOpenDetectAccounts}
                onOpenImportAccountsFromDir={() => setImportDirAccountsModalOpen(true)}
                onAddRepo={handleAddRepo}
                onOpenScanRepos={() => setScanModalOpen(true)}
                onRemoveRepo={handleRemoveRepo}
                onMoveRepo={handleMoveRepo}
                onSyncRepoIdentity={handleSyncRepoIdentity}
              />
            </div>
            <div className="jb-resizer-x" onMouseDown={startResizeSidebar} />
          </>
        )}

        {/* Main Workspace */}
        <main inert={!!busyAction} className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {!activeRepo ? (
            /* Empty Welcome Screen */
            <div
              className="flex-1 flex flex-col items-center justify-center p-8 text-center"
              style={{ backgroundColor: "var(--jb-bg-editor)" }}
            >
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl font-bold mb-4 shadow-lg"
                style={{
                  background: "linear-gradient(135deg, #3574F0 0%, #9876AA 100%)",
                }}
              >
                G
              </div>
              <h1 className="text-[18px] font-semibold text-[var(--jb-text-primary)]">
                欢迎使用 GitLite
              </h1>
              <p className="mt-1.5 max-w-md text-[12.5px] text-[var(--jb-text-secondary)]">
                {activeAccount
                  ? `为「${activeAccount.name}」添加 Git 仓库，查看提交记录和本地修改。`
                  : "直接打开本地 Git 仓库，无需添加账号或配置远端。也可以在左侧添加或导入其他 Git 账号。"}
              </p>
              <div className="mt-5 flex items-center gap-2.5">
                <button
                  onClick={handleAddRepo}
                  className="h-8 px-3.5 rounded text-white text-[12.5px] flex items-center gap-1.5 cursor-pointer"
                  style={{ backgroundColor: "var(--jb-accent)" }}
                >
                  <FolderGit2 size={14} />
                  <span>添加本地 Git 仓库</span>
                </button>
                <button
                  onClick={() => setScanModalOpen(true)}
                  className="h-8 px-3.5 rounded border text-[12.5px] flex items-center gap-1.5 hover:bg-[var(--jb-bg-hover)] cursor-pointer"
                  style={{ borderColor: "var(--jb-border)" }}
                >
                  <ScanSearch size={14} className="text-[#548AF7]" />
                  <span>扫描目录批量导入</span>
                </button>
              </div>
            </div>
          ) : !repoReady ? (
            <div className="flex-1 flex items-center justify-center gap-3 text-sm text-[var(--jb-text-secondary)]">
              <span>{loadError || "正在读取仓库…"}</span>
              {loadError && <button className="text-[var(--jb-accent)]" onClick={refresh}>重试</button>}
            </div>
          ) : (
            <>
              {/* JetBrains Git Tool Window Tab Strip */}
              <div
                className="h-8.5 px-2 flex items-center justify-between border-b shrink-0"
                style={{
                  backgroundColor: "var(--jb-bg-toolbar)",
                  borderColor: "var(--jb-border)",
                }}
              >
                <div className="flex items-center gap-1 h-full">
                  <button
                    onClick={() => setActiveTab("log")}
                    className={`h-full px-3 flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer ${
                      activeTab === "log"
                        ? "border-[#3574F0] text-[var(--jb-text-primary)] font-medium"
                        : "border-transparent text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)]"
                    }`}
                  >
                    <GitCommitHorizontal size={14} className="text-[#548AF7]" />
                    <span>Log</span>
                  </button>

                  <button
                    onClick={() => setActiveTab("changes")}
                    className={`h-full px-3 flex items-center gap-1.5 text-[12px] border-b-2 transition-colors cursor-pointer ${
                      activeTab === "changes"
                        ? "border-[#3574F0] text-[var(--jb-text-primary)] font-medium"
                        : "border-transparent text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)]"
                    }`}
                  >
                    <FileDiffIcon size={14} className="text-[#6AAB73]" />
                    <span>Local Changes</span>
                    {totalWorkingChanges > 0 && (
                      <span
                        className="px-1.5 py-0.2 rounded-full text-[10px] font-mono-jb font-semibold"
                        style={{
                          backgroundColor: "var(--jb-accent-soft)",
                          color: "var(--jb-accent)",
                        }}
                      >
                        {totalWorkingChanges}
                      </span>
                    )}
                  </button>
                </div>

                {activeSummary && !activeSummary.hasRemote && (
                  <span className="text-[11px] text-[var(--jb-text-muted)]">未配置远端</span>
                )}
                {activeSummary?.remoteUrl && (
                  <span
                    className="text-[11px] font-mono-jb text-[var(--jb-text-muted)] truncate max-w-[360px] hidden lg:inline"
                    title={activeSummary.remoteUrl}
                  >
                    {activeSummary.remoteUrl}
                  </span>
                )}
              </div>

              {/* Active Tool Tab Content */}
              {activeTab === "log" ? (
                <GitLogView
                  branches={branches}
                  commits={commits}
                  hasMore={hasMoreCommits}
                  loadingCommits={loadingCommits}
                  selectedBranchFilter={branchFilter}
                  selectedTag={selectedTag}
                  searchQuery={searchQuery}
                  authorFilter={authorFilter}
                  selectedCommitHash={selectedCommitHash}
                  commitDetail={commitDetail}
                  loadingDetail={loadingDetail}
                  selectedFilePath={selectedCommitFile}
                  fileDiff={commitFileDiff}
                  loadingDiff={loadingCommitDiff}
                  onBranchFilterChange={handleBranchFilterChange}
                  onSelectTag={handleSelectTag}
                  onSearchChange={setSearchQuery}
                  onAuthorFilterChange={setAuthorFilter}
                  onSelectCommit={(h) => setSelectedCommitHash(h)}
                  onSelectFile={(fp) => setSelectedCommitFile(fp)}
                  onCloseDiff={() => setSelectedCommitFile(null)}
                  onLoadMore={handleLoadMoreCommits}
                  onCheckoutBranch={(name, isRemote) =>
                    runRepoAction(
                      "checkout",
                      () => gitService.checkoutBranch(activeRepo.path, name, isRemote),
                      `已检出分支 ${name}`
                    )
                  }
                  onMergeBranch={(name) =>
                    runRepoAction(
                      "merge",
                      () => gitService.mergeBranch(activeRepo.path, name),
                      `已合并分支 ${name}`
                    )
                  }
                  onDeleteBranch={(name) => {
                    if (window.confirm(`确定删除本地分支 "${name}" 吗？`)) {
                      runRepoAction(
                        "delete-branch",
                        () => gitService.deleteBranch(activeRepo.path, name, false),
                        `已删除分支 ${name}`
                      );
                    }
                  }}
                  onCreateBranch={(startPoint) =>
                    setCreateBranchModal({ open: true, startPoint })
                  }
                />
              ) : (
                <LocalChangesView
                  key={activeRepo.id}
                  status={workingStatus}
                  activeAccount={activeAccount}
                  activeSummary={activeSummary}
                  branches={branches}
                  selectedFile={selectedWorkingFile}
                  diff={workingDiff}
                  loadingDiff={loadingWorkingDiff}
                  busyAction={busyAction}
                  onSelectFile={(path, staged) => setSelectedWorkingFile({ path, staged })}
                  onStageFiles={(paths) =>
                    runRepoAction("stage", () => gitService.stageFiles(activeRepo.path, paths))
                  }
                  onUnstageFiles={(paths) =>
                    runRepoAction("unstage", () => gitService.unstageFiles(activeRepo.path, paths))
                  }
                  onDiscardFile={(path, untracked) =>
                    runRepoAction(
                      "discard",
                      () => gitService.discardFile(activeRepo.path, path, untracked),
                      `已回滚 ${path}`
                    )
                  }
                  onCommit={async (message, amend, andPush) => {
                    let committed = false;
                    await runRepoAction("commit", async () => {
                      const result = await gitService.createCommit(activeRepo.path, message, amend);
                      committed = result.success;
                      if (!committed || !andPush) return result;
                      recordCommand(result);
                      setBusyAction("push");
                      return gitService.gitPush(activeRepo.path);
                    }, andPush ? "已提交并推送到远程仓库" : "提交成功");
                    return committed;
                  }}
                  onApplyAccountIdentity={() => {
                    if (activeAccount && activeRepo) {
                      handleSyncRepoIdentity(activeRepo, activeAccount);
                    }
                  }}
                  onCheckoutBranch={(name, isRemote) =>
                    runRepoAction(
                      "checkout",
                      () => gitService.checkoutBranch(activeRepo.path, name, isRemote),
                      `已切换到分支 ${name}`
                    )
                  }
                  onOpenNewBranch={() => setCreateBranchModal({ open: true })}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Bottom JetBrains Status Bar + Git Console */}
      <StatusBarAndConsole
        consoleOpen={consoleOpen}
        onToggleConsole={() => setConsoleOpen((v) => !v)}
        logs={consoleLogs}
        onClearLogs={() => setConsoleLogs([])}
        activeAccount={activeAccount}
        activeRepo={activeRepo}
        activeSummary={activeSummary}
        busyAction={busyAction}
      />

      {/* Toast Notification (JetBrains Balloon Style) */}
      {toast && (
        <div
          className="fixed bottom-9 right-4 z-50 px-3.5 py-2 rounded-md border shadow-xl text-[12px] flex items-center gap-2 max-w-md"
          style={{
            backgroundColor: "var(--jb-bg-panel)",
            borderColor: toast.kind === "error" ? "#F75464" : "var(--jb-border-focus)",
            color: toast.kind === "error" ? "#F75464" : "var(--jb-text-primary)",
          }}
        >
          <span className="truncate">{toast.text}</span>
        </div>
      )}

      {/* Modals */}
      {accountModalOpen && (
        <AccountModal
          initial={editingAccount}
          onClose={() => {
            setAccountModalOpen(false);
            setEditingAccount(null);
          }}
          onSave={handleSaveAccount}
        />
      )}

      {detectModalOpen && (
        <DetectAccountsModal
          detected={detectedAccounts}
          existingAccounts={store.accounts}
          loading={loadingDetect}
          onClose={() => setDetectModalOpen(false)}
          onImport={handleImportDetectedAccounts}
          onOpenImportFromDir={() => {
            setDetectModalOpen(false);
            setImportDirAccountsModalOpen(true);
          }}
        />
      )}

      {importDirAccountsModalOpen && (
        <ImportAccountsFromDirModal
          existingAccounts={store.accounts}
          onClose={() => setImportDirAccountsModalOpen(false)}
          onPickRoot={() => gitService.pickDirectory("选择要扫描 Git 账号的目录")}
          onScan={(dir) => gitService.scanGitAccountsInDir(dir, 3)}
          onImport={handleImportAccountsFromDir}
        />
      )}

      {scanModalOpen && (
        <ScanReposModal
          accountName={activeAccount?.name ?? LOCAL_ACCOUNT.name}
          onClose={() => setScanModalOpen(false)}
          onPickRoot={() => gitService.pickDirectory("选择要扫描的工作区根目录")}
          onScan={(dir) => gitService.scanGitRepos(dir, 3)}
          onImport={handleImportScannedRepos}
        />
      )}

      {createBranchModal.open && activeRepo && (
        <CreateBranchModal
          defaultStartPoint={createBranchModal.startPoint}
          onClose={() => setCreateBranchModal({ open: false })}
          onCreate={(name, startPoint, checkout) => {
            setCreateBranchModal({ open: false });
            runRepoAction(
              "create-branch",
              () => gitService.createBranch(activeRepo.path, name, startPoint, checkout),
              `已创建分支 ${name}`
            );
          }}
        />
      )}
    </div>
  );
}

export default App;
