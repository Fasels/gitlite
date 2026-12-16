import type { CommitNode } from "../types/git";

// JetBrains Git Log branch lane colors
export const GRAPH_PALETTE = [
  "#548AF7", // IntelliJ Blue
  "#57965C", // Green
  "#C77DBB", // Orchid Purple
  "#D5B778", // Amber Gold
  "#2AACB8", // Cyan Teal
  "#E06C75", // Coral Red
  "#CF8E6D", // Warm Orange
  "#9876AA", // Violet
];

export interface GraphSegment {
  fromLane: number;
  toLane: number;
  color: string;
  /** 'top-to-node' | 'node-to-bottom' | 'pass-through' */
  kind: "incoming" | "outgoing" | "passthrough";
}

export interface CommitGraphRow {
  hash: string;
  lane: number;
  color: string;
  isMerge: boolean;
  isHead: boolean;
  segments: GraphSegment[];
  maxLane: number;
}

interface ActiveLane {
  expectedHash: string;
  color: string;
}

/**
 * Computes JetBrains-style compact topological commit graph geometry.
 * Each commit row receives its node lane, color, incoming edges (top half),
 * outgoing edges to parents (bottom half), and pass-through vertical rails.
 */
export function computeCommitGraph(commits: CommitNode[]): {
  rows: CommitGraphRow[];
  totalLanes: number;
} {
  const active: (ActiveLane | null)[] = [];
  let colorCursor = 0;
  let globalMaxLane = 0;

  const nextColor = () => {
    const c = GRAPH_PALETTE[colorCursor % GRAPH_PALETTE.length];
    colorCursor++;
    return c;
  };

  const rows: CommitGraphRow[] = [];

  for (const commit of commits) {
    // 1. Find all active lanes expecting this commit hash
    const matchingIndices: number[] = [];
    for (let i = 0; i < active.length; i++) {
      if (active[i]?.expectedHash === commit.hash) {
        matchingIndices.push(i);
      }
    }

    let nodeLane: number;
    let nodeColor: string;
    const segments: GraphSegment[] = [];

    if (matchingIndices.length > 0) {
      nodeLane = matchingIndices[0];
      nodeColor = active[nodeLane]!.color;

      // Incoming segments from all lanes converging onto this commit
      for (const idx of matchingIndices) {
        segments.push({
          fromLane: idx,
          toLane: nodeLane,
          color: active[idx]!.color,
          kind: "incoming",
        });
      }
      // Clear extra converging lanes
      for (let k = 1; k < matchingIndices.length; k++) {
        active[matchingIndices[k]] = null;
      }
    } else {
      // New branch tip — allocate leftmost free slot
      const freeIdx = active.findIndex((s) => s === null);
      if (freeIdx !== -1) {
        nodeLane = freeIdx;
      } else {
        nodeLane = active.length;
        active.push(null);
      }
      nodeColor = nextColor();
    }

    // Snapshot non-matching active lanes for pass-through rails
    const passthroughLanes: { lane: number; color: string }[] = [];
    for (let i = 0; i < active.length; i++) {
      if (i === nodeLane) continue;
      const slot = active[i];
      if (slot !== null) {
        passthroughLanes.push({ lane: i, color: slot.color });
      }
    }

    // 2. Assign parents for outgoing edges (bottom half of row)
    if (commit.parents.length === 0) {
      active[nodeLane] = null;
    } else {
      const firstParent = commit.parents[0];
      // Does another active lane already expect firstParent?
      const existingFirstIdx = active.findIndex(
        (s, idx) => idx !== nodeLane && s?.expectedHash === firstParent
      );

      if (existingFirstIdx !== -1) {
        // Merge line into existing lane for firstParent
        segments.push({
          fromLane: nodeLane,
          toLane: existingFirstIdx,
          color: nodeColor,
          kind: "outgoing",
        });
        active[nodeLane] = null;
      } else {
        // Continue straight down in same lane
        active[nodeLane] = { expectedHash: firstParent, color: nodeColor };
        segments.push({
          fromLane: nodeLane,
          toLane: nodeLane,
          color: nodeColor,
          kind: "outgoing",
        });
      }

      // Secondary parents (merge commits)
      for (let p = 1; p < commit.parents.length; p++) {
        const parentHash = commit.parents[p];
        const existingIdx = active.findIndex((s) => s?.expectedHash === parentHash);
        if (existingIdx !== -1) {
          segments.push({
            fromLane: nodeLane,
            toLane: existingIdx,
            color: active[existingIdx]!.color,
            kind: "outgoing",
          });
        } else {
          let targetLane = active.findIndex((s) => s === null);
          if (targetLane === -1) {
            targetLane = active.length;
            active.push(null);
          }
          const branchColor = nextColor();
          active[targetLane] = { expectedHash: parentHash, color: branchColor };
          segments.push({
            fromLane: nodeLane,
            toLane: targetLane,
            color: branchColor,
            kind: "outgoing",
          });
        }
      }
    }

    // Add pass-through lines (straight vertical rails through the whole row)
    for (const pt of passthroughLanes) {
      segments.push({
        fromLane: pt.lane,
        toLane: pt.lane,
        color: pt.color,
        kind: "passthrough",
      });
    }

    // Trim trailing nulls to keep graph width compact
    while (active.length > 0 && active[active.length - 1] === null) {
      active.pop();
    }

    let rowMax = nodeLane;
    for (const seg of segments) {
      rowMax = Math.max(rowMax, seg.fromLane, seg.toLane);
    }
    globalMaxLane = Math.max(globalMaxLane, rowMax);

    rows.push({
      hash: commit.hash,
      lane: nodeLane,
      color: nodeColor,
      isMerge: commit.parents.length > 1,
      isHead: commit.refs.some((r) => r.isHead),
      segments,
      maxLane: rowMax,
    });
  }

  return {
    rows,
    totalLanes: Math.max(1, globalMaxLane + 1),
  };
}
