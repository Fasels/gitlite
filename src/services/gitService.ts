import { invoke } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import type {
  Account,
  BranchesAndTags,
  CommitDetail,
  CommitLogPage,
  DetectedGitAccount,
  DirectoryAccountScanResult,
  FileDiff,
  GitCommandResult,
  RepoSummary,
  ScannedRepo,
  WorkingTreeStatus,
  WorkspaceStore,
} from "../types/git";
import { mockBackend } from "./mockData";

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export const gitService = {
  async pickDirectory(title = "选择目录"): Promise<string | null> {
    if (!isTauriRuntime()) {
      return window.prompt(`${title}（浏览器预览模式请输入路径）`, "D:/Project/demo-repo");
    }
    const selected = await openDialog({
      directory: true,
      multiple: false,
      title,
    });
    if (typeof selected === "string") return selected;
    return null;
  },

  async openInExplorer(path: string): Promise<void> {
    if (!isTauriRuntime()) return;
    await revealItemInDir(path);
  },

  async getWorkspaceStore(): Promise<WorkspaceStore> {
    if (!isTauriRuntime()) return mockBackend.getWorkspaceStore();
    return invoke<WorkspaceStore>("get_workspace_store");
  },

  async upsertAccount(account: Account): Promise<WorkspaceStore> {
    if (!isTauriRuntime()) return mockBackend.upsertAccount(account);
    return invoke<WorkspaceStore>("upsert_account", { account });
  },

  async deleteAccount(accountId: string): Promise<WorkspaceStore> {
    if (!isTauriRuntime()) return mockBackend.deleteAccount(accountId);
    return invoke<WorkspaceStore>("delete_account", { accountId });
  },

  async addRepo(accountId: string, name: string, path: string): Promise<[WorkspaceStore, string]> {
    if (!isTauriRuntime()) {
      const store = mockBackend.addRepo(accountId, name, path);
      const repo = store.repos.find((r) => r.accountId === accountId && r.path === path);
      if (!repo) throw new Error("未找到新仓库");
      return [store, repo.id];
    }
    return invoke<[WorkspaceStore, string]>("add_repo", { accountId, name, path });
  },

  async removeRepo(repoId: string): Promise<WorkspaceStore> {
    if (!isTauriRuntime()) return mockBackend.removeRepo(repoId);
    return invoke<WorkspaceStore>("remove_repo", { repoId });
  },

  async moveRepoToAccount(repoId: string, targetAccountId: string): Promise<WorkspaceStore> {
    if (!isTauriRuntime()) return mockBackend.moveRepoToAccount(repoId, targetAccountId);
    return invoke<WorkspaceStore>("move_repo_to_account", { repoId, targetAccountId });
  },

  async detectGitAccounts(): Promise<DetectedGitAccount[]> {
    if (!isTauriRuntime()) return mockBackend.detectGitAccounts();
    return invoke<DetectedGitAccount[]>("detect_git_accounts");
  },

  async scanGitAccountsInDir(
    rootDir: string,
    maxDepth = 3
  ): Promise<DirectoryAccountScanResult> {
    if (!isTauriRuntime()) return mockBackend.scanGitAccountsInDir(rootDir);
    return invoke<DirectoryAccountScanResult>("scan_git_accounts_in_dir", { rootDir, maxDepth });
  },

  async scanGitRepos(rootDir: string, maxDepth = 3): Promise<ScannedRepo[]> {
    if (!isTauriRuntime()) return mockBackend.scanGitRepos(rootDir);
    return invoke<ScannedRepo[]>("scan_git_repos", { rootDir, maxDepth });
  },

  async getRepoSummary(repoId: string, path: string): Promise<RepoSummary> {
    if (!isTauriRuntime()) return mockBackend.getRepoSummary(repoId, path);
    return invoke<RepoSummary>("get_repo_summary", { repoId, path });
  },

  async getBranchesAndTags(repoPath: string): Promise<BranchesAndTags> {
    if (!isTauriRuntime()) return mockBackend.getBranchesAndTags(repoPath);
    return invoke<BranchesAndTags>("get_branches_and_tags", { repoPath });
  },

  async getCommitLog(params: {
    repoPath: string;
    branch?: string | null;
    author?: string | null;
    search?: string | null;
    limit?: number;
    skip?: number;
  }): Promise<CommitLogPage> {
    if (!isTauriRuntime()) {
      return mockBackend.getCommitLog(
        params.repoPath,
        params.branch,
        params.author,
        params.search,
        params.limit,
        params.skip
      );
    }
    return invoke<CommitLogPage>("get_commit_log", {
      repoPath: params.repoPath,
      branch: params.branch ?? null,
      author: params.author ?? null,
      search: params.search ?? null,
      limit: params.limit ?? 150,
      skip: params.skip ?? 0,
    });
  },

  async getCommitDetail(repoPath: string, hash: string): Promise<CommitDetail> {
    if (!isTauriRuntime()) return mockBackend.getCommitDetail(repoPath, hash);
    return invoke<CommitDetail>("get_commit_detail", { repoPath, hash });
  },

  async getCommitFileDiff(repoPath: string, hash: string, filePath: string): Promise<FileDiff> {
    if (!isTauriRuntime()) return mockBackend.getCommitFileDiff(repoPath, hash, filePath);
    return invoke<FileDiff>("get_commit_file_diff", { repoPath, hash, filePath });
  },

  async getWorkingTreeStatus(repoPath: string): Promise<WorkingTreeStatus> {
    if (!isTauriRuntime()) return mockBackend.getWorkingTreeStatus(repoPath);
    return invoke<WorkingTreeStatus>("get_working_tree_status", { repoPath });
  },

  async getWorkingFileDiff(
    repoPath: string,
    filePath: string,
    staged: boolean
  ): Promise<FileDiff> {
    if (!isTauriRuntime()) return mockBackend.getWorkingFileDiff(repoPath, filePath, staged);
    return invoke<FileDiff>("get_working_file_diff", { repoPath, filePath, staged });
  },

  async applyAccountToRepo(
    repoPath: string,
    name: string,
    email: string,
    sshKeyPath?: string | null
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.applyAccountToRepo(repoPath, name, email, sshKeyPath);
    return invoke<GitCommandResult>("apply_account_to_repo", {
      repoPath,
      name,
      email,
      sshKeyPath: sshKeyPath ?? null,
    });
  },

  async applyAccountGlobal(name: string, email: string): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.applyAccountGlobal(name, email);
    return invoke<GitCommandResult>("apply_account_global", { name, email });
  },

  async stageFiles(repoPath: string, paths: string[]): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.stageFiles(repoPath, paths);
    return invoke<GitCommandResult>("stage_files", { repoPath, paths });
  },

  async unstageFiles(repoPath: string, paths: string[]): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.unstageFiles(repoPath, paths);
    return invoke<GitCommandResult>("unstage_files", { repoPath, paths });
  },

  async discardFile(
    repoPath: string,
    filePath: string,
    untracked: boolean
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.discardFile(repoPath, filePath);
    return invoke<GitCommandResult>("discard_file", { repoPath, filePath, untracked });
  },

  async createCommit(
    repoPath: string,
    message: string,
    amend: boolean
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.createCommit(repoPath, message, amend);
    return invoke<GitCommandResult>("create_commit", { repoPath, message, amend });
  },

  async checkoutBranch(
    repoPath: string,
    branchName: string,
    isRemote: boolean
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.checkoutBranch(repoPath, branchName);
    return invoke<GitCommandResult>("checkout_branch", { repoPath, branchName, isRemote });
  },

  async createBranch(
    repoPath: string,
    name: string,
    startPoint: string | null,
    checkout: boolean
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.createBranch(repoPath, name, checkout);
    return invoke<GitCommandResult>("create_branch", { repoPath, name, startPoint, checkout });
  },

  async deleteBranch(
    repoPath: string,
    name: string,
    force = false
  ): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.deleteBranch(repoPath, name);
    return invoke<GitCommandResult>("delete_branch", { repoPath, name, force });
  },

  async mergeBranch(repoPath: string, name: string): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.mergeBranch(repoPath, name);
    return invoke<GitCommandResult>("merge_branch", { repoPath, name });
  },

  async gitFetch(repoPath: string): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.gitFetch();
    return invoke<GitCommandResult>("git_fetch", { repoPath });
  },

  async gitPull(repoPath: string): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.gitPull(repoPath);
    return invoke<GitCommandResult>("git_pull", { repoPath });
  },

  async gitPush(repoPath: string): Promise<GitCommandResult> {
    if (!isTauriRuntime()) return mockBackend.gitPush(repoPath);
    return invoke<GitCommandResult>("git_push", { repoPath });
  },
};
