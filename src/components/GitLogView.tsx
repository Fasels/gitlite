import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  User,
  GitBranch,
  Tag,
  X,
  PanelLeft,
  ChevronDown,
  Loader2,
} from "lucide-react";
import type {
  BranchesAndTags,
  CommitDetail,
  CommitNode,
  FileDiff,
  TagInfo,
} from "../types/git";
import { computeCommitGraph } from "../utils/graphLayout";
import { formatExactDate, formatRelativeTime } from "../utils/format";
import { BranchTreePane } from "./BranchTreePane";
import { CommitGraphSvg } from "./CommitGraphSvg";
import { CommitDetailPane } from "./CommitDetailPane";
import { DiffViewer } from "./DiffViewer";

interface GitLogViewProps {
  branches: BranchesAndTags | null;
  commits: CommitNode[];
  hasMore: boolean;
  loadingCommits: boolean;
  selectedBranchFilter: string;
  selectedTag: TagInfo | null;
  searchQuery: string;
  authorFilter: string;
  selectedCommitHash: string | null;
  commitDetail: CommitDetail | null;
  loadingDetail: boolean;
  selectedFilePath: string | null;
  fileDiff: FileDiff | null;
  loadingDiff: boolean;
  onBranchFilterChange: (branch: string) => void;
  onSelectTag: (tag: TagInfo | null) => void;
  onSearchChange: (q: string) => void;
  onAuthorFilterChange: (a: string) => void;
  onSelectCommit: (hash: string) => void;
  onSelectFile: (filePath: string) => void;
  onCloseDiff: () => void;
  onLoadMore: () => void;
  onCheckoutBranch: (name: string, isRemote: boolean) => void;
  onMergeBranch: (name: string) => void;
  onDeleteBranch: (name: string) => void;
  onCreateBranch: (startPoint?: string) => void;
}

export const GitLogView: React.FC<GitLogViewProps> = ({
  branches,
  commits,
  hasMore,
  loadingCommits,
  selectedBranchFilter,
  selectedTag,
  searchQuery,
  authorFilter,
  selectedCommitHash,
  commitDetail,
  loadingDetail,
  selectedFilePath,
  fileDiff,
  loadingDiff,
  onBranchFilterChange,
  onSelectTag,
  onSearchChange,
  onAuthorFilterChange,
  onSelectCommit,
  onSelectFile,
  onCloseDiff,
  onLoadMore,
  onCheckoutBranch,
  onMergeBranch,
  onDeleteBranch,
  onCreateBranch,
}) => {
  const [showBranchPane, setShowBranchPane] = useState(true);
  const [branchPaneWidth, setBranchPaneWidth] = useState(210);
  const [detailPaneWidth, setDetailPaneWidth] = useState(330);
  const [diffPaneHeight, setDiffPaneHeight] = useState(280);
  const listRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const { rows: graphRows, totalLanes } = useMemo(
    () => computeCommitGraph(commits),
    [commits]
  );

  // Compute the target commit hash and full ancestor lineage for the selected Tag
  const tagHighlight = useMemo(() => {
    if (!selectedTag || commits.length === 0) return null;
    const byHash = new Map<string, CommitNode>();
    for (const c of commits) {
      byHash.set(c.hash, c);
    }
    const target = commits.find(
      (c) =>
        c.refs.some((r) => r.kind === "tag" && r.name === selectedTag.name) ||
        c.shortHash === selectedTag.commitHash ||
        c.hash.startsWith(selectedTag.commitHash)
    );
    if (!target) return null;

    const lineage = new Set<string>();
    const queue: string[] = [target.hash];
    while (queue.length > 0) {
      const h = queue.shift()!;
      if (lineage.has(h)) continue;
      lineage.add(h);
      const node = byHash.get(h);
      if (node) {
        for (const p of node.parents) {
          if (!lineage.has(p)) queue.push(p);
        }
      }
    }
    return {
      targetHash: target.hash,
      lineage,
    };
  }, [selectedTag, commits]);

  // Smoothly scroll the tag's target commit into view when a tag is selected
  useEffect(() => {
    if (!tagHighlight) return;
    const el = rowRefs.current[tagHighlight.targetHash];
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [tagHighlight]);

  // Drag resize helper
  const startResizeX = (
    e: React.MouseEvent,
    currentWidth: number,
    setter: (v: number) => void,
    min: number,
    max: number,
    invert = false
  ) => {
    e.preventDefault();
    const startX = e.clientX;
    const onMove = (ev: MouseEvent) => {
      const delta = invert ? startX - ev.clientX : ev.clientX - startX;
      setter(Math.min(max, Math.max(min, currentWidth + delta)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const startResizeY = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const initial = diffPaneHeight;
    const onMove = (ev: MouseEvent) => {
      const delta = startY - ev.clientY;
      setDiffPaneHeight(Math.min(540, Math.max(160, initial + delta)));
    };
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // Keyboard up/down navigation in commit log
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (commits.length === 0) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const idx = commits.findIndex((c) => c.hash === selectedCommitHash);
        const nextIdx =
          e.key === "ArrowDown"
            ? Math.min(commits.length - 1, idx + 1)
            : Math.max(0, idx - 1);
        if (commits[nextIdx]) {
          onSelectCommit(commits[nextIdx].hash);
        }
      }
    };
    el.addEventListener("keydown", onKeyDown);
    return () => el.removeEventListener("keydown", onKeyDown);
  }, [commits, selectedCommitHash, onSelectCommit]);

  const handleJumpToCommit = (hash: string) => {
    const found = commits.find((c) => c.hash === hash || c.hash.startsWith(hash));
    if (found) {
      onSelectCommit(found.hash);
    }
  };

  const showDiffDrawer = selectedFilePath !== null;

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      {/* JetBrains Git Log Filter Toolbar */}
      <div
        className="h-9 px-2 flex items-center gap-2 border-b shrink-0"
        style={{
          backgroundColor: "var(--jb-bg-panel)",
          borderColor: "var(--jb-border)",
        }}
      >
        <button
          onClick={() => setShowBranchPane((v) => !v)}
          title={showBranchPane ? "隐藏分支面板" : "显示分支面板"}
          className={`p-1 rounded cursor-pointer transition-colors ${
            showBranchPane
              ? "bg-[var(--jb-accent-soft)] text-[var(--jb-accent)]"
              : "text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)]"
          }`}
        >
          <PanelLeft size={14} />
        </button>

        {/* Text / Hash Search */}
        <div className="relative flex-1 max-w-[300px]">
          <Search
            size={13}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)]"
          />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索提交信息或 Hash..."
            className="w-full h-6.5 pl-7 pr-6 rounded border text-[12px]"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Branch Filter Chip */}
        <div
          className="h-6.5 px-2 rounded border flex items-center gap-1.5 text-[11.5px]"
          style={{
            backgroundColor: "var(--jb-bg-input)",
            borderColor: "var(--jb-border)",
          }}
        >
          <GitBranch size={12} className="text-[#548AF7]" />
          <span className="text-[var(--jb-text-muted)]">Branch:</span>
          <span className="font-mono-jb text-[var(--jb-text-primary)] max-w-[130px] truncate">
            {selectedBranchFilter === "__ALL__" ? "All" : selectedBranchFilter}
          </span>
          {selectedBranchFilter !== "__ALL__" && (
            <button
              onClick={() => onBranchFilterChange("__ALL__")}
              className="text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer"
              title="清除分支筛选"
            >
              <X size={11} />
            </button>
          )}
        </div>

        {/* Highlighted Tag Chip */}
        {selectedTag && (
          <div
            className="h-6.5 px-2 rounded border flex items-center gap-1.5 text-[11.5px]"
            style={{
              backgroundColor: "var(--jb-ref-head-bg)",
              borderColor: "var(--jb-ref-head-border)",
              color: "var(--jb-ref-head-text)",
            }}
          >
            <Tag size={11} />
            <span className="font-mono-jb font-medium max-w-[120px] truncate">
              {selectedTag.name}
            </span>
            <button
              onClick={() => onSelectTag(null)}
              className="hover:opacity-75 cursor-pointer"
              title="清除 Tag 高亮"
            >
              <X size={11} />
            </button>
          </div>
        )}

        {/* Author Filter */}
        <div className="relative w-44">
          <User
            size={12}
            className="absolute left-2 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)]"
          />
          <input
            value={authorFilter}
            onChange={(e) => onAuthorFilterChange(e.target.value)}
            placeholder="按作者筛选..."
            className="w-full h-6.5 pl-6 pr-6 rounded border text-[12px]"
            style={{
              backgroundColor: "var(--jb-bg-input)",
              borderColor: "var(--jb-border)",
              color: "var(--jb-text-primary)",
            }}
          />
          {authorFilter && (
            <button
              onClick={() => onAuthorFilterChange("")}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[var(--jb-text-muted)] hover:text-[var(--jb-text-primary)] cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>

        <div className="ml-auto text-[11px] text-[var(--jb-text-muted)] font-mono-jb hidden md:block">
          {commits.length} commits{hasMore ? "+" : ""}
        </div>
      </div>

      {/* Main Split: Top (3-Pane Git Log) + Optional Bottom (Diff Drawer) */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Pane 1: Branches Tree */}
          {showBranchPane && (
            <>
              <div
                style={{ width: branchPaneWidth }}
                className="shrink min-w-[150px] h-full min-h-0"
              >
                <BranchTreePane
                  data={branches}
                  selectedBranchFilter={selectedBranchFilter}
                  selectedTag={selectedTag}
                  onSelectBranchFilter={onBranchFilterChange}
                  onSelectTag={onSelectTag}
                  onCheckoutBranch={onCheckoutBranch}
                  onMergeBranch={onMergeBranch}
                  onDeleteBranch={onDeleteBranch}
                  onCreateBranch={() => onCreateBranch()}
                />
              </div>
              <div
                className="jb-resizer-x"
                onMouseDown={(e) =>
                  startResizeX(e, branchPaneWidth, setBranchPaneWidth, 150, 340, false)
                }
              />
            </>
          )}

          {/* Pane 2: Commit Graph + History Table */}
          <div
            ref={listRef}
            tabIndex={0}
            className="flex-1 flex flex-col min-w-[260px] min-h-0 outline-none"
            style={{ backgroundColor: "var(--jb-bg-editor)" }}
          >
            {/* Table Column Header */}
            <div
              className="h-7 px-2 flex items-center border-b text-[11px] font-medium text-[var(--jb-text-muted)] shrink-0"
              style={{
                backgroundColor: "var(--jb-bg-panel)",
                borderColor: "var(--jb-border)",
              }}
            >
              <div className="flex-1 min-w-0 pl-1">Commit Graph / Message</div>
              <div className="w-32 shrink-0 px-2 hidden sm:block">Author</div>
              <div className="w-28 shrink-0 px-2 text-right hidden md:block">Date</div>
              <div className="w-18 shrink-0 px-2 text-right font-mono-jb">Hash</div>
            </div>

            {/* Commit Rows */}
            <div className="flex-1 overflow-y-auto">
              {loadingCommits && commits.length === 0 ? (
                <div className="h-40 flex items-center justify-center gap-2 text-[12px] text-[var(--jb-text-muted)]">
                  <Loader2 size={15} className="animate-spin" />
                  <span>正在加载提交历史...</span>
                </div>
              ) : commits.length === 0 ? (
                <div className="h-40 flex items-center justify-center text-[12px] text-[var(--jb-text-muted)]">
                  没有匹配的提交记录
                </div>
              ) : (
                <>
                  {commits.map((commit, idx) => {
                    const graphRow = graphRows[idx];
                    const isSelected = commit.hash === selectedCommitHash;
                    const isTagTarget = tagHighlight?.targetHash === commit.hash;
                    const isInTagLineage = tagHighlight?.lineage.has(commit.hash) ?? false;
                    const isDimmedByTag = Boolean(tagHighlight && !isInTagLineage);

                    return (
                      <div
                        key={commit.hash}
                        ref={(el) => {
                          rowRefs.current[commit.hash] = el;
                        }}
                        onClick={() => onSelectCommit(commit.hash)}
                        className={`h-7 px-2 flex items-center cursor-pointer border-b border-transparent border-l-2 transition-all ${
                          isTagTarget
                            ? "border-l-[#E5C07B] bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                            : isSelected
                            ? "border-l-[#3574F0] bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                            : isInTagLineage
                            ? "border-l-[#548AF7] bg-[var(--jb-accent-soft)]/30 hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)]"
                            : "border-l-transparent hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)]"
                        } ${isDimmedByTag ? "opacity-35 hover:opacity-80" : ""}`}
                      >
                        {/* Graph + Ref Badges + Subject */}
                        <div className="flex-1 flex items-center min-w-0 h-full overflow-hidden">
                          {graphRow && (
                            <CommitGraphSvg
                              row={graphRow}
                              totalLanes={totalLanes}
                              rowHeight={28}
                            />
                          )}

                          {/* Ref Pills (JetBrains Style) */}
                          {commit.refs.length > 0 && (
                            <div className="flex items-center gap-1 mr-1.5 shrink-0">
                              {commit.refs.slice(0, 3).map((r, rIdx) => {
                                const isHighlightedTagPill =
                                  r.kind === "tag" && selectedTag?.name === r.name;
                                return (
                                  <span
                                    key={`${r.kind}-${r.name}-${rIdx}`}
                                    onClick={(e) => {
                                      if (r.kind === "tag") {
                                        e.stopPropagation();
                                        const matched = branches?.tags.find(
                                          (t) => t.name === r.name
                                        ) ?? {
                                          name: r.name,
                                          commitHash: commit.shortHash,
                                          message: commit.subject,
                                          timestamp: commit.authorTimestamp,
                                        };
                                        onSelectTag(isHighlightedTagPill ? null : matched);
                                      }
                                    }}
                                    className={`inline-flex items-center gap-0.5 px-1.5 h-[18px] rounded-[3px] text-[10.5px] font-mono-jb border leading-none whitespace-nowrap ${
                                      isHighlightedTagPill
                                        ? "ring-1 ring-[#E5C07B] font-semibold"
                                        : ""
                                    }`}
                                    style={{
                                      backgroundColor:
                                        r.isHead || isHighlightedTagPill
                                          ? "var(--jb-ref-head-bg)"
                                          : r.kind === "local"
                                          ? "var(--jb-ref-local-bg)"
                                          : r.kind === "remote"
                                          ? "var(--jb-ref-remote-bg)"
                                          : "var(--jb-ref-tag-bg)",
                                      borderColor:
                                        r.isHead || isHighlightedTagPill
                                          ? "var(--jb-ref-head-border)"
                                          : r.kind === "local"
                                          ? "var(--jb-ref-local-border)"
                                          : r.kind === "remote"
                                          ? "var(--jb-ref-remote-border)"
                                          : "var(--jb-ref-tag-border)",
                                      color:
                                        r.isHead || isHighlightedTagPill
                                          ? "var(--jb-ref-head-text)"
                                          : r.kind === "local"
                                          ? "var(--jb-ref-local-text)"
                                          : r.kind === "remote"
                                          ? "var(--jb-ref-remote-text)"
                                          : "var(--jb-ref-tag-text)",
                                    }}
                                  >
                                    {r.kind === "tag" ? (
                                      <Tag size={9} />
                                    ) : (
                                      <GitBranch size={9} />
                                    )}
                                    {r.isHead && (
                                      <span className="font-bold mr-0.5">HEAD →</span>
                                    )}
                                    <span className="max-w-[125px] truncate">{r.name}</span>
                                  </span>
                                );
                              })}
                              {commit.refs.length > 3 && (
                                <span className="text-[10px] text-[var(--jb-text-muted)]">
                                  +{commit.refs.length - 3}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Subject */}
                          <span
                            className={`text-[12.5px] truncate ${
                              commit.parents.length > 1
                                ? "text-[var(--jb-text-secondary)]"
                                : "text-[var(--jb-text-primary)]"
                            }`}
                            title={commit.subject}
                          >
                            {commit.subject}
                          </span>
                        </div>

                        {/* Author */}
                        <div
                          className="w-32 shrink-0 px-2 text-[11.5px] text-[var(--jb-text-secondary)] truncate hidden sm:block"
                          title={`${commit.authorName} <${commit.authorEmail}>`}
                        >
                          {commit.authorName}
                        </div>

                        {/* Date */}
                        <div
                          className="w-28 shrink-0 px-2 text-[11.5px] text-[var(--jb-text-muted)] text-right truncate hidden md:block"
                          title={formatExactDate(commit.authorTimestamp)}
                        >
                          {formatRelativeTime(commit.authorTimestamp)}
                        </div>

                        {/* Short Hash */}
                        <div className="w-18 shrink-0 px-2 text-[11.5px] font-mono-jb text-[var(--jb-text-muted)] text-right">
                          {commit.shortHash}
                        </div>
                      </div>
                    );
                  })}

                  {hasMore && (
                    <div className="py-2.5 flex justify-center">
                      <button
                        onClick={onLoadMore}
                        disabled={loadingCommits}
                        className="flex items-center gap-1.5 px-3 py-1 rounded border text-[12px] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
                        style={{ borderColor: "var(--jb-border)" }}
                      >
                        {loadingCommits ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <ChevronDown size={13} />
                        )}
                        <span>加载更多提交</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Pane 3: Commit Details + Changed Files */}
          <div
            className="jb-resizer-x"
            onMouseDown={(e) =>
              startResizeX(e, detailPaneWidth, setDetailPaneWidth, 250, 520, true)
            }
          />
          <div
            style={{ width: detailPaneWidth }}
            className="shrink min-w-[220px] h-full min-h-0"
          >
            <CommitDetailPane
              detail={commitDetail}
              loading={loadingDetail}
              selectedFilePath={selectedFilePath}
              onSelectFile={onSelectFile}
              onJumpToCommit={handleJumpToCommit}
              onCreateBranchFromCommit={(h) => onCreateBranch(h)}
            />
          </div>
        </div>

        {/* Expandable Bottom Diff Viewer Drawer */}
        {showDiffDrawer && (
          <>
            <div className="jb-resizer-y" onMouseDown={startResizeY} />
            <div style={{ height: diffPaneHeight }} className="shrink-0 min-h-0">
              <DiffViewer
                diff={fileDiff}
                loading={loadingDiff}
                onClose={onCloseDiff}
                titlePrefix={commitDetail?.shortHash}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
};
