"use client";

import { useMemo, useState } from "react";
import { buildDailyProgress, type DailyProgressHistory } from "@/lib/daily-progress";

type Props = {
  history: DailyProgressHistory;
  completedCount: number;
  taskCount: number;
  focusTotal: number;
  dueCardsCount: number;
  totalCardsCount: number;
  dailyGoalMinutes?: number;
  isArmyTheme?: boolean;
  onStartFocus: () => void;
  onOpenAnalytics: () => void;
};

type RangeOption = 7 | 14 | 30;

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export default function DashboardHeroAnalytics({
  history,
  completedCount,
  taskCount,
  focusTotal,
  dueCardsCount,
  totalCardsCount,
  dailyGoalMinutes = 120,
  isArmyTheme = false,
  onStartFocus,
  onOpenAnalytics,
}: Props) {
  const [range, setRange] = useState<RangeOption>(14);
  const [metric, setMetric] = useState<"focusMinutes" | "completedTasks" | "flashcardsReviewed">("focusMinutes");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const all = buildDailyProgress(range === 7 ? 7 : 30, history);
    return range === 14 ? all.slice(-14) : all;
  }, [history, range]);
  const values = useMemo(() => series.map((d) => d[metric]), [series, metric]);
  const totalInRange = values.reduce((sum, v) => sum + v, 0);
  const maxVal = Math.max(1, ...values);
  const peakIndex = values.reduce((best, val, idx) => (val >= values[best] ? idx : best), 0);
  const peakValue = values[peakIndex] || 0;
  const peakDay = series[peakIndex];

  const today = series[series.length - 1];
  const todayFocus = today?.focusMinutes || 0;
  const todayTasksPct = taskCount > 0 ? clampPct((completedCount / taskCount) * 100) : 0;
  const todayFocusPct = clampPct((todayFocus / dailyGoalMinutes) * 100);
  const cardsReviewedTotal = Object.values(history.flashcardsReviewed).reduce(
    (sum, v) => sum + (Number.isFinite(v) ? Math.max(0, v) : 0),
    0,
  );
  const cardsPct = totalCardsCount > 0 ? clampPct(((totalCardsCount - dueCardsCount) / totalCardsCount) * 100) : 0;

  // Build streak from real consecutive days with any recorded activity.
  const streakDays = useMemo(() => {
    const all = buildDailyProgress(90, history);
    let streak = 0;
    for (let i = all.length - 1; i >= 0; i -= 1) {
      const active = all[i].focusMinutes > 0 || all[i].completedTasks > 0 || all[i].flashcardsReviewed > 0;
      if (!active) {
        if (i === all.length - 1) continue; // Allow today to still be in progress
        break;
      }
      streak += 1;
    }
    return streak;
  }, [history]);

  // SVG Peak Area Chart coordinates (desktop)
  const W = 760;
  const H = 190;
  const padX = 28;
  const padTop = 22;
  const padBottom = 28;
  const chartW = W - padX * 2;
  const chartH = H - padTop - padBottom;

  const points = values.map((val, i) => {
    const x = padX + (values.length === 1 ? chartW / 2 : (i / (values.length - 1)) * chartW);
    const y = padTop + chartH - (totalInRange > 0 ? (val / maxVal) * chartH : 0);
    return { x, y, val, label: series[i]?.label || "" };
  });

  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      const prev = points[i - 1];
      const cx = ((prev.x + p.x) / 2).toFixed(1);
      return `C ${cx} ${prev.y.toFixed(1)}, ${cx} ${p.y.toFixed(1)}, ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    })
    .join(" ");

  const areaPath = points.length
    ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + chartH).toFixed(1)} Z`
    : "";

  const peakPoint = points[peakIndex];

  const metricMeta = {
    focusMinutes: { label: "Focus Time", color: "var(--purple)", format: formatMinutes },
    completedTasks: { label: "Tasks Done", color: "var(--blue)", format: (n: number) => `${n} task${n === 1 ? "" : "s"}` },
    flashcardsReviewed: { label: "Cards Reviewed", color: "var(--teal)", format: (n: number) => `${n} card${n === 1 ? "" : "s"}` },
  }[metric];

  // Concentric circular tracker geometry (mobile / APK)
  const rings = [
    { label: "Focus Goal", pct: todayFocusPct, value: `${formatMinutes(todayFocus)} / ${formatMinutes(dailyGoalMinutes)}`, r: 84, color: "var(--purple)" },
    { label: "Tasks Done", pct: todayTasksPct, value: `${completedCount} / ${taskCount}`, r: 66, color: "var(--blue)" },
    { label: "Cards Ready", pct: cardsPct, value: totalCardsCount ? `${totalCardsCount - dueCardsCount} / ${totalCardsCount}` : "0 / 0", r: 48, color: "var(--teal)" },
  ];

  const averagePct = Math.round((todayFocusPct + todayTasksPct + cardsPct) / 3);

  return (
    <section className="hero-analytics surface" aria-label="Study analytics overview">
      {/* DESKTOP: Peak Area Analytics Graph */}
      <div className="hero-analytics__desktop">
        <div className="hero-analytics__top">
          <div>
            <div className="eyebrow">
              <span className="live-dot" />
              {isArmyTheme ? "STUDY ANALYTICS · 7 ALWAYS" : "PEAK STUDY ANALYTICS"}
            </div>
            <div className="hero-analytics__headline">
              <strong className="hero-analytics__big">{metricMeta.format(totalInRange)}</strong>
              <span className="hero-analytics__sub">
                in the last {range} days
                {totalInRange > 0 && peakDay ? ` · Peak ${metricMeta.format(peakValue)} on ${peakDay.label}` : ""}
              </span>
            </div>
          </div>
          <div className="hero-analytics__controls">
            <div className="ha-seg" role="group" aria-label="Analytics metric">
              <button type="button" className={metric === "focusMinutes" ? "active" : ""} onClick={() => setMetric("focusMinutes")}>Focus</button>
              <button type="button" className={metric === "completedTasks" ? "active" : ""} onClick={() => setMetric("completedTasks")}>Tasks</button>
              <button type="button" className={metric === "flashcardsReviewed" ? "active" : ""} onClick={() => setMetric("flashcardsReviewed")}>Cards</button>
            </div>
            <div className="ha-seg" role="group" aria-label="Time range">
              {([7, 14, 30] as const).map((r) => (
                <button key={r} type="button" className={range === r ? "active" : ""} onClick={() => setRange(r)}>{r}D</button>
              ))}
            </div>
          </div>
        </div>

        <div className="hero-analytics__chart-wrap">
          <svg viewBox={`0 0 ${W} ${H}`} className="hero-analytics__svg" role="img" aria-label={`${metricMeta.label} peak graph over ${range} days`}>
            <defs>
              <linearGradient id="haPeakFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={metricMeta.color} stopOpacity="0.42" />
                <stop offset="100%" stopColor={metricMeta.color} stopOpacity="0.02" />
              </linearGradient>
              <filter id="haGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const y = padTop + chartH * (1 - t);
              return (
                <line
                  key={t}
                  x1={padX}
                  x2={W - padX}
                  y1={y}
                  y2={y}
                  stroke="var(--line-soft)"
                  strokeDasharray={t === 0 ? "none" : "4 5"}
                  strokeWidth="1"
                />
              );
            })}

            {areaPath && <path key={`a-${metric}-${range}`} d={areaPath} fill="url(#haPeakFill)" className="ha-area-fade" />}
            {linePath && (
              <path
                key={`l-${metric}-${range}`}
                d={linePath}
                fill="none"
                stroke={metricMeta.color}
                strokeWidth="2.8"
                strokeLinecap="round"
                className={totalInRange > 0 ? "ha-line-draw" : undefined}
                pathLength={totalInRange > 0 ? 1 : undefined}
                filter={totalInRange > 0 ? "url(#haGlow)" : undefined}
              />
            )}

            {totalInRange > 0 && hoverIdx !== null && points[hoverIdx] && (
              <g>
                <line
                  x1={points[hoverIdx].x}
                  x2={points[hoverIdx].x}
                  y1={padTop}
                  y2={padTop + chartH}
                  stroke={metricMeta.color}
                  strokeOpacity="0.45"
                  strokeDasharray="3 3"
                />
                <circle cx={points[hoverIdx].x} cy={points[hoverIdx].y} r="8" fill={metricMeta.color} fillOpacity="0.2" />
                <circle cx={points[hoverIdx].x} cy={points[hoverIdx].y} r="4.5" fill={metricMeta.color} stroke="var(--panel)" strokeWidth="2" />
              </g>
            )}

            {totalInRange > 0 && hoverIdx === null && peakPoint && (
              <g>
                <line x1={peakPoint.x} x2={peakPoint.x} y1={peakPoint.y} y2={padTop + chartH} stroke={metricMeta.color} strokeOpacity="0.35" strokeDasharray="3 4" />
                <circle cx={peakPoint.x} cy={peakPoint.y} r="7" fill={metricMeta.color} fillOpacity="0.22" className="ha-peak-pulse" />
                <circle cx={peakPoint.x} cy={peakPoint.y} r="4" fill={metricMeta.color} stroke="var(--panel)" strokeWidth="2" />
              </g>
            )}

            {points.map((p, i) => (
              <rect
                key={`hit-${i}`}
                x={p.x - chartW / Math.max(1, points.length * 2)}
                y={padTop}
                width={chartW / Math.max(1, points.length)}
                height={chartH}
                fill="transparent"
                onMouseEnter={() => setHoverIdx(i)}
                onMouseLeave={() => setHoverIdx(null)}
                onFocus={() => setHoverIdx(i)}
                onBlur={() => setHoverIdx(null)}
              />
            ))}

            {points.map((p, i) => {
              const step = range === 30 ? 5 : range === 14 ? 2 : 1;
              if (i % step !== 0 && i !== points.length - 1) return null;
              return (
                <text key={i} x={p.x} y={H - 8} textAnchor="middle" fill="var(--quiet)" fontSize="11">
                  {p.label}
                </text>
              );
            })}
          </svg>

          {totalInRange > 0 && hoverIdx !== null && points[hoverIdx] && (
            <div
              className="ha-tooltip"
              style={{
                left: `${Math.min(84, Math.max(16, (points[hoverIdx].x / W) * 100))}%`,
              }}
              role="status"
            >
              <small>{points[hoverIdx].label}</small>
              <b>{metricMeta.format(points[hoverIdx].val)}</b>
            </div>
          )}

          {totalInRange === 0 && (
            <div className="hero-analytics__empty-overlay">
              <span>
                {metric === "focusMinutes"
                  ? `No focus sessions logged in the last ${range} days yet`
                  : metric === "completedTasks"
                    ? `No completed tasks logged in the last ${range} days yet`
                    : `No flashcard reviews logged in the last ${range} days yet`}
              </span>
              <button type="button" className="subtle-button" onClick={metric === "focusMinutes" ? onStartFocus : onOpenAnalytics}>
                {metric === "focusMinutes" ? "Start a focus session →" : "Open full analytics →"}
              </button>
            </div>
          )}
        </div>

        <div className="hero-analytics__footer">
          <div className="ha-kpis">
            <div><small>Today focus</small><b>{formatMinutes(todayFocus)}</b></div>
            <div><small>Total focus</small><b>{formatMinutes(focusTotal)}</b></div>
            <div><small>Active streak</small><b>{streakDays} day{streakDays === 1 ? "" : "s"}</b></div>
            <div><small>Cards reviewed</small><b>{cardsReviewedTotal}</b></div>
          </div>
          <button type="button" className="text-button" onClick={onOpenAnalytics}>Full analytics →</button>
        </div>
      </div>

      {/* MOBILE / APK: Round Circular Activity Tracker */}
      <div className="hero-analytics__mobile">
        <div className="hero-analytics__mobile-head">
          <div>
            <div className="eyebrow"><span className="live-dot" /> TODAY&apos;S TRACKER</div>
            <strong>{averagePct}% Daily Progress</strong>
          </div>
          <span className="pill-tag">{streakDays}d streak</span>
        </div>

        <div className="round-tracker-wrap">
          <svg viewBox="0 0 200 200" className="round-tracker-svg" role="img" aria-label={`Daily progress ${averagePct} percent`}>
            {rings.map((ring) => {
              const circ = 2 * Math.PI * ring.r;
              const offset = circ * (1 - ring.pct / 100);
              return (
                <g key={ring.label}>
                  <circle
                    cx="100"
                    cy="100"
                    r={ring.r}
                    fill="none"
                    stroke="var(--line)"
                    strokeWidth="12"
                    strokeOpacity="0.45"
                  />
                  <circle
                    cx="100"
                    cy="100"
                    r={ring.r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    transform="rotate(-90 100 100)"
                    className="round-tracker-arc"
                  />
                </g>
              );
            })}
            <text
              x="100"
              y="91"
              textAnchor="middle"
              dominantBaseline="central"
              className="round-tracker-pct"
            >
              {averagePct}%
            </text>
            <text
              x="100"
              y="116"
              dx="0.05em"
              textAnchor="middle"
              dominantBaseline="central"
              className="round-tracker-label"
            >
              TODAY
            </text>
          </svg>
        </div>

        <div className="round-tracker-legend">
          {rings.map((ring) => (
            <div key={ring.label} className="round-tracker-row">
              <span className="rt-dot" style={{ background: ring.color }} />
              <span className="rt-name">{ring.label}</span>
              <b className="rt-val">{ring.value}</b>
              <span className="rt-pct">{ring.pct}%</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
