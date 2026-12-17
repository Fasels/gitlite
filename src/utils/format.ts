import type { Account, ChangedFile, RepoSummary } from "../types/git";

export function identityMismatch(account: Account | null, summary?: RepoSummary | null) {
  const key = (path?: string | null) => (path ?? "").trim().replace(/\\/g, "/");
  const accountEmail = account?.email.trim().toLowerCase() ?? "";
  return !!account && !!summary?.isGitRepo && (
    summary.effectiveUserName !== account.name ||
    (!!accountEmail && summary.effectiveUserEmail.toLowerCase() !== accountEmail) ||
    key(summary.managedSshKeyPath) !== key(account.sshKeyPath)
  );
}

export function formatRelativeTime(unixSeconds: number): string {
  if (!unixSeconds) return "";
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, nowSec - unixSeconds);
  if (diff < 60) return "刚刚";
  if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} 天前`;
  const d = new Date(unixSeconds * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const currentYear = new Date().getFullYear();
  if (yyyy === currentYear) {
    return `${mm}-${dd} ${hh}:${mi}`;
  }
  return `${yyyy}-${mm}-${dd}`;
}

export function formatExactDate(unixSeconds: number): string {
  if (!unixSeconds) return "";
  const d = new Date(unixSeconds * 1000);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

export function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "G";
  const parts = trimmed.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}

export function getStatusColorVar(status: string): string {
  switch (status.toUpperCase()) {
    case "A":
      return "var(--jb-git-added)";
    case "M":
      return "var(--jb-git-modified)";
    case "D":
      return "var(--jb-git-deleted)";
    case "R":
    case "C":
      return "var(--jb-git-renamed)";
    case "?":
      return "var(--jb-git-untracked)";
    case "U":
      return "var(--jb-git-conflict)";
    default:
      return "var(--jb-text-secondary)";
  }
}

export function getStatusLabel(status: string): string {
  switch (status.toUpperCase()) {
    case "A":
      return "Added";
    case "M":
      return "Modified";
    case "D":
      return "Deleted";
    case "R":
      return "Renamed";
    case "C":
      return "Copied";
    case "?":
      return "Untracked";
    case "U":
      return "Conflicted";
    default:
      return status;
  }
}

export interface FileTreeNode {
  name: string;
  fullPath: string;
  isDir: boolean;
  file?: ChangedFile;
  children: FileTreeNode[];
}

/**
 * Builds a JetBrains-style directory tree with compact middle packages (e.g. src/components/git).
 */
export function buildCompactFileTree(files: ChangedFile[]): FileTreeNode[] {
  const root: FileTreeNode = {
    name: "",
    fullPath: "",
    isDir: true,
    children: [],
  };

  for (const file of files) {
    const parts = file.path.replace(/\\/g, "/").split("/");
    let cursor = root;
    let accum = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      accum = accum ? `${accum}/${part}` : part;
      const isLast = i === parts.length - 1;

      if (isLast) {
        cursor.children.push({
          name: part,
          fullPath: file.path,
          isDir: false,
          file,
          children: [],
        });
      } else {
        let dirNode = cursor.children.find((c) => c.isDir && c.name === part);
        if (!dirNode) {
          dirNode = {
            name: part,
            fullPath: accum,
            isDir: true,
            children: [],
          };
          cursor.children.push(dirNode);
        }
        cursor = dirNode;
      }
    }
  }

  // Compact single-child folder chains (like JetBrains "Compact Middle Packages")
  const compactAndSort = (nodes: FileTreeNode[]): FileTreeNode[] => {
    const result = nodes.map((node) => {
      if (!node.isDir) return node;
      let curr = node;
      let compactedName = curr.name;
      while (curr.children.length === 1 && curr.children[0].isDir) {
        curr = curr.children[0];
        compactedName = `${compactedName}/${curr.name}`;
      }
      return {
        ...curr,
        name: compactedName,
        children: compactAndSort(curr.children),
      };
    });

    result.sort((a, b) => {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    return result;
  };

  return compactAndSort(root.children);
}

export const ACCOUNT_COLORS = [
  "#3574F0",
  "#57965C",
  "#9876AA",
  "#D5B778",
  "#2AACB8",
  "#E06C75",
  "#CF8E6D",
  "#4E78A0",
];
