import React, { useMemo, useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  GitBranch,
  Tag,
  Globe,
  Plus,
  GitMerge,
  Trash2,
  CheckCircle2,
  Layers,
  CornerDownRight,
} from "lucide-react";
import type { BranchesAndTags, BranchInfo, TagInfo } from "../types/git";

interface BranchTreePaneProps {
  data: BranchesAndTags | null;
  selectedBranchFilter: string; // "__ALL__" or branch name
  selectedTag: TagInfo | null;
  onSelectBranchFilter: (branch: string) => void;
  onSelectTag: (tag: TagInfo | null) => void;
  onCheckoutBranch: (name: string, isRemote: boolean) => void;
  onMergeBranch: (name: string) => void;
  onDeleteBranch: (name: string) => void;
  onCreateBranch: () => void;
}

export const BranchTreePane: React.FC<BranchTreePaneProps> = ({
  data,
  selectedBranchFilter,
  selectedTag,
  onSelectBranchFilter,
  onSelectTag,
  onCheckoutBranch,
  onMergeBranch,
  onDeleteBranch,
  onCreateBranch,
}) => {
  const [openLocal, setOpenLocal] = useState(true);
  const [openRemote, setOpenRemote] = useState(true);
  const [openTags, setOpenTags] = useState(true);

  const remotesByGroup = useMemo(() => {
    const groups = new Map<string, BranchInfo[]>();
    for (const r of data?.remote ?? []) {
      const key = r.remoteName || "origin";
      const list = groups.get(key) ?? [];
      list.push(r);
      groups.set(key, list);
    }
    return Array.from(groups.entries());
  }, [data?.remote]);

  return (
    <div
      className="h-full flex flex-col min-h-0 select-none"
      style={{ backgroundColor: "var(--jb-bg-panel)" }}
    >
      {/* Header */}
      <div
        className="h-8 px-2.5 flex items-center justify-between border-b shrink-0"
        style={{ borderColor: "var(--jb-border)" }}
      >
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--jb-text-secondary)]">
          Branches
        </span>
        <button
          onClick={onCreateBranch}
          title="新建分支"
          className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
        >
          <Plus size={13} />
        </button>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto py-1 text-[12px]">
        {/* All Branches */}
        <button
          onClick={() => onSelectBranchFilter("__ALL__")}
          className={`w-full px-2.5 py-1 flex items-center gap-1.5 text-left transition-colors cursor-pointer ${
            selectedBranchFilter === "__ALL__"
              ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)] font-medium"
              : "text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)]"
          }`}
        >
          <Layers size={13} className="text-[#548AF7] shrink-0" />
          <span className="truncate">全部分支 (All)</span>
        </button>

        {/* HEAD */}
        {data && (
          <button
            onClick={() => onSelectBranchFilter("HEAD")}
            className={`w-full px-2.5 py-1 flex items-center gap-1.5 text-left transition-colors cursor-pointer ${
              selectedBranchFilter === "HEAD"
                ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)] font-medium"
                : "text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)]"
            }`}
          >
            <CheckCircle2 size={13} className="text-[#E5C07B] shrink-0" />
            <span className="truncate font-mono-jb">HEAD ({data.currentBranch})</span>
          </button>
        )}

        {/* Local Branches */}
        <div className="mt-1.5">
          <button
            onClick={() => setOpenLocal((v) => !v)}
            className="w-full px-2 py-1 flex items-center gap-1 text-[11px] font-semibold text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
          >
            {openLocal ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Local</span>
            <span className="ml-auto text-[10px] text-[var(--jb-text-muted)]">
              {data?.local.length ?? 0}
            </span>
          </button>

          {openLocal && (
            <div className="mt-0.5">
              {(data?.local ?? []).map((branch) => {
                const isSelected = selectedBranchFilter === branch.name;
                return (
                  <div
                    key={branch.fullName}
                    onClick={() => onSelectBranchFilter(branch.name)}
                    onDoubleClick={() => !branch.isCurrent && onCheckoutBranch(branch.name, false)}
                    className={`group pl-5 pr-1.5 py-1 flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                        : "hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-primary)]"
                    }`}
                    title={`${branch.name} (${branch.commitHash}) — 双击检出`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <GitBranch
                        size={12}
                        className="shrink-0"
                        style={{ color: branch.isCurrent ? "#E5C07B" : "#6AAB73" }}
                      />
                      <span
                        className={`font-mono-jb truncate ${
                          branch.isCurrent ? "font-semibold" : ""
                        }`}
                      >
                        {branch.name}
                      </span>
                      {branch.isCurrent && (
                        <span
                          className="text-[9px] px-1 rounded font-semibold shrink-0"
                          style={{
                            backgroundColor: "var(--jb-ref-head-bg)",
                            color: "var(--jb-ref-head-text)",
                          }}
                        >
                          HEAD
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {(branch.ahead > 0 || branch.behind > 0) && (
                        <span className="text-[10px] font-mono-jb mr-1 group-hover:hidden">
                          {branch.ahead > 0 && (
                            <span className="text-[#6AAB73]">↑{branch.ahead}</span>
                          )}
                          {branch.behind > 0 && (
                            <span className="text-[#548AF7] ml-0.5">↓{branch.behind}</span>
                          )}
                        </span>
                      )}
                      {!branch.isCurrent && (
                        <div className="hidden group-hover:flex items-center gap-0.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onCheckoutBranch(branch.name, false);
                            }}
                            title={`检出分支 ${branch.name}`}
                            className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#6AAB73] cursor-pointer"
                          >
                            <CornerDownRight size={12} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onMergeBranch(branch.name);
                            }}
                            title={`将 ${branch.name} 合并到当前分支`}
                            className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#548AF7] cursor-pointer"
                          >
                            <GitMerge size={12} />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onDeleteBranch(branch.name);
                            }}
                            title={`删除分支 ${branch.name}`}
                            className="p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#F75464] cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Remote Branches */}
        <div className="mt-2">
          <button
            onClick={() => setOpenRemote((v) => !v)}
            className="w-full px-2 py-1 flex items-center gap-1 text-[11px] font-semibold text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
          >
            {openRemote ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Remote</span>
            <span className="ml-auto text-[10px] text-[var(--jb-text-muted)]">
              {data?.remote.length ?? 0}
            </span>
          </button>

          {openRemote && (
            <div className="mt-0.5">
              {remotesByGroup.map(([remoteName, list]) => (
                <div key={remoteName}>
                  <div className="pl-5 pr-2 py-0.5 flex items-center gap-1 text-[11px] text-[var(--jb-text-muted)]">
                    <Globe size={11} />
                    <span>{remoteName}</span>
                  </div>
                  {list.map((branch) => {
                    const isSelected = selectedBranchFilter === branch.name;
                    const shortLabel = branch.name.startsWith(`${remoteName}/`)
                      ? branch.name.slice(remoteName.length + 1)
                      : branch.name;
                    return (
                      <div
                        key={branch.fullName}
                        onClick={() => onSelectBranchFilter(branch.name)}
                        onDoubleClick={() => onCheckoutBranch(branch.name, true)}
                        className={`group pl-8 pr-1.5 py-1 flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)]"
                            : "hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)]"
                        }`}
                        title={`${branch.name} — 双击检出为本地跟踪分支`}
                      >
                        <span className="font-mono-jb truncate">{shortLabel}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onCheckoutBranch(branch.name, true);
                          }}
                          title={`检出远程分支 ${branch.name}`}
                          className="hidden group-hover:block p-0.5 rounded hover:bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] hover:text-[#6AAB73] cursor-pointer"
                        >
                          <CornerDownRight size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Tags */}
        {(data?.tags.length ?? 0) > 0 && (
          <div className="mt-2">
            <button
              onClick={() => setOpenTags((v) => !v)}
              className="w-full px-2 py-1 flex items-center gap-1 text-[11px] font-semibold text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)] cursor-pointer"
            >
              {openTags ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>Tags</span>
              <span className="ml-auto text-[10px] text-[var(--jb-text-muted)]">
                {data?.tags.length ?? 0}
              </span>
            </button>
            {openTags && (
              <div className="mt-0.5">
                {(data?.tags ?? []).map((tag) => {
                  const isSelected = selectedTag?.name === tag.name;
                  return (
                    <button
                      key={tag.name}
                      onClick={() => onSelectTag(isSelected ? null : tag)}
                      title={`点击在提交历史中高亮 ${tag.name} (${tag.commitHash}) 对应的分支`}
                      className={`w-full pl-5 pr-2 py-1 flex items-center justify-between gap-1 text-left cursor-pointer transition-colors ${
                        isSelected
                          ? "bg-[var(--jb-bg-selected)] text-[var(--jb-text-primary)] font-medium"
                          : "hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)]"
                      }`}
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Tag
                          size={11}
                          className="shrink-0"
                          style={{ color: isSelected ? "#E5C07B" : "var(--jb-text-muted)" }}
                        />
                        <span className="font-mono-jb truncate">{tag.name}</span>
                      </span>
                      <span className="font-mono-jb text-[10px] text-[var(--jb-text-muted)] shrink-0">
                        {tag.commitHash}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
