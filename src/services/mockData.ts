import type {
  Account,
  BranchesAndTags,
  CommitDetail,
  CommitLogPage,
  CommitNode,
  DetectedGitAccount,
  DirectoryAccountScanResult,
  FileDiff,
  GitCommandResult,
  RepoEntry,
  RepoSummary,
  ScannedRepo,
  WorkingTreeStatus,
  WorkspaceStore,
} from "../types/git";
import { LOCAL_ACCOUNT } from "../types/git";

const now = Math.floor(Date.now() / 1000);
const h = (hoursAgo: number) => now - hoursAgo * 3600;

interface MockRepoData {
  summary: RepoSummary;
  branches: BranchesAndTags;
  commits: CommitNode[];
  details: Record<string, CommitDetail>;
  diffs: Record<string, FileDiff>;
  working: WorkingTreeStatus;
  workingDiffs: Record<string, FileDiff>;
}

const initialStore: WorkspaceStore = {
  accounts: [
    {
      id: "acc_personal",
      name: "Fasels",
      email: "fasels@users.noreply.github.com",
      provider: "github",
      color: "#3574F0",
      sshKeyPath: "~/.ssh/id_ed25519_github",
      notes: "个人开源项目账号",
      createdAt: Date.now() - 86400000 * 30,
    },
    {
      id: "acc_work",
      name: "Fasels Lin (Work)",
      email: "fasels.lin@corp-tech.io",
      provider: "gitlab",
      color: "#9876AA",
      sshKeyPath: "~/.ssh/id_ed25519_work",
      notes: "公司内网 GitLab 账号",
      createdAt: Date.now() - 86400000 * 14,
    },
    {
      id: "acc_gitee",
      name: "Fasels CN",
      email: "fasels@gitee.com",
      provider: "gitee",
      color: "#E06C75",
      sshKeyPath: null,
      notes: "国内镜像仓库",
      createdAt: Date.now() - 86400000 * 5,
    },
  ],
  repos: [
    {
      id: "repo_gitlite",
      accountId: "acc_personal",
      name: "gitlite",
      path: "D:/Project/gitlite",
      addedAt: Date.now() - 86400000 * 3,
    },
    {
      id: "repo_rust_utils",
      accountId: "acc_personal",
      name: "rust-cli-kit",
      path: "D:/Project/rust-cli-kit",
      addedAt: Date.now() - 86400000 * 10,
    },
    {
      id: "repo_billing",
      accountId: "acc_work",
      name: "billing-engine",
      path: "D:/Work/billing-engine",
      addedAt: Date.now() - 86400000 * 7,
    },
    {
      id: "repo_design_sys",
      accountId: "acc_work",
      name: "atlas-ui-kit",
      path: "D:/Work/atlas-ui-kit",
      addedAt: Date.now() - 86400000 * 2,
    },
    {
      id: "repo_mirror",
      accountId: "acc_gitee",
      name: "docs-mirror-cn",
      path: "D:/Mirrors/docs-mirror-cn",
      addedAt: Date.now() - 86400000,
    },
  ],
};

function makeGitLiteCommits(): CommitNode[] {
  return [
    {
      hash: "9f4c2a1e8b7d6c5a4f3e2d1c0b9a8e7d6c5b4a31",
      shortHash: "9f4c2a1",
      parents: [
        "8a2e1f9c7b6d5a4e3c2b1a0f9e8d7c6b5a4f3e20",
        "7d1b4e8f9a0c2d3e4f5a6b7c8d9e0f1a2b3c4d52",
      ],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(1),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(1),
      subject: "Merge branch 'feat/commit-graph-svg' into main",
      body: "Integrates the JetBrains-style multi-lane SVG commit graph engine with smooth Bezier merge curves and ref pills.",
      refs: [
        { name: "main", kind: "local", isHead: true },
        { name: "origin/main", kind: "remote", isHead: false },
        { name: "v0.2.0", kind: "tag", isHead: false },
      ],
    },
    {
      hash: "7d1b4e8f9a0c2d3e4f5a6b7c8d9e0f1a2b3c4d52",
      shortHash: "7d1b4e8",
      parents: ["6c3a9d7e8f1b2c3d4e5f6a7b8c9d0e1f2a3b4c63"],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(3),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(3),
      subject: "feat(graph): render cubic Bezier rails and HEAD halo ring",
      body: "Improves lane compaction and visual alignment across 28px log rows.",
      refs: [
        { name: "feat/commit-graph-svg", kind: "local", isHead: false },
        { name: "origin/feat/commit-graph-svg", kind: "remote", isHead: false },
      ],
    },
    {
      hash: "8a2e1f9c7b6d5a4e3c2b1a0f9e8d7c6b5a4f3e20",
      shortHash: "8a2e1f9",
      parents: ["5b2f8c6d7e9a0b1c2d3e4f5a6b7c8d9e0f1a2b74"],
      authorName: "Elena Vance",
      authorEmail: "elena@devmail.org",
      authorTimestamp: h(5),
      committerName: "Elena Vance",
      committerEmail: "elena@devmail.org",
      committerTimestamp: h(5),
      subject: "fix(diff): preserve leading whitespace in side-by-side viewer",
      body: "",
      refs: [],
    },
    {
      hash: "6c3a9d7e8f1b2c3d4e5f6a7b8c9d0e1f2a3b4c63",
      shortHash: "6c3a9d7",
      parents: ["5b2f8c6d7e9a0b1c2d3e4f5a6b7c8d9e0f1a2b74"],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(9),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(9),
      subject: "feat(graph): implement topological lane allocator",
      body: "Handles octopus merges, orphan tips, and trailing lane reclamation.",
      refs: [],
    },
    {
      hash: "5b2f8c6d7e9a0b1c2d3e4f5a6b7c8d9e0f1a2b74",
      shortHash: "5b2f8c6",
      parents: [
        "4a1e7b5c6d8f9a0b1c2d3e4f5a6b7c8d9e0f1a85",
        "3f0d6a4b5c7e8f9a0b1c2d3e4f5a6b7c8d9e0f96",
      ],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(16),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(16),
      subject: "Merge pull request #12 from Fasels/feat/multi-account",
      body: "Adds multi-account Git identity sidebar and automatic ~/.gitconfig detection.",
      refs: [],
    },
    {
      hash: "3f0d6a4b5c7e8f9a0b1c2d3e4f5a6b7c8d9e0f96",
      shortHash: "3f0d6a4",
      parents: ["2e9c5f3a4b6d7e8f9a0b1c2d3e4f5a6b7c8d9e07"],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(20),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(20),
      subject: "feat(accounts): apply account user.name/email to local repo config",
      body: "Supports optional SSH key override via core.sshCommand.",
      refs: [{ name: "feat/multi-account", kind: "local", isHead: false }],
    },
    {
      hash: "4a1e7b5c6d8f9a0b1c2d3e4f5a6b7c8d9e0f1a85",
      shortHash: "4a1e7b5",
      parents: ["2e9c5f3a4b6d7e8f9a0b1c2d3e4f5a6b7c8d9e07"],
      authorName: "Marcus Chen",
      authorEmail: "marcus@devmail.org",
      authorTimestamp: h(26),
      committerName: "Marcus Chen",
      committerEmail: "marcus@devmail.org",
      committerTimestamp: h(26),
      subject: "perf(rust): avoid spawning visible cmd windows on Windows",
      body: "Applies CREATE_NO_WINDOW flag to all git child processes.",
      refs: [{ name: "fix/win-console", kind: "local", isHead: false }],
    },
    {
      hash: "2e9c5f3a4b6d7e8f9a0b1c2d3e4f5a6b7c8d9e07",
      shortHash: "2e9c5f3",
      parents: ["1d8b4e2f3a5c6d7e8f9a0b1c2d3e4f5a6b7c8d18"],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(42),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(42),
      subject: "feat(ui): JetBrains New UI dark & light theme tokens",
      body: "",
      refs: [{ name: "v0.1.0", kind: "tag", isHead: false }],
    },
    {
      hash: "1d8b4e2f3a5c6d7e8f9a0b1c2d3e4f5a6b7c8d18",
      shortHash: "1d8b4e2",
      parents: [],
      authorName: "Fasels",
      authorEmail: "fasels@users.noreply.github.com",
      authorTimestamp: h(72),
      committerName: "Fasels",
      committerEmail: "fasels@users.noreply.github.com",
      committerTimestamp: h(72),
      subject: "chore: initialize GitLite Tauri v2 workspace",
      body: "Sets up Vite + React + TypeScript + Tauri v2 Rust backend.",
      refs: [],
    },
  ];
}

function createSampleDiff(filePath: string): FileDiff {
  return {
    filePath,
    oldPath: null,
    isBinary: false,
    isTruncated: false,
    additions: 11,
    deletions: 4,
    hunks: [
      {
        header: "@@ -18,12 +18,19 @@ export function computeCommitGraph(commits: CommitNode[]) {",
        oldStart: 18,
        oldLines: 12,
        newStart: 18,
        newLines: 19,
        lines: [
          { kind: "context", oldLine: 18, newLine: 18, content: "  const active: (ActiveLane | null)[] = [];" },
          { kind: "context", oldLine: 19, newLine: 19, content: "  let colorCursor = 0;" },
          { kind: "del", oldLine: 20, newLine: null, content: "  const laneWidth = 14;" },
          { kind: "del", oldLine: 21, newLine: null, content: "  // Legacy straight-line renderer" },
          { kind: "add", oldLine: null, newLine: 20, content: "  let globalMaxLane = 0;" },
          { kind: "add", oldLine: null, newLine: 21, content: "  const nextColor = () => GRAPH_PALETTE[colorCursor++ % GRAPH_PALETTE.length];" },
          { kind: "add", oldLine: null, newLine: 22, content: "  // Smooth cubic Bezier curves matching IntelliJ IDEA Git Log" },
          { kind: "context", oldLine: 22, newLine: 23, content: "" },
          { kind: "context", oldLine: 23, newLine: 24, content: "  for (const commit of commits) {" },
          { kind: "del", oldLine: 24, newLine: null, content: "    const idx = active.findIndex((s) => s?.expectedHash === commit.hash);" },
          { kind: "del", oldLine: 25, newLine: null, content: "    const lane = idx === -1 ? active.length : idx;" },
          { kind: "add", oldLine: null, newLine: 25, content: "    const matchingIndices: number[] = [];" },
          { kind: "add", oldLine: null, newLine: 26, content: "    for (let i = 0; i < active.length; i++) {" },
          { kind: "add", oldLine: null, newLine: 27, content: "      if (active[i]?.expectedHash === commit.hash) matchingIndices.push(i);" },
          { kind: "add", oldLine: null, newLine: 28, content: "    }" },
          { kind: "add", oldLine: null, newLine: 29, content: "    const nodeLane = matchingIndices.length > 0 ? matchingIndices[0] : allocateFreeLane(active);" },
          { kind: "context", oldLine: 26, newLine: 30, content: "    const isHead = commit.refs.some((r) => r.isHead);" },
          { kind: "add", oldLine: null, newLine: 31, content: "    globalMaxLane = Math.max(globalMaxLane, nodeLane);" },
          { kind: "context", oldLine: 27, newLine: 32, content: "  }" },
        ],
      },
    ],
    raw: "",
  };
}

function buildMockRepo(
  repo: RepoEntry,
  account: Account | undefined,
  mismatchIdentity = false
): MockRepoData {
  const commits = makeGitLiteCommits();
  const userName = account?.name ?? "Local Developer";
  const userEmail = account?.email ?? "developer@example.com";
  if (repo.id !== "repo_gitlite") {
    commits[0] = {
      ...commits[0],
      subject: `feat(${repo.name}): upgrade core pipeline and telemetry`,
      authorName: userName,
      authorEmail: userEmail,
      refs: [
        { name: "main", kind: "local", isHead: true },
        { name: "origin/main", kind: "remote", isHead: false },
      ],
    };
  }

  const details: Record<string, CommitDetail> = {};
  for (const c of commits) {
    if (!account) c.refs = c.refs.filter((ref) => ref.kind !== "remote");
    details[c.hash] = {
      ...c,
      files: [
        {
          path: "src/utils/graphLayout.ts",
          oldPath: null,
          status: "M",
          additions: 48,
          deletions: 14,
          isBinary: false,
        },
        {
          path: "src/components/CommitGraphRow.tsx",
          oldPath: null,
          status: "A",
          additions: 112,
          deletions: 0,
          isBinary: false,
        },
        {
          path: "src-tauri/src/git.rs",
          oldPath: null,
          status: "M",
          additions: 27,
          deletions: 9,
          isBinary: false,
        },
        {
          path: "src/styles/legacy-log.css",
          oldPath: null,
          status: "D",
          additions: 0,
          deletions: 35,
          isBinary: false,
        },
      ],
      totalAdditions: 187,
      totalDeletions: 58,
    };
  }

  const effEmail = mismatchIdentity ? "other-dev@personal.dev" : userEmail;
  const effName = mismatchIdentity ? "Other Profile" : userName;

  return {
    summary: {
      repoId: repo.id,
      path: repo.path,
      exists: true,
      isGitRepo: true,
      currentBranch: "main",
      detachedHead: false,
      headHash: commits[0].shortHash,
      dirtyCount: repo.id === "repo_gitlite" ? 3 : repo.id === "repo_billing" ? 2 : 0,
      stagedCount: repo.id === "repo_gitlite" ? 1 : 0,
      unstagedCount: repo.id === "repo_gitlite" ? 1 : repo.id === "repo_billing" ? 2 : 0,
      untrackedCount: repo.id === "repo_gitlite" ? 1 : 0,
      ahead: repo.id === "repo_gitlite" ? 1 : 0,
      behind: repo.id === "repo_billing" ? 2 : 0,
      hasRemote: !!account,
      remoteUrl: account ? `https://${account.provider}.com/${account.name.toLowerCase().replace(/\s+/g, "")}/${repo.name}.git` : null,
      localUserName: effName,
      localUserEmail: effEmail,
      managedSshKeyPath: account?.sshKeyPath,
      effectiveUserName: effName,
      effectiveUserEmail: effEmail,
      lastCommitSubject: commits[0].subject,
      lastCommitTime: commits[0].authorTimestamp,
    },
    branches: {
      currentBranch: "main",
      detached: false,
      local: [
        {
          name: "main",
          fullName: "refs/heads/main",
          isRemote: false,
          remoteName: null,
          isCurrent: true,
          commitHash: "9f4c2a1",
          commitSubject: commits[0].subject,
          upstream: account ? "origin/main" : null,
          ahead: repo.id === "repo_gitlite" ? 1 : 0,
          behind: repo.id === "repo_billing" ? 2 : 0,
          lastCommitTimestamp: h(1),
        },
        {
          name: "feat/commit-graph-svg",
          fullName: "refs/heads/feat/commit-graph-svg",
          isRemote: false,
          remoteName: null,
          isCurrent: false,
          commitHash: "7d1b4e8",
          commitSubject: commits[1].subject,
          upstream: account ? "origin/feat/commit-graph-svg" : null,
          ahead: 0,
          behind: 0,
          lastCommitTimestamp: h(3),
        },
        {
          name: "feat/multi-account",
          fullName: "refs/heads/feat/multi-account",
          isRemote: false,
          remoteName: null,
          isCurrent: false,
          commitHash: "3f0d6a4",
          commitSubject: commits[5].subject,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitTimestamp: h(20),
        },
        {
          name: "fix/win-console",
          fullName: "refs/heads/fix/win-console",
          isRemote: false,
          remoteName: null,
          isCurrent: false,
          commitHash: "4a1e7b5",
          commitSubject: commits[6].subject,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitTimestamp: h(26),
        },
      ],
      remote: !account ? [] : [
        {
          name: "origin/main",
          fullName: "refs/remotes/origin/main",
          isRemote: true,
          remoteName: "origin",
          isCurrent: false,
          commitHash: "9f4c2a1",
          commitSubject: commits[0].subject,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitTimestamp: h(1),
        },
        {
          name: "origin/feat/commit-graph-svg",
          fullName: "refs/remotes/origin/feat/commit-graph-svg",
          isRemote: true,
          remoteName: "origin",
          isCurrent: false,
          commitHash: "7d1b4e8",
          commitSubject: commits[1].subject,
          upstream: null,
          ahead: 0,
          behind: 0,
          lastCommitTimestamp: h(3),
        },
      ],
      tags: [
        {
          name: "v0.2.0",
          commitHash: "9f4c2a1",
          message: "Release v0.2.0 — JetBrains Git Graph",
          timestamp: h(1),
        },
        {
          name: "v0.1.0",
          commitHash: "2e9c5f3",
          message: "Initial preview release",
          timestamp: h(42),
        },
      ],
    },
    commits,
    details,
    diffs: {
      "src/utils/graphLayout.ts": createSampleDiff("src/utils/graphLayout.ts"),
    },
    working:
      repo.id === "repo_gitlite"
        ? {
            branch: "main",
            staged: [
              {
                path: "src/components/TopToolbar.tsx",
                status: "M",
                staged: true,
                unstaged: false,
                untracked: false,
                conflicted: false,
              },
            ],
            unstaged: [
              {
                path: "src/utils/graphLayout.ts",
                status: "M",
                staged: false,
                unstaged: true,
                untracked: false,
                conflicted: false,
              },
            ],
            untracked: [
              {
                path: "docs/shortcuts.md",
                status: "?",
                staged: false,
                unstaged: false,
                untracked: true,
                conflicted: false,
              },
            ],
            conflicted: [],
            userName: effName,
            userEmail: effEmail,
          }
        : {
            branch: "main",
            staged: [],
            unstaged:
              repo.id === "repo_billing"
                ? [
                    {
                      path: "services/invoice.ts",
                      status: "M",
                      staged: false,
                      unstaged: true,
                      untracked: false,
                      conflicted: false,
                    },
                    {
                      path: "services/tax.test.ts",
                      status: "M",
                      staged: false,
                      unstaged: true,
                      untracked: false,
                      conflicted: false,
                    },
                  ]
                : [],
            untracked: [],
            conflicted: [],
            userName: effName,
            userEmail: effEmail,
          },
    workingDiffs: {},
  };
}

class MockGitBackend {
  private store: WorkspaceStore;
  private repoData = new Map<string, MockRepoData>();

  constructor() {
    this.store = JSON.parse(JSON.stringify(initialStore));
    for (const repo of this.store.repos) {
      const acc = this.store.accounts.find((a) => a.id === repo.accountId);
      this.repoData.set(repo.path, buildMockRepo(repo, acc, repo.id === "repo_billing"));
    }
  }

  private getOrCreateRepo(path: string): MockRepoData {
    let data = this.repoData.get(path);
    if (!data) {
      const repo = this.store.repos.find((r) => r.path === path) ?? {
        id: "repo_tmp",
        accountId: LOCAL_ACCOUNT.id,
        name: path.split(/[\\/]/).pop() || "repo",
        path,
        addedAt: Date.now(),
      };
      const acc = this.store.accounts.find((a) => a.id === repo.accountId);
      data = buildMockRepo(repo, acc, false);
      this.repoData.set(path, data);
    }
    return data;
  }

  getWorkspaceStore(): WorkspaceStore {
    return JSON.parse(JSON.stringify(this.store));
  }

  upsertAccount(account: Account): WorkspaceStore {
    const item: Account = {
      ...account,
      id: account.id || `acc_${Date.now()}`,
      createdAt: account.createdAt || Date.now(),
    };
    const idx = this.store.accounts.findIndex((a) => a.id === item.id);
    if (idx >= 0) this.store.accounts[idx] = item;
    else this.store.accounts.push(item);
    return this.getWorkspaceStore();
  }

  deleteAccount(accountId: string): WorkspaceStore {
    this.store.accounts = this.store.accounts.filter((a) => a.id !== accountId);
    this.store.repos = this.store.repos.filter((r) => r.accountId !== accountId);
    return this.getWorkspaceStore();
  }

  addRepo(accountId: string, name: string, path: string): WorkspaceStore {
    if (!this.store.repos.some((r) => r.accountId === accountId && r.path === path)) {
      const entry: RepoEntry = {
        id: `repo_${crypto.randomUUID()}`,
        accountId,
        name,
        path,
        addedAt: Date.now(),
      };
      this.store.repos.push(entry);
      this.getOrCreateRepo(path);
    }
    return this.getWorkspaceStore();
  }

  removeRepo(repoId: string): WorkspaceStore {
    this.store.repos = this.store.repos.filter((r) => r.id !== repoId);
    return this.getWorkspaceStore();
  }

  moveRepoToAccount(repoId: string, targetAccountId: string): WorkspaceStore {
    const repo = this.store.repos.find((r) => r.id === repoId);
    if (!repo) throw new Error("仓库记录不存在，请刷新后重试");
    if (this.store.repos.some((r) => r.accountId === targetAccountId && r.path === repo.path)) {
      throw new Error("目标分组已包含此仓库");
    }
    repo.accountId = targetAccountId;
    return this.getWorkspaceStore();
  }

  detectGitAccounts(): DetectedGitAccount[] {
    return [
      {
        name: "Fasels",
        email: "fasels@users.noreply.github.com",
        sourceKind: "gitConfig",
        source: "~/.gitconfig",
      },
      {
        name: "Fasels Lin (Work)",
        email: "fasels.lin@corp-tech.io",
        sourceKind: "gitConfig",
        source: "~/.gitconfig-work (includeIf)",
      },
      {
        name: "opensource-bot",
        email: "oss@fasels.dev",
        sourceKind: "githubCli",
        source: "GitHub CLI (github.com)",
        provider: "github",
        loginHost: "github.com",
      },
      {
        name: "dev-work",
        email: "",
        sourceKind: "windowsCredentials",
        source: "Windows 凭据管理器 (codeup.aliyun.com)",
        provider: "custom",
        loginHost: "codeup.aliyun.com",
      },
    ];
  }

  scanGitRepos(rootDir: string): ScannedRepo[] {
    return [
      {
        name: "tauri-markdown-notes",
        path: `${rootDir.replace(/[\\/]$/, "")}/tauri-markdown-notes`,
        remoteUrl: "https://github.com/Fasels/tauri-markdown-notes.git",
        userEmail: "fasels@users.noreply.github.com",
        currentBranch: "main",
      },
      {
        name: "py-data-pipeline",
        path: `${rootDir.replace(/[\\/]$/, "")}/py-data-pipeline`,
        remoteUrl: "https://gitlab.corp-tech.io/data/py-data-pipeline.git",
        userEmail: "fasels.lin@corp-tech.io",
        currentBranch: "develop",
      },
    ];
  }

  scanGitAccountsInDir(rootDir: string): DirectoryAccountScanResult {
    const base = rootDir.replace(/[\\/]+$/, "");
    return {
      scannedRepoCount: 3,
      accounts: [
        {
          name: "Corp Dev",
          email: "corp.dev@acme-tech.io",
          provider: "gitlab",
          sshKeyPath: "~/.ssh/id_ed25519_acme",
          configSource: `${base}/billing-service/.git/config 等 2 处配置`,
          repos: [
            {
              name: "billing-service",
              path: `${base}/billing-service`,
              remoteUrl: "https://gitlab.acme-tech.io/platform/billing-service.git",
              userEmail: "corp.dev@acme-tech.io",
              currentBranch: "main",
            },
            {
              name: "gateway-api",
              path: `${base}/gateway-api`,
              remoteUrl: "https://gitlab.acme-tech.io/platform/gateway-api.git",
              userEmail: "corp.dev@acme-tech.io",
              currentBranch: "develop",
            },
          ],
        },
        {
          name: "Fasels",
          email: "fasels@users.noreply.github.com",
          provider: "github",
          sshKeyPath: null,
          configSource: `${base}/side-project/.git/config`,
          repos: [
            {
              name: "side-project",
              path: `${base}/side-project`,
              remoteUrl: "https://github.com/Fasels/side-project.git",
              userEmail: "fasels@users.noreply.github.com",
              currentBranch: "main",
            },
          ],
        },
      ],
    };
  }

  getRepoSummary(repoId: string, path: string): RepoSummary {
    const d = this.getOrCreateRepo(path);
    d.summary.repoId = repoId;
    d.summary.stagedCount = d.working.staged.length;
    d.summary.unstagedCount = d.working.unstaged.length;
    d.summary.untrackedCount = d.working.untracked.length;
    d.summary.dirtyCount =
      d.working.staged.length + d.working.unstaged.length + d.working.untracked.length;
    return JSON.parse(JSON.stringify(d.summary));
  }

  getBranchesAndTags(path: string): BranchesAndTags {
    return JSON.parse(JSON.stringify(this.getOrCreateRepo(path).branches));
  }

  getCommitLog(
    path: string,
    branch?: string | null,
    author?: string | null,
    search?: string | null,
    limit = 150,
    skip = 0
  ): CommitLogPage {
    const d = this.getOrCreateRepo(path);
    let list = [...d.commits];
    if (branch && branch !== "__ALL__") {
      let targetShortHash: string | null = null;
      if (branch === "HEAD") {
        const cur = d.branches.local.find((x) => x.isCurrent);
        targetShortHash = cur?.commitHash ?? d.commits[0]?.shortHash ?? null;
      } else {
        const b =
          d.branches.local.find((x) => x.name === branch) ||
          d.branches.remote.find((x) => x.name === branch);
        const t = d.branches.tags.find((x) => x.name === branch);
        targetShortHash = b?.commitHash ?? t?.commitHash ?? null;
      }
      if (targetShortHash) {
        const byHash = new Map(d.commits.map((c) => [c.hash, c]));
        const start = d.commits.find(
          (c) => c.shortHash === targetShortHash || c.hash.startsWith(targetShortHash!)
        );
        if (start) {
          const reachable = new Set<string>();
          const queue = [start.hash];
          while (queue.length > 0) {
            const h = queue.shift()!;
            if (reachable.has(h)) continue;
            reachable.add(h);
            const node = byHash.get(h);
            if (node) {
              for (const p of node.parents) {
                if (!reachable.has(p)) queue.push(p);
              }
            }
          }
          list = list.filter((c) => reachable.has(c.hash));
        }
      }
    }
    if (author && author.trim()) {
      const a = author.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.authorName.toLowerCase().includes(a) || c.authorEmail.toLowerCase().includes(a)
      );
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          c.subject.toLowerCase().includes(q) ||
          c.body.toLowerCase().includes(q) ||
          c.hash.toLowerCase().startsWith(q)
      );
    }
    const page = list.slice(skip, skip + limit);
    return {
      commits: JSON.parse(JSON.stringify(page)),
      hasMore: skip + limit < list.length,
    };
  }

  getCommitDetail(path: string, hash: string): CommitDetail {
    const d = this.getOrCreateRepo(path);
    const detail = d.details[hash] ?? Object.values(d.details)[0];
    return JSON.parse(JSON.stringify(detail));
  }

  getCommitFileDiff(path: string, _hash: string, filePath: string): FileDiff {
    const d = this.getOrCreateRepo(path);
    return JSON.parse(JSON.stringify(d.diffs[filePath] ?? createSampleDiff(filePath)));
  }

  getWorkingTreeStatus(path: string): WorkingTreeStatus {
    return JSON.parse(JSON.stringify(this.getOrCreateRepo(path).working));
  }

  getWorkingFileDiff(_path: string, filePath: string, _staged: boolean): FileDiff {
    return createSampleDiff(filePath);
  }

  applyAccountToRepo(path: string, name: string, email: string, sshKeyPath?: string | null): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const trimmedEmail = email.trim();
    d.summary.managedSshKeyPath = sshKeyPath;
    d.summary.localUserName = name;
    d.summary.effectiveUserName = name;
    d.working.userName = name;
    if (trimmedEmail) {
      d.summary.localUserEmail = trimmedEmail;
      d.summary.effectiveUserEmail = trimmedEmail;
      d.working.userEmail = trimmedEmail;
    }
    return {
      success: true,
      command: trimmedEmail
        ? `git config --local user.name "${name}" && git config --local user.email "${trimmedEmail}"`
        : `git config --local user.name "${name}"`,
      stdout: trimmedEmail ? `Applied ${name} <${trimmedEmail}> to ${path}` : `Applied ${name} to ${path}`,
      stderr: "",
    };
  }

  applyAccountGlobal(name: string, email: string): GitCommandResult {
    const trimmedEmail = email.trim();
    return {
      success: true,
      command: trimmedEmail
        ? `git config --global user.name "${name}" && git config --global user.email "${trimmedEmail}"`
        : `git config --global user.name "${name}"`,
      stdout: trimmedEmail
        ? `Set global Git identity to ${name} <${trimmedEmail}>`
        : `Set global Git user.name to ${name}`,
      stderr: "",
    };
  }

  stageFiles(path: string, paths: string[]): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const moveAll = paths.length === 0;
    const targets = new Set(paths);
    const remainingUnstaged = [];
    for (const f of d.working.unstaged) {
      if (moveAll || targets.has(f.path)) {
        d.working.staged.push({ ...f, staged: true, unstaged: false });
      } else {
        remainingUnstaged.push(f);
      }
    }
    d.working.unstaged = remainingUnstaged;

    const remainingUntracked = [];
    for (const f of d.working.untracked) {
      if (moveAll || targets.has(f.path)) {
        d.working.staged.push({ ...f, status: "A", staged: true, untracked: false });
      } else {
        remainingUntracked.push(f);
      }
    }
    d.working.untracked = remainingUntracked;
    return {
      success: true,
      command: moveAll ? "git add -A" : `git add -- ${paths.join(" ")}`,
      stdout: "Staged changes",
      stderr: "",
    };
  }

  unstageFiles(path: string, paths: string[]): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const moveAll = paths.length === 0;
    const targets = new Set(paths);
    const remainingStaged = [];
    for (const f of d.working.staged) {
      if (moveAll || targets.has(f.path)) {
        if (f.status === "A") {
          d.working.untracked.push({ ...f, status: "?", staged: false, untracked: true });
        } else {
          d.working.unstaged.push({ ...f, staged: false, unstaged: true });
        }
      } else {
        remainingStaged.push(f);
      }
    }
    d.working.staged = remainingStaged;
    return {
      success: true,
      command: moveAll ? "git reset HEAD" : `git reset HEAD -- ${paths.join(" ")}`,
      stdout: "Unstaged changes",
      stderr: "",
    };
  }

  discardFile(path: string, filePath: string): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    d.working.unstaged = d.working.unstaged.filter((f) => f.path !== filePath);
    d.working.untracked = d.working.untracked.filter((f) => f.path !== filePath);
    return {
      success: true,
      command: `git checkout -- ${filePath}`,
      stdout: `Discarded changes in ${filePath}`,
      stderr: "",
    };
  }

  createCommit(path: string, message: string, amend: boolean): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const newHash = Math.random().toString(16).slice(2).padEnd(40, "a").slice(0, 40);
    const shortHash = newHash.slice(0, 7);
    const prevHead = d.commits[0];
    const [subject, ...rest] = message.trim().split("\n");
    const newCommit: CommitNode = {
      hash: newHash,
      shortHash,
      parents: prevHead ? [prevHead.hash] : [],
      authorName: d.working.userName,
      authorEmail: d.working.userEmail,
      authorTimestamp: Math.floor(Date.now() / 1000),
      committerName: d.working.userName,
      committerEmail: d.working.userEmail,
      committerTimestamp: Math.floor(Date.now() / 1000),
      subject,
      body: rest.join("\n").trim(),
      refs: [{ name: d.branches.currentBranch, kind: "local", isHead: true }],
    };
    if (prevHead) {
      prevHead.refs = prevHead.refs.filter(
        (r) => !(r.kind === "local" && r.name === d.branches.currentBranch)
      );
    }
    d.commits.unshift(newCommit);
    d.details[newHash] = {
      ...newCommit,
      files: d.working.staged.map((f) => ({
        path: f.path,
        status: f.status,
        additions: 12,
        deletions: 3,
        isBinary: false,
      })),
      totalAdditions: d.working.staged.length * 12,
      totalDeletions: d.working.staged.length * 3,
    };
    d.working.staged = [];
    if (d.summary.hasRemote) d.summary.ahead += 1;
    d.summary.headHash = shortHash;
    d.summary.lastCommitSubject = subject;
    return {
      success: true,
      command: amend ? `git commit --amend -m "${subject}"` : `git commit -m "${subject}"`,
      stdout: `[${d.branches.currentBranch} ${shortHash}] ${subject}`,
      stderr: "",
    };
  }

  checkoutBranch(path: string, branchName: string): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const targetName = branchName.includes("/")
      ? branchName.replace(/^origin\//, "")
      : branchName;
    d.branches.currentBranch = targetName;
    d.summary.currentBranch = targetName;
    d.working.branch = targetName;
    for (const b of d.branches.local) {
      b.isCurrent = b.name === targetName;
    }
    return {
      success: true,
      command: `git checkout ${branchName}`,
      stdout: `Switched to branch '${targetName}'`,
      stderr: "",
    };
  }

  createBranch(path: string, name: string, checkout: boolean): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    const head = d.commits[0];
    d.branches.local.unshift({
      name,
      fullName: `refs/heads/${name}`,
      isRemote: false,
      remoteName: null,
      isCurrent: checkout,
      commitHash: head?.shortHash ?? "0000000",
      commitSubject: head?.subject ?? "",
      upstream: null,
      ahead: 0,
      behind: 0,
      lastCommitTimestamp: Math.floor(Date.now() / 1000),
    });
    if (checkout) {
      return this.checkoutBranch(path, name);
    }
    return {
      success: true,
      command: `git branch ${name}`,
      stdout: `Created branch '${name}'`,
      stderr: "",
    };
  }

  deleteBranch(path: string, name: string): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    d.branches.local = d.branches.local.filter((b) => b.name !== name);
    return {
      success: true,
      command: `git branch -d ${name}`,
      stdout: `Deleted branch ${name}`,
      stderr: "",
    };
  }

  mergeBranch(_path: string, name: string): GitCommandResult {
    return {
      success: true,
      command: `git merge ${name}`,
      stdout: `Already up to date / Merged '${name}'.`,
      stderr: "",
    };
  }

  gitFetch(): GitCommandResult {
    return {
      success: true,
      command: "git fetch --all --prune",
      stdout: "Fetching origin\nFrom remote: up to date.",
      stderr: "",
    };
  }

  gitPull(path: string): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    d.summary.behind = 0;
    return {
      success: true,
      command: "git pull",
      stdout: "Already up to date.",
      stderr: "",
    };
  }

  gitPush(path: string): GitCommandResult {
    const d = this.getOrCreateRepo(path);
    d.summary.ahead = 0;
    return {
      success: true,
      command: "git push",
      stdout: "Everything up-to-date (pushed local commits).",
      stderr: "",
    };
  }
}

export const mockBackend = new MockGitBackend();
