import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { HelpCircle, Loader2, MessageSquare, Plus, Send, X, CheckCircle2 } from "lucide-react";
import { API_BASE_URL } from "../../store/apiSlice";

export interface AssignmentDoubtRecord {
  id: string;
  userId: string;
  lessonId: string;
  courseId: string | null;
  questionNumbers: number[];
  doubtText: string;
  status: string;
  adminReply: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface AssignmentDoubtPanelProps {
  assignmentId: string;
  courseId?: string;
  questionCount?: number;
}

function getAuthToken(): string {
  return (
    localStorage.getItem("unisole-app:token") ||
    localStorage.getItem("unisole-lms:token") ||
    localStorage.getItem("token") ||
    ""
  );
}

export default function AssignmentDoubtPanel({
  assignmentId,
  courseId,
  questionCount = 10,
}: AssignmentDoubtPanelProps) {
  const [doubts, setDoubts] = useState<AssignmentDoubtRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([]);
  const [customQ, setCustomQ] = useState("");
  const [customQuestions, setCustomQuestions] = useState<number[]>([]);
  const baseCount = Math.min(Math.max(questionCount || 10, 5), 20);
  const [doubtText, setDoubtText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setCustomQuestions([]);
    setSelectedQuestions([]);
  }, [assignmentId]);

  const fetchDoubts = async () => {
    const token = getAuthToken();
    if (!assignmentId || !token) return;
    setLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/lms/assignments/${encodeURIComponent(assignmentId)}/doubts`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        const data = await res.json();
        setDoubts(Array.isArray(data?.doubts) ? data.doubts : []);
      }
    } catch {
      // non-fatal
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoubts();
  }, [assignmentId]);

  const toggleQuestion = (qNum: number) => {
    setSelectedQuestions((prev) =>
      prev.includes(qNum) ? prev.filter((n) => n !== qNum) : [...prev, qNum].sort((a, b) => a - b)
    );
  };

  const handleAddCustomQuestion = () => {
    setErrorMsg(null);
    const parsed = parseInt(customQ.trim(), 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
      setErrorMsg("Question number must be between 1 and 100.");
      return;
    }
    if (parsed > baseCount && !customQuestions.includes(parsed)) {
      setCustomQuestions((prev) => [...prev, parsed].sort((a, b) => a - b));
    }
    if (!selectedQuestions.includes(parsed)) {
      setSelectedQuestions((prev) => [...prev, parsed].sort((a, b) => a - b));
    }
    setCustomQ("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (selectedQuestions.length === 0) {
      setErrorMsg("Please select at least one question number.");
      return;
    }
    if (doubtText.trim().length < 3) {
      setErrorMsg("Please describe your doubt.");
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setErrorMsg("Your session has expired. Please log in again.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/lms/assignments/${encodeURIComponent(assignmentId)}/doubts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            questionNumbers: selectedQuestions,
            doubtText: doubtText.trim(),
            courseId: courseId || undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || data?.message || "Failed to submit doubt.");
      }
      if (data?.doubt) {
        setDoubts((prev) => [data.doubt, ...prev]);
      } else {
        await fetchDoubts();
      }
      setSelectedQuestions([]);
      setDoubtText("");
      setModalOpen(false);
    } catch (err: any) {
      setErrorMsg(err?.message || "Could not submit doubt. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const modalNode =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-6 bg-slate-950/75 backdrop-blur-sm">
            <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 bg-slate-50/80 dark:bg-slate-900/80 border-b border-slate-200/70 dark:border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <HelpCircle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-zinc-100">
                      Raise Assignment Doubt
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Select one or more question numbers and explain where you&apos;re stuck.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 dark:hover:text-zinc-200 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="Close doubt modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="space-y-3">
                  <label className="block text-sm font-bold text-slate-800 dark:text-zinc-100">
                    Select Question Numbers <span className="text-rose-500">*</span>
                    <span className="ml-2 text-xs font-normal text-slate-500 dark:text-slate-400">
                      (you can select multiple)
                    </span>
                  </label>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                    {[
                      ...Array.from({ length: baseCount }, (_, i) => i + 1),
                      ...customQuestions,
                    ].map((qNum) => {
                      const active = selectedQuestions.includes(qNum);
                      return (
                        <button
                          key={qNum}
                          type="button"
                          onClick={() => toggleQuestion(qNum)}
                          className={`py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                              : "bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-zinc-300 border-slate-200/80 dark:border-slate-700 hover:border-sky-400"
                          }`}
                        >
                          Q{qNum}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={customQ}
                      onChange={(e) => setCustomQ(e.target.value)}
                      placeholder="Other Q# (1-100)"
                      className="w-44 px-3.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-zinc-100 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCustomQuestion}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-zinc-200 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add Question #
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-sm font-bold text-slate-800 dark:text-zinc-100">
                    Write Your Doubt <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={6}
                    value={doubtText}
                    onChange={(e) => setDoubtText(e.target.value)}
                    placeholder="Explain what you're stuck on for the selected question(s)..."
                    className="w-full px-4 py-3 rounded-xl text-sm bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 text-slate-900 dark:text-zinc-100 placeholder-slate-400 focus:outline-none focus:border-sky-500"
                  />
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {errorMsg}
                  </div>
                )}

                <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 shadow-sm cursor-pointer"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>{submitting ? "Submitting..." : "Submit Doubt"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="pt-4 border-t border-slate-200/70 dark:border-zinc-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          <MessageSquare className="w-4 h-4 text-sky-500 shrink-0" />
          <span>Have a doubt on any question?</span>
        </div>
        <button
          type="button"
          onClick={() => {
            setErrorMsg(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30 transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
          <span>Raise Doubt</span>
        </button>
      </div>

      {loading && doubts.length === 0 ? (
        <p className="text-xs text-slate-400">Loading your doubts...</p>
      ) : doubts.length > 0 ? (
        <div className="space-y-2.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Your Submitted Doubts ({doubts.length})
          </p>
          {doubts.map((d) => (
            <div
              key={d.id}
              className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0E121B] border border-slate-200/70 dark:border-zinc-800 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(d.questionNumbers || []).map((qNum) => (
                    <span
                      key={qNum}
                      className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300"
                    >
                      Q{qNum}
                    </span>
                  ))}
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    d.status === "RESOLVED"
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                  }`}
                >
                  {d.status === "RESOLVED" && <CheckCircle2 className="w-3 h-3" />}
                  {d.status}
                </span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {d.doubtText}
              </p>
              {d.adminReply && (
                <div className="p-2.5 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="font-bold">Mentor Reply: </span>
                  {d.adminReply}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : null}

      {modalNode}
    </div>
  );
}
