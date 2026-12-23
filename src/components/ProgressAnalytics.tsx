"use client";

import { useMemo, useState } from "react";
import { buildDailyProgress, type DailyProgressHistory } from "@/lib/daily-progress";

type Props = {
  completedCount: number;
  taskCount: number;
  focusTotal: number;
  notesCount: number;
  history: DailyProgressHistory;
  onStartFocus: () => void;
};

const ranges = [7, 30, 90] as const;
const metrics = [
  { key: "focusMinutes", label: "Focus time", color: "focus", unit: "min" },
  { key: "completedTasks", label: "Tasks completed", color: "tasks", unit: "tasks" },
  { key: "flashcardsReviewed", label: "Cards reviewed", color: "cards", unit: "cards" },
] as const;

function formatMinutes(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return hours ? `${hours}h ${remainingMinutes}m` : `${remainingMinutes}m`;
}

export default function ProgressAnalytics({
  completedCount,
  taskCount,
  focusTotal,
  notesCount,
  history,
  onStartFocus,
}: Props) {
  const [range, setRange] = useState<(typeof ranges)[number]>(30);
  const activity = useMemo(() => buildDailyProgress(range, history), [history, range]);
  const totals = {
    focusMinutes: activity.reduce((sum, day) => sum + day.focusMinutes, 0),
    completedTasks: activity.reduce((sum, day) => sum + day.completedTasks, 0),
    flashcardsReviewed: activity.reduce((sum, day) => sum + day.flashcardsReviewed, 0),
  };
  const reviewedTotal = Object.values(history.flashcardsReviewed).reduce(
    (sum, count) => sum + (Number.isFinite(count) ? Math.max(0, count) : 0),
    0,
  );
  const hasActivity = Object.values(totals).some((value) => value > 0);
  const completionRate = taskCount ? Math.round((completedCount / taskCount) * 100) : 0;

  return (
    <div className="page-content tool-page">
      <div className="page-heading tool-heading">
        <div>
          <div className="eyebrow"><span className="live-dot" /> YOUR ACTUAL PROGRESS</div>
          <h1>A clearer picture</h1>
          <p>Trends are built from study activity recorded on this device.</p>
        </div>
      </div>

      <div className="stats-grid analytics-stats">
        <div className="stat-card">
          <div className="stat-label">TASKS FINISHED</div>
          <div className="stat-number">{completedCount}<small>/{taskCount}</small></div>
          <div className="stat-foot"><span>{taskCount ? `${completionRate}% complete` : "No tasks logged yet"}</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">TOTAL FOCUS TIME</div>
          <div className="stat-number">{formatMinutes(focusTotal)}</div>
          <div className="stat-foot"><span>Tracked on this device</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SAVED NOTES</div>
          <div className="stat-number">{notesCount}</div>
          <div className="stat-foot"><span>In your private library</span></div>
        </div>
        <div className="stat-card">
          <div className="stat-label">CARDS REVIEWED</div>
          <div className="stat-number">{reviewedTotal}</div>
          <div className="stat-foot"><span>Review sessions completed</span></div>
        </div>
      </div>

      <section className="surface progress-chart-panel">
        <div className="progress-chart-heading">
          <div>
            <div className="section-kicker">YOUR STUDY RHYTHM</div>
            <h2>Activity over time</h2>
            <p>Daily focus, completed tasks and flashcard reviews</p>
          </div>
          <div className="analytics-range" role="group" aria-label="Progress chart date range">
            {ranges.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={range === days}
                className={range === days ? "active" : ""}
                onClick={() => setRange(days)}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>

        {hasActivity ? (
          <div className="progress-series-list">
            {metrics.map((metric) => {
              const max = Math.max(1, ...activity.map((day) => day[metric.key]));
              const total = totals[metric.key];
              return (
                <section className={`progress-series ${metric.color}`} key={metric.key}>
                  <div className="progress-series-heading">
                    <span><i aria-hidden="true" />{metric.label}</span>
                    <b>{metric.key === "focusMinutes" ? formatMinutes(total) : `${total} ${metric.unit}`}</b>
                  </div>
                  <div
                    className="progress-bars"
                    role="img"
                    aria-label={`${metric.label} for the last ${range} days`}
                  >
                    {activity.map((day, index) => {
                      const value = day[metric.key];
                      const showLabel = range === 7 || index % (range === 30 ? 7 : 14) === 0;
                      return (
                        <div className="progress-bar-day" key={day.key}>
                          <span
                            className="progress-bar-track"
                            title={`${day.label}: ${value} ${metric.unit}`}
                            aria-hidden="true"
                          >
                            <i style={{ height: `${value ? Math.max(3, (value / max) * 100) : 0}%` }} />
                          </span>
                          <small>{showLabel ? day.label : ""}</small>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="analytics-empty">
            <span className="quick-icon qi-purple" aria-hidden="true">↗</span>
            <b>Your progress starts with the next session.</b>
            <p>Focus time, task completions and flashcard reviews will appear here as you use Student OS. No activity is estimated or filled in.</p>
            <button type="button" className="subtle-button" onClick={onStartFocus}>Start a focus session</button>
          </div>
        )}
        {hasActivity && (
          <div className="progress-chart-foot">
            <span>Each activity chart scales to its own daily peak.</span>
            <span>Saved privately on this device</span>
          </div>
        )}
      </section>
    </div>
  );
}
