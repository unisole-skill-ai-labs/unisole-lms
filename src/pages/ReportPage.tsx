import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileEdit,
  FileText,
  Loader2,
  Printer,
  Save,
  Send,
} from "lucide-react";
import {
  useGetMyPathwaysQuery,
  useGetMyReportsQuery,
  useGetReportTemplateQuery,
  useSaveMyReportMutation,
  type InternshipReportStatus,
} from "../store/apiSlice";
import { extractErrorMessage } from "../utils/error";

const STATUS_BADGE: Record<InternshipReportStatus, { label: string; className: string }> = {
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  SUBMITTED: {
    label: "Submitted for Review",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
  APPROVED: {
    label: "Approved & Graded",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
};

export default function ReportPage() {
  const { user } = useSelector((state: any) => state.auth);
  const { data: template } = useGetReportTemplateQuery();
  const { data: pathwaysData } = useGetMyPathwaysQuery(undefined);
  const pathways: any[] = Array.isArray(pathwaysData)
    ? pathwaysData
    : (pathwaysData as any)?.pathways || (pathwaysData as any)?.data || [];

  const [selectedPathwayId, setSelectedPathwayId] = useState<string>("");
  useEffect(() => {
    if (!selectedPathwayId && pathways.length > 0) {
      setSelectedPathwayId(pathways[0].id || pathways[0].pathwayId || "");
    }
  }, [pathways, selectedPathwayId]);

  const { data: reportsData, isLoading } = useGetMyReportsQuery(
    selectedPathwayId ? { pathwayId: selectedPathwayId } : undefined
  );
  const [saveReport, { isLoading: isSaving }] = useSaveMyReportMutation();

  const existing = reportsData?.reports?.[0] || null;
  const isLocked = existing?.status === "APPROVED";

  const [reportTitle, setReportTitle] = useState("");
  const [workProfile, setWorkProfile] = useState("");
  const [learningSummary, setLearningSummary] = useState("");
  const [challengesFaced, setChallengesFaced] = useState("");
  const [draftFileUrl, setDraftFileUrl] = useState("");
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (existing) {
      setReportTitle(existing.reportTitle || "");
      setWorkProfile(existing.workProfile || "");
      setLearningSummary(existing.learningSummary || "");
      setChallengesFaced(existing.challengesFaced || "");
      setDraftFileUrl(existing.draftFileUrl || "");
    } else {
      setReportTitle("");
      setWorkProfile("");
      setLearningSummary("");
      setChallengesFaced("");
      setDraftFileUrl("");
    }
  }, [existing?.id, selectedPathwayId]);

  const handleSave = async (nextStatus: "DRAFT" | "SUBMITTED") => {
    setFeedback(null);
    if (!selectedPathwayId) {
      setFeedback({ type: "err", text: "Please select an internship pathway first." });
      return;
    }
    try {
      await saveReport({
        pathwayId: selectedPathwayId,
        reportTitle: reportTitle.trim() || null,
        workProfile: workProfile.trim() || null,
        learningSummary: learningSummary.trim() || null,
        challengesFaced: challengesFaced.trim() || null,
        draftFileUrl: draftFileUrl.trim() || null,
        status: nextStatus,
      }).unwrap();
      setFeedback({
        type: "ok",
        text: nextStatus === "SUBMITTED" ? "Report submitted for review!" : "Draft saved.",
      });
    } catch (err) {
      setFeedback({ type: "err", text: extractErrorMessage(err, "Failed to save report.") });
    }
  };

  const statusBadge = existing ? STATUS_BADGE[existing.status] : STATUS_BADGE.DRAFT;
  const activePathway = pathways.find((p) => (p.id || p.pathwayId) === selectedPathwayId);

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6 print:p-0 print:max-w-none">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FileText className="w-6 h-6 text-sky-500" />
            <span>HPU NEP Internship Report</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {template?.notificationRef || "4 Credits · 120 Hours · 100 Marks (50 Report + 50 Viva)"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusBadge.className}`}>
            {statusBadge.label}
          </span>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-sky-600 dark:hover:bg-sky-700 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Print-Only Cover Header */}
      <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
        <p className="text-xs uppercase tracking-widest text-slate-500">
          {template?.notificationRef || "HPU NEP 2025 Internship Report"}
        </p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">
          {reportTitle || "Internship Project Report"}
        </h1>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm text-slate-700">
          <p><strong>Student:</strong> {user?.name || "—"}</p>
          <p><strong>Email / Phone:</strong> {user?.phone || user?.email || "—"}</p>
          <p><strong>Pathway:</strong> {activePathway?.title || activePathway?.name || selectedPathwayId}</p>
          <p><strong>Duration:</strong> 4 Credits / 120 Hours (Online)</p>
        </div>
      </div>

      {/* Pathway Picker */}
      {pathways.length > 1 && (
        <div className="print:hidden">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
            Select Internship Pathway
          </label>
          <select
            value={selectedPathwayId}
            onChange={(e) => setSelectedPathwayId(e.target.value)}
            className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white"
          >
            {pathways.map((p) => {
              const id = p.id || p.pathwayId;
              return (
                <option key={id} value={id}>
                  {p.title || p.name || id}
                </option>
              );
            })}
          </select>
        </div>
      )}

      {/* Marks Summary Card (if graded) */}
      {existing && (existing.totalMarks !== null || existing.reviewerNote) && (
        <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
              <Award className="w-4 h-4" />
              <span>Evaluation &amp; Marks</span>
            </h2>
            {existing.totalMarks !== null && (
              <span className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                {existing.totalMarks} / 100
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-700 dark:text-slate-300">
            <span>Report: <strong>{existing.reportMarks ?? "—"} / 50</strong></span>
            <span>Viva: <strong>{existing.vivaMarks ?? "—"} / 50</strong></span>
            {existing.externalMentorMarks !== null && (
              <span>External Mentor: <strong>{existing.externalMentorMarks} / 100</strong></span>
            )}
          </div>
          {existing.reviewerNote && (
            <p className="text-xs text-slate-700 dark:text-slate-300 pt-1 border-t border-emerald-200/70 dark:border-emerald-800/60">
              <strong>Reviewer Note:</strong> {existing.reviewerNote}
            </p>
          )}
        </div>
      )}

      {/* Section 5: Pre-filled UNISOLE Organization Profile */}
      {template?.organizationProfile && (
        <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Section 5 — Organization Profile (Pre-filled)
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 print:hidden">
              Auto-included
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            {template.organizationProfile.name} · {template.organizationProfile.mode}
          </p>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {template.organizationProfile.summary}
          </p>
          <ul className="list-disc list-inside text-xs text-slate-600 dark:text-slate-300 space-y-0.5 pt-1">
            {template.organizationProfile.deliverables.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </div>
      )}

      {/* 8-Section Checklist */}
      {template?.sections && (
        <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] print:hidden">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            Mandatory 8-Section HPU Report Checklist
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {template.sections.map((s) => (
              <div
                key={s.number}
                className="flex items-start gap-2 text-xs p-2 rounded-xl bg-slate-50 dark:bg-slate-900/50"
              >
                <span className="w-5 h-5 rounded-md bg-slate-900 dark:bg-sky-500 text-white dark:text-slate-950 font-bold flex items-center justify-center shrink-0 text-[11px]">
                  {s.number}
                </span>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">{s.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.source}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Student Editable Sections (6, 7, 8 + Draft URL) */}
      <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-4">
        {isLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-400 py-4">
            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading report...</span>
          </div>
        ) : (
          <>
            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 print:hidden ${
                  feedback.type === "ok"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:border-emerald-800"
                    : "bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:border-rose-800"
                }`}
              >
                {feedback.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <AlertCircle className="w-4 h-4" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Report Title (Section 1)
              </span>
              <input
                disabled={isLocked}
                value={reportTitle}
                onChange={(e) => setReportTitle(e.target.value)}
                placeholder="e.g., Applied Generative AI Mini-Project Report"
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Section 6 — Work Profile
              </span>
              <textarea
                rows={4}
                disabled={isLocked}
                value={workProfile}
                onChange={(e) => setWorkProfile(e.target.value)}
                placeholder="Describe your assigned track, tasks, tools used, and project deliverables..."
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Section 7 — Summary of Learning
              </span>
              <textarea
                rows={4}
                disabled={isLocked}
                value={learningSummary}
                onChange={(e) => setLearningSummary(e.target.value)}
                placeholder="Summarize the key technical and domain concepts you mastered over 120 hours..."
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Section 8 — Challenges Faced
              </span>
              <textarea
                rows={3}
                disabled={isLocked}
                value={challengesFaced}
                onChange={(e) => setChallengesFaced(e.target.value)}
                placeholder="List practical challenges you encountered and how you solved them..."
                className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
              />
            </label>

            <label className="block space-y-1 print:hidden">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                Draft Report File Link (Google Drive / PDF URL — optional)
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="url"
                  disabled={isLocked}
                  value={draftFileUrl}
                  onChange={(e) => setDraftFileUrl(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="flex-1 px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
                />
                {draftFileUrl && (
                  <a
                    href={draftFileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sky-600 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            </label>

            {!isLocked && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 print:hidden">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave("DRAFT")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>Save Draft</span>
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => handleSave("SUBMITTED")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                >
                  {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Submit for Review</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Print-Only Signature Blocks */}
      <div className="hidden print:grid grid-cols-3 gap-8 pt-16 text-center text-xs text-slate-700">
        <div className="border-t border-slate-400 pt-2">Student Signature</div>
        <div className="border-t border-slate-400 pt-2">External Mentor (UNISOLE)</div>
        <div className="border-t border-slate-400 pt-2">College Faculty Supervisor</div>
      </div>

      {/* Suppress unused icon warnings if any */}
      <span className="hidden">
        <Clock />
        <FileEdit />
      </span>
    </div>
  );
}
