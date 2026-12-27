import React, { useEffect, useState } from "react";
import { BookOpenCheck, Loader2, Send, Save, X } from "lucide-react";
import {
  useCreateLogbookEntryMutation,
  useGetMyPathwaysQuery,
  type LogbookActivityType,
} from "../../store/apiSlice";
import { extractErrorMessage } from "../../utils/error";

interface QuickLogbookModalProps {
  open: boolean;
  onClose: () => void;
  defaultPathwayId?: string;
  defaultActivityType?: LogbookActivityType;
  defaultTitle?: string;
  defaultLessonId?: string;
  onSaved?: () => void;
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export const ACTIVITY_TYPE_META: Record<
  LogbookActivityType,
  { label: string; part: string; badgeClass: string; hint: string }
> = {
  THEORY: {
    label: "Theory Class",
    part: "Part A",
    badgeClass:
      "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
    hint: "Orientation, concepts, lectures, safety & ethics",
  },
  PRACTICAL: {
    label: "Practical / Lab",
    part: "Part B",
    badgeClass:
      "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-500/30",
    hint: "Guided exercises, coding labs, assignments, tool setup",
  },
  FIELD_WORK: {
    label: "Field Work / Project",
    part: "Part C",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    hint: "Project work, field visits, testing, report writing",
  },
};

export const QuickLogbookModal: React.FC<QuickLogbookModalProps> = ({
  open,
  onClose,
  defaultPathwayId = "",
  defaultActivityType = "THEORY",
  defaultTitle = "",
  defaultLessonId,
  onSaved,
}) => {
  const { data: myPathways = [] } = useGetMyPathwaysQuery(undefined, { skip: !open });
  const pathwaysList: any[] = Array.isArray(myPathways)
    ? myPathways
    : (myPathways as any)?.pathways || (myPathways as any)?.data || [];

  const [createEntry, { isLoading: isCreating }] = useCreateLogbookEntryMutation();

  const [pathwayId, setPathwayId] = useState(defaultPathwayId);
  const [activityType, setActivityType] = useState<LogbookActivityType>(defaultActivityType);
  const [title, setTitle] = useState(defaultTitle);
  const [weekNumber, setWeekNumber] = useState(1);
  const [entryDate, setEntryDate] = useState(todayIso());
  const [hoursCompleted, setHoursCompleted] = useState("2");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [location, setLocation] = useState("");
  const [summary, setSummary] = useState("");
  const [learningOutcome, setLearningOutcome] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActivityType(defaultActivityType);
    setTitle(defaultTitle);
    setEntryDate(todayIso());
    setHoursCompleted(defaultActivityType === "THEORY" ? "1.5" : "2");
    setSummary("");
    setLearningOutcome("");
    setLocation("");
    setStartTime("");
    setEndTime("");
    setProofUrl("");
    setErrorMsg(null);
    setSuccessMsg(null);
    if (defaultPathwayId) {
      setPathwayId(defaultPathwayId);
    } else if (pathwaysList.length > 0) {
      const firstId = pathwaysList[0]?.id || pathwaysList[0]?.pathwayId || "";
      setPathwayId(firstId);
    }
  }, [open, defaultActivityType, defaultTitle, defaultPathwayId]);

  useEffect(() => {
    if (open && !pathwayId && pathwaysList.length > 0) {
      setPathwayId(pathwaysList[0]?.id || pathwaysList[0]?.pathwayId || "");
    }
  }, [open, pathwayId, pathwaysList]);

  // Auto-calculate hours when start & end times are entered
  useEffect(() => {
    if (!startTime || !endTime) return;
    const [sh, sm] = startTime.split(":").map(Number);
    const [eh, em] = endTime.split(":").map(Number);
    if ([sh, sm, eh, em].some(Number.isNaN)) return;
    const diffMins = eh * 60 + em - (sh * 60 + sm);
    if (diffMins > 0) {
      const rounded = Math.max(0.25, Math.round((diffMins / 60) * 4) / 4);
      setHoursCompleted(String(rounded));
    }
  }, [startTime, endTime]);

  if (!open) return null;

  const handleSave = async (status: "DRAFT" | "SUBMITTED") => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const targetPathway = pathwayId || pathwaysList[0]?.id || pathwaysList[0]?.pathwayId;
    if (!targetPathway) {
      setErrorMsg("Please select your internship program.");
      return;
    }
    const hrs = Number(hoursCompleted);
    if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 24) {
      setErrorMsg("Please enter valid hours (between 0.25 and 24).");
      return;
    }
    if (summary.trim().length < 5) {
      setErrorMsg("Please describe the work completed (at least 5 characters).");
      return;
    }

    try {
      await createEntry({
        pathwayId: targetPathway,
        weekNumber: Math.max(1, Math.min(52, Number(weekNumber) || 1)),
        entryDate,
        hoursCompleted: hrs,
        activityType,
        title: title.trim() || null,
        learningOutcome: learningOutcome.trim() || null,
        location: location.trim() || null,
        startTime: startTime || null,
        endTime: endTime || null,
        lessonId: defaultLessonId || null,
        summary: summary.trim(),
        proofUrl: proofUrl.trim() || null,
        status,
      }).unwrap();

      setSuccessMsg(
        status === "SUBMITTED"
          ? "Logged & submitted to your logbook for verification!"
          : "Saved as draft in your logbook!"
      );
      onSaved?.();
      setTimeout(() => {
        onClose();
      }, 700);
    } catch (err) {
      setErrorMsg(extractErrorMessage(err));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="quick-logbook-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden my-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <BookOpenCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Update Internship Logbook
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                Record your Theory, Practical, or Field Work — reflects directly in your official HPU Logbook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
              {errorMsg}
            </div>
          )}
          {successMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              {successMsg}
            </div>
          )}

          {/* Activity Type Selector (Part A / B / C) */}
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Activity Part
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(["THEORY", "PRACTICAL", "FIELD_WORK"] as LogbookActivityType[]).map((type) => {
                const meta = ACTIVITY_TYPE_META[type];
                const active = activityType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    data-testid={`logbook-type-${type.toLowerCase()}`}
                    onClick={() => setActivityType(type)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      active
                        ? "border-indigo-600 bg-indigo-50/70 dark:bg-indigo-500/15 ring-1 ring-indigo-500"
                        : "border-slate-200 dark:border-zinc-800 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {meta.label}
                      </span>
                      <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-400">
                        {meta.part}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-zinc-400 mt-0.5 line-clamp-1">
                      {meta.hint}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {pathwaysList.length > 1 && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Internship Program
              </label>
              <select
                value={pathwayId}
                onChange={(e) => setPathwayId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
              >
                {pathwaysList.map((p: any) => (
                  <option key={p.id || p.pathwayId} value={p.id || p.pathwayId}>
                    {p.title || p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Topic / Activity Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Python Functions & Control Flow Lab"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Date
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Week #
                </label>
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={weekNumber}
                  onChange={(e) => setWeekNumber(Number(e.target.value) || 1)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Hours
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="24"
                  value={hoursCompleted}
                  onChange={(e) => setHoursCompleted(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  Start Time (optional)
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                  End Time (optional)
                </label>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Location / Mode (optional)
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., UNISOLE Live Lab / Field Site"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Work Done / Activity Summary *
            </label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              data-testid="quick-logbook-summary"
              placeholder="Describe what you studied, practiced, or built in this session..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Key Learning Outcome (for Logbook Table)
            </label>
            <textarea
              rows={2}
              value={learningOutcome}
              onChange={(e) => setLearningOutcome(e.target.value)}
              placeholder="What key skill or concept did you gain?"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Proof / GitHub / Drive Link (optional)
            </label>
            <input
              type="url"
              value={proofUrl}
              onChange={(e) => setProofUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-xs font-semibold text-slate-700 dark:text-zinc-300 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isCreating}
            onClick={() => void handleSave("DRAFT")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-700 dark:text-zinc-200 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Save Draft
          </button>
          <button
            type="button"
            disabled={isCreating}
            data-testid="quick-logbook-submit-btn"
            onClick={() => void handleSave("SUBMITTED")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            {isCreating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            Submit to Logbook
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuickLogbookModal;

