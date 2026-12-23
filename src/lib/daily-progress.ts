export type DailyProgressHistory = {
  focusMinutes: Record<string, number>;
  completedTasks: Record<string, number>;
  flashcardsReviewed: Record<string, number>;
};

export type DailyProgressEntry = {
  key: string;
  label: string;
  focusMinutes: number;
  completedTasks: number;
  flashcardsReviewed: number;
};

export function buildDailyProgress(
  days: 7 | 30 | 90,
  history: DailyProgressHistory,
  now = Date.now(),
): DailyProgressEntry[] {
  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);

  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - (days - index - 1));
    const key = date.toISOString().slice(0, 10);
    const readCount = (values: Record<string, number>) => {
      const value = values[key];
      return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : 0;
    };

    return {
      key,
      label: new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(date),
      focusMinutes: readCount(history.focusMinutes),
      completedTasks: readCount(history.completedTasks),
      flashcardsReviewed: readCount(history.flashcardsReviewed),
    };
  });
}
