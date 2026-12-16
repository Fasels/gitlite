import React, { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  RefreshCw,
  FolderOpen,
  Sun,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Terminal,
  CloudDownload,
  AlertTriangle,
} from "lucide-react";
import type { Account, RepoEntry, RepoSummary } from "../types/git";
import { isTauriRuntime } from "../services/gitService";
import { identityMismatch } from "../utils/format";

interface TopToolbarProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  consoleOpen: boolean;
  onToggleConsole: () => void;
  isPreviewMode: boolean;
  activeAccount: Account | null;
  activeRepo: RepoEntry | null;
  activeSummary: RepoSummary | null;
  busyAction: string | null;
  repoReady: boolean;
  onRefresh: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
  onOpenInExplorer: () => void;
}

export const TopToolbar: React.FC<TopToolbarProps> = ({
  theme,
  onToggleTheme,
  sidebarOpen,
  onToggleSidebar,
  consoleOpen,
  onToggleConsole,
  isPreviewMode,
  activeAccount,
  activeRepo,
  activeSummary,
  busyAction,
  repoReady,
  onRefresh,
  onFetch,
  onPull,
  onPush,
  onOpenInExplorer,
}) => {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let active = true;
    let unlisten: (() => void) | undefined;
    const appWindow = getCurrentWindow();

    const syncMaximized = async () => {
      try {
        const maximized = await appWindow.isMaximized();
        if (active) setIsMaximized(maximized);
      } catch {
        // ignore window state query failures
      }
    };

    void syncMaximized();
    appWindow
      .onResized(() => {
        void syncMaximized();
      })
      .then((fn) => {
        if (active) {
          unlisten = fn;
        } else {
          fn();
        }
      })
      .catch(() => {
        // ignore listener setup failures
      });

    return () => {
      active = false;
      unlisten?.();
    };
  }, []);

  const handleMinimize = () => {
    if (!isTauriRuntime()) return;
    void getCurrentWindow().minimize();
  };

  const handleToggleMaximize = () => {
    if (!isTauriRuntime()) return;
    void getCurrentWindow().toggleMaximize();
  };

  const handleClose = () => {
    if (!isTauriRuntime()) return;
    void getCurrentWindow().close();
  };

  const showVcsActions = repoReady && activeRepo && activeSummary?.isGitRepo && activeSummary.hasRemote;

  return (
    <header
      data-tauri-drag-region
      className="h-10 flex items-center pl-2.5 pr-0 shrink-0 border-b select-none"
      style={{
        backgroundColor: "var(--jb-bg-toolbar)",
        borderColor: "var(--jb-border)",
      }}
    >
      {/* Left: Sidebar Toggle + Brand + Fetch/Pull/Push + Utility Buttons */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          onClick={onToggleSidebar}
          title={sidebarOpen ? "隐藏侧边栏" : "显示侧边栏"}
          className="p-1.5 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
        >
          {sidebarOpen ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
        </button>

        {/* Brand */}
        <div
          data-tauri-drag-region
          className="flex items-center gap-1.5 pr-2 border-r border-[var(--jb-border)]"
        >
          <div
            className="w-5 h-5 rounded flex items-center justify-center text-[11px] font-bold text-white shadow-xs pointer-events-none"
            style={{
              background: "linear-gradient(135deg, #3574F0 0%, #9876AA 100%)",
            }}
          >
            G
          </div>
          <span className="font-semibold text-[13px] tracking-tight text-[var(--jb-text-primary)] pointer-events-none">
            GitLite
          </span>
        </div>

        {/* VCS Action Buttons: Fetch / Pull / Push */}
        {showVcsActions && (
          <>
            <div className="flex items-center gap-0.5">
              <button
                onClick={onFetch}
                disabled={!!busyAction}
                title="Fetch (git fetch --all --prune)"
                className="flex items-center gap-1 h-7 px-2 rounded text-[12px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <CloudDownload size={14} className={busyAction === "fetch" ? "animate-pulse text-[#548AF7]" : ""} />
                <span className="hidden xl:inline">Fetch</span>
              </button>
              <button
                onClick={onPull}
                disabled={!!busyAction}
                title="Pull (更新项目)"
                className="flex items-center gap-1 h-7 px-2 rounded text-[12px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ArrowDownToLine size={14} className={busyAction === "pull" ? "animate-bounce text-[#548AF7]" : "text-[#548AF7]"} />
                <span className="hidden xl:inline">Pull</span>
              </button>
              <button
                onClick={onPush}
                disabled={!!busyAction}
                title="Push (推送提交)"
                className="flex items-center gap-1 h-7 px-2 rounded text-[12px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                <ArrowUpFromLine size={14} className={busyAction === "push" ? "animate-bounce text-[#6AAB73]" : "text-[#6AAB73]"} />
                <span className="hidden xl:inline">Push</span>
              </button>
            </div>
            <div className="h-4 w-px bg-[var(--jb-border)] mx-0.5 shrink-0" />
          </>
        )}

        {/* Utility Buttons continuing after Push: Refresh, Open Folder, Console, Theme */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={onRefresh}
            disabled={!!busyAction}
            title="刷新当前仓库状态 (F5)"
            className="p-1.5 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
          >
            <RefreshCw size={14} className={busyAction === "refresh" ? "animate-spin" : ""} />
          </button>

          {activeRepo && (
            <button
              onClick={onOpenInExplorer}
              title="在文件资源管理器中打开"
              className="p-1.5 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
            >
              <FolderOpen size={14} />
            </button>
          )}

          <button
            onClick={onToggleConsole}
            title="切换 Git 控制台日志"
            className={`p-1.5 rounded transition-colors cursor-pointer ${
              consoleOpen
                ? "bg-[var(--jb-accent-soft)] text-[var(--jb-accent)]"
                : "hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)]"
            }`}
          >
            <Terminal size={14} />
          </button>

          <button
            onClick={onToggleTheme}
            title={theme === "dark" ? "切换为 JetBrains 亮色主题" : "切换为 JetBrains 暗色主题"}
            className="p-1.5 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>

        {identityMismatch(activeAccount, activeSummary) && (
          <span
            className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border shrink-0"
            style={{
              backgroundColor: "var(--jb-ref-head-bg)",
              borderColor: "var(--jb-ref-head-border)",
              color: "var(--jb-ref-head-text)",
            }}
            title="仓库的 Git 身份或 SSH 密钥与所属账号不一致"
          >
            <AlertTriangle size={11} />
            身份未同步
          </span>
        )}

        {isPreviewMode && (
          <span
            className="px-2 py-0.5 rounded text-[11px] font-medium border shrink-0"
            style={{
              backgroundColor: "var(--jb-accent-soft)",
              borderColor: "var(--jb-border-focus)",
              color: "var(--jb-accent)",
            }}
            title="当前在浏览器预览模式下运行（演示数据），使用 pnpm tauri dev 可操作本地真实 Git 仓库"
          >
            Preview Mode
          </span>
        )}
      </div>

      {/* Middle: Draggable Title Bar Spacer */}
      <div data-tauri-drag-region className="flex-1 h-full min-w-8" />

      {/* Right: Windows-style Window Controls (Minimize / Maximize / Close) */}
      <div className="flex items-center h-full shrink-0">
        <button
          type="button"
          onClick={handleMinimize}
          aria-label="最小化"
          title="最小化"
          className="w-[46px] h-full flex items-center justify-center text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path d="M1 5.5H9" stroke="currentColor" strokeWidth="1.15" />
          </svg>
        </button>

        <button
          type="button"
          onClick={handleToggleMaximize}
          aria-label={isMaximized ? "向下还原" : "最大化"}
          title={isMaximized ? "向下还原" : "最大化"}
          className="w-[46px] h-full flex items-center justify-center text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] hover:text-[var(--jb-text-primary)] transition-colors cursor-pointer"
        >
          {isMaximized ? (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <path
                d="M2.5 3.5V1.5H8.5V7.5H6.5"
                stroke="currentColor"
                strokeWidth="1.15"
              />
              <rect
                x="1.5"
                y="3.5"
                width="5"
                height="5"
                stroke="currentColor"
                strokeWidth="1.15"
              />
            </svg>
          ) : (
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
              <rect
                x="1.5"
                y="1.5"
                width="7"
                height="7"
                stroke="currentColor"
                strokeWidth="1.15"
              />
            </svg>
          )}
        </button>

        <button
          type="button"
          onClick={handleClose}
          aria-label="关闭"
          title="关闭"
          className="w-[46px] h-full flex items-center justify-center text-[var(--jb-text-secondary)] hover:bg-[#e81123] hover:text-white transition-colors cursor-pointer"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
            <path
              d="M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
};
