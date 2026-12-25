import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import {
  useGetLogbookReviewEntriesQuery,
  useVerifyLogbookEntryMutation,
  type LogbookEntry,
  type LogbookStatus,
} from "../../store/apiSlice";
import { extractErrorMessage } from "../../utils/error";

const STATUS_BADGE: Record<
  LogbookStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  DRAFT: {
    label: "Draft",
    className:
      "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    icon: FileEdit,
  },
  SUBMITTED: {
    label: "Submitted",
    className:
      "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className:
      "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    icon: AlertCircle,
  },
};

function formatDateTime(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminLogbookPage() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [pathwayFilter, setPathwayFilter] = useState<string>("");
  const [userIdFilter, setUserIdFilter] = useState<string>("");
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      pathwayId: pathwayFilter.trim() || undefined,
      userId: userIdFilter.trim() || undefined,
    }),
    [statusFilter, pathwayFilter, userIdFilter]
  );

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetLogbookReviewEntriesQuery(queryParams);

  const [verifyEntry] = useVerifyLogbookEntryMutation();

  const entries: LogbookEntry[] = data?.entries || [];

  const counts = useMemo(() => {
    const out = { total: entries.length, submitted: 0, verified: 0, needsRevision: 0 };
    for (const e of entries) {
      if (e.status === "SUBMITTED") out.submitted += 1;
      else if (e.status === "VERIFIED") out.verified += 1;
      else if (e.status === "NEEDS_REVISION") out.needsRevision += 1;
    }
    return out;
  }, [entries]);

  const handleReviewAction = async (
    entry: LogbookEntry,
    nextStatus: "VERIFIED" | "NEEDS_REVISION"
  ) => {
    setActionError(null);
    setSavingId(entry.id);
    try {
      const note = (noteDrafts[entry.id] ?? entry.reviewerNote ?? "").trim();
      await verifyEntry({
        id: entry.id,
        status: nextStatus,
        reviewerNote: note || null,
      }).unwrap();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to update logbook entry status."));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <BookOpenCheck className="w-5 h-5 text-sky-500" />
            <span>Logbook Review</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Verify student weekly logbook hours toward the 120-hour NEP requirement or request revisions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
        >
          <option value="">All statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="NEEDS_REVISION">Needs Revision</option>
          <option value="VERIFIED">Verified</option>
          <option value="DRAFT">Draft</option>
        </select>

        <input
          type="text"
          value={pathwayFilter}
          onChange={(e) => setPathwayFilter(e.target.value)}
          placeholder="Filter by pathwayId..."
          aria-label="Filter by pathwayId"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white min-w-[180px]"
        />

        <input
          type="text"
          value={userIdFilter}
          onChange={(e) => setUserIdFilter(e.target.value)}
          placeholder="Filter by userId..."
          aria-label="Filter by userId"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white min-w-[180px]"
        />

        {(statusFilter || pathwayFilter || userIdFilter) && (
          <button
            type="button"
            onClick={() => {
              setStatusFilter("");
              setPathwayFilter("");
              setUserIdFilter("");
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Showing <strong className="text-slate-900 dark:text-white">{counts.total}</strong>
          </span>
          <span>·</span>
          <span className="text-sky-600 dark:text-sky-400 font-semibold">
            {counts.submitted} submitted
          </span>
          <span>·</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            {counts.verified} verified
          </span>
          <span>·</span>
          <span className="text-amber-600 dark:text-amber-400 font-semibold">
            {counts.needsRevision} revision
          </span>
        </div>
      </div>

      {(error || actionError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {actionError || extractErrorMessage(error, "Could not load logbook review entries.")}
        </div>
      )}

      {/* Review Table */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {isLoading ? (
          <div className="p-8 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading logbook entries...</span>
          </div>
        ) : entries.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <BookOpenCheck className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
            <p>No logbook entries match the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Pathway &amp; Week</th>
                  <th className="py-3 px-4">Summary &amp; Proof</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 min-w-[280px]">Reviewer Note &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {entries.map((entry) => {
                  const badge = STATUS_BADGE[entry.status] || STATUS_BADGE.DRAFT;
                  const BadgeIcon = badge.icon;
                  const isSaving = savingId === entry.id;

                  return (
                    <tr
                      key={entry.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {entry.studentName || "Student"}
                        </p>
                        {entry.studentPhone && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {entry.studentPhone}
                          </p>
                        )}
                        <p className="text-[11px] font-mono text-slate-400 mt-1">
                          {entry.userId}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 min-w-[180px]">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {entry.pathwayTitle || entry.pathwayId}
                        </p>
                        <p className="text-xs font-mono text-slate-400">{entry.pathwayId}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                            W{entry.weekNumber}
                          </span>
                          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                            {entry.entryDate.slice(0, 10)}
                          </span>
                          <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                            {entry.hoursCompleted}h
                          </span>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[240px] max-w-md space-y-2">
                        <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {entry.summary}
                        </p>
                        {entry.proofUrl && (
                          <a
                            href={entry.proofUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline break-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            <span>Proof link</span>
                          </a>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap space-y-1.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${badge.className}`}
                        >
                          <BadgeIcon className="w-3.5 h-3.5" />
                          <span>{badge.label}</span>
                        </span>
                        {entry.verifiedAt && (
                          <p className="text-[11px] text-slate-400">
                            {entry.verifierName ? `${entry.verifierName} · ` : ""}
                            {formatDateTime(entry.verifiedAt)}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 space-y-2">
                        <textarea
                          rows={2}
                          value={noteDrafts[entry.id] ?? entry.reviewerNote ?? ""}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [entry.id]: e.target.value,
                            }))
                          }
                          placeholder="Optional reviewer note (feedback for student)..."
                          className="w-full px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleReviewAction(entry, "NEEDS_REVISION")}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 disabled:opacity-50 cursor-pointer"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5" />
                            )}
                            <span>Request Revision</span>
                          </button>

                          <button
                            type="button"
                            disabled={isSaving}
                            onClick={() => handleReviewAction(entry, "VERIFIED")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            )}
                            <span>Verify</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
