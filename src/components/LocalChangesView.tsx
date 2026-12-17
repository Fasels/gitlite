import React, { useEffect, useRef, useState } from "react";
import {
  CheckSquare,
  Square,
  Plus,
  Minus,
  RotateCcw,
  Send,
  ArrowUpFromLine,
  ChevronDown,
  ChevronRight,
  FileCode2,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  GitBranch,
  Check,
} from "lucide-react";
import type {
  Account,
  BranchesAndTags,
  FileDiff,
  RepoSummary,
  WorkingFile,
  WorkingTreeStatus,
} from "../types/git";
import { getStatusColorVar, identityMismatch } from "../utils/format";
import { DiffViewer } from "./DiffViewer";

interface LocalChangesViewProps {
  status: WorkingTreeStatus | null;
  activeAccount: Account | null;
  activeSummary: RepoSummary | null;
  branches: BranchesAndTags | null;
  selectedFile: { path: string; staged: boolean } | null;
  diff: FileDiff | null;
  loadingDiff: boolean;
  busyAction: string | null;
  onSelectFile: (path: string, staged: boolean) => void;
  onStageFiles: (paths: string[]) => void;
  onUnstageFiles: (paths: string[]) => void;
  onDiscardFile: (path: string, untracked: boolean) => void;
  onCommit: (message: string, amend: boolean, andPush: boolean) => Promise<boolean>;
  onApplyAccountIdentity: () => void;
  onCheckoutBranch: (name: string, isRemote: boolean) => void;
  onOpenNewBranch: () => void;
}

export const LocalChangesView: React.FC<LocalChangesViewProps> = ({
  status,
  activeAccount,
  activeSummary,
  branches,
  selectedFile,
  diff,
  loadingDiff,
  busyAction,
  onSelectFile,
  onStageFiles,
  onUnstageFiles,
  onDiscardFile,
  onCommit,
  onApplyAccountIdentity,
  onCheckoutBranch,
  onOpenNewBranch,
}) => {
  const [message, setMessage] = useState("");
  const [amend, setAmend] = useState(false);
  const [openStaged, setOpenStaged] = useState(true);
  const [openUnstaged, setOpenUnstaged] = useState(true);
  const [openUntracked, setOpenUntracked] = useState(true);
  const [leftWidth, setLeftWidth] = useState(340);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const branchMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (branchMenuRef.current && !branchMenuRef.current.contains(e.target as Node)) {
        setBranchMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const staged = status?.staged ?? [];
  const unstaged = status?.unstaged ?? [];
  const untracked = status?.untracked ?? [];
  const conflicted = status?.conflicted ?? [];
  const totalChanges = staged.length + unstaged.length + untracked.length + conflicted.length;

  const handleCommit = async (andPush: boolean) => {
    if (busyAction || !status || !message.trim()) return;
    if (staged.length === 0 && !amend) return;
    const ok = await onCommit(message.trim(), amend, andPush);
    if (ok) {
      setMessage("");
      setAmend(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      handleCommit(false);
    }
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initial = leftWidth;
    const onMove = (ev: MouseEvent) => {
      setLeftWidth(Math.min(540, Math.max(260, initial + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const renderWorkingFileRow = (file: WorkingFile, isStaged: boolean) => {
    const isSelected =
      selectedFile?.path === file.path && selectedFile?.staged === isStaged;
    const color = getStatusColorVar(file.status);

    return (
      <div
        key={`${isStaged ? "s" : "u"}-${file.path}`}
        onClick={() => onSelectFile(file.path, isStaged)}
        className={`group px-2.5 py-1 flex items-center justify-between gap-1.5 text-[12px] cursor-pointer transition-colors ${
          isSelected
            ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
            : "hover:bg-[var(--jb-bg-hover)]"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (isStaged) onUnstageFiles([file.path]);
              else onStageFiles([file.path]);
            }}
            title={isStaged ? "取消暂存 (Unstage)" : "暂存文件 (Stage)"}
            className="text-[var(--jb-text-secondary)] hover:text-[var(--jb-accent)] cursor-pointer shrink-0"
          >
            {isStaged ? (
              <CheckSquare size={14} className="text-[#548AF7]" />
            ) : (
              <Square size={14} />
            )}
          </button>
          <span
            className="font-mono-jb text-[10.5px] font-bold w-3.5 text-center shrink-0"
            style={{ color }}
          >
            {file.status}
          </span>
          <FileCode2 size={13} className="text-[var(--jb-text-muted)] shrink-0" />
          <span
            className="font-mono-jb truncate"
            style={{ color: isSelected ? "var(--jb-text-primary)" : color }}
            title={file.path}
          >
            {file.path}
          </span>
        </div>

        <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
          {isStaged ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onUnstageFiles([file.path]);
              }}
              title="取消暂存"
              className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] cursor-pointer"
            >
              <Minus size={12} />
            </button>
          ) : (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onStageFiles([file.path]);
                }}
                title="暂存"
                className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#6AAB73] cursor-pointer"
              >
                <Plus size={12} />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const action = file.untracked ? "永久删除未跟踪文件" : "放弃未暂存的修改";
                  if (window.confirm(`${action}？\n仓库：${activeSummary?.path}\n文件：${file.path}\n此操作不可撤销。`)) {
                    onDiscardFile(file.path, file.untracked);
                  }
                }}
                title="放弃修改 (Rollback)"
                disabled={file.conflicted || !!busyAction}
                className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#F75464] cursor-pointer"
              >
                <RotateCcw size={12} />
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex min-h-0 overflow-hidden">
      {/* Left: JetBrains Commit Tool Window */}
      <div
        style={{ width: leftWidth, backgroundColor: "var(--jb-bg-panel)" }}
        className="shrink-0 flex flex-col min-h-0"
      >
        {/* Top Branch Selector Bar */}
        <div
          className="h-9 px-2.5 flex items-center justify-between gap-2 border-b shrink-0"
          style={{
            backgroundColor: "var(--jb-bg-toolbar)",
            borderColor: "var(--jb-border)",
          }}
        >
          <div className="relative flex-1 min-w-0" ref={branchMenuRef}>
            <button
              onClick={() => setBranchMenuOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-1.5 h-6.5 px-2 rounded border text-[12px] transition-colors cursor-pointer hover:bg-[var(--jb-bg-hover)]"
              style={{
                backgroundColor: "var(--jb-bg-input)",
                borderColor: "var(--jb-border)",
              }}
              title="切换分支或创建新分支"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <GitBranch size={13} className="text-[#548AF7] shrink-0" />
                <span className="font-mono-jb font-medium text-[var(--jb-text-primary)] truncate">
                  {activeSummary?.currentBranch || status?.branch || "HEAD"}
                </span>
                {activeSummary && (activeSummary.ahead > 0 || activeSummary.behind > 0) && (
                  <span className="flex items-center gap-1 text-[10.5px] font-mono-jb shrink-0">
                    {activeSummary.ahead > 0 && (
                      <span className="text-[#6AAB73]">↑{activeSummary.ahead}</span>
                    )}
                    {activeSummary.behind > 0 && (
                      <span className="text-[#548AF7]">↓{activeSummary.behind}</span>
                    )}
                  </span>
                )}
              </span>
              <ChevronDown size={13} className="text-[var(--jb-text-muted)] shrink-0" />
            </button>

            {branchMenuOpen && (
              <div
                className="absolute left-0 right-0 top-7.5 rounded-md border shadow-xl z-50 py-1 text-[12px]"
                style={{
                  backgroundColor: "var(--jb-bg-panel)",
                  borderColor: "var(--jb-border)",
                }}
              >
                <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-[var(--jb-border)]">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-muted)]">
                    分支切换
                  </span>
                  <button
                    onClick={() => {
                      setBranchMenuOpen(false);
                      onOpenNewBranch();
                    }}
                    className="flex items-center gap-1 text-[11px] text-[#548AF7] hover:underline cursor-pointer"
                  >
                    <Plus size={12} /> 新建分支
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto py-1">
                  <div className="px-2.5 py-1 text-[11px] text-[var(--jb-text-muted)]">
                    本地分支 ({branches?.local.length ?? 0})
                  </div>
                  {(branches?.local ?? []).map((b) => (
                    <button
                      key={b.fullName}
                      onClick={() => {
                        setBranchMenuOpen(false);
                        if (!b.isCurrent) onCheckoutBranch(b.name, false);
                      }}
                      className="w-full px-2.5 py-1.5 flex items-center justify-between hover:bg-[var(--jb-bg-hover)] text-left cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <span className="w-3.5 shrink-0">
                          {b.isCurrent && <Check size={13} className="text-[#6AAB73]" />}
                        </span>
                        <span className="font-mono-jb truncate text-[var(--jb-text-primary)]">
                          {b.name}
                        </span>
                      </span>
                      <span className="font-mono-jb text-[11px] text-[var(--jb-text-muted)] ml-2 shrink-0">
                        {b.commitHash}
                      </span>
                    </button>
                  ))}

                  {(branches?.remote.length ?? 0) > 0 && (
                    <>
                      <div className="px-2.5 pt-2 pb-1 text-[11px] text-[var(--jb-text-muted)] border-t border-[var(--jb-border-subtle)] mt-1">
                        远程分支 ({branches?.remote.length ?? 0})
                      </div>
                      {(branches?.remote ?? []).map((b) => (
                        <button
                          key={b.fullName}
                          onClick={() => {
                            setBranchMenuOpen(false);
                            onCheckoutBranch(b.name, true);
                          }}
                          className="w-full px-2.5 py-1.5 flex items-center justify-between hover:bg-[var(--jb-bg-hover)] text-left cursor-pointer"
                        >
                          <span className="font-mono-jb truncate pl-5 text-[var(--jb-text-secondary)]">
                            {b.name}
                          </span>
                          <span className="font-mono-jb text-[11px] text-[var(--jb-text-muted)] ml-2 shrink-0">
                            {b.commitHash}
                          </span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Changes Tree */}
        <div className="flex-1 overflow-y-auto py-1">
          {totalChanges === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-2 p-6 text-center text-[var(--jb-text-muted)]">
              <CheckCircle2 size={28} strokeWidth={1.4} className="text-[#6AAB73] opacity-70" />
              <div className="text-[12.5px] text-[var(--jb-text-secondary)]">工作区干净</div>
              <div className="text-[11.5px]">当前分支没有未提交的本地更改</div>
            </div>
          ) : (
            <>
              {/* Staged */}
              <div className="mb-1">
                <div className="px-2 py-1 flex items-center justify-between hover:bg-[var(--jb-bg-hover)]">
                  <button
                    onClick={() => setOpenStaged((v) => !v)}
                    className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--jb-text-primary)] cursor-pointer"
                  >
                    {openStaged ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>已暂存 (Staged)</span>
                    <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-[var(--jb-accent-soft)] text-[var(--jb-accent)]">
                      {staged.length}
                    </span>
                  </button>
                  {staged.length > 0 && (
                    <button
                      onClick={() => onUnstageFiles([])}
                      className="text-[11px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] px-1.5 py-0.5 rounded hover:bg-[var(--jb-bg-badge)] cursor-pointer"
                    >
                      全部取消
                    </button>
                  )}
                </div>
                {openStaged && staged.map((f) => renderWorkingFileRow(f, true))}
              </div>

              {/* Unstaged */}
              <div className="mb-1">
                <div className="px-2 py-1 flex items-center justify-between hover:bg-[var(--jb-bg-hover)]">
                  <button
                    onClick={() => setOpenUnstaged((v) => !v)}
                    className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--jb-text-primary)] cursor-pointer"
                  >
                    {openUnstaged ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                    <span>未暂存更改 (Changes)</span>
                    <span className="ml-1 px-1.5 rounded-full text-[10px] bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)]">
                      {unstaged.length}
                    </span>
                  </button>
                  {(unstaged.length > 0 || untracked.length > 0) && (
                    <button
                      onClick={() => onStageFiles([])}
                      className="text-[11px] text-[#6AAB73] hover:underline px-1.5 py-0.5 rounded hover:bg-[var(--jb-bg-badge)] cursor-pointer"
                    >
                      全部暂存
                    </button>
                  )}
                </div>
                {openUnstaged && unstaged.map((f) => renderWorkingFileRow(f, false))}
              </div>

              {/* Untracked */}
              {untracked.length > 0 && (
                <div className="mb-1">
                  <div className="px-2 py-1 flex items-center justify-between hover:bg-[var(--jb-bg-hover)]">
                    <button
                      onClick={() => setOpenUntracked((v) => !v)}
                      className="flex items-center gap-1 text-[11.5px] font-semibold text-[var(--jb-text-secondary)] cursor-pointer"
                    >
                      {openUntracked ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                      <span>未跟踪文件 (Untracked)</span>
                      <span className="ml-1 px-1.5 rounded-full text-[10px] bg-[var(--jb-bg-badge)] text-[var(--jb-text-muted)]">
                        {untracked.length}
                      </span>
                    </button>
                  </div>
                  {openUntracked && untracked.map((f) => renderWorkingFileRow(f, false))}
                </div>
              )}

              {/* Conflicted */}
              {conflicted.length > 0 && (
                <div className="mb-1">
                  <div className="px-2 py-1 text-[11.5px] font-semibold text-[#F75464]">
                    冲突文件 ({conflicted.length})
                  </div>
                  {conflicted.map((f) => renderWorkingFileRow(f, false))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Commit Box (JetBrains Style) */}
        <div
          className="p-2.5 border-t shrink-0 space-y-2"
          style={{
            backgroundColor: "var(--jb-bg-toolbar)",
            borderColor: "var(--jb-border)",
          }}
        >
          {/* Author Identity Banner */}
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-[var(--jb-text-muted)] truncate">
              提交者:{" "}
              <span className="text-[var(--jb-text-primary)] font-medium">
                {status?.userName || "未配置"}
              </span>{" "}
              <span className="font-mono-jb">&lt;{status?.userEmail || "-"}&gt;</span>
            </span>
            {identityMismatch(activeAccount, activeSummary) && (
              <button
                onClick={onApplyAccountIdentity}
                className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] border cursor-pointer"
                style={{
                  backgroundColor: "var(--jb-ref-head-bg)",
                  borderColor: "var(--jb-ref-head-border)",
                  color: "var(--jb-ref-head-text)",
                }}
                title={`一键同步为所属账号 ${activeAccount?.name}${activeAccount?.email ? ` <${activeAccount.email}>` : ""}`}
              >
                <AlertTriangle size={10} />
                同步账号
              </button>
            )}
          </div>

          <textarea
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入 Commit Message... (Ctrl+Enter 提交)"
            className="w-full p-2 rounded border text-[12px] resize-none font-mono-jb"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11.5px] text-[var(--jb-text-secondary)] cursor-pointer">
              <input
                type="checkbox"
                checked={amend}
                onChange={(e) => setAmend(e.target.checked)}
                className="accent-[#3574F0]"
              />
              <span>Amend</span>
            </label>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => handleCommit(false)}
                disabled={
                  !!busyAction || !message.trim() || (staged.length === 0 && !amend)
                }
                className="h-7 px-3 rounded text-[12px] font-medium text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                style={{ backgroundColor: "var(--jb-accent)" }}
              >
                <Send size={12} />
                <span>Commit</span>
              </button>
              {activeSummary?.hasRemote && (
                <button
                  onClick={() => handleCommit(true)}
                  disabled={
                    !!busyAction || !message.trim() || (staged.length === 0 && !amend)
                  }
                  className="h-7 px-2.5 rounded border text-[12px] text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  style={{ borderColor: "var(--jb-border)" }}
                  title="提交并推送到远程"
                >
                  <ArrowUpFromLine size={12} className="text-[#6AAB73]" />
                  <span>Commit &amp; Push</span>
                </button>
              )}
            </div>
          </div>

          {staged.length === 0 && totalChanges > 0 && !amend && (
            <div className="text-[11px] text-[var(--jb-text-muted)] flex items-center gap-1">
              <Sparkles size={11} />
              <span>请先勾选暂存要提交的文件，或点击“全部暂存”</span>
            </div>
          )}
        </div>
      </div>

      {/* Resizer */}
      <div className="jb-resizer-x" onMouseDown={startResize} />

      {/* Right: Live Diff Viewer */}
      <div className="flex-1 min-w-0 min-h-0">
        <DiffViewer
          diff={diff}
          loading={loadingDiff}
          titlePrefix={selectedFile ? (selectedFile.staged ? "Staged" : "Working Tree") : undefined}
        />
      </div>
    </div>
  );
};
