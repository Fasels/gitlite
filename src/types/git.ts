export type AccountProvider = "github" | "gitlab" | "gitee" | "bitbucket" | "custom";

// Only the group ID is stored on repositories. This built-in group has no Git identity.
export const LOCAL_ACCOUNT = { id: "local", name: "本地仓库", color: "#397A80" } as const;

export interface Account {
  id: string;
  name: string;
  email: string;
  provider: AccountProvider | string;
  color: string;
  sshKeyPath?: string | null;
  notes?: string | null;
  createdAt: number;
}

export interface RepoEntry {
  id: string;
  accountId: string;
  name: string;
  path: string;
  addedAt: number;
}

export interface WorkspaceStore {
  accounts: Account[];
  repos: RepoEntry[];
}

export interface DetectedGitAccount {
  name: string;
  email: string;
  sourceKind: "gitConfig" | "githubCli" | "windowsCredentials";
  source: string;
  provider?: AccountProvider | string | null;
  loginHost?: string | null;
}

export interface RepoSummary {
  repoId: string;
  path: string;
  exists: boolean;
  isGitRepo: boolean;
  currentBranch: string;
  detachedHead: boolean;
  headHash: string;
  dirtyCount: number;
  stagedCount: number;
  unstagedCount: number;
  untrackedCount: number;
  ahead: number;
  behind: number;
  hasRemote: boolean;
  remoteUrl?: string | null;
  localUserName?: string | null;
  localUserEmail?: string | null;
  managedSshKeyPath?: string | null;
  effectiveUserName: string;
  effectiveUserEmail: string;
  lastCommitSubject: string;
  lastCommitTime: number;
}

export interface BranchInfo {
  name: string;
  fullName: string;
  isRemote: boolean;
  remoteName?: string | null;
  isCurrent: boolean;
  commitHash: string;
  commitSubject: string;
  upstream?: string | null;
  ahead: number;
  behind: number;
  lastCommitTimestamp: number;
}

export interface TagInfo {
  name: string;
  commitHash: string;
  message: string;
  timestamp: number;
}

export interface BranchesAndTags {
  currentBranch: string;
  detached: boolean;
  local: BranchInfo[];
  remote: BranchInfo[];
  tags: TagInfo[];
}

export interface CommitRef {
  name: string;
  kind: "head" | "local" | "remote" | "tag" | string;
  isHead: boolean;
}

export interface CommitNode {
  hash: string;
  shortHash: string;
  parents: string[];
  authorName: string;
  authorEmail: string;
  authorTimestamp: number;
  committerName: string;
  committerEmail: string;
  committerTimestamp: number;
  subject: string;
  body: string;
  refs: CommitRef[];
}

export interface CommitLogPage {
  commits: CommitNode[];
  hasMore: boolean;
}

export interface ChangedFile {
  path: string;
  oldPath?: string | null;
  status: string;
  additions: number;
  deletions: number;
  isBinary: boolean;
}

export interface CommitDetail {
  hash: string;
  shortHash: string;
  parents: string[];
  authorName: string;
  authorEmail: string;
  authorTimestamp: number;
  committerName: string;
  committerEmail: string;
  committerTimestamp: number;
  subject: string;
  body: string;
  refs: CommitRef[];
  files: ChangedFile[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface DiffLine {
  kind: "context" | "add" | "del" | "meta" | string;
  oldLine?: number | null;
  newLine?: number | null;
  content: string;
}

export interface DiffHunk {
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface FileDiff {
  filePath: string;
  oldPath?: string | null;
  isBinary: boolean;
  isTruncated: boolean;
  additions: number;
  deletions: number;
  hunks: DiffHunk[];
  raw: string;
}

export interface WorkingFile {
  path: string;
  oldPath?: string | null;
  status: string;
  staged: boolean;
  unstaged: boolean;
  untracked: boolean;
  conflicted: boolean;
}

export interface WorkingTreeStatus {
  branch: string;
  staged: WorkingFile[];
  unstaged: WorkingFile[];
  untracked: WorkingFile[];
  conflicted: WorkingFile[];
  userName: string;
  userEmail: string;
}

export interface GitCommandResult {
  success: boolean;
  command: string;
  stdout: string;
  stderr: string;
}

export interface ScannedRepo {
  name: string;
  path: string;
  remoteUrl?: string | null;
  userEmail?: string | null;
  currentBranch: string;
}

export interface DirectoryScannedAccount {
  name: string;
  email: string;
  provider: AccountProvider | string;
  sshKeyPath?: string | null;
  configSource: string;
  repos: ScannedRepo[];
}

export interface DirectoryAccountScanResult {
  scannedRepoCount: number;
  accounts: DirectoryScannedAccount[];
}

export interface ConsoleEntry {
  id: string;
  timestamp: number;
  command: string;
  success: boolean;
  output: string;
}
