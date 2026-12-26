"use client";

import { useMemo, useRef } from "react";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function resolveSvgCssVars(svgEl: SVGSVGElement): string {
  const style = getComputedStyle(svgEl);
  const fallback: Record<string, string> = {
    "--craft-accent": "#ea580c",
    "--panel": "#171c28",
    "--panel-2": "#1f2536",
    "--line": "#334155",
    "--line-soft": "#243041",
    "--text": "#f1f5f9",
    "--muted": "#cbd5e1",
    "--quiet": "#94a3b8",
  };
  let markup = new XMLSerializer().serializeToString(svgEl);
  markup = markup.replace(/var\((--[a-zA-Z0-9-]+)(?:,\s*([^)]+))?\)/g, (_m, name: string, fb?: string) => {
    const val = style.getPropertyValue(name).trim();
    return val || (fb ? fb.trim() : fallback[name] || "#64748b");
  });
  return markup;
}

function downloadSvgAsPng(svgEl: SVGSVGElement | null, filename: string) {
  if (!svgEl) return;
  const vb = svgEl.viewBox.baseVal;
  const width = Math.max(400, Math.ceil(vb?.width || svgEl.clientWidth || 700));
  const height = Math.max(200, Math.ceil(vb?.height || svgEl.clientHeight || 300));
  const scale = 2;
  const bg = getComputedStyle(svgEl.closest(".visual-study-card") || document.body).backgroundColor || "#141722";
  const xml = resolveSvgCssVars(svgEl);
  const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  const img = new Image();
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = bg && bg !== "rgba(0, 0, 0, 0)" ? bg : "#141722";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) triggerDownload(pngBlob, `${filename}.png`);
        else triggerDownload(svgBlob, `${filename}.svg`);
      }, "image/png");
    } else {
      triggerDownload(svgBlob, `${filename}.svg`);
    }
    URL.revokeObjectURL(svgUrl);
  };
  img.onerror = () => {
    triggerDownload(svgBlob, `${filename}.svg`);
    URL.revokeObjectURL(svgUrl);
  };
  img.src = svgUrl;
}

function downloadTextOutline(filename: string, title: string, lines: string[]) {
  const body = `${title}\n${"=".repeat(Math.min(48, title.length))}\n\n${lines.join("\n")}\n`;
  triggerDownload(new Blob([body], { type: "text/plain;charset=utf-8" }), `${filename}.txt`);
}

function slugFile(label: string, fallback: string): string {
  const clean = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 36);
  return clean || fallback;
}

export type VisualMode = "auto" | "text" | "diagram" | "mindmap" | "graph" | "summary";

type MindBranch = {
  title: string;
  items: string[];
};

const SUB_DIGITS: Record<string, string> = {
  "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄",
  "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉",
  "+": "₊", "-": "₋", "=": "₌", "(": "₍", ")": "₎",
};

const SUP_DIGITS: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
  "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
  "+": "⁺", "-": "⁻",
};

function toUnicodeScript(raw: string, map: Record<string, string>): string {
  return [...raw].map((ch) => map[ch] ?? ch).join("");
}

function stripMd(text: string): string {
  return text
    .replace(/\*\*/g, "")
    .replace(/__|`/g, "")
    .replace(/\$([^$]+)\$/g, "$1")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\rightarrow|\\to/g, "→")
    .replace(/\\leftarrow/g, "←")
    .replace(/\\leftrightarrow/g, "↔")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\geq|\\ge/g, "≥")
    .replace(/\\leq|\\le/g, "≤")
    .replace(/\\neq|\\ne/g, "≠")
    .replace(/_\{([^}]+)\}/g, (_m, s: string) => toUnicodeScript(s, SUB_DIGITS))
    .replace(/_([0-9+\-])/g, (_m, s: string) => toUnicodeScript(s, SUB_DIGITS))
    .replace(/\^\{([^}]+)\}/g, (_m, s: string) => toUnicodeScript(s, SUP_DIGITS))
    .replace(/\^([0-9+\-])/g, (_m, s: string) => toUnicodeScript(s, SUP_DIGITS))
    .replace(/\s+/g, " ")
    .trim();
}

function extractSection(content: string, headingRegex: RegExp): string[] {
  const lines = content.replace(/```[\s\S]*?```/g, "").split(/\r?\n/);
  const out: string[] = [];
  let active = false;
  for (const raw of lines) {
    const trimmed = raw.trim();
    const headingMatch = /^(?:#{1,4}\s+|\*\*([^*]+)\*\*:?\s*$)(.*)/.exec(trimmed);
    if (headingMatch) {
      const headingText = stripMd(headingMatch[1] || headingMatch[2] || "");
      if (headingRegex.test(headingText)) {
        active = true;
        continue;
      }
      if (active && /^#{1,3}\s+/.test(trimmed)) {
        break;
      }
    }
    if (active && trimmed) {
      const cleaned = stripMd(trimmed.replace(/^(?:[-*•+]|\d+[.)])\s+/, ""));
      if (cleaned.length >= 6 && !/^\|[-:\s|]+\|$/.test(trimmed)) {
        out.push(cleaned.replace(/^\|\s*|\s*\|$/g, "").replace(/\s*\|\s*/g, " — "));
      }
    }
  }
  return out.slice(0, 8);
}

function parseMindMap(content: string): { root: string; branches: MindBranch[] } {
  const withoutFences = content.replace(/```[\s\S]*?```/g, "");
  const rawLines = withoutFences.split(/\r?\n/);

  let root = "";
  const branches: MindBranch[] = [];
  let current: MindBranch | null = null;

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed || /^[-=]{3,}$/.test(trimmed)) continue;

    const h1 = /^#\s+(.+)/.exec(trimmed);
    const h2 = /^#{2,4}\s+(.+)/.exec(trimmed);
    const boldHeading = /^\*\*([^*:]{2,60}):?\*\*:?\s*$/.exec(trimmed);
    const bulletMatch = /^(\s*)(?:[-*•+]|\d+[.)])\s+(.+)/.exec(raw);

    if (h1 && !root) {
      root = stripMd(h1[1]);
    } else if (h2) {
      const title = stripMd(h2[1]);
      if (/^(image|visual)\s+reference|cheat\s*sheet|quick\s*recall/i.test(title)) {
        current = null;
        continue;
      }
      current = { title, items: [] };
      branches.push(current);
    } else if (boldHeading) {
      const title = stripMd(boldHeading[1]);
      if (/^(image|visual)\s+reference|cheat\s*sheet|quick\s*recall/i.test(title)) {
        current = null;
        continue;
      }
      current = { title, items: [] };
      branches.push(current);
    } else if (bulletMatch) {
      const indent = bulletMatch[1].replace(/\t/g, "  ").length;
      const text = stripMd(bulletMatch[2]);
      if (!text) continue;
      if (indent >= 2 && current) {
        current.items.push(text);
      } else if (current && current.items.length < 4 && text.includes(":") && text.length > 35) {
        current.items.push(text);
      } else {
        const splitIdx = text.indexOf(":");
        if (splitIdx > 2 && splitIdx < 38) {
          current = {
            title: text.slice(0, splitIdx).trim(),
            items: [text.slice(splitIdx + 1).trim()].filter(Boolean),
          };
          branches.push(current);
        } else {
          current = { title: text, items: [] };
          branches.push(current);
        }
      }
    } else if (current && trimmed.length < 120) {
      current.items.push(stripMd(trimmed));
    } else if (!root && trimmed.length < 60) {
      root = stripMd(trimmed);
    }
  }

  if (branches.length < 2) {
    const fallbackItems = withoutFences
      .split(/\n+|(?<=[.!?])\s+/)
      .map(stripMd)
      .filter((s) => s.length >= 16)
      .slice(0, 6);

    const safeBranches = fallbackItems.map((line, i) => ({
      title: `Point ${i + 1}`,
      items: [line],
    }));

    return { root: root || "Key Concept", branches: safeBranches };
  }

  return {
    root: root || "Concept Map",
    branches: branches.filter((b) => b.title).slice(0, 7),
  };
}

function isProcessLike(content: string, branches: MindBranch[]): boolean {
  const joined = `${branches.map((b) => b.title).join(" ")} ${content.slice(0, 1400)}`;
  return /\b(step\s*\d|stage\s*\d|phase\s*\d|first|second|third|then|cycle|process|sequence|workflow|propagation|mitosis|photosynthesis|digestion|pathway)\b/i.test(
    joined,
  );
}

function parseEquationPoints(content: string): { label: string; points: { x: number; y: number; label: string }[] } | null {
  const eqMatch = /(?:y|f\(x\))\s*=\s*([+-]?\s*\d*\.?\d*)\s*\*?\s*x(?:\^2|²)?\s*([+-]\s*\d+\.?\d*)?/i.exec(
    content.replace(/\$|\s+/g, " "),
  );
  if (!eqMatch) return null;

  const isQuad = /x\s*(?:\^2|²)/i.test(eqMatch[0]);
  const aRaw = eqMatch[1].replace(/\s+/g, "");
  const a = aRaw === "" || aRaw === "+" ? 1 : aRaw === "-" ? -1 : Number(aRaw);
  const b = eqMatch[2] ? Number(eqMatch[2].replace(/\s+/g, "")) : 0;
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  const xs = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  const points = xs.map((x) => {
    const y = isQuad ? a * x * x + b : a * x + b;
    return { x, y: Math.round(y * 100) / 100, label: String(x) };
  });
  return { label: eqMatch[0].trim(), points };
}

function parseTableSeries(content: string): { xLabel: string; yLabel: string; points: { x: number; y: number; label: string }[] } | null {
  // 1) Genuine numeric Markdown table: | x | y |
  const rows = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.startsWith("|") && l.endsWith("|"));
  if (rows.length >= 3) {
    const parseRow = (row: string) =>
      row
        .slice(1, -1)
        .split("|")
        .map((cell) => stripMd(cell));

    const headers = parseRow(rows[0]);
    if (headers.length >= 2) {
      const startIdx = /^[-:\s|]+$/.test(rows[1]) ? 2 : 1;
      const points: { x: number; y: number; label: string }[] = [];
      for (const row of rows.slice(startIdx)) {
        const cells = parseRow(row);
        const rawX = cells[0]?.replace(/,/g, "").trim() || "";
        const rawY = cells[1]?.replace(/,/g, "").trim() || "";
        const xNumMatch = /^-?\d+(?:\.\d+)?/.exec(rawX);
        const yNumMatch = /^-?\d+(?:\.\d+)?/.exec(rawY);
        if (xNumMatch && yNumMatch) {
          const xVal = Number(xNumMatch[0]);
          const yVal = Number(yNumMatch[0]);
          if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
            points.push({ x: xVal, y: yVal, label: rawX.slice(0, 8) });
          }
        }
      }
      if (points.length >= 3) {
        return { xLabel: headers[0] || "x", yLabel: headers[1] || "y", points: points.slice(0, 16) };
      }
    }
  }

  // 2) Genuine coordinate pairs like (-2, -3), (0, 1), (2, 5)
  const pairMatches = [...content.matchAll(/\(\s*([+-]?\d+\.?\d*)\s*,\s*([+-]?\d+\.?\d*)\s*\)/g)];
  if (pairMatches.length >= 3) {
    const points = pairMatches.slice(0, 16).map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
      label: m[1],
    }));
    return { xLabel: "x", yLabel: "y", points };
  }

  // 3) Genuine mathematical equation (e.g. y = 2x + 1, y = x^2 - 3)
  const eq = parseEquationPoints(content);
  if (eq) {
    return { xLabel: "x", yLabel: eq.label, points: eq.points };
  }

  // Return null for qualitative topics (e.g. micropropagation, definitions, history) — never fake a graph!
  return null;
}

const NODE_COLORS = ["#ea580c", "#16a34a", "#0284c7", "#9333ea", "#d97706", "#0f766e", "#e11d48"];

function GraphCard({ graphData }: { graphData: { xLabel: string; yLabel: string; points: { x: number; y: number; label: string }[] } }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 620;
  const H = 240;
  const padX = 52;
  const padY = 28;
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
  const areaD = `${d} L ${coords[coords.length - 1].cx.toFixed(1)} ${H - padY} L ${coords[0].cx.toFixed(1)} ${H - padY} Z`;

  return (
    <div className="visual-study-card">
      <div className="visual-study-head">
        <span>Plotted Graph ({graphData.yLabel} vs {graphData.xLabel})</span>
        <div className="visual-study-actions">
          <small>{coords.length} pts</small>
          <button
            type="button"
            className="visual-download-btn"
            onClick={() => downloadSvgAsPng(svgRef.current, slugFile(`${graphData.yLabel}-vs-${graphData.xLabel}`, "student-os-graph"))}
            title="Download graph as PNG"
          >
            Download
          </button>
        </div>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="visual-study-svg" role="img" aria-label="Plotted graph">
        <defs>
          <linearGradient id="vsoGraphFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--craft-accent, #ea580c)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--craft-accent, #ea580c)" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padY + (H - padY * 2) * t;
          const val = Math.round((maxY - spanY * t) * 10) / 10;
          return (
            <g key={t}>
              <line x1={padX} x2={W - padX} y1={y} y2={y} stroke="var(--line-soft)" strokeDasharray="4 4" />
              <text x={padX - 8} y={y + 3} textAnchor="end" fontSize="10" fill="var(--quiet)">{val}</text>
            </g>
          );
        })}
        <line x1={padX} y1={H - padY} x2={W - padX} y2={H - padY} stroke="var(--line)" strokeWidth="1.3" />
        <line x1={padX} y1={padY} x2={padX} y2={H - padY} stroke="var(--line)" strokeWidth="1.3" />
        <path d={areaD} fill="url(#vsoGraphFill)" />
        <path d={d} fill="none" stroke="var(--craft-accent, #ea580c)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((c, i) => (
          <g key={i}>
            <circle cx={c.cx} cy={c.cy} r="4.5" fill="var(--craft-accent, #ea580c)" stroke="var(--panel)" strokeWidth="1.8" />
            <text x={c.cx} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--quiet)">{c.label}</text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function FlowCard({ root, branches }: { root: string; branches: MindBranch[] }) {
  return (
    <div className="visual-study-card">
      <div className="visual-study-head">
        <span>Flow Diagram: {root}</span>
        <div className="visual-study-actions">
          <small>{branches.length} steps</small>
          <button
            type="button"
            className="visual-download-btn"
            onClick={() =>
              downloadTextOutline(
                slugFile(root, "student-os-diagram"),
                `Flow Diagram: ${root}`,
                branches.map((b, i) => `${i + 1}. ${b.title}${b.items[0] ? `\n   - ${b.items[0]}` : ""}`),
              )
            }
            title="Download flow diagram"
          >
            Download
          </button>
        </div>
      </div>
      <div className="visual-flow-list">
        {branches.map((step, idx) => {
          const color = NODE_COLORS[idx % NODE_COLORS.length];
          return (
            <div key={`${step.title}-${idx}`} className="visual-flow-item">
              <div className="visual-flow-box" style={{ borderColor: color }}>
                <span className="visual-flow-num" style={{ background: color }}>{idx + 1}</span>
                <div>
                  <b>{step.title}</b>
                  {step.items[0] && <small>{step.items[0]}</small>}
                </div>
              </div>
              {idx < branches.length - 1 && (
                <div className="visual-flow-arrow" aria-hidden="true">↓</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MindMapCard({ root, branches }: { root: string; branches: MindBranch[] }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const W = 700;
  const H = Math.max(240, branches.length * 64 + 36);
  const rootX = 96;
  const rootY = H / 2;
  const branchX = 270;

  return (
    <div className="visual-study-card">
      <div className="visual-study-head">
        <span>Interactive Mind Map</span>
        <div className="visual-study-actions">
          <small>{branches.length} branches</small>
          <button
            type="button"
            className="visual-download-btn"
            onClick={() => downloadSvgAsPng(svgRef.current, slugFile(`${root}-mindmap`, "student-os-mindmap"))}
            title="Download mind map as PNG"
          >
            Download
          </button>
        </div>
      </div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="visual-study-svg" role="img" aria-label={root}>
        {branches.map((branch, idx) => {
          const by = ((idx + 0.5) / branches.length) * (H - 30) + 15;
          const color = NODE_COLORS[idx % NODE_COLORS.length];
          const mx = (rootX + 76 + branchX) / 2;
          const label = branch.title.length > 30 ? `${branch.title.slice(0, 29)}…` : branch.title;
          const sub = branch.items[0]
            ? (branch.items[0].length > 42 ? `${branch.items[0].slice(0, 41)}…` : branch.items[0])
            : "";
          return (
            <g key={`${branch.title}-${idx}`}>
              <path
                d={`M ${rootX + 76} ${rootY} C ${mx} ${rootY}, ${mx} ${by}, ${branchX} ${by}`}
                fill="none"
                stroke={color}
                strokeWidth="2.2"
                strokeOpacity="0.7"
              />
              <rect x={branchX} y={by - 20} width="290" height="40" rx="10" fill="var(--panel)" stroke={color} strokeWidth="1.6" />
              <text x={branchX + 12} y={by + (sub ? -3 : 4)} fontSize="12" fontWeight="650" fill="var(--text)">{label}</text>
              {sub && <text x={branchX + 12} y={by + 12} fontSize="10" fill="var(--muted)">{sub}</text>}
              {branch.items.length > 1 && (
                <>
                  <line x1={branchX + 290} y1={by} x2={branchX + 314} y2={by} stroke={color} strokeOpacity="0.55" strokeWidth="1.5" />
                  <rect x={branchX + 314} y={by - 13} width="96" height="26" rx="8" fill="var(--panel-2)" stroke="var(--line)" />
                  <text x={branchX + 362} y={by + 4} textAnchor="middle" fontSize="10.5" fill="var(--muted)">+{branch.items.length - 1} more</text>
                </>
              )}
            </g>
          );
        })}
        <rect x="14" y={rootY - 26} width="164" height="52" rx="14" fill="var(--craft-accent, #ea580c)" />
        <text x="96" y={rootY + 5} textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#ffffff">
          {root.length > 20 ? `${root.slice(0, 19)}…` : root}
        </text>
      </svg>
    </div>
  );
}

export default function VisualStudyOutput({
  content,
  visualMode = "text",
  disableGraph = false,
  disableImageRef = false,
}: {
  content: string;
  visualMode?: VisualMode;
  disableGraph?: boolean;
  disableImageRef?: boolean;
}) {
  const showVisual = visualMode !== "text";
  const mindMap = useMemo(() => (showVisual ? parseMindMap(content) : null), [content, showVisual]);
  const graphData = useMemo(
    () => (!disableGraph && (visualMode === "auto" || visualMode === "graph") ? parseTableSeries(content) : null),
    [content, visualMode, disableGraph],
  );
  const cheatItems = useMemo(
    () => (visualMode === "auto" || visualMode === "summary"
      ? extractSection(content, /cheat\s*sheet|quick\s*recall|key\s*terms|formulas?|takeaway/i)
      : []),
    [content, visualMode],
  );
  const imageRefItems = useMemo(
    () => (!disableImageRef && visualMode === "auto"
      ? extractSection(content, /(image|visual)\s*(reference|explanation|guide)|diagram\s*to\s*look/i)
      : []),
    [content, visualMode, disableImageRef],
  );

  if (!showVisual || !content.trim()) return null;

  // Explicit single-mode overrides
  if (visualMode === "graph") {
    if (disableGraph) return null;
    if (graphData) return <GraphCard graphData={graphData} />;
    return (
      <div className="visual-study-card">
        <div className="visual-study-head">
          <span>No Graph Available</span>
          <small>Qualitative topic</small>
        </div>
        <p className="visual-no-graph-note">
          This topic does not contain numeric data or a mathematical equation, so Student OS skipped generating a graph instead of inventing misleading numbers.
        </p>
      </div>
    );
  }
  if (visualMode === "diagram" && mindMap && mindMap.branches.length > 0) {
    return <FlowCard root={mindMap.root} branches={mindMap.branches} />;
  }
  if (visualMode === "mindmap" && mindMap && mindMap.branches.length > 0) {
    return <MindMapCard root={mindMap.root} branches={mindMap.branches} />;
  }
  if (visualMode === "summary" && cheatItems.length > 0) {
    return (
      <div className="visual-study-card">
        <div className="visual-study-head">
          <span>Cheat Sheet</span>
          <div className="visual-study-actions">
            <small>{cheatItems.length} pts</small>
            <button
              type="button"
              className="visual-download-btn"
              onClick={() =>
                downloadTextOutline(
                  "student-os-cheat-sheet",
                  "Cheat Sheet",
                  cheatItems.map((item) => `• ${item}`),
                )
              }
              title="Download cheat sheet"
            >
              Download
            </button>
          </div>
        </div>
        <div className="visual-cheat-grid">
          {cheatItems.map((item, i) => <div key={i} className="visual-cheat-item">{item}</div>)}
        </div>
      </div>
    );
  }

  // Smart Auto (All applicable visuals — NEVER fabricates a wrong graph!)
  if (visualMode === "auto") {
    const showFlow = Boolean(mindMap && mindMap.branches.length >= 2 && isProcessLike(content, mindMap.branches));
    const showMind = Boolean(mindMap && mindMap.branches.length >= 2);
    const hasAny = Boolean(graphData || showFlow || showMind || cheatItems.length || imageRefItems.length);
    if (!hasAny) return null;

    return (
      <div className="visual-study-stack">
        {graphData && <GraphCard graphData={graphData} />}
        {showFlow && mindMap && <FlowCard root={mindMap.root} branches={mindMap.branches} />}
        {showMind && mindMap && <MindMapCard root={mindMap.root} branches={mindMap.branches} />}
        {cheatItems.length > 0 && (
          <div className="visual-study-card">
            <div className="visual-study-head">
              <span>Cheat Sheet</span>
              <small>{cheatItems.length} key points</small>
            </div>
            <div className="visual-cheat-grid">
              {cheatItems.map((item, i) => <div key={i} className="visual-cheat-item">{item}</div>)}
            </div>
          </div>
        )}
        {imageRefItems.length > 0 && (
          <div className="visual-study-card visual-img-ref">
            <div className="visual-study-head">
              <span>Image Reference &amp; Visual Explanation</span>
              <small>Textbook guide</small>
            </div>
            <ul>
              {imageRefItems.map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          </div>
        )}
      </div>
    );
  }

  return null;
}
