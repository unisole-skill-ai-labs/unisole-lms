import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { API_BASE_URL } from "../../store/apiSlice";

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

function getAuthToken(): string {
  return (
    localStorage.getItem("unisole-app:token") ||
    localStorage.getItem("unisole-lms:token") ||
    localStorage.getItem("token") ||
    ""
  );
}

export default function AdminDoubtsPage() {
  const [doubts, setDoubts] = useState<AdminDoubtItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const fetchDoubts = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE_URL}/api/lms/assignments/doubts/admin`, {
        headers: { Authorization: `Bearer ${token}` },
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

  const handleUpdateDoubt = async (doubtId: string, nextStatus: "RESOLVED" | "OPEN") => {
    setSavingId(doubtId);
    setErrorMsg(null);
    try {
      const token = getAuthToken();
      const res = await fetch(
        `${API_BASE_URL}/api/lms/assignments/doubts/${encodeURIComponent(doubtId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
            <MessageSquare className="w-6 h-6 text-sky-500" />
            <span>Assignment Doubts</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review question-wise doubts raised by students on assignments and reply to resolve them.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDoubts}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5">
        <div className="flex items-center gap-2">
          {(
            [
              { key: "ALL", label: `All (${doubts.length})` },
              { key: "OPEN", label: `Open (${openCount})` },
              { key: "RESOLVED", label: `Resolved (${resolvedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterStatus(tab.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                filterStatus === tab.key
                  ? "bg-sky-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search student, assignment, doubt..."
            className="w-full pl-9 pr-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {loading && doubts.length === 0 ? (
        <div className="py-16 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-sky-500" />
          <span>Loading student doubts...</span>
        </div>
      ) : filteredDoubts.length === 0 ? (
        <div className="py-16 text-center bg-white dark:bg-slate-900/40 border border-slate-200/80 dark:border-slate-800 rounded-2xl space-y-2">
          <HelpCircle className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            No assignment doubts found
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredDoubts.map((d) => {
            const isSaving = savingId === d.id;
            return (
              <div
                key={d.id}
                className="bg-white dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-2xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {d.studentName || "Student"}
                      </span>
                      {d.studentPhone && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                          {d.studentPhone}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          d.status === "RESOLVED"
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                        }`}
                      >
                        {d.status === "RESOLVED" ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {d.status}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      Assignment:{" "}
                      <span className="font-bold text-slate-900 dark:text-slate-100">
                        {d.lessonTitle || d.lessonId}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(d.questionNumbers || []).map((qNum) => (
                      <span
                        key={qNum}
                        className="px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                      >
                        Q{qNum}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/60 dark:border-slate-800 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                  {d.doubtText}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5">
                  <textarea
                    rows={2}
                    value={replyDrafts[d.id] ?? d.adminReply ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                    }
                    placeholder="Write a mentor reply for the student (optional)..."
                    className="flex-1 px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    {d.status === "RESOLVED" ? (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleUpdateDoubt(d.id, "OPEN")}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
                      >
                        Reopen
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleUpdateDoubt(d.id, "RESOLVED")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                    >
                      {isSaving ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>{d.status === "RESOLVED" ? "Update Reply" : "Reply & Resolve"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
