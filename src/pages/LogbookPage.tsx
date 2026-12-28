import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  AlertCircle,
  BookOpen,
  BookOpenCheck,
  Briefcase,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  ExternalLink,
  FileEdit,
  FlaskConical,
  Loader2,
  Lock,
  Plus,
  Printer,
  Send,
  ShieldCheck,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import {
  useCreateLogbookEntryMutation,
  useDeleteLogbookEntryMutation,
  useGetLogbookChecklistQuery,
  useGetLogbookEntriesQuery,
  useGetMeQuery,
  useGetMyPathwaysQuery,
  useUpdateLogbookEntryMutation,
  type LogbookActivityType,
  type LogbookEntry,
  type LogbookStatus,
} from "../store/apiSlice";
import { extractErrorMessage } from "../utils/error";
import { ACTIVITY_TYPE_META } from "../components/lms/QuickLogbookModal";
import { OfficialLogbookPreviewModal } from "../components/lms/OfficialLogbookPreviewModal";

const TARGET_HOURS = 120;

const STATUS_META: Record<
  LogbookStatus,
  { label: string; className: string; icon: React.ComponentType<{ className?: string }> }
> = {
  DRAFT: {
    label: "Draft",
    className:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/80 dark:text-slate-300 dark:border-slate-700",
    icon: FileEdit,
  },
  SUBMITTED: {
    label: "Submitted",
    className:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    icon: Clock,
  },
  VERIFIED: {
    label: "Verified",
    className:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    icon: CheckCircle2,
  },
  NEEDS_REVISION: {
    label: "Needs Revision",
    className:
      "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    icon: AlertCircle,
  },
};

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function StatusBadge({ status }: { status: LogbookStatus }) {
  const meta = STATUS_META[status] || STATUS_META.DRAFT;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border whitespace-nowrap ${meta.className}`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{meta.label}</span>
    </span>
  );
}

interface PathwayOption {
  id: string;
  title: string;
}

export default function LogbookPage() {
  const authUser = useSelector((state: any) => state.auth?.user);
  const { data: meRes } = useGetMeQuery(undefined);
  const { data: myPathways = [], isLoading: pathwaysLoading } = useGetMyPathwaysQuery(undefined);

  const profile = useMemo(() => {
    const me = (meRes as any)?.user || (meRes as any)?.data || meRes || {};
    return {
      name: me.name || authUser?.name || "Student",
      phone: me.phone || authUser?.phone || "—",
      email: me.email || authUser?.email || "—",
      collegeName:
        me.collegeName ||
        me.college_name ||
        me.college?.name ||
        authUser?.collegeName ||
        authUser?.college_name ||
        "—",
      rollNumber:
        me.universityRollNumber ||
        me.university_roll_number ||
        me.rollNumber ||
        me.roll_no ||
        authUser?.universityRollNumber ||
        authUser?.university_roll_number ||
        "—",
    };
  }, [meRes, authUser]);

  const pathwayOptions: PathwayOption[] = useMemo(() => {
    if (!Array.isArray(myPathways)) return [];
    const seen = new Set<string>();
    const list: PathwayOption[] = [];
    for (const item of myPathways as any[]) {
      const p = item?.pathway || item;
      const id = String(p?.id || item?.pathwayId || "").trim();
      const title = String(p?.title || p?.name || id).trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        list.push({ id, title });
      }
    }
    return list;
  }, [myPathways]);

  const [selectedPathwayId, setSelectedPathwayId] = useState<string>("");

  useEffect(() => {
    if (!selectedPathwayId && pathwayOptions.length > 0) {
      setSelectedPathwayId(pathwayOptions[0].id);
    }
  }, [pathwayOptions, selectedPathwayId]);

  const selectedPathwayTitle = useMemo(() => {
    const match = pathwayOptions.find((p) => p.id === selectedPathwayId);
    return match?.title || selectedPathwayId || "All Pathways";
  }, [pathwayOptions, selectedPathwayId]);

  const {
    data: logbookData,
    isLoading: logbookLoading,
    isFetching: logbookFetching,
    error: logbookError,
  } = useGetLogbookEntriesQuery(
    selectedPathwayId ? { pathwayId: selectedPathwayId } : undefined
  );

  const [createEntry, { isLoading: isCreating }] = useCreateLogbookEntryMutation();
  const [updateEntry, { isLoading: isUpdating }] = useUpdateLogbookEntryMutation();
  const [deleteEntry, { isLoading: isDeleting }] = useDeleteLogbookEntryMutation();

  const entries: LogbookEntry[] = logbookData?.entries || [];
  const summary = logbookData?.summary || {
    totalHours: 0,
    verifiedHours: 0,
    targetHours: TARGET_HOURS,
    progressPct: 0,
  };

  // Form state
  const [editingEntry, setEditingEntry] = useState<LogbookEntry | null>(null);
  const [activityType, setActivityType] = useState<LogbookActivityType>("PRACTICAL");
  const [title, setTitle] = useState<string>("");
  const [learningOutcome, setLearningOutcome] = useState<string>("");
  const [location, setLocation] = useState<string>("");
  const [partFilter, setPartFilter] = useState<"ALL" | LogbookActivityType>("ALL");
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const { data: checklistData } = useGetLogbookChecklistQuery(selectedPathwayId || undefined);
  const [weekNumber, setWeekNumber] = useState<string>("1");
  const [entryDate, setEntryDate] = useState<string>(todayIso());
  const [hoursCompleted, setHoursCompleted] = useState<string>("");
  const [summaryText, setSummaryText] = useState<string>("");
  const [proofUrl, setProofUrl] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [submittingStatus, setSubmittingStatus] = useState<"DRAFT" | "SUBMITTED" | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingEntry(null);
    const nextWeek =
      entries.length > 0 ? Math.min(52, Math.max(...entries.map((e) => e.weekNumber)) + 1) : 1;
    setActivityType("PRACTICAL");
    setTitle("");
    setLearningOutcome("");
    setLocation("");
    setWeekNumber(String(nextWeek));
    setEntryDate(todayIso());
    setHoursCompleted("");
    setSummaryText("");
    setProofUrl("");
    setFormError(null);
  };

  const handleStartEdit = (entry: LogbookEntry) => {
    if (entry.status === "VERIFIED") return;
    setEditingEntry(entry);
    setSelectedPathwayId(entry.pathwayId);
    setActivityType((entry.activityType || "PRACTICAL") as LogbookActivityType);
    setTitle(entry.title || "");
    setLearningOutcome(entry.learningOutcome || "");
    setLocation(entry.location || "");
    setWeekNumber(String(entry.weekNumber));
    setEntryDate(entry.entryDate.slice(0, 10));
    setHoursCompleted(String(entry.hoursCompleted));
    setSummaryText(entry.summary);
    setProofUrl(entry.proofUrl || "");
    setFormError(null);
    setFormSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async (status: "DRAFT" | "SUBMITTED") => {
    setFormError(null);
    setFormSuccess(null);

    const activePathwayId = editingEntry?.pathwayId || selectedPathwayId;
    if (!activePathwayId) {
      setFormError("Please select an internship pathway before adding an entry.");
      return;
    }

    const week = Number(weekNumber);
    if (!Number.isInteger(week) || week < 1 || week > 52) {
      setFormError("Week number must be a whole number between 1 and 52.");
      return;
    }

    if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      setFormError("Please pick a valid entry date.");
      return;
    }

    const hours = Number(hoursCompleted);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 168) {
      setFormError("Hours completed must be between 0.5 and 168.");
      return;
    }

    const cleanSummary = summaryText.trim();
    if (cleanSummary.length < 3 || cleanSummary.length > 4000) {
      setFormError("Work summary must be between 3 and 4000 characters.");
      return;
    }

    const cleanProof = proofUrl.trim();
    if (cleanProof) {
      try {
        const u = new URL(cleanProof);
        if (u.protocol !== "http:" && u.protocol !== "https:") {
          setFormError("Proof URL must start with http:// or https://.");
          return;
        }
      } catch {
        setFormError("Proof URL must be a valid URL.");
        return;
      }
    }

    setSubmittingStatus(status);
    try {
      if (editingEntry) {
        await updateEntry({
          id: editingEntry.id,
          pathwayId: activePathwayId,
          weekNumber: week,
          entryDate,
          hoursCompleted: hours,
          activityType,
          title: title.trim() || null,
          learningOutcome: learningOutcome.trim() || null,
          location: location.trim() || null,
          summary: cleanSummary,
          proofUrl: cleanProof || null,
          status,
        }).unwrap();
        setFormSuccess(
          status === "SUBMITTED"
            ? "Logbook entry updated and submitted for verification."
            : "Logbook draft updated."
        );
      } else {
        await createEntry({
          pathwayId: activePathwayId,
          weekNumber: week,
          entryDate,
          hoursCompleted: hours,
          activityType,
          title: title.trim() || null,
          learningOutcome: learningOutcome.trim() || null,
          location: location.trim() || null,
          summary: cleanSummary,
          proofUrl: cleanProof || null,
          status,
        }).unwrap();
        setFormSuccess(
          status === "SUBMITTED"
            ? "Logbook entry submitted for mentor verification."
            : "Logbook entry saved as draft."
        );
      }
      resetForm();
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to save logbook entry."));
    } finally {
      setSubmittingStatus(null);
    }
  };

  const handleDelete = async (entry: LogbookEntry) => {
    if (entry.status === "VERIFIED") return;
    setFormError(null);
    setFormSuccess(null);
    setDeletingId(entry.id);
    try {
      await deleteEntry(entry.id).unwrap();
      if (editingEntry?.id === entry.id) {
        resetForm();
      }
      setFormSuccess("Logbook entry deleted.");
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to delete logbook entry."));
    } finally {
      setDeletingId(null);
    }
  };

  const isBusy = isCreating || isUpdating;
  const totalPct = Math.min(100, Math.round((summary.totalHours / summary.targetHours) * 10000) / 100);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-12">
      {/* Interactive Screen UI */}
      <div className="no-print space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <BookOpenCheck className="w-4 h-4" />
              <span>NEP 2025 · 4 Credits</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Digital Internship Logbook
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track your weekly work toward the mandatory {summary.targetHours}-hour internship requirement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {pathwayOptions.length > 0 && (
              <select
                value={selectedPathwayId}
                onChange={(e) => {
                  setSelectedPathwayId(e.target.value);
                  setEditingEntry(null);
                }}
                aria-label="Select internship pathway"
                className="px-3.5 py-2.5 rounded-xl text-sm font-medium bg-white dark:bg-[#121622] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              >
                {pathwayOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              data-testid="preview-official-logbook-btn"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer shadow-xs"
            >
              <Eye className="w-4 h-4" />
              <span>Preview Logbook</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 transition-colors cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Print A4 PDF</span>
            </button>
          </div>
        </div>

        {/* Summary Progress Banner */}
        <div className="rounded-3xl bg-white dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-6">
          {/* Top KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="relative overflow-hidden p-4 sm:p-5 rounded-2xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 transition-colors hover:border-slate-300 dark:hover:border-slate-700">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Total Logged
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {summary.totalHours}
                    <span className="ml-1.5 text-sm font-semibold text-slate-400">
                      / {summary.targetHours} hrs
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {Math.max(0, summary.targetHours - summary.totalHours)} hrs remaining to log
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/60 dark:from-emerald-950/40 dark:to-teal-950/20 border border-emerald-200/80 dark:border-emerald-900/60 transition-colors hover:border-emerald-300 dark:hover:border-emerald-800">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Verified Hours
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-emerald-900 dark:text-emerald-200">
                    {summary.verifiedHours}
                    <span className="ml-1.5 text-sm font-semibold text-emerald-600/70 dark:text-emerald-400/70">
                      / {summary.targetHours} hrs
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
                    Approved by mentor / coordinator
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-indigo-50 to-blue-50/60 dark:from-indigo-950/40 dark:to-blue-950/20 border border-indigo-200/80 dark:border-indigo-900/60 transition-colors hover:border-indigo-300 dark:hover:border-indigo-800">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
                    Verified Progress
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight tabular-nums text-indigo-900 dark:text-indigo-200">
                    {summary.progressPct}%
                  </p>
                  <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-700/80 dark:text-indigo-400/80">
                    <TrendingUp className="w-3 h-3" />
                    {totalPct}% logged overall
                  </p>
                </div>
                <div className="relative w-14 h-14 shrink-0">
                  <svg viewBox="0 0 48 48" className="w-14 h-14 -rotate-90">
                    <circle
                      cx="24"
                      cy="24"
                      r="19"
                      fill="none"
                      strokeWidth="5"
                      className="stroke-indigo-200/80 dark:stroke-indigo-900/60"
                    />
                    <circle
                      cx="24"
                      cy="24"
                      r="19"
                      fill="none"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 19}
                      strokeDashoffset={
                        2 * Math.PI * 19 * (1 - Math.min(100, Math.max(0, summary.progressPct)) / 100)
                      }
                      className="stroke-indigo-600 dark:stroke-indigo-400 transition-all duration-500"
                    />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold tabular-nums text-indigo-800 dark:text-indigo-200">
                    {summary.progressPct}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Unified Progress Track */}
          <div className="space-y-2.5 px-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Overall progress toward {summary.targetHours}-hour target
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 tabular-nums">
                {summary.verifiedHours}h verified · {summary.totalHours}h logged
              </span>
            </div>
            <div
              className="relative h-3.5 w-full rounded-full bg-slate-100 dark:bg-slate-800/90 overflow-hidden ring-1 ring-inset ring-slate-200/70 dark:ring-slate-700/60"
              role="progressbar"
              aria-valuenow={summary.progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Verified logbook hours progress"
            >
              {/* Logged total background bar */}
              <div
                className="absolute inset-y-0 left-0 bg-indigo-200 dark:bg-indigo-800/70 transition-all duration-500 rounded-full"
                style={{ width: `${totalPct}%` }}
              />
              {/* Verified foreground bar */}
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-emerald-500 to-teal-400 dark:from-emerald-400 dark:to-teal-300 transition-all duration-500 rounded-full"
                style={{ width: `${summary.progressPct}%` }}
              />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-400" />
                Verified ({summary.progressPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-200 dark:bg-indigo-800" />
                Total logged ({totalPct}%)
              </span>
            </div>
          </div>

          {/* 3-Part Breakdown: Theory (Part A) / Practical (Part B) / Field Work (Part C) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-4 border-t border-slate-100 dark:border-slate-800/80">
            {(["THEORY", "PRACTICAL", "FIELD_WORK"] as LogbookActivityType[]).map((part) => {
              const meta = ACTIVITY_TYPE_META[part];
              const stat = summary.byActivityType?.[part] || {
                totalHours: entries
                  .filter((e) => (e.activityType || "PRACTICAL") === part)
                  .reduce((s, e) => s + Number(e.hoursCompleted || 0), 0),
                verifiedHours: entries
                  .filter((e) => (e.activityType || "PRACTICAL") === part && e.status === "VERIFIED")
                  .reduce((s, e) => s + Number(e.hoursCompleted || 0), 0),
                targetHours: part === "THEORY" ? 30 : part === "PRACTICAL" ? 30 : 60,
              };
              const partLoggedPct =
                stat.targetHours > 0 ? Math.min(100, Math.round((stat.totalHours / stat.targetHours) * 100)) : 0;
              const partVerifiedPct =
                stat.targetHours > 0 ? Math.min(100, Math.round((stat.verifiedHours / stat.targetHours) * 100)) : 0;

              const partTheme =
                part === "THEORY"
                  ? {
                      icon: BookOpen,
                      card: "bg-indigo-50/40 dark:bg-indigo-950/20 border-indigo-100 dark:border-indigo-900/50",
                      iconWrap: "bg-indigo-100 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
                      pill: "bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300",
                      barLogged: "bg-indigo-200 dark:bg-indigo-800/60",
                      barVerified: "bg-indigo-600 dark:bg-indigo-400",
                    }
                  : part === "PRACTICAL"
                  ? {
                      icon: FlaskConical,
                      card: "bg-sky-50/40 dark:bg-sky-950/20 border-sky-100 dark:border-sky-900/50",
                      iconWrap: "bg-sky-100 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
                      pill: "bg-sky-100/80 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300",
                      barLogged: "bg-sky-200 dark:bg-sky-800/60",
                      barVerified: "bg-sky-600 dark:bg-sky-400",
                    }
                  : {
                      icon: Briefcase,
                      card: "bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-100 dark:border-emerald-900/50",
                      iconWrap: "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
                      pill: "bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300",
                      barLogged: "bg-emerald-200 dark:bg-emerald-800/60",
                      barVerified: "bg-emerald-600 dark:bg-emerald-400",
                    };
              const PartIcon = partTheme.icon;

              return (
                <div
                  key={part}
                  className={`p-4 rounded-2xl border space-y-3 transition-colors ${partTheme.card}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${partTheme.iconWrap}`}>
                        <PartIcon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${partTheme.pill}`}>
                          {meta.part}
                        </span>
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                          {meta.label}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-slate-800 dark:text-slate-100 shrink-0">
                      {stat.totalHours}
                      <span className="font-medium text-slate-400"> / {stat.targetHours}h</span>
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="relative h-2 w-full rounded-full bg-white/80 dark:bg-slate-800 overflow-hidden ring-1 ring-inset ring-slate-200/60 dark:ring-slate-700/50">
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${partTheme.barLogged}`}
                        style={{ width: `${partLoggedPct}%` }}
                      />
                      <div
                        className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${partTheme.barVerified}`}
                        style={{ width: `${partVerifiedPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{stat.verifiedHours}h verified</span>
                      <span>{partVerifiedPct}%</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 10-Item NEP Document Checklist */}
        {checklistData && checklistData.items.length > 0 && (
          <div className="rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  NEP 2020 Document Checklist
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Required documents for internship completion and college sign-off
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                {checklistData.approvedCount} / {checklistData.totalCount} Approved
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {checklistData.items.map((item) => {
                const badgeClass =
                  item.status === "APPROVED"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                    : item.status === "IN_PROGRESS"
                    ? "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                    : "bg-slate-50 text-slate-500 border-slate-200 dark:bg-slate-800/60 dark:text-slate-400 dark:border-slate-700";
                const label =
                  item.status === "APPROVED"
                    ? "Approved"
                    : item.status === "IN_PROGRESS"
                    ? "In Progress"
                    : "Pending";
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {item.itemNumber}. {item.title}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        Reviewed by: {item.reviewedBy}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${badgeClass}`}>
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Add / Edit Entry Form */}
        <div className="rounded-3xl bg-white dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/25 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                {editingEntry ? (
                  <Edit3 className="w-5 h-5" />
                ) : (
                  <Plus className="w-5 h-5 stroke-[2.2]" />
                )}
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                  {editingEntry ? `Edit Entry · Week ${editingEntry.weekNumber}` : "Add Logbook Entry"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {editingEntry
                    ? "Update the details below and save or resubmit for mentor verification."
                    : "Choose a category below and log your internship activity and hours."}
                </p>
              </div>
            </div>
            {editingEntry && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Cancel edit</span>
              </button>
            )}
          </div>

          {!pathwaysLoading && pathwayOptions.length === 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs font-medium text-amber-800 dark:text-amber-300">
              No enrolled internship pathway found yet. Once enrolled, select your pathway to log hours.
            </div>
          )}

          {/* Color-coded 3-Part Category Selector */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Activity Category
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(["THEORY", "PRACTICAL", "FIELD_WORK"] as LogbookActivityType[]).map((type) => {
                const meta = ACTIVITY_TYPE_META[type];
                const active = activityType === type;
                const theme =
                  type === "THEORY"
                    ? {
                        icon: BookOpen,
                        target: "30h",
                        activeCard:
                          "border-indigo-500 bg-gradient-to-br from-indigo-50 to-indigo-50/40 dark:from-indigo-500/20 dark:to-indigo-500/5 ring-2 ring-indigo-500/25 shadow-xs",
                        iconActive: "bg-indigo-600 text-white shadow-xs",
                        iconIdle: "bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300",
                        pill: "bg-indigo-100/90 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300",
                        check: "bg-indigo-600 text-white",
                      }
                    : type === "PRACTICAL"
                    ? {
                        icon: FlaskConical,
                        target: "30h",
                        activeCard:
                          "border-sky-500 bg-gradient-to-br from-sky-50 to-sky-50/40 dark:from-sky-500/20 dark:to-sky-500/5 ring-2 ring-sky-500/25 shadow-xs",
                        iconActive: "bg-sky-600 text-white shadow-xs",
                        iconIdle: "bg-sky-50 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300",
                        pill: "bg-sky-100/90 text-sky-700 dark:bg-sky-500/25 dark:text-sky-300",
                        check: "bg-sky-600 text-white",
                      }
                    : {
                        icon: Briefcase,
                        target: "60h",
                        activeCard:
                          "border-emerald-500 bg-gradient-to-br from-emerald-50 to-emerald-50/40 dark:from-emerald-500/20 dark:to-emerald-500/5 ring-2 ring-emerald-500/25 shadow-xs",
                        iconActive: "bg-emerald-600 text-white shadow-xs",
                        iconIdle: "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
                        pill: "bg-emerald-100/90 text-emerald-700 dark:bg-emerald-500/25 dark:text-emerald-300",
                        check: "bg-emerald-600 text-white",
                      };
                const TypeIcon = theme.icon;

                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setActivityType(type)}
                    className={`group relative p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-2.5 ${
                      active
                        ? theme.activeCard
                        : "border-slate-200/90 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 hover:bg-white dark:hover:bg-slate-900/80 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 w-full">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          active ? theme.iconActive : theme.iconIdle
                        }`}
                      >
                        <TypeIcon className="w-4 h-4" />
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${theme.pill}`}>
                          {meta.part} · {theme.target}
                        </span>
                        {active && (
                          <span className={`w-5 h-5 rounded-full flex items-center justify-center ${theme.check}`}>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {meta.label}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                        {meta.hint}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="logbook-title"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Topic / Activity Title
            </label>
            <input
              id="logbook-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Core concepts / Guided lab / Field visit"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="logbook-week"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Week Number
              </label>
              <input
                id="logbook-week"
                type="number"
                min={1}
                max={52}
                step={1}
                value={weekNumber}
                onChange={(e) => setWeekNumber(e.target.value)}
                placeholder="e.g. 1"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="logbook-date"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Entry Date
              </label>
              <input
                id="logbook-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="logbook-hours"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Hours Completed
              </label>
              <input
                id="logbook-hours"
                type="number"
                min={0.5}
                max={168}
                step={0.5}
                value={hoursCompleted}
                onChange={(e) => setHoursCompleted(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="logbook-summary"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Work Summary
            </label>
            <textarea
              id="logbook-summary"
              rows={3}
              value={summaryText}
              onChange={(e) => setSummaryText(e.target.value)}
              placeholder="Summarize tasks completed, skills practiced, deliverables, and key learnings..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="logbook-outcome"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Learning Outcome <span className="text-slate-400 font-normal">(optional — shown in Official Logbook)</span>
            </label>
            <textarea
              id="logbook-outcome"
              rows={2}
              value={learningOutcome}
              onChange={(e) => setLearningOutcome(e.target.value)}
              placeholder="What key concept, skill, or outcome did you achieve?"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="logbook-proof"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Proof URL <span className="text-slate-400 font-normal">(optional — GitHub, Drive, Loom, etc.)</span>
            </label>
            <input
              id="logbook-proof"
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {formSuccess}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={isBusy || (!editingEntry && !selectedPathwayId)}
              onClick={() => handleSave("DRAFT")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isBusy && submittingStatus === "DRAFT" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileEdit className="w-4 h-4" />
              )}
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={isBusy || (!editingEntry && !selectedPathwayId)}
              onClick={() => handleSave("SUBMITTED")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-50 transition-colors cursor-pointer shadow-xs"
            >
              {isBusy && submittingStatus === "SUBMITTED" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Submit</span>
            </button>
          </div>
        </div>

        {/* Entries List */}
        <div className="rounded-2xl bg-white dark:bg-[#121622] border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Logged Entries ({entries.length})
            </h2>
            {logbookFetching && !logbookLoading && (
              <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
            )}
          </div>

          {logbookError && (
            <div className="p-4 text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900/50">
              {extractErrorMessage(logbookError, "Could not load logbook entries.")}
            </div>
          )}

          {logbookLoading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
              <span>Loading logbook entries...</span>
            </div>
          ) : entries.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                No logbook entries yet
              </p>
              <p className="text-xs text-slate-400">
                Use the form above to record your first week of internship hours.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              <div className="px-5 py-3 flex flex-wrap items-center gap-2 bg-slate-50/50 dark:bg-slate-900/30">
                {(
                  [
                    { id: "ALL", label: "All Parts" },
                    { id: "THEORY", label: "Part A: Theory" },
                    { id: "PRACTICAL", label: "Part B: Practical" },
                    { id: "FIELD_WORK", label: "Part C: Field Work" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPartFilter(tab.id)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      partFilter === tab.id
                        ? "bg-indigo-600 text-white"
                        : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              {entries
                .filter((e) => partFilter === "ALL" || (e.activityType || "PRACTICAL") === partFilter)
                .map((entry) => {
                const isVerified = entry.status === "VERIFIED";
                const isRowDeleting = isDeleting && deletingId === entry.id;
                const partMeta =
                  ACTIVITY_TYPE_META[(entry.activityType || "PRACTICAL") as LogbookActivityType] ||
                  ACTIVITY_TYPE_META.PRACTICAL;
                return (
                  <div
                    key={entry.id}
                    className="p-5 hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
                          Week {entry.weekNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${partMeta.badgeClass}`}
                        >
                          {partMeta.part} · {partMeta.label}
                        </span>
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                          {entry.entryDate.slice(0, 10)}
                        </span>
                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                          {entry.hoursCompleted} hrs
                        </span>
                        <StatusBadge status={entry.status} />
                      </div>

                      <div className="flex items-center gap-2">
                        {isVerified ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            <Lock className="w-3.5 h-3.5" />
                            <span>Locked</span>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleStartEdit(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              disabled={isRowDeleting}
                              onClick={() => handleDelete(entry)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-950/70 text-rose-700 dark:text-rose-300 disabled:opacity-50 cursor-pointer"
                            >
                              {isRowDeleting ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              <span>Delete</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {entry.title && (
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {entry.title}
                      </h4>
                    )}

                    <p className="text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {entry.summary}
                    </p>

                    {entry.learningOutcome && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 rounded-lg border border-slate-200/60 dark:border-slate-800">
                        <strong className="text-slate-800 dark:text-slate-200">Learning Outcome:</strong>{" "}
                        {entry.learningOutcome}
                      </p>
                    )}

                    {entry.proofUrl && (
                      <a
                        href={entry.proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline break-all"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        <span>{entry.proofUrl}</span>
                      </a>
                    )}

                    {entry.reviewerNote && (
                      <div
                        className={`p-3 rounded-xl text-xs border ${
                          entry.status === "NEEDS_REVISION"
                            ? "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-900/60 dark:text-amber-200"
                            : "bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-900/60 dark:border-slate-800 dark:text-slate-300"
                        }`}
                      >
                        <span className="font-bold">Reviewer Note:</span> {entry.reviewerNote}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Print-Ready A4 PDF Sheet */}
      <div className="hidden print:block logbook-print-sheet text-black bg-white space-y-6">
        <div className="border-b-2 border-black pb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-gray-600">
              Unisole AI Labs · NEP 2025 Internship Program
            </p>
            <h1 className="text-2xl font-bold mt-1">Internship Digital Logbook</h1>
            <p className="text-xs text-gray-700 mt-0.5">
              4 Credits · Mandatory {summary.targetHours} Hours · Official Activity &amp; Verification Record
            </p>
          </div>
          <div className="text-right text-xs text-gray-700">
            <p>
              <strong>Printed:</strong> {new Date().toLocaleDateString()}
            </p>
            <p className="mt-1">
              <strong>Verified:</strong> {summary.verifiedHours} / {summary.targetHours} hrs ({summary.progressPct}%)
            </p>
            <p>
              <strong>Total Logged:</strong> {summary.totalHours} / {summary.targetHours} hrs
            </p>
          </div>
        </div>

        {/* Student / College / Pathway Metadata */}
        <table className="w-full text-xs border border-gray-400">
          <tbody>
            <tr>
              <td className="border border-gray-400 px-3 py-2 font-semibold bg-gray-100 w-1/4">
                Student Name
              </td>
              <td className="border border-gray-400 px-3 py-2 w-1/4">{profile.name}</td>
              <td className="border border-gray-400 px-3 py-2 font-semibold bg-gray-100 w-1/4">
                University Roll No.
              </td>
              <td className="border border-gray-400 px-3 py-2 w-1/4">{profile.rollNumber}</td>
            </tr>
            <tr>
              <td className="border border-gray-400 px-3 py-2 font-semibold bg-gray-100">
                College / University
              </td>
              <td className="border border-gray-400 px-3 py-2">{profile.collegeName}</td>
              <td className="border border-gray-400 px-3 py-2 font-semibold bg-gray-100">
                Internship Pathway
              </td>
              <td className="border border-gray-400 px-3 py-2">{selectedPathwayTitle}</td>
            </tr>
            <tr>
              <td className="border border-gray-400 px-3 py-2 font-semibold bg-gray-100">
                Phone / Email
              </td>
              <td className="border border-gray-400 px-3 py-2" colSpan={3}>
                {profile.phone} · {profile.email}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Entries Table */}
        <table className="w-full text-[11px] border border-gray-400">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-400 px-2 py-2 text-left w-14">Week</th>
              <th className="border border-gray-400 px-2 py-2 text-left w-24">Date</th>
              <th className="border border-gray-400 px-2 py-2 text-right w-14">Hours</th>
              <th className="border border-gray-400 px-2 py-2 text-left">Work Summary &amp; Proof</th>
              <th className="border border-gray-400 px-2 py-2 text-left w-24">Status</th>
              <th className="border border-gray-400 px-2 py-2 text-left w-36">Reviewer Note</th>
            </tr>
          </thead>
          <tbody>
            {entries.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="border border-gray-400 px-3 py-6 text-center text-gray-500"
                >
                  No logbook entries recorded.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="border border-gray-400 px-2 py-2 align-top font-semibold">
                    W{entry.weekNumber}
                  </td>
                  <td className="border border-gray-400 px-2 py-2 align-top">
                    {entry.entryDate.slice(0, 10)}
                  </td>
                  <td className="border border-gray-400 px-2 py-2 align-top text-right font-semibold">
                    {entry.hoursCompleted}
                  </td>
                  <td className="border border-gray-400 px-2 py-2 align-top whitespace-pre-wrap">
                    <div>{entry.summary}</div>
                    {entry.proofUrl && (
                      <div className="mt-1 text-[10px] text-gray-600 break-all">
                        Proof: {entry.proofUrl}
                      </div>
                    )}
                  </td>
                  <td className="border border-gray-400 px-2 py-2 align-top font-semibold">
                    {STATUS_META[entry.status]?.label || entry.status}
                  </td>
                  <td className="border border-gray-400 px-2 py-2 align-top">
                    {entry.reviewerNote || "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
          <tfoot>
            <tr className="bg-gray-100 font-bold">
              <td colSpan={2} className="border border-gray-400 px-2 py-2 text-right">
                Total / Target
              </td>
              <td className="border border-gray-400 px-2 py-2 text-right">
                {summary.totalHours}h
              </td>
              <td colSpan={3} className="border border-gray-400 px-2 py-2">
                Verified: {summary.verifiedHours} / {summary.targetHours} hrs ({summary.progressPct}%)
              </td>
            </tr>
          </tfoot>
        </table>

        {/* Signature Blocks */}
        <div className="logbook-signature-block pt-10 grid grid-cols-3 gap-6 text-xs">
          <div className="space-y-8">
            <div className="border-b border-black h-10" />
            <div>
              <p className="font-bold">Student Signature</p>
              <p className="text-gray-600 mt-0.5">Name: {profile.name}</p>
              <p className="text-gray-600">Date: _______________</p>
            </div>
          </div>

          <div className="space-y-8">
            <div className="border-b border-black h-10" />
            <div>
              <p className="font-bold">External Mentor (Unisole)</p>
              <p className="text-gray-600 mt-0.5">Name: _______________</p>
              <p className="text-gray-600">Date: _______________</p>
            </div>
          </div>

          <div className="space-y-8">
            <div className="border-b border-black h-10" />
            <div>
              <p className="font-bold">College Faculty Supervisor</p>
              <p className="text-gray-600 mt-0.5">Name: _______________</p>
              <p className="text-gray-600">Date: _______________</p>
            </div>
          </div>
        </div>
      </div>

      <OfficialLogbookPreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        studentName={profile.name}
        studentPhone={profile.phone}
        studentEmail={profile.email}
        pathwayTitle={selectedPathwayTitle}
        pathwayId={selectedPathwayId || undefined}
        entries={entries}
        summary={summary}
      />
    </div>
  );
}
