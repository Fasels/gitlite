import React from "react";
import type { CommitGraphRow } from "../utils/graphLayout";

interface CommitGraphSvgProps {
  row: CommitGraphRow;
  totalLanes: number;
  rowHeight?: number;
  laneWidth?: number;
}

export const CommitGraphSvg: React.FC<CommitGraphSvgProps> = ({
  row,
  totalLanes,
  rowHeight = 28,
  laneWidth = 14,
}) => {
  const paddingLeft = 10;
  const width = Math.max(28, paddingLeft * 2 + (Math.min(totalLanes, 10) - 1) * laneWidth + 6);
  const cy = rowHeight / 2;
  const xFor = (lane: number) => paddingLeft + lane * laneWidth;
  const cx = xFor(row.lane);

  return (
    <svg
      width={width}
      height={rowHeight}
      viewBox={`0 0 ${width} ${rowHeight}`}
      className="shrink-0 block overflow-visible"
    >
      {/* Pass-through rails */}
      {row.segments
        .filter((s) => s.kind === "passthrough")
        .map((seg, i) => {
          const x = xFor(seg.fromLane);
          return (
            <line
              key={`pt-${i}`}
              x1={x}
              y1={0}
              x2={x}
              y2={rowHeight}
              stroke={seg.color}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          );
        })}

      {/* Incoming edges (top -> node) */}
      {row.segments
        .filter((s) => s.kind === "incoming")
        .map((seg, i) => {
          const x1 = xFor(seg.fromLane);
          const x2 = xFor(seg.toLane);
          if (x1 === x2) {
            return (
              <line
                key={`in-${i}`}
                x1={x1}
                y1={0}
                x2={x2}
                y2={cy}
                stroke={seg.color}
                strokeWidth={1.8}
              />
            );
          }
          const d = `M ${x1} 0 C ${x1} ${cy * 0.65}, ${x2} ${cy * 0.35}, ${x2} ${cy}`;
          return (
            <path
              key={`in-${i}`}
              d={d}
              fill="none"
              stroke={seg.color}
              strokeWidth={1.8}
            />
          );
        })}

      {/* Outgoing edges (node -> bottom) */}
      {row.segments
        .filter((s) => s.kind === "outgoing")
        .map((seg, i) => {
          const x1 = xFor(seg.fromLane);
          const x2 = xFor(seg.toLane);
          if (x1 === x2) {
            return (
              <line
                key={`out-${i}`}
                x1={x1}
                y1={cy}
                x2={x2}
                y2={rowHeight}
                stroke={seg.color}
                strokeWidth={1.8}
              />
            );
          }
          const d = `M ${x1} ${cy} C ${x1} ${cy + (rowHeight - cy) * 0.65}, ${x2} ${
            cy + (rowHeight - cy) * 0.35
          }, ${x2} ${rowHeight}`;
          return (
            <path
              key={`out-${i}`}
              d={d}
              fill="none"
              stroke={seg.color}
              strokeWidth={1.8}
            />
          );
        })}

      {/* Commit Node Circle */}
      {row.isHead && (
        <circle
          cx={cx}
          cy={cy}
          r={6.5}
          fill="none"
          stroke="#E5C07B"
          strokeWidth={1.4}
          opacity={0.9}
        />
      )}

      {row.isMerge ? (
        <>
          <circle
            cx={cx}
            cy={cy}
            r={4.2}
            fill="var(--jb-bg-editor)"
            stroke={row.color}
            strokeWidth={2}
          />
          <circle cx={cx} cy={cy} r={1.6} fill={row.color} />
        </>
      ) : (
        <circle
          cx={cx}
          cy={cy}
          r={3.8}
          fill={row.color}
          stroke="var(--jb-bg-editor)"
          strokeWidth={1.2}
        />
      )}
    </svg>
  );
};
