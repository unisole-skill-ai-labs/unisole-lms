import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  Send,
  X,
} from "lucide-react";
import { API_BASE_URL } from "../../store/apiSlice";
import AssignmentAttachmentViewer from "../../components/lms/AssignmentAttachmentViewer";

interface AdminDoubtItem {
  id: string;
  userId: string;
  studentName: string | null;
  studentPhone: string | null;
  lessonId: string;
  lessonTitle: string | null;
  courseId: string | null;
  questionNumbers: number[];
  doubtText: string;
  status: "OPEN" | "RESOLVED" | string;
  adminReply: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface AssignmentPreviewData {
  id: string;
  title: string;
  description?: string;
  instructions?: string;
  assignmentText?: string;
  content?: string;
  assignmentAttachment?: any;
}

function getAuthToken(): string {
  return (
    localStorage.getItem("unisole-app:token") ||
    localStorage.getItem("unisole-lms:token") ||
    localStorage.getItem("token") ||
    ""
  );
}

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

export default function AdminDoubtsPage() {
  const reduxToken = useSelector((state: any) => state?.auth?.token as string | undefined);
  const authToken = reduxToken || getAuthToken();

  const [doubts, setDoubts] = useState<AdminDoubtItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const [previewLesson, setPreviewLesson] = useState<AssignmentPreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const fetchDoubts = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/lms/assignments/doubts/admin`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to load student doubts.");
      }
      const list: AdminDoubtItem[] = Array.isArray(data?.doubts) ? data.doubts : [];
      setDoubts(list);
      const initialDrafts: Record<string, string> = {};
      for (const item of list) {
        if (item.adminReply) initialDrafts[item.id] = item.adminReply;
      }
      setReplyDrafts((prev) => ({ ...initialDrafts, ...prev }));
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not load doubts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoubts();
  }, []);

  const handleOpenAssignmentPreview = async (lessonId: string, fallbackTitle?: string | null) => {
    setPreviewOpen(true);
    setPreviewLoading(true);
    setPreviewError(null);
    setPreviewLesson({ id: lessonId, title: fallbackTitle || lessonId });
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/lms/lessons/${encodeURIComponent(lessonId)}`,
        {
          headers: { Authorization: `Bearer ${authToken}` },
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to load assignment details.");
      }
      const lesson = data?.lesson || data?.data || data;
      setPreviewLesson({
        id: lesson.id || lessonId,
        title: lesson.title || fallbackTitle || lessonId,
        description: lesson.description,
        instructions: lesson.instructions,
        assignmentText: lesson.assignmentText,
        content: typeof lesson.content === "string" ? lesson.content : undefined,
        assignmentAttachment: lesson.assignmentAttachment,
      });
    } catch (err: any) {
      setPreviewError(err?.message || "Could not load assignment preview.");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleUpdateDoubt = async (doubtId: string, nextStatus: "RESOLVED" | "OPEN") => {
    setSavingId(doubtId);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/lms/assignments/doubts/${encodeURIComponent(doubtId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            status: nextStatus,
            adminReply: (replyDrafts[doubtId] || "").trim() || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to update doubt.");
      }
      if (data?.doubt) {
        setDoubts((prev) =>
          prev.map((d) =>
            d.id === doubtId
              ? {
                  ...d,
                  status: data.doubt.status,
                  adminReply: data.doubt.adminReply,
                  resolvedAt: data.doubt.resolvedAt,
                }
              : d
          )
        );
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save reply.");
    } finally {
      setSavingId(null);
    }
  };

  const openCount = useMemo(() => doubts.filter((d) => d.status === "OPEN").length, [doubts]);
  const resolvedCount = useMemo(
    () => doubts.filter((d) => d.status === "RESOLVED").length,
    [doubts]
  );

  const filteredDoubts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doubts.filter((d) => {
      if (filterStatus !== "ALL" && d.status !== filterStatus) return false;
      if (!q) return true;
      return (
        (d.studentName || "").toLowerCase().includes(q) ||
        (d.studentPhone || "").toLowerCase().includes(q) ||
        (d.lessonTitle || d.lessonId || "").toLowerCase().includes(q) ||
        (d.doubtText || "").toLowerCase().includes(q)
      );
    });
  }, [doubts, filterStatus, searchQuery]);

  const previewText = useMemo(() => {
    if (!previewLesson) return "";
    if (previewLesson.assignmentText) return previewLesson.assignmentText;
    if (previewLesson.instructions) return previewLesson.instructions;
    if (previewLesson.description) return previewLesson.description;
    if (previewLesson.content) {
      try {
        const parsed = JSON.parse(previewLesson.content);
        return parsed.assignmentText || parsed.instructions || parsed.description || "";
      } catch {
        return previewLesson.content;
      }
    }
    return "";
  }, [previewLesson]);

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Assignment Doubts
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Review student doubts by question number, view the assignment, or reply to resolve.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDoubts}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filters (matching SubmissionsPage) */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student, assignment, doubt..."
            aria-label="Search doubts"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as "ALL" | "OPEN" | "RESOLVED")}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All doubts ({doubts.length})</option>
          <option value="OPEN">Open ({openCount})</option>
          <option value="RESOLVED">Resolved ({resolvedCount})</option>
        </select>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Doubts Table */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {loading && doubts.length === 0 ? (
          <div className="p-8 text-sm text-slate-400 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
            <span>Loading student doubts...</span>
          </div>
        ) : filteredDoubts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400 space-y-2">
            <HelpCircle className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
            <p>No assignment doubts match the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Assignment</th>
                  <th className="py-3 px-4">Questions</th>
                  <th className="py-3 px-4">Doubt &amp; Reply</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredDoubts.map((d) => {
                  const isSaving = savingId === d.id;
                  return (
                    <tr
                      key={d.id}
                      className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                    >
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {d.studentName || "Student"}
                        </p>
                        {d.studentPhone && (
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {d.studentPhone}
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-1">
                          {formatDateTime(d.createdAt)}
                        </p>
                      </td>

                      <td className="py-3.5 px-4 min-w-[200px]">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {d.lessonTitle || d.lessonId}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <button
                            type="button"
                            onClick={() => handleOpenAssignmentPreview(d.lessonId, d.lessonTitle)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:text-sky-300 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Assignment</span>
                          </button>
                          <Link
                            to={`/admin/submissions/${encodeURIComponent(d.lessonId)}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Submissions</span>
                          </Link>
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[160px]">
                          {(d.questionNumbers || []).map((qNum) => (
                            <span
                              key={qNum}
                              className="px-2 py-0.5 rounded-md text-xs font-bold bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                            >
                              Q{qNum}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 min-w-[300px] max-w-md space-y-2.5">
                        <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                          {d.doubtText}
                        </p>
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                          <textarea
                            rows={2}
                            value={replyDrafts[d.id] ?? d.adminReply ?? ""}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                            }
                            placeholder="Write a mentor reply..."
                            className="flex-1 px-3 py-1.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                          />
                          <div className="flex items-center gap-1.5 shrink-0">
                            {d.status === "RESOLVED" && (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleUpdateDoubt(d.id, "OPEN")}
                                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                              >
                                Reopen
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleUpdateDoubt(d.id, "RESOLVED")}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                            >
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>{d.status === "RESOLVED" ? "Save" : "Resolve"}</span>
                            </button>
                          </div>
                        </div>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            d.status === "RESOLVED"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"
                          }`}
                        >
                          {d.status === "RESOLVED" ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          {d.status === "RESOLVED" ? "Resolved" : "Open"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Inline Assignment Viewer Modal */}
      {previewOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-6 bg-slate-950/75 backdrop-blur-sm">
            <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#0B1120] shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
              <div className="min-w-0">
                <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                  {previewLesson?.title || "Assignment"}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewLesson?.id && (
                  <Link
                    to={`/admin/submissions/${encodeURIComponent(previewLesson.id)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open Submissions</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                  aria-label="Close assignment preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {previewLoading ? (
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                  <span>Loading assignment...</span>
                </div>
              ) : previewError ? (
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {previewError}
                </div>
              ) : (
                <>
                  {previewLesson?.assignmentAttachment && (
                    <AssignmentAttachmentViewer
                      lessonId={previewLesson.id}
                      attachment={previewLesson.assignmentAttachment}
                    />
                  )}
                  {previewText ? (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                      {previewText}
                    </div>
                  ) : !previewLesson?.assignmentAttachment ? (
                    <p className="text-sm text-slate-500">
                      No written instructions or attachment found for this assignment.
                    </p>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
