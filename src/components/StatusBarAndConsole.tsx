import React from "react";
import {
  Terminal,
  Trash2,
  X,
  CheckCircle2,
  XCircle,
  GitBranch,
  User,
} from "lucide-react";
import type { Account, ConsoleEntry, RepoEntry, RepoSummary } from "../types/git";

interface StatusBarAndConsoleProps {
  consoleOpen: boolean;
  onToggleConsole: () => void;
  logs: ConsoleEntry[];
  onClearLogs: () => void;
  activeAccount: Account | null;
  activeRepo: RepoEntry | null;
  activeSummary: RepoSummary | null;
  busyAction: string | null;
}

export const StatusBarAndConsole: React.FC<StatusBarAndConsoleProps> = ({
  consoleOpen,
  onToggleConsole,
  logs,
  onClearLogs,
  activeAccount,
  activeRepo,
  activeSummary,
  busyAction,
}) => {
  const lastLog = logs[0] ?? null;

  return (
    <div className="shrink-0 flex flex-col">
      {/* Collapsible JetBrains Git Console Drawer */}
      {consoleOpen && (
        <div
          className="h-44 border-t flex flex-col"
          style={{
            backgroundColor: "var(--jb-bg-editor)",
            borderColor: "var(--jb-border)",
          }}
        >
          <div
            className="h-7 px-2.5 flex items-center justify-between border-b shrink-0"
            style={{
              backgroundColor: "var(--jb-bg-panel)",
              borderColor: "var(--jb-border)",
            }}
          >
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-secondary)]">
              <Terminal size={12} className="text-[#548AF7]" />
              <span>Git Console</span>
              <span className="text-[var(--jb-text-muted)] font-normal">({logs.length})</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onClearLogs}
                title="清空日志"
                className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer"
              >
                <Trash2 size={12} />
              </button>
              <button
                onClick={onToggleConsole}
                title="关闭控制台"
                className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer"
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2 font-mono-jb text-[11.5px] space-y-1.5 select-text">
            {logs.length === 0 ? (
              <div className="text-[var(--jb-text-muted)]">
                暂无 Git 命令执行记录。执行 Checkout、Commit、Pull、Push 等操作将在此显示详细输出。
              </div>
            ) : (
              logs.map((entry) => (
                <div
                  key={entry.id}
                  className="p-1.5 rounded border border-[var(--jb-border-subtle)] bg-[var(--jb-bg-panel)]/50"
                >
                  <div className="flex items-center gap-2">
                    {entry.success ? (
                      <CheckCircle2 size={12} className="text-[#6AAB73] shrink-0" />
                    ) : (
                      <XCircle size={12} className="text-[#F75464] shrink-0" />
                    )}
                    <span className="text-[10.5px] text-[var(--jb-text-muted)] shrink-0">
                      {new Date(entry.timestamp).toLocaleTimeString()}
                    </span>
                    <span className="text-[var(--jb-text-primary)] font-medium truncate">
                      $ {entry.command}
                    </span>
                  </div>
                  {entry.output && (
                    <pre
                      className={`mt-1 pl-5 whitespace-pre-wrap text-[11px] leading-relaxed ${
                        entry.success ? "text-[var(--jb-text-secondary)]" : "text-[#F75464]"
                      }`}
                    >
                      {entry.output}
                    </pre>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* JetBrains 24px Bottom Status Bar */}
      <footer
        className="h-6 px-2.5 border-t flex items-center justify-between text-[11px] select-none shrink-0"
        style={{
          backgroundColor: "var(--jb-bg-toolbar)",
          borderColor: "var(--jb-border)",
          color: "var(--jb-text-secondary)",
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onToggleConsole}
            className="flex items-center gap-1 hover:text-[var(--jb-text-primary)] cursor-pointer shrink-0"
          >
            <Terminal size={11} />
            <span>Console</span>
          </button>

          {busyAction ? (
            <span className="text-[#548AF7] truncate">正在执行: {busyAction}...</span>
          ) : lastLog ? (
            <span
              className={`truncate font-mono-jb ${
                lastLog.success ? "text-[var(--jb-text-muted)]" : "text-[#F75464]"
              }`}
              title={lastLog.output || lastLog.command}
            >
              {lastLog.command}
            </span>
          ) : (
            <span className="text-[var(--jb-text-muted)] truncate">
              {activeRepo ? activeRepo.path : "就绪"}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {activeSummary?.isGitRepo && (
            <span className="flex items-center gap-1 font-mono-jb">
              <User size={11} className="text-[var(--jb-text-muted)]" />
              <span>
                {activeSummary.effectiveUserName || activeAccount?.name || "-"} &lt;
                {activeSummary.effectiveUserEmail || activeAccount?.email || "-"}&gt;
              </span>
            </span>
          )}
          {activeSummary?.isGitRepo && (
            <span className="flex items-center gap-1 font-mono-jb text-[var(--jb-text-primary)]">
              <GitBranch size={11} className="text-[#548AF7]" />
              <span>{activeSummary.currentBranch}</span>
            </span>
          )}
        </div>
      </footer>
    </div>
  );
};
