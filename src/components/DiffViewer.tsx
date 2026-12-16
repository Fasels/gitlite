import React, { useMemo, useState } from "react";
import { Columns2, Rows3, Copy, Check, X, FileCode2, AlertCircle } from "lucide-react";
import type { DiffLine, FileDiff } from "../types/git";

interface DiffViewerProps {
  diff: FileDiff | null;
  loading?: boolean;
  onClose?: () => void;
  titlePrefix?: string;
}

interface SideBySideRow {
  left: DiffLine | null;
  right: DiffLine | null;
}

function buildSideBySideRows(lines: DiffLine[]): SideBySideRow[] {
  const rows: SideBySideRow[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.kind === "context" || line.kind === "meta") {
      rows.push({ left: line, right: line });
      i++;
      continue;
    }
    const dels: DiffLine[] = [];
    const adds: DiffLine[] = [];
    while (i < lines.length && lines[i].kind === "del") {
      dels.push(lines[i]);
      i++;
    }
    while (i < lines.length && lines[i].kind === "add") {
      adds.push(lines[i]);
      i++;
    }
    const maxLen = Math.max(dels.length, adds.length);
    for (let k = 0; k < maxLen; k++) {
      rows.push({
        left: dels[k] ?? null,
        right: adds[k] ?? null,
      });
    }
  }
  return rows;
}

export const DiffViewer: React.FC<DiffViewerProps> = ({
  diff,
  loading,
  onClose,
  titlePrefix,
}) => {
  const [mode, setMode] = useState<"side-by-side" | "unified">("side-by-side");
  const [copied, setCopied] = useState(false);

  const sideBySideHunks = useMemo(() => {
    if (!diff) return [];
    return diff.hunks.map((h) => ({
      header: h.header,
      rows: buildSideBySideRows(h.lines),
    }));
  }, [diff]);

  const handleCopy = () => {
    if (!diff) return;
    const text =
      diff.raw ||
      diff.hunks
        .map(
          (h) =>
            `${h.header}\n` +
            h.lines
              .map((l) => `${l.kind === "add" ? "+" : l.kind === "del" ? "-" : " "}${l.content}`)
              .join("\n")
        )
        .join("\n");
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  if (loading) {
    return (
      <div
        className="h-full flex items-center justify-center text-[12px]"
        style={{ backgroundColor: "var(--jb-bg-editor)", color: "var(--jb-text-muted)" }}
      >
        正在加载差异内容...
      </div>
    );
  }

  if (!diff) {
    return (
      <div
        className="h-full flex flex-col items-center justify-center gap-2 text-[12px]"
        style={{ backgroundColor: "var(--jb-bg-editor)", color: "var(--jb-text-muted)" }}
      >
        <FileCode2 size={28} strokeWidth={1.4} className="opacity-40" />
        <span>选择任意变更文件以查看代码差异 (Diff)</span>
      </div>
    );
  }

  return (
    <div
      className="h-full flex flex-col min-h-0"
      style={{ backgroundColor: "var(--jb-bg-editor)" }}
    >
      {/* Header */}
      <div
        className="h-8 px-3 flex items-center justify-between border-b shrink-0 gap-2"
        style={{
          backgroundColor: "var(--jb-bg-panel)",
          borderColor: "var(--jb-border)",
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <FileCode2 size={13} className="text-[#548AF7] shrink-0" />
          {titlePrefix && (
            <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--jb-bg-badge)] text-[var(--jb-text-secondary)] shrink-0">
              {titlePrefix}
            </span>
          )}
          <span className="font-mono-jb text-[12px] text-[var(--jb-text-primary)] truncate">
            {diff.oldPath ? `${diff.oldPath} → ${diff.filePath}` : diff.filePath}
          </span>
          <span className="font-mono-jb text-[11px] shrink-0 flex items-center gap-1.5 ml-1">
            <span style={{ color: "var(--jb-git-added)" }}>+{diff.additions}</span>
            <span style={{ color: "var(--jb-git-conflict)" }}>-{diff.deletions}</span>
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <div
            className="flex items-center rounded border overflow-hidden"
            style={{ borderColor: "var(--jb-border)" }}
          >
            <button
              onClick={() => setMode("side-by-side")}
              title="并排对比 (Side-by-Side)"
              className={`px-2 py-0.5 text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                mode === "side-by-side"
                  ? "bg-[var(--jb-accent)] text-white"
                  : "text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)]"
              }`}
            >
              <Columns2 size={12} />
              <span>并排</span>
            </button>
            <button
              onClick={() => setMode("unified")}
              title="统一视图 (Unified)"
              className={`px-2 py-0.5 text-[11px] flex items-center gap-1 cursor-pointer transition-colors ${
                mode === "unified"
                  ? "bg-[var(--jb-accent)] text-white"
                  : "text-[var(--jb-text-secondary)] hover:bg-[var(--jb-bg-hover)]"
              }`}
            >
              <Rows3 size={12} />
              <span>统一</span>
            </button>
          </div>

          <button
            onClick={handleCopy}
            title="复制 Diff"
            className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
          >
            {copied ? <Check size={13} className="text-[#6AAB73]" /> : <Copy size={13} />}
          </button>

          {onClose && (
            <button
              onClick={onClose}
              title="关闭 Diff 视图"
              className="p-1 rounded hover:bg-[var(--jb-bg-hover)] text-[var(--jb-text-secondary)] hover:text-[var(--jb-text-primary)] cursor-pointer"
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto font-mono-jb text-[12px] leading-[19px] select-text">
        {diff.isBinary ? (
          <div className="p-6 flex items-center gap-2 text-[var(--jb-text-muted)]">
            <AlertCircle size={15} />
            <span>二进制文件，无法显示文本差异。</span>
          </div>
        ) : diff.hunks.length === 0 ? (
          <div className="p-6 text-[var(--jb-text-muted)]">
            {diff.isTruncated ? "文件过大，已跳过文本对比预览。" : "无文本内容变更（可能仅权限变更或空文件）。"}
          </div>
        ) : mode === "unified" ? (
          <div className="min-w-max">
            {diff.hunks.map((hunk, hIdx) => (
              <div key={hIdx}>
                <div
                  className="px-3 py-0.5 text-[11px] border-y select-none"
                  style={{
                    backgroundColor: "var(--jb-diff-hunk-bg)",
                    color: "var(--jb-diff-hunk-text)",
                    borderColor: "var(--jb-border-subtle)",
                  }}
                >
                  {hunk.header}
                </div>
                {hunk.lines.map((line, lIdx) => {
                  const bg =
                    line.kind === "add"
                      ? "var(--jb-diff-add-bg)"
                      : line.kind === "del"
                      ? "var(--jb-diff-del-bg)"
                      : "transparent";
                  const gutterBg =
                    line.kind === "add"
                      ? "var(--jb-diff-add-gutter)"
                      : line.kind === "del"
                      ? "var(--jb-diff-del-gutter)"
                      : "transparent";
                  const prefix = line.kind === "add" ? "+" : line.kind === "del" ? "-" : " ";
                  return (
                    <div key={lIdx} className="flex" style={{ backgroundColor: bg }}>
                      <span
                        className="w-11 pr-2 text-right select-none shrink-0 text-[11px]"
                        style={{ color: "var(--jb-text-muted)", backgroundColor: gutterBg }}
                      >
                        {line.oldLine ?? ""}
                      </span>
                      <span
                        className="w-11 pr-2 text-right select-none shrink-0 text-[11px] border-r"
                        style={{
                          color: "var(--jb-text-muted)",
                          backgroundColor: gutterBg,
                          borderColor: "var(--jb-border-subtle)",
                        }}
                      >
                        {line.newLine ?? ""}
                      </span>
                      <span
                        className="w-5 text-center select-none shrink-0"
                        style={{
                          color:
                            line.kind === "add"
                              ? "var(--jb-git-added)"
                              : line.kind === "del"
                              ? "var(--jb-git-conflict)"
                              : "var(--jb-text-muted)",
                        }}
                      >
                        {prefix}
                      </span>
                      <span className="whitespace-pre pr-4 text-[var(--jb-text-primary)]">
                        {line.content}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          /* Side-by-Side View (JetBrains Diff Style) */
          <div className="min-w-[820px]">
            {sideBySideHunks.map((hunk, hIdx) => (
              <div key={hIdx}>
                <div
                  className="px-3 py-0.5 text-[11px] border-y select-none"
                  style={{
                    backgroundColor: "var(--jb-diff-hunk-bg)",
                    color: "var(--jb-diff-hunk-text)",
                    borderColor: "var(--jb-border-subtle)",
                  }}
                >
                  {hunk.header}
                </div>
                {hunk.rows.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-2">
                    {/* Left (Old) */}
                    <div
                      className="flex border-r min-w-0 overflow-hidden"
                      style={{
                        borderColor: "var(--jb-border)",
                        backgroundColor:
                          row.left?.kind === "del"
                            ? "var(--jb-diff-del-bg)"
                            : !row.left
                            ? "var(--jb-bg-panel)"
                            : "transparent",
                      }}
                    >
                      <span
                        className="w-10 pr-2 text-right select-none shrink-0 text-[11px]"
                        style={{
                          color: "var(--jb-text-muted)",
                          backgroundColor:
                            row.left?.kind === "del" ? "var(--jb-diff-del-gutter)" : "transparent",
                        }}
                      >
                        {row.left?.oldLine ?? ""}
                      </span>
                      <span className="px-2 whitespace-pre text-[var(--jb-text-primary)]">
                        {row.left?.content ?? ""}
                      </span>
                    </div>

                    {/* Right (New) */}
                    <div
                      className="flex min-w-0 overflow-hidden"
                      style={{
                        backgroundColor:
                          row.right?.kind === "add"
                            ? "var(--jb-diff-add-bg)"
                            : !row.right
                            ? "var(--jb-bg-panel)"
                            : "transparent",
                      }}
                    >
                      <span
                        className="w-10 pr-2 text-right select-none shrink-0 text-[11px]"
                        style={{
                          color: "var(--jb-text-muted)",
                          backgroundColor:
                            row.right?.kind === "add" ? "var(--jb-diff-add-gutter)" : "transparent",
                        }}
                      >
                        {row.right?.newLine ?? ""}
                      </span>
                      <span className="px-2 whitespace-pre text-[var(--jb-text-primary)]">
                        {row.right?.content ?? ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
