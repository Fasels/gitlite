import React, { useMemo, useState } from "react";
import {
  Folder,
  FolderOpen,
  FileCode2,
  List,
  FolderTree,
  Copy,
  Check,
  GitCommitHorizontal,
  User,
  Clock,
  GitBranch,
  Tag,
  ChevronRight,
  ChevronDown,
  Search,
} from "lucide-react";
import type { ChangedFile, CommitDetail } from "../types/git";
import {
  buildCompactFileTree,
  formatExactDate,
  getStatusColorVar,
  getStatusLabel,
  type FileTreeNode,
} from "../utils/format";

interface CommitDetailPaneProps {
  detail: CommitDetail | null;
  loading: boolean;
  selectedFilePath: string | null;
  onSelectFile: (filePath: string) => void;
  onJumpToCommit: (hash: string) => void;
  onCreateBranchFromCommit: (hash: string) => void;
}

export const CommitDetailPane: React.FC<CommitDetailPaneProps> = ({
  detail,
  loading,
  selectedFilePath,
  onSelectFile,
  onJumpToCommit,
  onCreateBranchFromCommit,
}) => {
  const [viewMode, setViewMode] = useState<"tree" | "flat">("tree");
  const [fileFilter, setFileFilter] = useState("");
  const [copiedHash, setCopiedHash] = useState(false);
  const [collapsedDirs, setCollapsedDirs] = useState<Record<string, boolean>>({});

  const filteredFiles = useMemo(() => {
    if (!detail) return [];
    const q = fileFilter.trim().toLowerCase();
    if (!q) return detail.files;
    return detail.files.filter((f) => f.path.toLowerCase().includes(q));
  }, [detail, fileFilter]);

  const fileTree = useMemo(() => buildCompactFileTree(filteredFiles), [filteredFiles]);

  const toggleDir = (fullPath: string) => {
    setCollapsedDirs((prev) => ({ ...prev, [fullPath]: !prev[fullPath] }));
  };

  const copyHash = () => {
    if (!detail) return;
    navigator.clipboard.writeText(detail.hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 1500);
  };

  const renderTreeNodes = (nodes: FileTreeNode[], depth = 0): React.ReactNode => {
    return nodes.map((node) => {
      if (node.isDir) {
        const isCollapsed = !!collapsedDirs[node.fullPath];
        return (
          <div key={node.fullPath}>
            <button
              onClick={() => toggleDir(node.fullPath)}
              className="w-full py-1 pr-2 flex items-center gap-1 hover:bg-[var(--jb-bg-hover)] text-left text-[12px] text-[var(--jb-text-secondary)] cursor-pointer"
              style={{ paddingLeft: `${8 + depth * 14}px` }}
            >
              {isCollapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
              {isCollapsed ? (
                <Folder size={13} className="text-[#D5B778] shrink-0" />
              ) : (
                <FolderOpen size={13} className="text-[#D5B778] shrink-0" />
              )}
              <span className="font-mono-jb truncate">{node.name}</span>
            </button>
            {!isCollapsed && renderTreeNodes(node.children, depth + 1)}
          </div>
        );
      }

      const file = node.file!;
      const isSelected = selectedFilePath === file.path;
      return (
        <FileRow
          key={file.path}
          file={file}
          label={node.name}
          depth={depth}
          selected={isSelected}
          onClick={() => onSelectFile(file.path)}
        />
      );
    });
  };

  if (loading && !detail) {
    return (
      <div
        className="h-full flex items-center justify-center text-[12px]"
        style={{ backgroundColor: "var(--jb-bg-panel)", color: "var(--jb-text-muted)" }}
      >
        加载提交详情...
      </div>
    );
  }

  if (!detail) {
    return (
      <div
        className="h-full flex flex-col items-center justify-center gap-2 text-[12px] p-4 text-center"
        style={{ backgroundColor: "var(--jb-bg-panel)", color: "var(--jb-text-muted)" }}
      >
        <GitCommitHorizontal size={26} strokeWidth={1.5} className="opacity-40" />
        <span>点击任意提交记录查看变更文件与详情</span>
      </div>
    );
  }

  return (
    <div
      className="h-full flex flex-col min-h-0"
      style={{ backgroundColor: "var(--jb-bg-panel)" }}
    >
      {/* Top Half: Changed Files Tree / List (JetBrains Log Right-Top Pane) */}
      <div className="flex-1 flex flex-col min-h-0 border-b border-[var(--jb-border)]">
        <div
          className="h-8 px-2.5 flex items-center justify-between gap-2 border-b shrink-0"
          style={{ borderColor: "var(--jb-border)" }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-secondary)]">
              Changes
            </span>
            <span className="text-[11px] text-[var(--jb-text-muted)] font-mono-jb">
              {detail.files.length} 个文件
            </span>
            <span className="text-[11px] font-mono-jb flex items-center gap-1">
              <span style={{ color: "var(--jb-git-added)" }}>+{detail.totalAdditions}</span>
              <span style={{ color: "var(--jb-git-conflict)" }}>-{detail.totalDeletions}</span>
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setViewMode("tree")}
              title="目录树视图"
              className={`p-1 rounded cursor-pointer ${
                viewMode === "tree"
                  ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                  : "text-[var(--jb-text-muted)] hover:bg-[var(--jb-bg-hover)]"
              }`}
            >
              <FolderTree size={13} />
            </button>
            <button
              onClick={() => setViewMode("flat")}
              title="平铺列表视图"
              className={`p-1 rounded cursor-pointer ${
                viewMode === "flat"
                  ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                  : "text-[var(--jb-text-muted)] hover:bg-[var(--jb-bg-hover)]"
              }`}
            >
              <List size={13} />
            </button>
          </div>
        </div>

        {/* File Filter */}
        {detail.files.length > 5 && (
          <div className="px-2 py-1 border-b border-[var(--jb-border-subtle)] shrink-0">
            <div className="relative">
              <Search
                size={12}
                className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)]"
              />
              <input
                value={fileFilter}
                onChange={(e) => setFileFilter(e.target.value)}
                placeholder="筛选变更文件..."
                className="w-full h-6 pl-6 pr-2 text-[11px] rounded border"
                style={{
                  backgroundColor: "var(--jb-bg-input)",
                  borderColor: "var(--jb-border)",
                  color: "var(--jb-text-primary)",
                }}
              />
            </div>
          </div>
        )}

        {/* Files list */}
        <div className="flex-1 overflow-y-auto py-1">
          {filteredFiles.length === 0 ? (
            <div className="px-3 py-4 text-[12px] text-[var(--jb-text-muted)] text-center">
              无变更文件
            </div>
          ) : viewMode === "tree" ? (
            renderTreeNodes(fileTree, 0)
          ) : (
            filteredFiles.map((file) => (
              <FileRow
                key={file.path}
                file={file}
                label={file.path}
                depth={0}
                selected={selectedFilePath === file.path}
                onClick={() => onSelectFile(file.path)}
              />
            ))
          )}
        </div>
      </div>

      {/* Bottom Half: Commit Metadata (JetBrains Log Right-Bottom Pane) */}
      <div
        className="h-[44%] min-h-[165px] max-h-[320px] overflow-y-auto p-3 text-[12px] select-text"
        style={{ backgroundColor: "var(--jb-bg-editor)" }}
      >
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold text-[13px] text-[var(--jb-text-primary)] leading-snug break-words">
            {detail.subject}
          </h3>
          <button
            onClick={() => onCreateBranchFromCommit(detail.shortHash)}
            title={`从此提交 (${detail.shortHash}) 创建分支`}
            className="shrink-0 flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer select-none"
            style={{ borderColor: "var(--jb-border)" }}
          >
            <GitBranch size={11} />
            <span>建分支</span>
          </button>
        </div>

        {detail.body && (
          <pre className="mt-2 p-2 rounded text-[11.5px] whitespace-pre-wrap font-sans leading-relaxed text-[var(--jb-text-secondary)] bg-[var(--jb-bg-panel)] border border-[var(--jb-border-subtle)]">
            {detail.body}
          </pre>
        )}

        {/* Ref badges */}
        {detail.refs.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-1 select-none">
            {detail.refs.map((r, i) => (
              <span
                key={`${r.kind}-${r.name}-${i}`}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-mono-jb border"
                style={{
                  backgroundColor: r.isHead
                    ? "var(--jb-ref-head-bg)"
                    : r.kind === "local"
                    ? "var(--jb-ref-local-bg)"
                    : r.kind === "remote"
                    ? "var(--jb-ref-remote-bg)"
                    : "var(--jb-ref-tag-bg)",
                  borderColor: r.isHead
                    ? "var(--jb-ref-head-border)"
                    : r.kind === "local"
                    ? "var(--jb-ref-local-border)"
                    : r.kind === "remote"
                    ? "var(--jb-ref-remote-border)"
                    : "var(--jb-ref-tag-border)",
                  color: r.isHead
                    ? "var(--jb-ref-head-text)"
                    : r.kind === "local"
                    ? "var(--jb-ref-local-text)"
                    : r.kind === "remote"
                    ? "var(--jb-ref-remote-text)"
                    : "var(--jb-ref-tag-text)",
                }}
              >
                {r.kind === "tag" ? <Tag size={10} /> : <GitBranch size={10} />}
                {r.name}
              </span>
            ))}
          </div>
        )}

        {/* Meta Grid */}
        <div className="mt-3 pt-2.5 border-t border-[var(--jb-border-subtle)] space-y-1.5 text-[11.5px]">
          <div className="flex items-center gap-2">
            <span className="text-[var(--jb-text-muted)] w-14 shrink-0">Commit</span>
            <span className="font-mono-jb text-[var(--jb-text-primary)] truncate">
              {detail.hash}
            </span>
            <button
              onClick={copyHash}
              title="复制完整 Commit Hash"
              className="p-0.5 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer shrink-0 select-none"
            >
              {copiedHash ? <Check size={12} className="text-[#6AAB73]" /> : <Copy size={12} />}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[var(--jb-text-muted)] w-14 shrink-0">Parents</span>
            <div className="flex flex-wrap gap-1.5">
              {detail.parents.length === 0 ? (
                <span className="text-[var(--jb-text-muted)] italic">Root commit</span>
              ) : (
                detail.parents.map((p) => (
                  <button
                    key={p}
                    onClick={() => onJumpToCommit(p)}
                    className="font-mono-jb text-[#548AF7] hover:underline cursor-pointer"
                    title={`跳转到父提交 ${p}`}
                  >
                    {p.slice(0, 7)}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[var(--jb-text-muted)] w-14 shrink-0 flex items-center gap-1">
              <User size={11} /> Author
            </span>
            <span className="text-[var(--jb-text-primary)] truncate">
              {detail.authorName}{" "}
              <span className="text-[var(--jb-text-muted)]">&lt;{detail.authorEmail}&gt;</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[var(--jb-text-muted)] w-14 shrink-0 flex items-center gap-1">
              <Clock size={11} /> Date
            </span>
            <span className="font-mono-jb text-[var(--jb-text-secondary)]">
              {formatExactDate(detail.authorTimestamp)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

interface FileRowProps {
  file: ChangedFile;
  label: string;
  depth: number;
  selected: boolean;
  onClick: () => void;
}

const FileRow: React.FC<FileRowProps> = ({ file, label, depth, selected, onClick }) => {
  const statusColor = getStatusColorVar(file.status);
  return (
    <button
      onClick={onClick}
      className={`w-full py-1 pr-2.5 flex items-center justify-between gap-2 text-left text-[12px] transition-colors cursor-pointer ${
        selected
          ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
          : "hover:bg-[var(--jb-bg-hover)]"
      }`}
      style={{ paddingLeft: `${10 + depth * 14}px` }}
      title={`${getStatusLabel(file.status)}: ${file.path}`}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <span
          className="font-mono-jb text-[10.5px] font-bold w-3.5 text-center shrink-0"
          style={{ color: statusColor }}
        >
          {file.status}
        </span>
        <FileCode2 size={13} className="text-[var(--jb-text-muted)] shrink-0" />
        <span
          className={`font-mono-jb truncate ${file.status === "D" ? "line-through opacity-75" : ""}`}
          style={{ color: selected ? "var(--jb-text-primary)" : statusColor }}
        >
          {label}
        </span>
      </span>

      <span className="font-mono-jb text-[10.5px] shrink-0 flex items-center gap-1">
        {file.isBinary ? (
          <span className="text-[var(--jb-text-muted)]">BIN</span>
        ) : (
          <>
            {file.additions > 0 && (
              <span style={{ color: "var(--jb-git-added)" }}>+{file.additions}</span>
            )}
            {file.deletions > 0 && (
              <span style={{ color: "var(--jb-git-conflict)" }}>-{file.deletions}</span>
            )}
          </>
        )}
      </span>
    </button>
  );
};
