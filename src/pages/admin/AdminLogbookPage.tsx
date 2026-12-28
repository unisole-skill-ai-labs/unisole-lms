import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  FileEdit,
  FileSpreadsheet,
  Layers,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Users,
  X,
} from "lucide-react";
import {
  API_BASE_URL,
  useAdminUpdateLogbookEntryMutation,
  useGetAdminBatchesQuery,
  useGetLogbookReviewEntriesQuery,
  useVerifyLogbookEntryMutation,
  type LogbookActivityType,
  type LogbookEntry,
  type LogbookStatus,
} from "../../store/apiSlice";
import { extractErrorMessage } from "../../utils/error";

type StudentTab = "TO_VERIFY" | "VERIFIED" | "NEEDS_REVISION" | "ALL";

const STATUS_BADGE: Record<
  LogbookStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    icon: FileEdit,
  },
  SUBMITTED: {
    label: "To Verify",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
    icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
    icon: AlertCircle,
  },
};

const PART_BADGE: Record<LogbookActivityType, { label: string; className: string }> = {
  THEORY: {
    label: "Part A · Theory",
    className: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300",
  },
  PRACTICAL: {
    label: "Part B · Practical",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
  FIELD_WORK: {
    label: "Part C · Field Work",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
};

interface StudentGroup {
  userId: string;
  studentName: string;
  studentPhone: string;
  pathwayId: string;
  pathwayTitle: string;
  entries: LogbookEntry[];
  totalHours: number;
  verifiedHours: number;
  toVerifyCount: number;
  verifiedCount: number;
  revisionCount: number;
}

interface BatchGroup {
  id: string;
  name: string;
  subtitle: string;
  studentCount: number;
  toVerifyCount: number;
  verifiedCount: number;
  revisionCount: number;
  totalHours: number;
  verifiedHours: number;
  students: StudentGroup[];
}

export default function AdminLogbookPage() {
  const token = useSelector((state: any) => state?.auth?.token as string | undefined);
  const authUser = useSelector((state: any) => state?.auth?.user);
  const isMentorOnly = useMemo(() => {
    const roles = [
      authUser?.role,
      ...(Array.isArray(authUser?.roles) ? authUser.roles : []),
      ...(Array.isArray(authUser?.metadata?.roles) ? authUser.metadata.roles : []),
    ]
      .filter(Boolean)
      .map((r: unknown) => String(r).toUpperCase());
    const isElevated = roles.some((r) =>
      ["SUPER_ADMIN", "ADMIN", "PROGRAM_MANAGER"].includes(r)
    );
    return roles.includes("MENTOR") && !isElevated;
  }, [authUser]);
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [studentTab, setStudentTab] = useState<StudentTab>("TO_VERIFY");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedStudents, setExpandedStudents] = useState<Record<string, boolean>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [exportingBatchId, setExportingBatchId] = useState<string | null>(null);
  const [downloadingPdfUserId, setDownloadingPdfUserId] = useState<string | null>(null);

  const { data: batchesData } = useGetAdminBatchesQuery();
  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetLogbookReviewEntriesQuery({ limit: 500 });

  const [verifyEntry] = useVerifyLogbookEntryMutation();
  const [adminUpdateEntry] = useAdminUpdateLogbookEntryMutation();

  // Edit modal state
  const [editingEntry, setEditingEntry] = useState<LogbookEntry | null>(null);
  const [editWeek, setEditWeek] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editHours, setEditHours] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [editProofUrl, setEditProofUrl] = useState("");
  const [editStatus, setEditStatus] = useState<LogbookStatus>("SUBMITTED");
  const [editNote, setEditNote] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [isEditSaving, setIsEditSaving] = useState(false);

  const entries = data?.entries ?? [];
  const rawBatches: any[] = batchesData?.batches ?? [];

  // Build batch -> student groups without repeating students
  const batchGroups = useMemo<BatchGroup[]>(() => {
    const batchMetaMap = new Map<string, { name: string; subtitle: string }>();
    for (const b of rawBatches) {
      batchMetaMap.set(b.id, {
        name: b.name || b.id,
        subtitle: [b.collegeName, b.pathwayTitle].filter(Boolean).join(" · ") || "Assigned Batch",
      });
    }

    const byBatch = new Map<string, LogbookEntry[]>();
    // Include all batches returned by backend (even if 0 entries yet)
    for (const b of rawBatches) {
      byBatch.set(b.id, []);
    }
    for (const e of entries) {
      const key = e.batchId || "__unassigned__";
      if (!byBatch.has(key)) byBatch.set(key, []);
      byBatch.get(key)!.push(e);
    }

    const groups: BatchGroup[] = [];
    for (const [bId, bEntries] of byBatch.entries()) {
      const studentMap = new Map<string, StudentGroup>();
      for (const e of bEntries) {
        if (!studentMap.has(e.userId)) {
          studentMap.set(e.userId, {
            userId: e.userId,
            studentName: e.studentName || e.userId,
            studentPhone: e.studentPhone || "",
            pathwayId: e.pathwayId,
            pathwayTitle: e.pathwayTitle || e.pathwayId,
            entries: [],
            totalHours: 0,
            verifiedHours: 0,
            toVerifyCount: 0,
            verifiedCount: 0,
            revisionCount: 0,
          });
        }
        const sg = studentMap.get(e.userId)!;
        sg.entries.push(e);
        const h = Number(e.hoursCompleted || 0);
        sg.totalHours += h;
        if (e.status === "VERIFIED") {
          sg.verifiedHours += h;
          sg.verifiedCount += 1;
        } else if (e.status === "SUBMITTED") {
          sg.toVerifyCount += 1;
        } else if (e.status === "NEEDS_REVISION") {
          sg.revisionCount += 1;
        }
      }

      const students = Array.from(studentMap.values()).sort((a, b) => {
        if (b.toVerifyCount !== a.toVerifyCount) return b.toVerifyCount - a.toVerifyCount;
        return a.studentName.localeCompare(b.studentName);
      });

      const meta =
        bId === "__unassigned__"
          ? { name: "Unassigned Batch", subtitle: "Entries logged without a batch ID" }
          : batchMetaMap.get(bId) || { name: bId, subtitle: "Internship Batch" };

      groups.push({
        id: bId,
        name: meta.name,
        subtitle: meta.subtitle,
        studentCount: students.length,
        toVerifyCount: students.reduce((s, x) => s + x.toVerifyCount, 0),
        verifiedCount: students.reduce((s, x) => s + x.verifiedCount, 0),
        revisionCount: students.reduce((s, x) => s + x.revisionCount, 0),
        totalHours: Math.round(students.reduce((s, x) => s + x.totalHours, 0) * 100) / 100,
        verifiedHours: Math.round(students.reduce((s, x) => s + x.verifiedHours, 0) * 100) / 100,
        students,
      });
    }

    return groups.sort((a, b) => {
      if (a.id === "__unassigned__") return 1;
      if (b.id === "__unassigned__") return -1;
      if (b.toVerifyCount !== a.toVerifyCount) return b.toVerifyCount - a.toVerifyCount;
      return a.name.localeCompare(b.name);
    });
  }, [rawBatches, entries]);

  const activeBatch = useMemo(
    () => (selectedBatchId ? batchGroups.find((b) => b.id === selectedBatchId) || null : null),
    [selectedBatchId, batchGroups]
  );

  // Filter students inside the selected batch
  const visibleStudents = useMemo(() => {
    if (!activeBatch) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeBatch.students.filter((s) => {
      if (q) {
        const match =
          s.studentName.toLowerCase().includes(q) ||
          s.studentPhone.toLowerCase().includes(q) ||
          s.userId.toLowerCase().includes(q) ||
          s.pathwayTitle.toLowerCase().includes(q);
        if (!match) return false;
      }
      if (studentTab === "TO_VERIFY") return s.toVerifyCount > 0;
      if (studentTab === "VERIFIED") return s.verifiedCount > 0;
      if (studentTab === "NEEDS_REVISION") return s.revisionCount > 0;
      return true;
    });
  }, [activeBatch, studentTab, searchQuery]);

  const filterEntriesForTab = (list: LogbookEntry[]) => {
    const filtered = list.filter((e) => {
      if (studentTab === "TO_VERIFY") return e.status === "SUBMITTED";
      if (studentTab === "VERIFIED") return e.status === "VERIFIED";
      if (studentTab === "NEEDS_REVISION") return e.status === "NEEDS_REVISION";
      return true;
    });
    return filtered.sort(
      (a, b) => b.entryDate.localeCompare(a.entryDate) || b.weekNumber - a.weekNumber
    );
  };

  const handleAction = async (entry: LogbookEntry, nextStatus: "VERIFIED" | "NEEDS_REVISION") => {
    setActionError(null);
    setActionSuccess(null);
    const note = (noteDrafts[entry.id] ?? entry.reviewerNote ?? "").trim();
    if (nextStatus === "NEEDS_REVISION" && !note) {
      setActionError("Please enter a short note explaining what needs revision.");
      return;
    }
    setSavingId(entry.id);
    try {
      await verifyEntry({
        id: entry.id,
        status: nextStatus,
        reviewerNote: note || null,
      }).unwrap();
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[entry.id];
        return next;
      });
      setActionSuccess(
        nextStatus === "VERIFIED"
          ? `Verified ${entry.hoursCompleted}h entry for ${entry.studentName || "student"}.`
          : `Sent revision request to ${entry.studentName || "student"}.`
      );
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleVerifyAllForStudent = async (sg: StudentGroup) => {
    const pending = sg.entries.filter((e) => e.status === "SUBMITTED");
    if (pending.length === 0) return;
    setActionError(null);
    setActionSuccess(null);
    setSavingId(`bulk-${sg.userId}`);
    try {
      for (const e of pending) {
        await verifyEntry({
          id: e.id,
          status: "VERIFIED",
          reviewerNote: (noteDrafts[e.id] ?? "").trim() || null,
        }).unwrap();
      }
      setActionSuccess(`Verified all ${pending.length} pending entries for ${sg.studentName}.`);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setSavingId(null);
    }
  };

  const handleExportBatchExcel = async (batchId: string, batchName: string) => {
    setExportingBatchId(batchId);
    setActionError(null);
    try {
      const qs = `?batchId=${encodeURIComponent(batchId)}`;
      const res = await fetch(`${API_BASE_URL}/api/lms/logbook/export-batch-xlsx${qs}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`Excel export failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${batchName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_Logbooks.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setExportingBatchId(null);
    }
  };

  const handleDownloadStudentPdf = async (sg: StudentGroup) => {
    setDownloadingPdfUserId(sg.userId);
    setActionError(null);
    try {
      const params = new URLSearchParams({ userId: sg.userId });
      if (sg.pathwayId) params.set("pathwayId", sg.pathwayId);
      const res = await fetch(`${API_BASE_URL}/api/lms/logbook/export-pdf?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error(`PDF download failed (${res.status})`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${sg.studentName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_NEP_Logbook.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(extractErrorMessage(err));
    } finally {
      setDownloadingPdfUserId(null);
    }
  };

  const openEditModal = (entry: LogbookEntry) => {
    setEditingEntry(entry);
    setEditWeek(String(entry.weekNumber));
    setEditDate(entry.entryDate.slice(0, 10));
    setEditHours(String(entry.hoursCompleted));
    setEditSummary(entry.summary);
    setEditProofUrl(entry.proofUrl || "");
    setEditStatus(entry.status);
    setEditNote(noteDrafts[entry.id] ?? entry.reviewerNote ?? "");
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEntry) return;
    setEditError(null);
    const weekNum = Number(editWeek);
    const hoursNum = Number(editHours);
    if (!Number.isInteger(weekNum) || weekNum < 1 || weekNum > 52) {
      setEditError("Week number must be between 1 and 52.");
      return;
    }
    if (!Number.isFinite(hoursNum) || hoursNum <= 0 || hoursNum > 168) {
      setEditError("Hours must be between 0.25 and 168.");
      return;
    }
    if (!editSummary.trim()) {
      setEditError("Summary is required.");
      return;
    }
    setIsEditSaving(true);
    try {
      await adminUpdateEntry({
        id: editingEntry.id,
        weekNumber: weekNum,
        entryDate: editDate,
        hoursCompleted: hoursNum,
        summary: editSummary.trim(),
        proofUrl: editProofUrl.trim() || null,
        status: editStatus,
        reviewerNote: editNote.trim() || null,
      }).unwrap();
      setEditingEntry(null);
      setActionSuccess("Entry updated successfully.");
    } catch (err) {
      setEditError(extractErrorMessage(err));
    } finally {
      setIsEditSaving(false);
    }
  };

  const totalPending = batchGroups.reduce((s, b) => s + b.toVerifyCount, 0);
  const totalVerified = batchGroups.reduce((s, b) => s + b.verifiedCount, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          {activeBatch && (
            <button
              type="button"
              onClick={() => {
                setSelectedBatchId(null);
                setSearchQuery("");
                setExpandedStudents({});
              }}
              className="mt-0.5 p-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 cursor-pointer"
              aria-label="Back to batches"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2">
              <BookOpenCheck className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
              <span>{activeBatch ? activeBatch.name : "Logbook Review"}</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
              {activeBatch
                ? `${activeBatch.subtitle} · ${activeBatch.studentCount} students`
                : `Select a batch to review students one by one, verify hours, or export Excel & PDF reports.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeBatch && !(isMentorOnly && activeBatch.id === "__unassigned__") && (
            <button
              type="button"
              disabled={exportingBatchId === activeBatch.id}
              onClick={() => handleExportBatchExcel(activeBatch.id, activeBatch.name)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {exportingBatchId === activeBatch.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5" />
              )}
              <span>Export Batch Excel</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {actionError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/60 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 flex items-center justify-between gap-2">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {actionSuccess && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-900/60 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-2">
          <span>{actionSuccess}</span>
          <button type="button" onClick={() => setActionSuccess(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="bg-white dark:bg-[#0E0E11] border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          Loading batches &amp; logbooks...
        </div>
      ) : error ? (
        <div className="bg-white dark:bg-[#0E0E11] border border-rose-200 dark:border-rose-900/60 rounded-2xl p-8 text-center text-sm text-rose-600">
          {extractErrorMessage(error)}
        </div>
      ) : !activeBatch ? (
        /* LEVEL 1: BATCH CARDS OVERVIEW */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-200">
              {batchGroups.length} Batch{batchGroups.length === 1 ? "" : "es"}
            </span>
            <span className="px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-500/15 border border-sky-200/70 dark:border-sky-500/30 text-sky-700 dark:text-sky-300">
              {totalPending} To Verify
            </span>
            <span className="px-3 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300">
              {totalVerified} Verified
            </span>
          </div>

          {batchGroups.length === 0 ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-12 text-center space-y-2">
              <Layers className="w-9 h-9 text-slate-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                No batches or logbook entries yet
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Assigned batches and student submissions will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {batchGroups.map((batch) => {
                const pct =
                  batch.totalHours > 0
                    ? Math.min(100, Math.round((batch.verifiedHours / batch.totalHours) * 100))
                    : 0;
                return (
                  <div
                    key={batch.id}
                    className="group bg-white dark:bg-[#0E0E11] border border-slate-200/80 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-500/40 rounded-2xl p-5 shadow-xs transition-all flex flex-col justify-between gap-4"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedBatchId(batch.id);
                        setStudentTab(batch.toVerifyCount > 0 ? "TO_VERIFY" : "ALL");
                      }}
                      className="text-left space-y-3 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                            <Layers className="w-5 h-5" />
                          </div>
                          <div className="min-w-0">
                            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                              {batch.name}
                            </h2>
                            <p className="text-[11px] text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                              {batch.subtitle}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-[11px] font-semibold text-slate-600 dark:text-zinc-300 shrink-0">
                          <Users className="w-3 h-3" />
                          {batch.studentCount}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
                          {batch.toVerifyCount} to verify
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                          {batch.verifiedCount} verified
                        </span>
                        {batch.revisionCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                            {batch.revisionCount} revision
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                          <span>Verification progress</span>
                          <span>
                            {batch.verifiedHours}h / {batch.totalHours}h logged ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-zinc-800/80">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedBatchId(batch.id);
                          setStudentTab(batch.toVerifyCount > 0 ? "TO_VERIFY" : "ALL");
                        }}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        Review Students →
                      </button>
                      {!(isMentorOnly && batch.id === "__unassigned__") && (
                        <button
                          type="button"
                          disabled={exportingBatchId === batch.id}
                          onClick={() => handleExportBatchExcel(batch.id, batch.name)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold hover:bg-emerald-100 dark:hover:bg-emerald-500/20 cursor-pointer disabled:opacity-60"
                        >
                          {exportingBatchId === batch.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="w-3 h-3" />
                          )}
                          Excel (.xlsx)
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* LEVEL 2: STUDENT-WISE ACCORDION VIEW (NO REPEATED ROWS) */
        <div className="space-y-4">
          {/* Tabs + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  {
                    key: "TO_VERIFY" as StudentTab,
                    label: "To Verify",
                    count: activeBatch.students.filter((s) => s.toVerifyCount > 0).length,
                  },
                  {
                    key: "VERIFIED" as StudentTab,
                    label: "Verified",
                    count: activeBatch.students.filter((s) => s.verifiedCount > 0).length,
                  },
                  {
                    key: "NEEDS_REVISION" as StudentTab,
                    label: "Revision",
                    count: activeBatch.students.filter((s) => s.revisionCount > 0).length,
                  },
                  {
                    key: "ALL" as StudentTab,
                    label: "All Students",
                    count: activeBatch.students.length,
                  },
                ]
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStudentTab(tab.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    studentTab === tab.key
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      studentTab === tab.key
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px] sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student..."
                className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          {/* Student List */}
          {visibleStudents.length === 0 ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-slate-200/80 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-1.5">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <p className="text-sm font-bold text-slate-700 dark:text-zinc-300">
                No students in this filter
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Switch to another tab or clear your search.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {visibleStudents.map((sg) => {
                const isExpanded = Boolean(expandedStudents[sg.userId]);
                const shownEntries = filterEntriesForTab(sg.entries);
                const pct = Math.min(100, Math.round((sg.verifiedHours / 120) * 100));

                return (
                  <div
                    key={sg.userId}
                    className="bg-white dark:bg-[#0E0E11] border border-slate-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xs"
                  >
                    {/* Single Student Header Row */}
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-9 h-9 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-bold text-sm flex items-center justify-center shrink-0">
                          {sg.studentName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                              {sg.studentName}
                            </p>
                            {sg.toVerifyCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300 text-[10px] font-bold">
                                {sg.toVerifyCount} to verify
                              </span>
                            )}
                            {sg.verifiedCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 text-[10px] font-bold">
                                {sg.verifiedCount} verified
                              </span>
                            )}
                            {sg.revisionCount > 0 && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300 text-[10px] font-bold">
                                {sg.revisionCount} revision
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {sg.studentPhone ? `${sg.studentPhone} · ` : ""}
                            {sg.pathwayTitle} ·{" "}
                            <strong className="text-slate-700 dark:text-zinc-200">
                              {sg.verifiedHours}h verified
                            </strong>{" "}
                            / {sg.totalHours}h logged ({pct}% of 120h)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {sg.toVerifyCount > 0 && (
                          <button
                            type="button"
                            disabled={savingId === `bulk-${sg.userId}`}
                            onClick={() => handleVerifyAllForStudent(sg)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {savingId === `bulk-${sg.userId}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCheck className="w-3.5 h-3.5" />
                            )}
                            Verify All ({sg.toVerifyCount})
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={downloadingPdfUserId === sg.userId}
                          onClick={() => handleDownloadStudentPdf(sg)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-500/30 bg-indigo-50/70 dark:bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 text-xs font-semibold hover:bg-indigo-100 dark:hover:bg-indigo-500/20 cursor-pointer disabled:opacity-60"
                        >
                          {downloadingPdfUserId === sg.userId ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          PDF
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedStudents((prev) => ({
                              ...prev,
                              [sg.userId]: !prev[sg.userId],
                            }))
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer"
                        >
                          {isExpanded ? (
                            <>
                              Hide <ChevronUp className="w-3.5 h-3.5" />
                            </>
                          ) : (
                            <>
                              Entries ({shownEntries.length}) <ChevronDown className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded Student Entries */}
                    {isExpanded && (
                      <div className="border-t border-slate-100 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 divide-y divide-slate-200/70 dark:divide-zinc-800/80">
                        {shownEntries.map((entry) => {
                          const badge = STATUS_BADGE[entry.status];
                          const BadgeIcon = badge.icon;
                          const partMeta =
                            PART_BADGE[(entry.activityType || "PRACTICAL") as LogbookActivityType] ||
                            PART_BADGE.PRACTICAL;
                          const isSaving = savingId === entry.id;
                          return (
                            <div
                              key={entry.id}
                              className="p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4 text-xs"
                            >
                              <div className="space-y-1.5 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[10px] font-bold">
                                    W{entry.weekNumber}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${partMeta.className}`}>
                                    {partMeta.label}
                                  </span>
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.className}`}>
                                    <BadgeIcon className="w-3 h-3" />
                                    {badge.label}
                                  </span>
                                  <span className="text-slate-500 tabular-nums">
                                    {entry.entryDate.slice(0, 10)} ·{" "}
                                    <strong className="text-indigo-600 dark:text-indigo-400">
                                      {entry.hoursCompleted}h
                                    </strong>
                                  </span>
                                </div>
                                {entry.title && (
                                  <p className="font-bold text-slate-900 dark:text-white">
                                    {entry.title}
                                  </p>
                                )}
                                <p className="text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">
                                  {entry.summary}
                                </p>
                                {entry.learningOutcome && (
                                  <p className="text-slate-500 dark:text-zinc-400">
                                    <strong className="text-slate-700 dark:text-zinc-300">Outcome:</strong>{" "}
                                    {entry.learningOutcome}
                                  </p>
                                )}
                                {entry.proofUrl && (
                                  <a
                                    href={entry.proofUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium"
                                  >
                                    <ExternalLink className="w-3 h-3" /> View Proof
                                  </a>
                                )}
                              </div>

                              <div className="w-full lg:w-64 space-y-2 shrink-0">
                                <textarea
                                  rows={2}
                                  value={noteDrafts[entry.id] ?? entry.reviewerNote ?? ""}
                                  onChange={(e) =>
                                    setNoteDrafts((prev) => ({
                                      ...prev,
                                      [entry.id]: e.target.value,
                                    }))
                                  }
                                  placeholder="Optional feedback note..."
                                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-slate-900 dark:text-zinc-100 resize-none"
                                />
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(entry)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-slate-700 dark:text-zinc-200 text-[11px] font-semibold hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" /> Edit
                                  </button>
                                  {entry.status !== "NEEDS_REVISION" && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleAction(entry, "NEEDS_REVISION")}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-3 h-3" /> Revision
                                    </button>
                                  )}
                                  {entry.status !== "VERIFIED" && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleAction(entry, "VERIFIED")}
                                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      {isSaving ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <CheckCircle2 className="w-3 h-3" />
                                      )}
                                      Verify
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Entry Modal */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => !isEditSaving && setEditingEntry(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Logbook Entry
              </h3>
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {editError && (
              <p className="text-xs text-rose-600 bg-rose-50 dark:bg-rose-950/30 p-2.5 rounded-lg">
                {editError}
              </p>
            )}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Week
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={editWeek}
                  onChange={(e) => setEditWeek(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Date
                </label>
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Hours
                </label>
                <input
                  type="number"
                  step="0.25"
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                Summary
              </label>
              <textarea
                rows={3}
                value={editSummary}
                onChange={(e) => setEditSummary(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Status
                </label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as LogbookStatus)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="SUBMITTED">To Verify</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="NEEDS_REVISION">Needs Revision</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                  Proof URL
                </label>
                <input
                  type="url"
                  value={editProofUrl}
                  onChange={(e) => setEditProofUrl(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                Reviewer Note
              </label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-950 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isEditSaving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {isEditSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
