import React, { useEffect, useState } from "react";
import { Clock } from "lucide-react";

export function formatDeadlineCountdown(
  deadlineAt: string | Date | null | undefined,
  nowMs: number = Date.now()
): { label: string; tone: "normal" | "warning" | "urgent" | "expired" } | null {
  if (!deadlineAt) return null;
  const targetMs = new Date(deadlineAt).getTime();
  if (!Number.isFinite(targetMs)) return null;

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { label: "Deadline passed", tone: "expired" };
  }

  const totalMinutes = Math.ceil(diffMs / 60_000);
  const totalHours = diffMs / 3_600_000;

  if (totalHours > 36) {
    const days = Math.ceil(totalHours / 24);
    return { label: `${days} day${days > 1 ? "s" : ""} left`, tone: "normal" };
  }
  if (totalHours > 12) {
    if (totalHours > 24) {
      return { label: "1 day left", tone: "normal" };
    }
    return { label: "12 hr left", tone: "warning" };
  }
  if (totalHours > 6) {
    return { label: `${Math.ceil(totalHours)} hr left`, tone: "warning" };
  }
  if (totalHours > 1) {
    return { label: `${Math.ceil(totalHours)} hr left`, tone: "urgent" };
  }
  // 60 min countdown
  return { label: `${Math.min(60, Math.max(1, totalMinutes))} min left`, tone: "urgent" };
}

interface DeadlineTimerProps {
  deadlineAt?: string | null;
  submitted?: boolean;
  className?: string;
}

export const DeadlineTimer: React.FC<DeadlineTimerProps> = ({
  deadlineAt,
  submitted = false,
  className = "",
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!deadlineAt) return;
    const id = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(id);
  }, [deadlineAt]);

  const info = formatDeadlineCountdown(deadlineAt, nowMs);
  if (!info) return null;

  const toneClasses = submitted
    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
    : info.tone === "expired"
    ? "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700"
    : info.tone === "urgent"
    ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
    : info.tone === "warning"
    ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800"
    : "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800";

  return (
    <span
      data-testid="deadline-timer"
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${toneClasses} ${className}`}
      title={`Deadline: ${new Date(deadlineAt!).toLocaleString()}`}
    >
      <Clock className="w-3 h-3 shrink-0" />
      <span>{submitted ? `Submitted · ${info.label}` : info.label}</span>
    </span>
  );
};
