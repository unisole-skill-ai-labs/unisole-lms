import React, { useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import {
  useEvaluateReportMutation,
  useGetReportReviewListQuery,
  type InternshipReport,
  type InternshipReportStatus,
} from "../../store/apiSlice";
import { extractErrorMessage } from "../../utils/error";

const STATUS_BADGE: Record<InternshipReportStatus, { label: string; className: string }> = {
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  SUBMITTED: {
    label: "Submitted",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  APPROVED: {
    label: "Approved",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
};

export default function AdminReportsPage() {
  const [statusFilter, setStatusFilter] = useState("");
  const [pathwayFilter, setPathwayFilter] = useState("");

  const queryParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      pathwayId: pathwayFilter.trim() || undefined,
    }),
    [statusFilter, pathwayFilter]
  );

  const { data, isLoading, isFetching, error, refetch } = useGetReportReviewListQuery(queryParams);
  const [evaluateReport, { isLoading: isEvaluating }] = useEvaluateReportMutation();
  const reports = data?.reports || [];

  const [active, setActive] = useState<InternshipReport | null>(null);
  const [reportMarks, setReportMarks] = useState("");
  const [vivaMarks, setVivaMarks] = useState("");
  const [externalMentorMarks, setExternalMentorMarks] = useState("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [evalError, setEvalError] = useState<string | null>(null);

  const openEval = (r: InternshipReport) => {
    setActive(r);
    setReportMarks(r.reportMarks !== null ? String(r.reportMarks) : "");
    setVivaMarks(r.vivaMarks !== null ? String(r.vivaMarks) : "");
    setExternalMentorMarks(r.externalMentorMarks !== null ? String(r.externalMentorMarks) : "");
    setReviewerNote(r.reviewerNote || "");
    setEvalError(null);
  };

  const handleEvaluate = async (nextStatus: "NEEDS_REVISION" | "APPROVED") => {
    if (!active) return;
    setEvalError(null);
    const parseMark = (val: string, label: string, max: number) => {
      if (!val.trim()) return null;
      const n = Number(val);
      if (!Number.isFinite(n) || n < 0 || n > max) {
        throw new Error(`${label} must be between 0 and ${max}.`);
      }
      return n;
    };

    try {
      await evaluateReport({
        id: active.id,
        status: nextStatus,
        reportMarks: parseMark(reportMarks, "Report marks", 50),
        vivaMarks: parseMark(vivaMarks, "Viva marks", 50),
        externalMentorMarks: parseMark(externalMentorMarks, "External mentor marks", 100),
        reviewerNote: reviewerNote.trim() || null,
      }).unwrap();
      setActive(null);
    } catch (err: any) {
      setEvalError(err?.message || extractErrorMessage(err, "Failed to save evaluation."));
    }
  };

  const liveTotal =
    (reportMarks.trim() ? Number(reportMarks) || 0 : 0) +
    (vivaMarks.trim() ? Number(vivaMarks) || 0 : 0);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-500" />
            <span>Reports &amp; Marks</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Review 8-section HPU internship reports and record Report (/50) + Viva (/50) = Total (/100) marks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 cursor-pointer self-start sm:self-auto"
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
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
        >
          <option value="">All statuses</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="NEEDS_REVISION">Needs Revision</option>
          <option value="APPROVED">Approved</option>
          <option value="DRAFT">Draft</option>
        </select>

        <input
          value={pathwayFilter}
          onChange={(e) => setPathwayFilter(e.target.value)}
          placeholder="Filter by pathwayId..."
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white min-w-[200px]"
        />
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {extractErrorMessage(error, "Could not load reports.")}
        </div>
      )}

      <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading reports...</span>
          </div>
        ) : reports.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No internship reports found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Report &amp; Pathway</th>
                  <th className="py-3 px-4">Marks</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {reports.map((r) => {
                  const badge = STATUS_BADGE[r.status] || STATUS_BADGE.DRAFT;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {r.studentName || r.userId}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[r.collegeName, r.universityRollNumber ? `Roll ${r.universityRollNumber}` : null]
                            .filter(Boolean)
                            .join(" · ") || r.studentPhone}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {r.reportTitle || "Untitled Report"}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {r.pathwayTitle || r.pathwayId}
                        </p>
                        {r.draftFileUrl && (
                          <a
                            href={r.draftFileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline mt-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Draft PDF</span>
                          </a>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <p className="font-bold text-slate-900 dark:text-white">
                          {r.totalMarks !== null ? `${r.totalMarks} / 100` : "—"}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          R: {r.reportMarks ?? "—"} · V: {r.vivaMarks ?? "—"}
                        </p>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEval(r)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>Review &amp; Grade</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Evaluation Modal */}
      {active && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {active.reportTitle || "Evaluate Report"}
                </h2>
                <p className="text-xs text-slate-500">
                  {active.studentName || active.userId} · {active.pathwayTitle || active.pathwayId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isEvaluating && setActive(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-sm">
              {evalError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-semibold text-rose-700">
                  {evalError}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-bold text-slate-500 uppercase">Section 6 — Work Profile</p>
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap mt-1">
                    {active.workProfile || "—"}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase">Section 7 — Summary of Learning</p>
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap mt-1">
                    {active.learningSummary || "—"}
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-500 uppercase">Section 8 — Challenges Faced</p>
                  <p className="text-slate-800 dark:text-slate-200 whitespace-pre-wrap mt-1">
                    {active.challengesFaced || "—"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Report Marks (/50)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={reportMarks}
                    onChange={(e) => setReportMarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Viva Marks (/50)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={vivaMarks}
                    onChange={(e) => setVivaMarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    External Mentor (/100)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.5}
                    value={externalMentorMarks}
                    onChange={(e) => setExternalMentorMarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>
              </div>

              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Computed Total (Report + Viva): <strong className="text-emerald-600">{liveTotal} / 100</strong>
              </p>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Reviewer Note
                </span>
                <textarea
                  rows={2}
                  value={reviewerNote}
                  onChange={(e) => setReviewerNote(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isEvaluating}
                  onClick={() => handleEvaluate("NEEDS_REVISION")}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 cursor-pointer"
                >
                  Request Revision
                </button>
                <button
                  type="button"
                  disabled={isEvaluating}
                  onClick={() => handleEvaluate("APPROVED")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  {isEvaluating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                  <span>Approve &amp; Save Marks</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
