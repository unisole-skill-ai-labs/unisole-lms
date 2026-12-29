import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import {
  Calendar,
  ExternalLink,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  useAssignStudentsToBatchMutation,
  useCreateAdminBatchMutation,
  useDeleteAdminBatchMutation,
  useGetAdminBatchesQuery,
  useGetAdminMentorsQuery,
  useGetBatchRosterQuery,
  useGetUnassignedBatchStudentsQuery,
  useRemoveStudentFromBatchMutation,
  useUpdateAdminBatchMutation,
  API_BASE_URL,
  type InternshipBatch,
  type InternshipBatchGrouping,
  type InternshipBatchStatus,
} from "../../store/apiSlice";
import { extractErrorMessage } from "../../utils/error";
import NotifyBatchModal from "../../components/admin/NotifyBatchModal";

const STATUS_BADGE: Record<InternshipBatchStatus, { label: string; className: string }> = {
  ACTIVE: {
    label: "Active",
    className: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  DRAFT: {
    label: "Draft",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
  ARCHIVED: {
    label: "Archived",
    className: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  },
};

export default function AdminBatchesPage() {
  const user = useSelector((state: any) => state?.auth?.user);
  const userRoles: string[] = Array.from(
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
  const canWriteBatches = userRoles.some((r) =>
    ["SUPER_ADMIN", "ADMIN", "PROGRAM_MANAGER"].includes(r)
  );

  const [statusFilter, setStatusFilter] = useState<string>("");
  const [pathwayFilter, setPathwayFilter] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  const queryParams = useMemo(
    () => ({
      status: statusFilter || undefined,
      pathwayId: pathwayFilter.trim() || undefined,
    }),
    [statusFilter, pathwayFilter]
  );

  const { data, isLoading, isFetching, error, refetch } = useGetAdminBatchesQuery(queryParams);
  const [createBatch] = useCreateAdminBatchMutation();
  const [updateBatch] = useUpdateAdminBatchMutation();
  const [deleteBatch] = useDeleteAdminBatchMutation();

  const batches = data?.batches || [];

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<InternshipBatch | null>(null);
  const [name, setName] = useState("");
  const [groupingLevel, setGroupingLevel] = useState<InternshipBatchGrouping>("PROJECT");
  const [pathwayId, setPathwayId] = useState("");
  const [collegeId, setCollegeId] = useState("");
  const [mentorId, setMentorId] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [capacity, setCapacity] = useState("45");
  const [meetingLink, setMeetingLink] = useState("");
  const [scheduleText, setScheduleText] = useState("");
  const [status, setStatus] = useState<InternshipBatchStatus>("ACTIVE");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Roster Modal
  const [rosterBatch, setRosterBatch] = useState<InternshipBatch | null>(null);
  const [studentSearch, setStudentSearch] = useState("");
  const [collegeFilter, setCollegeFilter] = useState("");
  const [programFilter, setProgramFilter] = useState("");
  const [courseFilter, setCourseFilter] = useState("");
  const [selectedUserIds, setSelectedUserIds] = useState<Set<string>>(new Set());
  const [rosterError, setRosterError] = useState<string | null>(null);

  // Telegram Notify Modal + linked stats
  const authToken = useSelector((state: any) => state.auth?.token);
  const [notifyBatch, setNotifyBatch] = useState<InternshipBatch | null>(null);
  const [tgStats, setTgStats] = useState<Record<string, { total: number; linked: number }>>({});

  useEffect(() => {
    if (!authToken) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/telegram-bot/batches/stats`, {
          headers: { Authorization: `Bearer ${authToken}` },
        });
        if (!res.ok) return;
        const json = await res.json();
        if (active && json?.stats) setTgStats(json.stats);
      } catch {
        // Ignore if bot module disabled
      }
    })();
    return () => {
      active = false;
    };
  }, [authToken]);

  const {
    data: rosterData,
    isLoading: rosterLoading,
    isFetching: rosterFetching,
  } = useGetBatchRosterQuery(rosterBatch?.id || "", { skip: !rosterBatch });

  const { data: mentorsRaw = [] } = useGetAdminMentorsQuery(undefined, {
    skip: !canWriteBatches,
  });
  const mentorsList: Array<{ userId: string; name: string; phone?: string }> = Array.isArray(
    mentorsRaw
  )
    ? mentorsRaw
    : Array.isArray((mentorsRaw as any)?.mentors)
    ? (mentorsRaw as any).mentors
    : [];

  const { data: candidateData, isLoading: candidatesLoading } = useGetUnassignedBatchStudentsQuery(
    {
      batchId: rosterBatch?.id,
      search: studentSearch.trim() || undefined,
      limit: 500,
    },
    { skip: !rosterBatch || !canWriteBatches }
  );

  const allCandidates = candidateData?.students || [];

  const collegeOptions = useMemo(
    () =>
      Array.from(
        new Set(allCandidates.map((s) => (s.collegeName || "").trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allCandidates]
  );

  const programOptions = useMemo(
    () =>
      Array.from(
        new Set(allCandidates.map((s) => (s.programName || "").trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allCandidates]
  );

  const courseOptions = useMemo(
    () =>
      Array.from(
        new Set(allCandidates.map((s) => (s.selectedPathwayTitle || "").trim()).filter(Boolean))
      ).sort((a, b) => a.localeCompare(b)),
    [allCandidates]
  );

  const filteredCandidates = useMemo(
    () =>
      allCandidates.filter((s) => {
        if (collegeFilter && (s.collegeName || "").trim() !== collegeFilter) return false;
        if (programFilter && (s.programName || "").trim() !== programFilter) return false;
        if (courseFilter && (s.selectedPathwayTitle || "").trim() !== courseFilter) return false;
        return true;
      }),
    [allCandidates, collegeFilter, programFilter, courseFilter]
  );

  const [assignStudents, { isLoading: isAssigning }] = useAssignStudentsToBatchMutation();
  const [removeStudent, { isLoading: isRemoving }] = useRemoveStudentFromBatchMutation();

  const openCreateModal = () => {
    setEditingBatch(null);
    setName("");
    setGroupingLevel("PROJECT");
    setPathwayId("");
    setCollegeId("");
    setMentorId("");
    setSupervisorId("");
    setCapacity("45");
    setMeetingLink("");
    setScheduleText("");
    setStatus("ACTIVE");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (batch: InternshipBatch) => {
    setEditingBatch(batch);
    setName(batch.name);
    setGroupingLevel(batch.groupingLevel);
    setPathwayId(batch.pathwayId || "");
    setCollegeId(batch.collegeId || "");
    setMentorId(batch.mentorId || "");
    setSupervisorId(batch.supervisorId || "");
    setCapacity(String(batch.capacity));
    setMeetingLink(batch.meetingLink || "");
    setScheduleText(batch.scheduleText || "");
    setStatus(batch.status);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsedCap = Number(capacity);
    if (!Number.isInteger(parsedCap) || parsedCap < 1 || parsedCap > 200) {
      setFormError("Capacity must be an integer between 1 and 200.");
      return;
    }

    const payload = {
      name: name.trim(),
      groupingLevel,
      pathwayId: pathwayId.trim() || null,
      collegeId: collegeId.trim() || null,
      mentorId: mentorId.trim() || null,
      supervisorId: supervisorId.trim() || null,
      capacity: parsedCap,
      meetingLink: meetingLink.trim() || null,
      scheduleText: scheduleText.trim() || null,
      status,
    };

    setIsSaving(true);
    try {
      if (editingBatch) {
        await updateBatch({ id: editingBatch.id, ...payload }).unwrap();
      } else {
        await createBatch(payload).unwrap();
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(extractErrorMessage(err, "Failed to save batch."));
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteBatch = async (batch: InternshipBatch) => {
    setActionError(null);
    if (!window.confirm(`Delete batch "${batch.name}"? Roster links will be removed.`)) return;
    try {
      await deleteBatch(batch.id).unwrap();
      if (rosterBatch?.id === batch.id) setRosterBatch(null);
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to delete batch."));
    }
  };

  const toggleSelectStudent = (userId: string) => {
    setSelectedUserIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const handleAssignSelected = async () => {
    if (!rosterBatch || selectedUserIds.size === 0) return;
    setRosterError(null);
    try {
      await assignStudents({
        batchId: rosterBatch.id,
        userIds: Array.from(selectedUserIds),
      }).unwrap();
      setSelectedUserIds(new Set());
    } catch (err) {
      setRosterError(extractErrorMessage(err, "Failed to assign students to batch."));
    }
  };

  const handleRemoveMember = async (userId: string) => {
    if (!rosterBatch) return;
    setRosterError(null);
    try {
      await removeStudent({ batchId: rosterBatch.id, userId }).unwrap();
    } catch (err) {
      setRosterError(extractErrorMessage(err, "Failed to remove student from batch."));
    }
  };

  const totalStudents = batches.reduce((acc, b) => acc + (b.studentCount || 0), 0);
  const activeCount = batches.filter((b) => b.status === "ACTIVE").length;

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <Layers className="w-5 h-5 text-sky-500" />
            <span>Internship Batches</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {canWriteBatches
              ? "Create batches, assign a mentor from Team & Roles, and manage enrolled students."
              : "Batches assigned to you — view your roster below. Contact an Admin to change assignments."}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {canWriteBatches && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Batch</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Stats */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200"
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="COMPLETED">Completed</option>
          <option value="ARCHIVED">Archived</option>
        </select>

        <input
          type="text"
          value={pathwayFilter}
          onChange={(e) => setPathwayFilter(e.target.value)}
          placeholder="Filter by pathwayId..."
          className="px-3 py-2 text-sm rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-white min-w-[200px]"
        />

        <div className="ml-auto flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-white">{batches.length}</strong> batches
          </span>
          <span>·</span>
          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
            {activeCount} active
          </span>
          <span>·</span>
          <span>
            <strong className="text-slate-900 dark:text-white">{totalStudents}</strong> assigned
          </span>
        </div>
      </div>

      {(error || actionError) && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {actionError || extractErrorMessage(error, "Could not load batches.")}
        </div>
      )}

      {/* Batch Cards */}
      {isLoading ? (
        <div className="p-8 text-sm text-slate-400 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
          <span>Loading batches...</span>
        </div>
      ) : batches.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl space-y-2">
          <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            No batches created yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create your first 40–50 student batch to start assigning rosters, mentors, and supervisors.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {batches.map((batch) => {
            const count = batch.studentCount || 0;
            const pct = Math.min(100, Math.round((count / batch.capacity) * 100));
            const badge = STATUS_BADGE[batch.status] || STATUS_BADGE.ACTIVE;

            return (
              <div
                key={batch.id}
                className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 flex flex-col gap-4 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                      {batch.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {batch.pathwayTitle || batch.pathwayId || "Unlinked pathway"}
                      {batch.collegeName ? ` · ${batch.collegeName}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300">
                      {batch.groupingLevel}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                </div>

                {/* Capacity Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-sky-500" />
                      <span>
                        {count} / {batch.capacity} students
                      </span>
                    </span>
                    <span className="text-slate-400 font-semibold">{pct}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        pct >= 100 ? "bg-amber-500" : "bg-sky-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Meta */}
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p>
                    <span className="text-slate-400">Mentor:</span>{" "}
                    <strong>{batch.mentorName || batch.mentorId || "Unassigned"}</strong>
                  </p>
                  <p>
                    <span className="text-slate-400">Supervisor:</span>{" "}
                    <strong>{batch.supervisorName || batch.supervisorId || "Unassigned"}</strong>
                  </p>
                  {batch.scheduleText && (
                    <p className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{batch.scheduleText}</span>
                    </p>
                  )}
                  {batch.meetingLink && (
                    <a
                      href={batch.meetingLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Meeting Link</span>
                    </a>
                  )}
                </div>

                {/* Telegram Linked Progress Bar */}
                {(() => {
                  const st = tgStats[batch.id] || {
                    total: (batch as any).studentCount ?? (batch as any).memberCount ?? 0,
                    linked: 0,
                  };
                  const pct = st.total > 0 ? Math.min(100, Math.round((st.linked / st.total) * 100)) : 0;
                  return (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                        <span>Telegram Alerts</span>
                        <span>
                          {st.linked} / {st.total} linked
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            pct >= 75 ? "bg-emerald-500" : pct >= 40 ? "bg-amber-500" : "bg-indigo-500"
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })()}

                {/* Actions */}
                <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRosterBatch(batch);
                      setStudentSearch("");
                      setCollegeFilter("");
                      setProgramFilter("");
                      setCourseFilter("");
                      setSelectedUserIds(new Set());
                      setRosterError(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-sky-600 dark:hover:bg-sky-700 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{canWriteBatches ? "Roster" : "Students"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNotifyBatch(batch)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Notify</span>
                  </button>
                  {canWriteBatches && (
                    <>
                      <button
                        type="button"
                        onClick={() => openEditModal(batch)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        aria-label="Edit batch"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBatch(batch)}
                        className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        aria-label="Delete batch"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Batch Modal */}
      {formOpen && (
        <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingBatch ? "Edit Batch" : "Create Internship Batch"}
              </h2>
              <button
                type="button"
                onClick={() => !isSaving && setFormOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBatch} className="p-5 space-y-3.5 overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {formError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Batch Name *
                </span>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="BCA – Generative AI – Batch 1"
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Grouping
                  </span>
                  <select
                    value={groupingLevel}
                    onChange={(e) => setGroupingLevel(e.target.value as InternshipBatchGrouping)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="PROJECT">PROJECT</option>
                    <option value="DOMAIN">DOMAIN</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Capacity
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Status
                  </span>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as InternshipBatchStatus)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="DRAFT">Draft</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Pathway ID (optional)
                  </span>
                  <input
                    value={pathwayId}
                    onChange={(e) => setPathwayId(e.target.value)}
                    placeholder="e.g. pathway_..."
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    College ID (optional)
                  </span>
                  <input
                    value={collegeId}
                    onChange={(e) => setCollegeId(e.target.value)}
                    placeholder="e.g. col_..."
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Assigned Mentor
                  </span>
                  <select
                    value={mentorId}
                    onChange={(e) => setMentorId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="">Unassigned</option>
                    {mentorsList.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.name} {m.phone ? `(${m.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Faculty Supervisor User ID
                  </span>
                  <input
                    value={supervisorId}
                    onChange={(e) => setSupervisorId(e.target.value)}
                    placeholder="Supervisor userId"
                    className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Meeting Link (optional)
                </span>
                <input
                  type="url"
                  value={meetingLink}
                  onChange={(e) => setMeetingLink(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Schedule (optional)
                </span>
                <input
                  value={scheduleText}
                  onChange={(e) => setScheduleText(e.target.value)}
                  placeholder="Mon / Wed / Fri · 6:00 PM – 7:30 PM IST"
                  className="w-full px-3 py-2 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => !isSaving && setFormOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingBatch ? "Save Changes" : "Create Batch"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Roster Modal */}
      {rosterBatch && (
        <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-4xl rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden h-[82vh] max-h-[760px] min-h-[420px] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Roster — {rosterBatch.name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {rosterData?.batch.studentCount ?? rosterBatch.studentCount ?? 0} /{" "}
                  {rosterData?.batch.capacity ?? rosterBatch.capacity} students assigned
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRosterBatch(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {rosterError && (
              <div className="mx-5 mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
                {rosterError}
              </div>
            )}

            <div
              className={`grid grid-cols-1 ${
                canWriteBatches ? "md:grid-cols-2 md:divide-x" : ""
              } divide-y md:divide-y-0 divide-slate-100 dark:divide-slate-800 flex-1 min-h-0 overflow-hidden`}
            >
              {/* Left: Assigned Members */}
              <div className="p-4 flex flex-col min-h-0 overflow-hidden">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Assigned Students ({rosterData?.members.length || 0})
                </h3>
                <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                  {rosterLoading || rosterFetching ? (
                    <div className="text-xs text-slate-400 flex items-center gap-2 py-4">
                      <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Loading roster...</span>
                    </div>
                  ) : (rosterData?.members || []).length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                      No students assigned yet. Select students on the right to add them.
                    </p>
                  ) : (
                    (rosterData?.members || []).map((m) => (
                      <div
                        key={m.id}
                        className="flex items-start justify-between gap-2 p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {m.studentName || m.userId}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {[m.studentPhone, m.collegeName].filter(Boolean).join(" · ")}
                          </p>
                          {m.universityRollNumber && (
                            <p className="text-[10px] font-mono text-slate-400">
                              Roll: {m.universityRollNumber}
                            </p>
                          )}
                        </div>
                        {canWriteBatches && (
                          <button
                            type="button"
                            disabled={isRemoving}
                            onClick={() => handleRemoveMember(m.userId)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0 cursor-pointer"
                            title="Remove from batch"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right: Add Unassigned Students (Admin / PM only) */}
              {canWriteBatches && (
              <div className="p-4 flex flex-col min-h-0 overflow-hidden">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Add Students
                  </h3>
                  <button
                    type="button"
                    disabled={selectedUserIds.size === 0 || isAssigning}
                    onClick={handleAssignSelected}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-40 cursor-pointer"
                  >
                    {isAssigning && <Loader2 className="w-3 h-3 animate-spin" />}
                    <span>Assign ({selectedUserIds.size})</span>
                  </button>
                </div>

                <div className="space-y-2 mb-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={studentSearch}
                      onChange={(e) => setStudentSearch(e.target.value)}
                      placeholder="Search name, phone, college, roll no..."
                      className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                    <select
                      value={collegeFilter}
                      onChange={(e) => setCollegeFilter(e.target.value)}
                      className="px-2 py-1.5 rounded-lg text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 truncate"
                    >
                      <option value="">All Colleges</option>
                      {collegeOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    <select
                      value={programFilter}
                      onChange={(e) => setProgramFilter(e.target.value)}
                      className="px-2 py-1.5 rounded-lg text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 truncate"
                    >
                      <option value="">All Programs</option>
                      {programOptions.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                    <select
                      value={courseFilter}
                      onChange={(e) => setCourseFilter(e.target.value)}
                      className="px-2 py-1.5 rounded-lg text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 truncate"
                    >
                      <option value="">All Courses</option>
                      {courseOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                    <span>Showing {filteredCandidates.length} student(s)</span>
                    <div className="flex items-center gap-2">
                      {filteredCandidates.length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedUserIds(
                              new Set(filteredCandidates.map((s) => s.userId))
                            )
                          }
                          className="text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
                        >
                          Select visible
                        </button>
                      )}
                      {(collegeFilter || programFilter || courseFilter || selectedUserIds.size > 0) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCollegeFilter("");
                            setProgramFilter("");
                            setCourseFilter("");
                            setSelectedUserIds(new Set());
                          }}
                          className="text-slate-500 hover:text-slate-700 font-semibold cursor-pointer"
                        >
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {candidatesLoading ? (
                    <div className="text-xs text-slate-400 flex items-center gap-2 py-4">
                      <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
                      <span>Searching students...</span>
                    </div>
                  ) : filteredCandidates.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                      No matching unassigned students found.
                    </p>
                  ) : (
                    filteredCandidates.map((s) => {
                      const checked = selectedUserIds.has(s.userId);
                      return (
                        <label
                          key={s.userId}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                            checked
                              ? "border-sky-400 bg-sky-50/70 dark:bg-sky-500/10"
                              : "border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900/40"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleSelectStudent(s.userId)}
                            className="mt-0.5 accent-sky-600"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {s.name || s.userId}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {[s.phone, s.collegeName, s.programName].filter(Boolean).join(" · ")}
                            </p>
                            {s.selectedPathwayTitle && (
                              <p className="text-[10px] font-medium text-sky-600 dark:text-sky-400 truncate mt-0.5">
                                {s.selectedPathwayTitle}
                              </p>
                            )}
                          </div>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>
              )}
            </div>
          </div>
        </div>
      )}

      {notifyBatch && (
        <NotifyBatchModal
          batch={notifyBatch}
          linked={tgStats[notifyBatch.id]?.linked || 0}
          total={
            tgStats[notifyBatch.id]?.total ??
            ((notifyBatch as any).studentCount ?? (notifyBatch as any).memberCount ?? 0)
          }
          onClose={() => setNotifyBatch(null)}
        />
      )}
    </div>
  );
}
