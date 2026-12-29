import React, { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { X, Send, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { API_BASE_URL, type InternshipBatch } from "../../store/apiSlice";

type AlertType = "live_class" | "cancel" | "delay" | "custom";

interface NotifyBatchModalProps {
  batch: InternshipBatch;
  linked: number;
  total: number;
  onClose: () => void;
}

const ALERT_TYPES: Array<{ id: AlertType; label: string }> = [
  { id: "live_class", label: "Live Class" },
  { id: "cancel", label: "Cancel" },
  { id: "delay", label: "Delay" },
  { id: "custom", label: "Custom" },
];

export default function NotifyBatchModal({
  batch,
  linked,
  total,
  onClose,
}: NotifyBatchModalProps) {
  const token = useSelector((state: any) => state.auth?.token);
  const [alertType, setAlertType] = useState<AlertType>("live_class");
  const [topic, setTopic] = useState("");
  const [timeIst, setTimeIst] = useState(batch.scheduleText || "");
  const [note, setNote] = useState("");
  const [buttonUrl, setButtonUrl] = useState(batch.meetingLink || "");
  const [buttonLabel, setButtonLabel] = useState("Join Class");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    sentCount: number;
    failedCount: number;
    skippedUnlinked: number;
    linkedCount: number;
    lastError?: string;
  } | null>(null);

  const unlinked = Math.max(0, total - linked);

  const previewLines = useMemo(() => {
    const lines: string[] = [];
    const t = topic.trim() || batch.name;
    if (alertType === "live_class") lines.push(`Live Class: ${t}`);
    else if (alertType === "cancel") lines.push(`Class Cancelled: ${t}`);
    else if (alertType === "delay") lines.push(`Class Delayed: ${t}`);
    else lines.push(t);

    if (timeIst.trim()) {
      const hasIst = /\bIST\b/i.test(timeIst.trim());
      lines.push(`Time: ${timeIst.trim()}${hasIst ? "" : " IST"}`);
    }
    if (note.trim()) lines.push(note.trim());
    return lines;
  }, [alertType, topic, timeIst, note, batch.name]);

  async function handleSend() {
    if (!token) return;
    setSending(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/telegram-bot/batches/${batch.id}/notify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          alertType,
          topic: topic.trim(),
          timeIst: timeIst.trim(),
          note: note.trim(),
          buttonUrl: alertType === "cancel" ? "" : buttonUrl.trim(),
          buttonLabel: buttonLabel.trim() || "Join Class",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Failed to send Telegram alert.");
        return;
      }
      setResult(json);
    } catch {
      setError("Network error while sending Telegram alerts.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      onClick={(e) => e.target === e.currentTarget && !sending && onClose()}
    >
      <div className="bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div className="min-w-0 pr-3">
            <h2 className="text-sm font-bold text-zinc-950 dark:text-white truncate">
              Send Telegram Alert — {batch.name}
            </h2>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {linked} / {total} linked
            </span>
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Alert Type Pills */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Alert Type
            </label>
            <div className="grid grid-cols-4 gap-2">
              {ALERT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAlertType(t.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    alertType === t.id
                      ? "bg-zinc-900 text-white border-zinc-900 dark:bg-indigo-600 dark:border-indigo-600"
                      : "bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100 dark:bg-zinc-900 dark:text-zinc-300 dark:border-zinc-700"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Topic & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Topic / Title
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Day 5: Prompt Engineering"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Time (IST)
              </label>
              <input
                type="text"
                value={timeIst}
                onChange={(e) => setTimeIst(e.target.value)}
                placeholder="e.g. Today, 6:00 PM"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          {/* Optional Note */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Optional Note (or Custom Message)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Please join 5 minutes early with your laptop."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none"
            />
          </div>

          {/* Button URL & Label */}
          {alertType !== "cancel" && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Optional Button URL
                </label>
                <input
                  type="text"
                  value={buttonUrl}
                  onChange={(e) => setButtonUrl(e.target.value)}
                  placeholder="https://meet.google.com/..."
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Button Label
                </label>
                <input
                  type="text"
                  value={buttonLabel}
                  onChange={(e) => setButtonLabel(e.target.value)}
                  placeholder="Join Class"
                  className="w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>
            </div>
          )}

          {/* Live Message Preview */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Live Message Preview
            </label>
            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 p-3 space-y-0.5 text-xs text-zinc-800 dark:text-zinc-200">
              {previewLines.map((l, idx) => (
                <p key={idx} className={idx === 0 ? "font-bold text-zinc-950 dark:text-white" : ""}>
                  {l}
                </p>
              ))}
            </div>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result && (
            <div className="flex items-start gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/50 px-3 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Sent {result.sentCount} DM{result.sentCount === 1 ? "" : "s"}
                  {result.failedCount > 0 ? ` · ${result.failedCount} failed` : ""}
                  {result.skippedUnlinked > 0 ? ` · ${result.skippedUnlinked} unlinked skipped` : ""}
                </p>
                {result.lastError && (
                  <p className="text-[11px] opacity-80 mt-0.5">Note: {result.lastError}</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-zinc-50/70 dark:bg-zinc-900/50 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Will DM <strong className="text-zinc-900 dark:text-white">{linked}</strong> student
            {linked === 1 ? "" : "s"} ({unlinked} unlinked skipped)
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={sending}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
            >
              {result ? "Done" : "Cancel"}
            </button>
            {!result && (
              <button
                type="button"
                disabled={sending || linked === 0}
                onClick={handleSend}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-zinc-900 hover:bg-zinc-800 text-white dark:bg-indigo-600 dark:hover:bg-indigo-500 disabled:opacity-50 cursor-pointer"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    Send Alert ({linked})
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
