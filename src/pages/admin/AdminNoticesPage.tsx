import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Megaphone,
  Send,
  Inbox,
  Check,
  CheckCheck,
  Trash2,
  AlertTriangle,
  Users,
  Eye,
} from "lucide-react";
import {
  useGetAdminNoticesMetaQuery,
  useGetAdminNoticesInboxQuery,
  useGetAdminNoticesSentQuery,
  useCreateAdminNoticeMutation,
  useMarkAdminNoticeReadMutation,
  useMarkAllAdminNoticesReadMutation,
  useDeleteAdminNoticeMutation,
} from "../../store/apiSlice";

type TargetRole = "COURSE_MANAGER" | "MENTOR" | "STUDENT";
type Priority = "NORMAL" | "IMPORTANT" | "URGENT";
type TabKey = "compose" | "inbox" | "sent";

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  PROGRAM_MANAGER: "Program Manager",
  COURSE_MANAGER: "Course Managers",
  MENTOR: "Mentors",
  STUDENT: "Students",
};

const ROLE_SINGULAR: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  PROGRAM_MANAGER: "Program Manager",
  COURSE_MANAGER: "Course Manager",
  MENTOR: "Mentor",
  STUDENT: "Student",
};

const PRIORITY_STYLES: Record<Priority, string> = {
  NORMAL:
    "bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700",
  IMPORTANT:
    "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  URGENT:
    "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
};

export default function AdminNoticesPage() {
  const { data: meta, isLoading: metaLoading } = useGetAdminNoticesMetaQuery();
  const allowedTargets = meta?.allowedTargetRoles ?? [];
  const canSend = Boolean(meta?.canSend && allowedTargets.length > 0);

  const [activeTab, setActiveTab] = useState<TabKey>("inbox");
  const [initializedTab, setInitializedTab] = useState(false);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<Priority>("NORMAL");
  const [selectedRoles, setSelectedRoles] = useState<TargetRole[]>([]);
  const [sentScope, setSentScope] = useState<"mine" | "all">("mine");

  const { data: inboxData, isLoading: inboxLoading } = useGetAdminNoticesInboxQuery();
  const { data: sentData, isLoading: sentLoading } = useGetAdminNoticesSentQuery(
    { scope: sentScope },
    { skip: !canSend }
  );

  const [createNotice, { isLoading: isSending }] = useCreateAdminNoticeMutation();
  const [markRead] = useMarkAdminNoticeReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllAdminNoticesReadMutation();
  const [deleteNotice] = useDeleteAdminNoticeMutation();

  useEffect(() => {
    if (!metaLoading && !initializedTab) {
      setActiveTab(canSend ? "compose" : "inbox");
      if (allowedTargets.length === 1) {
        setSelectedRoles([allowedTargets[0]]);
      }
      setInitializedTab(true);
    }
  }, [metaLoading, initializedTab, canSend, allowedTargets]);

  const inbox = inboxData?.notices ?? [];
  const unreadCount = inboxData?.unreadCount ?? 0;
  const sentNotices = sentData?.notices ?? [];
  const canViewAll = Boolean(sentData?.canViewAll);

  const toggleRole = (role: TargetRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSelectAllRoles = () => {
    if (selectedRoles.length === allowedTargets.length) {
      setSelectedRoles([]);
    } else {
      setSelectedRoles([...allowedTargets]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedBody = body.trim();
    if (!trimmedTitle || !trimmedBody) {
      toast.error("Please enter both a notice title and message.");
      return;
    }
    if (selectedRoles.length === 0) {
      toast.error("Select at least one recipient group.");
      return;
    }
    try {
      await createNotice({
        title: trimmedTitle,
        body: trimmedBody,
        priority,
        targetRoles: selectedRoles,
      }).unwrap();
      toast.success(
        `Notice sent to ${selectedRoles.map((r) => ROLE_LABELS[r] || r).join(", ")}`
      );
      setTitle("");
      setBody("");
      setPriority("NORMAL");
      setSelectedRoles(allowedTargets.length === 1 ? [allowedTargets[0]] : []);
      setActiveTab("sent");
    } catch (err: any) {
      toast.error(err?.data?.error || err?.data?.message || "Failed to send notice.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteNotice(id).unwrap();
      toast.success("Notice removed.");
    } catch (err: any) {
      toast.error(err?.data?.error || err?.data?.message || "Failed to delete notice.");
    }
  };

  const hierarchyHint =
    meta?.senderRole === "MENTOR"
      ? "As a Mentor, you can send notices to Students."
      : meta?.senderRole === "COURSE_MANAGER"
      ? "As a Course Manager, you can send notices to Mentors and Students."
      : canSend
      ? `As ${ROLE_SINGULAR[meta?.senderRole || ""] || "Staff"}, you can send notices to Course Managers, Mentors, and Students.`
      : "Notices sent to your role appear in your Inbox.";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/25 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
              Notices
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              {hierarchyHint}
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200/80 dark:border-zinc-800 pb-3">
        {canSend && (
          <button
            type="button"
            onClick={() => setActiveTab("compose")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "compose"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Notice</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveTab("inbox")}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            activeTab === "inbox"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          }`}
        >
          <Inbox className="w-3.5 h-3.5" />
          <span>Inbox</span>
          {unreadCount > 0 && (
            <span
              className={`px-1.5 py-0.5 text-[10px] rounded-full font-bold tabular-nums ${
                activeTab === "inbox"
                  ? "bg-white/20 text-white"
                  : "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
              }`}
            >
              {unreadCount}
            </span>
          )}
        </button>

        {canSend && (
          <button
            type="button"
            onClick={() => setActiveTab("sent")}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "sent"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Sent</span>
          </button>
        )}
      </div>

      {/* Compose Tab */}
      {activeTab === "compose" && canSend && (
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-5 shadow-xs"
        >
          {/* Target roles */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Send To <span className="text-rose-500">*</span>
              </label>
              {allowedTargets.length > 1 && (
                <button
                  type="button"
                  onClick={handleSelectAllRoles}
                  className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  {selectedRoles.length === allowedTargets.length ? "Clear all" : "Select all"}
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {allowedTargets.map((role) => {
                const checked = selectedRoles.includes(role);
                return (
                  <button
                    key={role}
                    type="button"
                    onClick={() => toggleRole(role)}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                      checked
                        ? "bg-indigo-50 border-indigo-500 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-400 dark:text-indigo-300"
                        : "bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center border ${
                        checked
                          ? "bg-indigo-600 border-indigo-600 text-white"
                          : "border-zinc-300 dark:border-zinc-600"
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span>{ROLE_LABELS[role] || role}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Priority
            </label>
            <div className="flex flex-wrap gap-2">
              {(["NORMAL", "IMPORTANT", "URGENT"] as Priority[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setPriority(level)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    priority === level
                      ? PRIORITY_STYLES[level] + " ring-2 ring-indigo-500/30"
                      : "bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 text-zinc-500 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  {level === "URGENT" && (
                    <AlertTriangle className="w-3 h-3 inline mr-1 -mt-0.5" />
                  )}
                  {level.charAt(0) + level.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <label
              htmlFor="notice-title"
              className="text-xs font-semibold text-zinc-800 dark:text-zinc-200"
            >
              Title <span className="text-rose-500">*</span>
            </label>
            <input
              id="notice-title"
              type="text"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Logbook Submission Deadline Extended"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
            />
          </div>

          {/* Body */}
          <div className="space-y-1.5">
            <label
              htmlFor="notice-body"
              className="text-xs font-semibold text-zinc-800 dark:text-zinc-200"
            >
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="notice-body"
              rows={5}
              maxLength={5000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write the announcement or instructions clearly..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 resize-y"
            />
            <p className="text-[11px] text-zinc-400 text-right tabular-nums">
              {body.length} / 5000
            </p>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSending}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isSending ? "Sending..." : "Send Notice"}</span>
            </button>
          </div>
        </form>
      )}

      {/* Inbox Tab */}
      {activeTab === "inbox" && (
        <div className="space-y-3">
          {unreadCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={isMarkingAll}
                onClick={() => markAllRead()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            </div>
          )}

          {inboxLoading ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-6 text-xs text-zinc-500">
              Loading notices...
            </div>
          ) : inbox.length === 0 ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-2">
              <Megaphone className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                No notices in your inbox
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Notices sent to your role will appear here.
              </p>
            </div>
          ) : (
            inbox.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors ${
                  n.isRead
                    ? "bg-white dark:bg-[#0E0E11] border-zinc-200/80 dark:border-zinc-800"
                    : "bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/60"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${
                          PRIORITY_STYLES[n.priority] || PRIORITY_STYLES.NORMAL
                        }`}
                      >
                        {n.priority}
                      </span>
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                        From {n.senderName} ({ROLE_SINGULAR[n.senderRole] || n.senderRole})
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {n.title}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                    <p className="text-[11px] text-zinc-400 pt-1">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      title="Mark as read"
                      className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 shrink-0 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Sent Tab */}
      {activeTab === "sent" && canSend && (
        <div className="space-y-3">
          {canViewAll && (
            <div className="flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setSentScope("mine")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  sentScope === "mine"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                Sent by me
              </button>
              <button
                type="button"
                onClick={() => setSentScope("all")}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  sentScope === "all"
                    ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900"
                    : "text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                }`}
              >
                All notices
              </button>
            </div>
          )}

          {sentLoading ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-6 text-xs text-zinc-500">
              Loading sent notices...
            </div>
          ) : sentNotices.length === 0 ? (
            <div className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-10 text-center space-y-2">
              <Send className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto" />
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                No notices sent yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Switch to Send Notice to broadcast an announcement.
              </p>
            </div>
          ) : (
            sentNotices.map((n) => (
              <div
                key={n.id}
                className="bg-white dark:bg-[#0E0E11] border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 space-y-2"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${
                          PRIORITY_STYLES[n.priority] || PRIORITY_STYLES.NORMAL
                        }`}
                      >
                        {n.priority}
                      </span>
                      {n.targetRoles.map((r) => (
                        <span
                          key={r}
                          className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 text-[10px] font-semibold"
                        >
                          To: {ROLE_LABELS[r] || r}
                        </span>
                      ))}
                    </div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {n.title}
                    </h3>
                    <p className="text-xs text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                      {n.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(n.id)}
                    title="Delete notice"
                    className="p-2 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-[11px] text-zinc-400">
                  <span>
                    Sent by {n.senderName} ({ROLE_SINGULAR[n.senderRole] || n.senderRole}) ·{" "}
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Eye className="w-3.5 h-3.5" />
                    {n.readCount} read
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
