import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Search,
  X,
  CheckCircle2,
  RotateCcw,
} from "lucide-react";
import { DeadlineTimer } from "../../components/common/DeadlineTimer";
import {
  API_BASE_URL,
  useGetAdminCoursesQuery,
  useGetAdminUnifiedSubmissionDetailQuery,
  useGetAdminUnifiedSubmissionsQuery,
  useGetAdminUnifiedNotSubmittedQuery,
  useGradeSubmissionMutation,
  useReviewAssignmentUploadMutation,
} from "../../store/apiSlice";
import PdfViewer from "../../components/lms/PdfViewer";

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

function linkifyText(text: string) {
  const urlRegex = /(https?:\/\/[^\s<]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) =>
    /^https?:\/\//.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sky-600 dark:text-sky-400 underline break-all"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

function isTextLikeFile(name: string, mime?: string) {
  const lower = (name || "").toLowerCase();
  if (mime?.startsWith("text/")) return true;
  return /\.(md|txt|json|py|js|ts|tsx|jsx|sql|csv|html|css|yml|yaml)$/.test(lower);
}

function formatInstructionsText(raw?: string | null): string {
  const str = String(raw || "").trim();
  if (!str) return "";
  if (str.startsWith("{")) {
    try {
      const obj = JSON.parse(str);
      if (obj && typeof obj === "object") {
        const candidate =
          obj.videoTest?.prompt ||
          obj.project?.prompt ||
          obj.subjectiveTest?.prompt ||
          obj.contentMarkdown ||
          obj.instructions ||
          obj.description ||
          "";
        if (String(candidate).trim()) return String(candidate).trim();
        if (obj.contentHtml) {
          return String(obj.contentHtml).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        }
        return "";
      }
    } catch {
      // fall through
    }
  }
  return str;
}

export default function SubmissionsPage(_props?: { initialMode?: "admin" | "student" }) {
  const { assignmentId } = useParams<{ assignmentId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, token } = useSelector((state: any) => state.auth);

  const allRoles: string[] = Array.from(
    new Set(
      [
        user?.role,
        ...(Array.isArray(user?.roles) ? user.roles : []),
        ...(Array.isArray(user?.metadata?.roles) ? user.metadata.roles : []),
      ]
        .filter(Boolean)
        .map((r: string) => String(r).toUpperCase())
    )
  );
  const isAdmin = allRoles.includes("SUPER_ADMIN") || allRoles.includes("ADMIN");

  // Shared filters
  const initialStatus = searchParams.get("status") === "NOT_REVIEWED" ? "TO_REVIEW" : searchParams.get("status") || "ALL";
  const [statusFilter, setStatusFilter] = useState<string>(initialStatus);
  const [courseFilter, setCourseFilter] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [includeTestAccounts, setIncludeTestAccounts] = useState<boolean>(false);
  const [includeUnlinked, setIncludeUnlinked] = useState<boolean>(false);
  const [page, setPage] = useState<number>(1);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [assignmentId, statusFilter, courseFilter, includeTestAccounts, includeUnlinked]);

  const { data: coursesData } = useGetAdminCoursesQuery(undefined, { skip: Boolean(assignmentId) });
  const courses = Array.isArray(coursesData?.courses)
    ? coursesData.courses
    : Array.isArray(coursesData)
      ? coursesData
      : [];

  // View 1: Assignments List
  const {
    data: listData,
    isLoading: isListLoading,
    isFetching: isListFetching,
    isError: isListError,
    refetch: refetchList,
  } = useGetAdminUnifiedSubmissionsQuery(
    {
      courseId: courseFilter !== "ALL" ? courseFilter : undefined,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      search: search || undefined,
      includeTestAccounts: isAdmin && includeTestAccounts ? "true" : undefined,
      includeUnlinked: isAdmin && includeUnlinked ? "true" : undefined,
      page,
      limit: 20,
    },
    { skip: Boolean(assignmentId) }
  );

  const isNotSubmittedView = statusFilter === "NOT_SUBMITTED";

  // View 2: Assignment Detail (student submissions)
  const {
    data: detailData,
    isLoading: isDetailLoading,
    refetch: refetchDetail,
  } = useGetAdminUnifiedSubmissionDetailQuery(
    {
      assignmentId: assignmentId || "",
      status: statusFilter !== "ALL" && !isNotSubmittedView ? statusFilter : undefined,
      search: search || undefined,
      includeTestAccounts: isAdmin && includeTestAccounts ? "true" : undefined,
      page,
      limit: 25,
    },
    { skip: !assignmentId || isNotSubmittedView }
  );

  const {
    data: notSubmittedData,
    isLoading: isNotSubmittedLoading,
  } = useGetAdminUnifiedNotSubmittedQuery(
    {
      assignmentId: assignmentId || "",
      search: search || undefined,
      includeTestAccounts: isAdmin && includeTestAccounts ? "true" : undefined,
      page,
      limit: 25,
    },
    { skip: !assignmentId || !isNotSubmittedView }
  );

  const items: any[] = detailData?.items || [];
  const reviewParamId = searchParams.get("review");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    if (!assignmentId || items.length === 0) {
      setSelectedIndex(null);
      return;
    }
    if (reviewParamId) {
      const idx = items.findIndex((it) => String(it.id) === String(reviewParamId));
      if (idx >= 0) setSelectedIndex(idx);
    }
  }, [assignmentId, reviewParamId, items]);

  const activeSubmission = selectedIndex !== null ? items[selectedIndex] || null : null;

  // Review drawer state
  const [comment, setComment] = useState<string>("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    name: string;
    mime: string;
    blobUrl: string | null;
    textContent?: string | null;
  } | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);

  const [reviewUpload, { isLoading: isReviewingUpload }] = useReviewAssignmentUploadMutation();
  const [gradeSubmission, { isLoading: isGradingLegacy }] = useGradeSubmissionMutation();
  const isSavingReview = isReviewingUpload || isGradingLegacy;

  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeSubmission) {
      setComment(activeSubmission.adminComment || "");
      setReviewError(null);
      setPreviewFile(null);
    }
  }, [activeSubmission?.id]);

  // Clean up object URLs on preview change/unmount
  useEffect(() => {
    return () => {
      if (previewFile?.blobUrl) URL.revokeObjectURL(previewFile.blobUrl);
    };
  }, [previewFile]);

  const closeDrawer = () => {
    setSelectedIndex(null);
    if (searchParams.has("review")) {
      const next = new URLSearchParams(searchParams);
      next.delete("review");
      next.delete("source");
      setSearchParams(next, { replace: true });
    }
  };

  // Focus trap + Escape + Prev/Next Arrow keys in Review drawer
  useEffect(() => {
    if (!activeSubmission) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeDrawer();
        return;
      }
      const tag = (document.activeElement?.tagName || "").toUpperCase();
      const isTyping = tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT";
      if (!isTyping && e.key === "ArrowLeft" && selectedIndex !== null && selectedIndex > 0) {
        e.preventDefault();
        setSelectedIndex(selectedIndex - 1);
        return;
      }
      if (!isTyping && e.key === "ArrowRight" && selectedIndex !== null && selectedIndex < items.length - 1) {
        e.preventDefault();
        setSelectedIndex(selectedIndex + 1);
        return;
      }
      if (e.key === "Tab" && drawerRef.current) {
        const focusables = Array.from(
          drawerRef.current.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [activeSubmission, selectedIndex, items.length]);

  const handleOpenFile = async (submissionId: string, fileIndex: number, file: any) => {
    setIsPreviewLoading(true);
    try {
      const authToken = token || localStorage.getItem("token") || "";
      const url = `${API_BASE_URL}/api/lms/assignment-submissions/${encodeURIComponent(submissionId)}/files/${fileIndex}`;
      const res = await fetch(url, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      if (!res.ok) throw new Error(`Failed to load file (${res.status})`);
      const blob = await res.blob();
      const mime = file.mime || blob.type || "application/octet-stream";
      if (isTextLikeFile(file.originalName || "", mime)) {
        const txt = await blob.text();
        setPreviewFile({ name: file.originalName || "file.txt", mime, blobUrl: null, textContent: txt });
      } else {
        const blobUrl = URL.createObjectURL(blob);
        setPreviewFile({ name: file.originalName || "file", mime, blobUrl, textContent: null });
      }
    } catch (err: any) {
      setReviewError(err?.message || "Could not load file preview.");
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleMarkStatus = async (reviewed: boolean) => {
    if (!activeSubmission) return;
    setReviewError(null);
    try {
      if (activeSubmission.source === "upload") {
        await reviewUpload({
          submissionId: activeSubmission.id,
          reviewStatus: reviewed ? "REVIEWED" : "NOT_REVIEWED",
          adminComment: comment,
        }).unwrap();
      } else {
        await gradeSubmission({
          id: activeSubmission.id,
          body: {
            score: reviewed ? 100 : 0,
            status: reviewed ? "GRADED" : "PENDING",
            mentorFeedback: comment,
          },
        }).unwrap();
      }
      await refetchDetail();
    } catch (err: any) {
      setReviewError(err?.data?.message || err?.data?.error || "Failed to save review status.");
    }
  };

  // ─── VIEW 1: ASSIGNMENTS LIST ───────────────────────────────────────────────
  if (!assignmentId) {
    const rows = listData?.items || [];
    const totalPages = listData?.totalPages || 1;

    return (
      <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              Submissions
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Select an assignment to review student submissions.
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search assignments..."
              aria-label="Search assignments"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by review status"
            className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">All statuses</option>
            <option value="TO_REVIEW">To review</option>
            <option value="REVIEWED">Reviewed</option>
          </select>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Filter by course"
            className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
          >
            <option value="ALL">Course: All courses</option>
            {courses.map((c: any) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          {isAdmin && (
            <>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTestAccounts}
                  onChange={(e) => setIncludeTestAccounts(e.target.checked)}
                />
                <span>Show test accounts</span>
              </label>
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeUnlinked}
                  onChange={(e) => setIncludeUnlinked(e.target.checked)}
                />
                <span>Show unlinked activity</span>
              </label>
            </>
          )}
        </div>

        {/* Assignments Table */}
        <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
          {isListLoading ? (
            <div className="p-8 text-sm text-slate-400">Loading assignments...</div>
          ) : isListError ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm text-rose-600 dark:text-rose-400">
                Could not load submissions. Please try again.
              </p>
              <button
                type="button"
                onClick={() => refetchList()}
                className="px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : rows.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No submissions match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Assignment</th>
                    <th className="py-3 px-4">Course</th>
                    <th className="py-3 px-4">To review</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Latest submission</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {rows.map((row: any) => (
                    <tr
                      key={row.assignmentId}
                      onClick={() => navigate(`/admin/submissions/${encodeURIComponent(row.assignmentId)}`)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-white">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/admin/submissions/${encodeURIComponent(row.assignmentId)}`}
                            onClick={(e) => e.stopPropagation()}
                            className="hover:text-sky-600 dark:hover:text-sky-400"
                          >
                            {row.title}
                          </Link>
                          {row.deadlineAt && <DeadlineTimer deadlineAt={row.deadlineAt} />}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                        {row.courseTitle || "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        {row.pendingCount > 0 ? (
                          <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                            {row.pendingCount} to review
                          </span>
                        ) : (
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                            All reviewed
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300 tabular-nums" data-testid="submission-ratio">
                        {row.submittedCount ?? row.totalSubmissions ?? 0}/{row.totalStudents ?? 0}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1.5 text-xs">
                          <Clock className="w-3.5 h-3.5" />
                          {formatDateTime(row.latestSubmittedAt)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} ({listData?.total || 0} assignments){isListFetching ? " · Updating..." : ""}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ─── VIEW 2: ASSIGNMENT DETAIL + FULL-PAGE REVIEW ───────────────────────────
  const assignment = detailData?.assignment;
  const activeDetailObj = isNotSubmittedView ? notSubmittedData : detailData;
  const totalPages = activeDetailObj?.totalPages || 1;
  const readableInstructions = formatInstructionsText(assignment?.instructions);

  if (activeSubmission) {
    return (
      <div
        ref={drawerRef}
        className="p-4 sm:p-6 max-w-4xl mx-auto space-y-5 min-w-0"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeDrawer}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to student list</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedIndex === null || selectedIndex <= 0}
              onClick={() => selectedIndex !== null && setSelectedIndex(selectedIndex - 1)}
              aria-label="Previous submission"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={selectedIndex === null || selectedIndex >= items.length - 1}
              onClick={() => selectedIndex !== null && setSelectedIndex(selectedIndex + 1)}
              aria-label="Next submission"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl shadow-2xs overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                  {activeSubmission.studentName}
                </h1>
                <span
                  className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                    activeSubmission.status === "TO_REVIEW"
                      ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                      : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                  }`}
                >
                  {activeSubmission.status === "TO_REVIEW" ? "To review" : "Reviewed"}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {assignment?.title || "Assignment"} · {activeSubmission.studentEmail || activeSubmission.studentPhone} · Submitted{" "}
                {formatDateTime(activeSubmission.submittedAt)}
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 space-y-5">
            {readableInstructions && (
              <details className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3.5">
                <summary className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  Instructions
                </summary>
                <div className="mt-2 text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                  {readableInstructions}
                </div>
              </details>
            )}

            {activeSubmission.text && (
              <div className="space-y-1.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Student response
                </h2>
                <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {linkifyText(activeSubmission.text)}
                </div>
              </div>
            )}

            {Array.isArray(activeSubmission.links) && activeSubmission.links.length > 0 && (
              <div className="space-y-1.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Submitted links
                </h2>
                <ul className="space-y-1.5">
                  {activeSubmission.links.map((lnk: any, i: number) => {
                    const href = typeof lnk === "string" ? lnk : lnk?.url;
                    if (!href) return null;
                    return (
                      <li key={i}>
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm text-sky-600 dark:text-sky-400 hover:underline break-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span>{lnk?.label || href}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {activeSubmission.mediaUrl && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Media submission
                </h2>
                {/\.(mp4|webm|mov)(\?|$)/i.test(activeSubmission.mediaUrl) ? (
                  <video src={activeSubmission.mediaUrl} controls className="w-full rounded-xl max-h-96 bg-black" />
                ) : (
                  <a
                    href={activeSubmission.mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open submitted media</span>
                  </a>
                )}
              </div>
            )}

            {Array.isArray(activeSubmission.files) && activeSubmission.files.length > 0 && (
              <div className="space-y-2">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Uploaded files
                </h2>
                <div className="space-y-2">
                  {activeSubmission.files.map((f: any, idx: number) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleOpenFile(activeSubmission.id, idx, f)}
                      className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50 text-left text-sm cursor-pointer"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="w-4 h-4 text-sky-500 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                          {f.originalName || `File ${idx + 1}`}
                        </span>
                      </span>
                      <span className="text-xs text-sky-600 dark:text-sky-400 font-semibold shrink-0">
                        Preview
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isPreviewLoading && (
              <div className="text-xs text-slate-400">Loading file preview...</div>
            )}

            {previewFile && (
              <div className="space-y-2">
                {previewFile.blobUrl && previewFile.mime === "application/pdf" ? (
                  <PdfViewer
                    blobUrl={previewFile.blobUrl}
                    fileName={previewFile.name}
                    onClose={() => setPreviewFile(null)}
                  />
                ) : (
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{previewFile.name}</span>
                      <button
                        type="button"
                        onClick={() => setPreviewFile(null)}
                        className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        Close preview
                      </button>
                    </div>
                    {previewFile.textContent !== null && previewFile.textContent !== undefined && (
                      <pre className="p-3 rounded-lg bg-white dark:bg-[#070A11] text-xs overflow-x-auto max-h-96">
                        {previewFile.textContent}
                      </pre>
                    )}
                    {previewFile.blobUrl && previewFile.mime.startsWith("image/") && (
                      <img src={previewFile.blobUrl} alt={previewFile.name} className="max-h-96 rounded-lg" />
                    )}
                    {previewFile.blobUrl && previewFile.mime.startsWith("video/") && (
                      <video src={previewFile.blobUrl} controls className="w-full max-h-96 rounded-lg bg-black" />
                    )}
                    {previewFile.blobUrl && (
                      <a
                        href={previewFile.blobUrl}
                        download={previewFile.name}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-600 hover:underline"
                      >
                        Download {previewFile.name}
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label
                htmlFor="review-comment"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Review comment
              </label>
              <textarea
                id="review-comment"
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Optional feedback for the learner..."
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070A11] text-slate-900 dark:text-white"
              />
            </div>

            {reviewError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-700 dark:text-rose-300">
                {reviewError}
              </div>
            )}
          </div>

          <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-900/30">
            <button
              type="button"
              disabled={isSavingReview}
              onClick={() => handleMarkStatus(false)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mark as not reviewed</span>
            </button>

            <button
              type="button"
              disabled={isSavingReview}
              onClick={() => handleMarkStatus(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-50 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark as reviewed</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-5 min-w-0">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            to="/admin/submissions"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to assignments</span>
          </Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {assignment?.title || "Assignment submissions"}
          </h1>
          {(assignment?.courseTitle || assignment?.moduleTitle) && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {[assignment.courseTitle, assignment.moduleTitle].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search student name or email..."
            aria-label="Search students"
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
        >
          <option value="ALL">All submitted</option>
          <option value="TO_REVIEW">To review</option>
          <option value="REVIEWED">Reviewed</option>
          <option value="NOT_SUBMITTED">Not submitted</option>
        </select>
      </div>

      {/* Student submissions / not-submitted table */}
      <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        {isNotSubmittedView ? (
          isNotSubmittedLoading ? (
            <div className="p-8 text-sm text-slate-400">Loading students who have not submitted...</div>
          ) : (notSubmittedData?.items || []).length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              All enrolled students have submitted this assignment.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse" data-testid="not-submitted-table">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Enrolled</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                  {(notSubmittedData?.items || []).map((st: any) => (
                    <tr key={st.studentId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900 dark:text-white">{st.studentName}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">{st.studentEmail || st.studentPhone}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300">
                          Not submitted
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {formatDateTime(st.enrolledAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : isDetailLoading ? (
          <div className="p-8 text-sm text-slate-400">Loading submissions...</div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No student submissions found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {items.map((sub: any, idx: number) => (
                  <tr
                    key={`${sub.source}-${sub.id}`}
                    onClick={() => setSelectedIndex(idx)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{sub.studentName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">{sub.studentEmail || sub.studentPhone}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      {sub.status === "TO_REVIEW" ? (
                        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                          To review
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
                          Reviewed
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateTime(sub.submittedAt)}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedIndex(idx);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-sky-50 hover:text-sky-700 cursor-pointer"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
            <span>
              Page {page} of {totalPages} ({activeDetailObj?.total || 0} {isNotSubmittedView ? "not submitted" : "submissions"})
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
