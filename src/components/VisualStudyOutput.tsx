"use client";

import { useMemo } from "react";

type VisualMode = "text" | "diagram" | "mindmap" | "graph" | "summary";

type MindBranch = {
  title: string;
  items: string[];
};

function parseMindMap(content: string): { root: string; branches: MindBranch[] } | null {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith("```"));

  let root = "";
  const branches: MindBranch[] = [];
  let current: MindBranch | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const h1 = /^#\s+(.+)/.exec(trimmed);
    const h2 = /^#{2,3}\s+(.+)/.exec(trimmed);
    const topBullet = /^(?:[-*•]|\d+\.)\s+(.+)/.exec(line);
    const subBullet = /^\s{2,}(?:[-*•]|\d+\.)\s+(.+)/.exec(line);

    if (h1 && !root) {
      root = h1[1].replace(/[*_`]/g, "").trim();
    } else if (h2) {
      current = { title: h2[1].replace(/[*_`]/g, "").trim(), items: [] };
      branches.push(current);
    } else if (subBullet && current) {
      current.items.push(subBullet[1].replace(/[*_`]/g, "").trim());
    } else if (topBullet) {
      if (!root && branches.length === 0 && !line.startsWith(" ")) {
        root = topBullet[1].replace(/[*_`]/g, "").trim();
      } else {
        const clean = topBullet[1].replace(/[*_`]/g, "").trim();
        if (!current || line.match(/^[^\s]/)) {
          current = { title: clean, items: [] };
          branches.push(current);
        } else {
          current.items.push(clean);
        }
      }
    }
  }

  const usable = branches.filter((b) => b.title).slice(0, 6);
  if (usable.length < 2) return null;
  return { root: root || "Concept Map", branches: usable };
}

function parseTableSeries(content: string): { xLabel: string; yLabel: string; points: { x: number; y: number; label: string }[] } | null {
  const rows = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|") && l.endsWith("|"));
  if (rows.length < 4) return null;

  const parseRow = (row: string) =>
    row
      .slice(1, -1)
      .split("|")
      .map((cell) => cell.trim());

  const headers = parseRow(rows[0]);
  if (headers.length < 2) return null;
  const dataRows = rows.slice(2).map(parseRow);
  const points: { x: number; y: number; label: string }[] = [];

  for (const cells of dataRows) {
    const xVal = Number(cells[0]?.replace(/[^0-9.-]/g, ""));
    const yVal = Number(cells[1]?.replace(/[^0-9.-]/g, ""));
    if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
      points.push({ x: xVal, y: yVal, label: cells[0] });
    }
  }

  if (points.length < 2) return null;
  return {
    xLabel: headers[0] || "x",
    yLabel: headers[1] || "y",
    points: points.slice(0, 16),
  };
}

const NODE_COLORS = ["#ea580c", "#16a34a", "#0284c7", "#9333ea", "#d97706", "#0f766e"];

export default function VisualStudyOutput({
  content,
  visualMode,
}: {
  content: string;
  visualMode?: VisualMode;
}) {
  const mindMap = useMemo(
    () => (visualMode === "mindmap" || visualMode === "diagram" ? parseMindMap(content) : null),
    [content, visualMode],
  );
  const graphData = useMemo(
    () => (visualMode === "graph" ? parseTableSeries(content) : null),
    [content, visualMode],
  );

  if (mindMap) {
    const W = 680;
    const H = Math.max(260, mindMap.branches.length * 64 + 40);
    const rootX = 110;
    const rootY = H / 2;
    const branchX = 330;

    return (
      <div className="visual-study-card">
        <div className="visual-study-head">
          <span>{visualMode === "diagram" ? "Visual Flow Diagram" : "Interactive Mind Map"}</span>
          <small>{mindMap.branches.length} branches</small>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="visual-study-svg" role="img" aria-label={mindMap.root}>
          {mindMap.branches.map((branch, idx) => {
            const by = ((idx + 0.5) / mindMap.branches.length) * (H - 30) + 15;
            const color = NODE_COLORS[idx % NODE_COLORS.length];
            const mx = (rootX + branchX) / 2;
            const label = branch.title.length > 26 ? `${branch.title.slice(0, 25)}…` : branch.title;
            const sub = branch.items[0]
              ? (branch.items[0].length > 34 ? `${branch.items[0].slice(0, 33)}…` : branch.items[0])
              : "";
            return (
              <g key={branch.title}>
                <path
                  d={`M ${rootX + 64} ${rootY} C ${mx} ${rootY}, ${mx} ${by}, ${branchX} ${by}`}
                  fill="none"
                  stroke={color}
                  strokeWidth="2.2"
                  strokeOpacity="0.65"
                />
                <rect x={branchX} y={by - 19} width="205" height="38" rx="10" fill="var(--panel)" stroke={color} strokeWidth="1.5" />
                <text x={branchX + 12} y={by + (sub ? -2 : 4)} fontSize="12" fontWeight="650" fill="var(--text)">{label}</text>
                {sub && <text x={branchX + 12} y={by + 12} fontSize="10" fill="var(--muted)">{sub}</text>}
                {branch.items.length > 1 && (
                  <>
                    <line x1={branchX + 205} y1={by} x2={branchX + 230} y2={by} stroke={color} strokeOpacity="0.5" strokeWidth="1.5" />
                    <rect x={branchX + 230} y={by - 14} width="102" height="28" rx="8" fill="var(--panel-2)" stroke="var(--line)" />
                    <text x={branchX + 240} y={by + 4} fontSize="10.5" fill="var(--muted)">+{branch.items.length - 1} notes</text>
                  </>
                )}
              </g>
            );
          })}
          <rect x="14" y={rootY - 26} width="160" height="52" rx="14" fill="var(--craft-accent, #ea580c)" />
          <text x="94" y={rootY + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#ffffff">
            {mindMap.root.length > 20 ? `${mindMap.root.slice(0, 19)}…` : mindMap.root}
          </text>
        </svg>
      </div>
    );
  }

  if (graphData) {
    const W = 620;
    const H = 240;
    const padX = 48;
    const padY = 26;
    const xs = graphData.points.map((p) => p.x);
    const ys = graphData.points.map((p) => p.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;

    const coords = graphData.points.map((p) => ({
      ...p,
      cx: padX + ((p.x - minX) / spanX) * (W - padX * 2),
      cy: H - padY - ((p.y - minY) / spanY) * (H - padY * 2),
    }));

    const d = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.cx.toFixed(1)} ${c.cy.toFixed(1)}`).join(" ");

    return (
      <div className="visual-study-card">
        <div className="visual-study-head">
          <span>Plotted Graph ({graphData.yLabel} vs {graphData.xLabel})</span>
          <small>{coords.length} points</small>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} className="visual-study-svg" role="img" aria-label="Plotted graph">
          <line x1={padX} y1={H - padY} x2={W - padX} y2={H - padY} stroke="var(--line)" strokeWidth="1.2" />
          <line x1={padX} y1={padY} x2={padX} y2={H - padY} stroke="var(--line)" strokeWidth="1.2" />
          <path d={d} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          {coords.map((c, i) => (
            <g key={i}>
              <circle cx={c.cx} cy={c.cy} r="4.5" fill="var(--craft-accent, #ea580c)" stroke="var(--panel)" strokeWidth="1.5" />
              <text x={c.cx} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--quiet)">{c.label}</text>
            </g>
          ))}
        </svg>
      </div>
    );
  }

  return null;
}
