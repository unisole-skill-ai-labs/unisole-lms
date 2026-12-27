import React, { useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, CheckCircle2, Clock, XCircle, BarChart3, ChevronLeft, ChevronRight } from "lucide-react";
import { useGetMyAttendanceQuery } from "../../store/apiSlice";

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function AttendanceChartsCard({
  pathwayId,
  compact = false,
}: {
  pathwayId?: string;
  compact?: boolean;
}) {
  const { data, isLoading, isError } = useGetMyAttendanceQuery(pathwayId, {
    refetchOnMountOrArgChange: true,
  });

  const summary = data?.summary || {
    totalSessions: 0,
    presentCount: 0,
    lateCount: 0,
    absentCount: 0,
    attendanceRate: 0,
    avgAttendedPercentage: 0,
    totalAttendedSeconds: 0,
  };
  const records: any[] = data?.records || [];

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const chartBars = useMemo(() => {
    // Chronological order (oldest -> newest) so latest 5 appear on the right
    return [...records].reverse();
  }, [records]);

  const updateScrollButtons = () => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Start scrolled to the rightmost end to show the last 5 classes
    el.scrollLeft = el.scrollWidth;
    updateScrollButtons();
  }, [chartBars.length]);

  const scrollByStep = (direction: "left" | "right") => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(160, el.clientWidth * 0.8);
    el.scrollBy({
      left: direction === "left" ? -step : step,
      behavior: "smooth",
    });
  };

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (Math.min(100, Math.max(0, summary.attendanceRate)) / 100) * circumference;

  if (isLoading) {
    return (
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 animate-pulse space-y-4">
        <div className="h-5 w-48 bg-zinc-200 dark:bg-zinc-800 rounded" />
        <div className="h-32 bg-zinc-100 dark:bg-zinc-800/60 rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return null;
  }

  return (
    <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-center">
            <CalendarCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              Live Class Attendance
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Your live session participation and duration analytics
            </p>
          </div>
        </div>

        {summary.totalSessions > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-900/50 self-start sm:self-auto">
            {summary.presentCount + summary.lateCount} / {summary.totalSessions} Sessions Attended
          </span>
        )}
      </div>

      {summary.totalSessions === 0 ? (
        <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-950/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-center space-y-1.5">
          <BarChart3 className="w-6 h-6 text-zinc-400 mx-auto" />
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            No live class attendance recorded yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Once your instructor uploads live class attendance reports, your charts will appear here.
          </p>
        </div>
      ) : (
        <>
          {/* Visual Charts Row: Responsive Donut Ring + Bar Chart (zero clipping in compact Bento mode) */}
          <div className={compact ? "flex flex-col gap-4" : "grid grid-cols-1 md:grid-cols-3 gap-4"}>
            {/* Donut Ring Card */}
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 flex items-center gap-5">
              <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 96 96">
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    className="text-zinc-200 dark:text-zinc-800"
                  />
                  <circle
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className="text-emerald-500 transition-all duration-500"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-base font-bold text-zinc-950 dark:text-zinc-50 tabular-nums leading-none">
                    {summary.attendanceRate}%
                  </span>
                  <span className="text-[9px] font-semibold uppercase tracking-wider text-zinc-400 mt-0.5">
                    Rate
                  </span>
                </div>
              </div>

              <div className={compact ? "grid grid-cols-2 gap-x-5 gap-y-2 text-xs flex-1 min-w-0" : "space-y-1.5 text-xs flex-1 min-w-0"}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    Present
                  </span>
                  <span className="font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                    {summary.presentCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    Late
                  </span>
                  <span className="font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                    {summary.lateCount}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    Absent
                  </span>
                  <span className="font-bold text-zinc-950 dark:text-zinc-50 tabular-nums">
                    {summary.absentCount}
                  </span>
                </div>
                <div className={compact ? "flex items-center justify-between gap-2" : "pt-1 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2"}>
                  <span className="text-zinc-500 dark:text-zinc-400">Live Time</span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400 tabular-nums">
                    {formatDuration(summary.totalAttendedSeconds)}
                  </span>
                </div>
              </div>
            </div>

            {/* Session-by-Session Bar Chart */}
            <div className={compact ? "min-w-0 overflow-hidden p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between" : "md:col-span-2 min-w-0 overflow-hidden p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/60 border border-zinc-200/80 dark:border-zinc-800 flex flex-col justify-between"}>
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 truncate">
                  Session Attendance % (Last {Math.min(5, chartBars.length)})
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold text-zinc-500">
                    Avg Duration: <strong className="text-zinc-900 dark:text-zinc-100">{summary.avgAttendedPercentage}%</strong>
                  </span>
                  {chartBars.length > 5 && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => scrollByStep("left")}
                        disabled={!canScrollLeft}
                        aria-label="Scroll to older classes"
                        title="Older classes"
                        className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-default transition-colors"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollByStep("right")}
                        disabled={!canScrollRight}
                        aria-label="Scroll to newer classes"
                        title="Newer classes"
                        className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 disabled:opacity-35 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer disabled:cursor-default transition-colors"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div
                ref={scrollRef}
                onScroll={updateScrollButtons}
                className="flex items-end gap-2 h-28 pt-2 w-full min-w-0 overflow-x-auto scroll-smooth [scrollbar-width:thin]"
              >
                {chartBars.map((bar) => {
                  const pct = bar.status === "ABSENT" ? 8 : Math.max(12, bar.attendedPercentage || 0);
                  const dateLabel = new Date(bar.sessionDate).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                  });
                  const barColor =
                    bar.status === "ABSENT"
                      ? "bg-rose-300/70 dark:bg-rose-900/60"
                      : bar.status === "LATE"
                      ? "bg-amber-500"
                      : "bg-emerald-500";
                  return (
                    <div
                      key={bar.id}
                      className={`${
                        chartBars.length > 5
                          ? "shrink-0 w-[calc((100%-32px)/5)] min-w-[48px]"
                          : "flex-1 min-w-0"
                      } flex flex-col items-center gap-1.5 h-full justify-end group`}
                      title={`${bar.title} (${dateLabel}) — ${bar.status} (${bar.attendedPercentage}%)`}
                    >
                      <span className="text-[9px] font-mono font-bold text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity">
                        {bar.status === "ABSENT" ? "0%" : `${bar.attendedPercentage}%`}
                      </span>
                      <div className="w-full max-w-[28px] bg-zinc-200/70 dark:bg-zinc-800 rounded-t-md h-20 flex items-end overflow-hidden">
                        <div
                          className={`w-full rounded-t-md transition-all duration-300 ${barColor}`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[9px] font-mono text-zinc-500 truncate max-w-full">
                        {dateLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Recent Sessions List */}
          {!compact && (
            <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2">Live Session</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2 text-right">Attended %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {records.slice(0, 8).map((rec) => (
                    <tr key={rec.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                      <td className="px-3 py-2 font-semibold text-zinc-900 dark:text-zinc-100">
                        {rec.title}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-500">
                        {new Date(rec.sessionDate).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.status === "ABSENT"
                              ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : rec.status === "LATE"
                              ? "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-600 dark:text-zinc-300">
                        {rec.status === "ABSENT" ? "—" : formatDuration(rec.attendedDurationSeconds)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-zinc-900 dark:text-zinc-100">
                        {rec.attendedPercentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

