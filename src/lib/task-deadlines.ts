export type TaskDeadlineStatus = "none" | "overdue" | "today" | "soon" | "upcoming" | "invalid";

export function describeTaskDeadline(
  dueDate: string | null,
  now: Date = new Date(),
): { status: TaskDeadlineStatus; label: string } {
  if (!dueDate) return { status: "none", label: "No deadline" };

  const dateParts = /^(\d{4})-(\d{2})-(\d{2})/.exec(dueDate);
  if (!dateParts) return { status: "invalid", label: "Due date unavailable" };

  const year = Number(dateParts[1]);
  const month = Number(dateParts[2]);
  const day = Number(dateParts[3]);
  const due = new Date(year, month - 1, day);
  if (
    due.getFullYear() !== year ||
    due.getMonth() !== month - 1 ||
    due.getDate() !== day
  ) {
    return { status: "invalid", label: "Due date unavailable" };
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntilDue = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  const dateLabel = due.toLocaleDateString("en", { month: "short", day: "numeric" });

  if (daysUntilDue < 0) {
    const daysOverdue = Math.abs(daysUntilDue);
    return {
      status: "overdue",
      label: `Overdue by ${daysOverdue} day${daysOverdue === 1 ? "" : "s"} · ${dateLabel}`,
    };
  }
  if (daysUntilDue === 0) return { status: "today", label: `Due today · ${dateLabel}` };
  if (daysUntilDue === 1) return { status: "soon", label: `Due tomorrow · ${dateLabel}` };
  if (daysUntilDue <= 7) {
    return { status: "soon", label: `Due in ${daysUntilDue} days · ${dateLabel}` };
  }
  return { status: "upcoming", label: `Upcoming · ${dateLabel}` };
}
