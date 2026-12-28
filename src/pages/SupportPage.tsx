import React, { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Clock, Loader2, MessageSquare, Send } from "lucide-react";
import {
  useCreateMyDoubtMutation,
  useGetMyDoubtsQuery,
  useGetMyPathwaysQuery,
} from "../store/apiSlice";
import { extractErrorMessage } from "../utils/error";

export default function SupportPage() {
  const { data: doubtsData, isLoading } = useGetMyDoubtsQuery();
  const { data: myPathways = [] } = useGetMyPathwaysQuery(undefined);
  const [createDoubt, { isLoading: isSubmitting }] = useCreateMyDoubtMutation();

  const [topic, setTopic] = useState("");
  const [courseId, setCourseId] = useState("");
  const [doubtText, setDoubtText] = useState("");

  const doubts = doubtsData?.doubts ?? [];
  const pathways = (Array.isArray(myPathways) ? myPathways : [])
    .map((item: any) => item?.pathway || item)
    .filter((p: any) => p?.id && (p?.title || p?.name));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = doubtText.trim();
    if (text.length < 3) {
      toast.error("Please write your question (at least 3 characters).");
      return;
    }
    try {
      await createDoubt({
        topic: topic.trim() || undefined,
        doubtText: text,
        courseId: courseId || null,
      }).unwrap();
      toast.success("Your doubt has been sent to your mentor!");
      setTopic("");
      setDoubtText("");
    } catch (err) {
      toast.error(extractErrorMessage(err));
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70 dark:bg-[#0B0D13] py-6 sm:py-8 px-4 sm:px-6 transition-colors">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/25 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
              Ask Your Mentor
            </h1>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
              Post any doubt about your course, internship, or logbook — your mentor will reply right here.
            </p>
          </div>
        </div>

        {/* Ask Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white dark:bg-[#121622] rounded-2xl p-5 sm:p-6 border border-zinc-200/80 dark:border-zinc-800 shadow-xs space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="doubt-topic"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Topic <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <input
                id="doubt-topic"
                type="text"
                maxLength={120}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Week 3 Logbook / AI Agents"
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="doubt-course"
                className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
              >
                Course / Program <span className="text-zinc-400 font-normal">(optional)</span>
              </label>
              <select
                id="doubt-course"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="">General / All</option>
                {pathways.map((p: any) => (
                  <option key={p.id} value={p.id}>
                    {p.title || p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="doubt-text"
              className="text-xs font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Your Doubt <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="doubt-text"
              rows={4}
              maxLength={3500}
              value={doubtText}
              onChange={(e) => setDoubtText(e.target.value)}
              placeholder="Explain where you're stuck so your mentor can help quickly..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>{isSubmitting ? "Sending..." : "Send Doubt to Mentor"}</span>
            </button>
          </div>
        </form>

        {/* My Doubts List */}
        <div className="space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
            My Doubts ({doubts.length})
          </h2>

          {isLoading ? (
            <div className="bg-white dark:bg-[#121622] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-6 text-xs text-zinc-500 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading your doubts...
            </div>
          ) : doubts.length === 0 ? (
            <div className="bg-white dark:bg-[#121622] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-1">
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                No doubts asked yet
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Submit your question above and your mentor will respond here.
              </p>
            </div>
          ) : (
            doubts.map((d) => {
              const resolved = String(d.status).toUpperCase() === "RESOLVED";
              return (
                <div
                  key={d.id}
                  className="bg-white dark:bg-[#121622] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 space-y-3 shadow-2xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        resolved
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30"
                          : "bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30"
                      }`}
                    >
                      {resolved ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {resolved ? "Resolved" : "Open"}
                    </span>
                    <span className="text-[11px] text-zinc-400">
                      {new Date(d.createdAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-sm text-zinc-800 dark:text-zinc-100 whitespace-pre-wrap leading-relaxed">
                    {d.doubtText}
                  </p>

                  {d.adminReply && (
                    <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/70 dark:border-indigo-800/60 p-3 space-y-1">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                        Mentor Reply
                      </p>
                      <p className="text-xs text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap leading-relaxed">
                        {d.adminReply}
                      </p>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
