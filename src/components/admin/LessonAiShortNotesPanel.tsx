import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, Download, Plus, Trash2, Save, CheckCircle2, AlertTriangle, ArrowUp, ArrowDown } from "lucide-react";
import {
  useDeleteLessonAiStudyToolMutation,
  useGenerateLessonAiStudyToolMutation,
  useGetLessonAiGenerationsQuery,
  usePatchLessonAiStudyDraftMutation,
  usePublishLessonAiStudyToolMutation,
  useUnpublishLessonAiStudyToolMutation,
} from "../../store/apiSlice";
import { ShortNotesData } from "../lms/LessonStudyAidsPanels";
import { exportPdfFromTemplate } from "../../utils/pdfExport";
import { AiRefineWithPromptBar } from "./AiRefineWithPromptBar";

interface Props {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  hasTranscript: boolean;
}

export const LessonAiShortNotesPanel: React.FC<Props> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  hasTranscript,
}) => {
  const [language, setLanguage] = useState<"en" | "hi" | "hinglish">("en");
  const [length, setLength] = useState<"brief" | "detailed">("detailed");
  const [draft, setDraft] = useState<ShortNotesData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: gensData, refetch } = useGetLessonAiGenerationsQuery(lessonId);
  const notesGens = useMemo(
    () => (gensData?.generations ?? []).filter((g: any) => g.generationType === "SHORT_NOTES"),
    [gensData]
  );
  const latestGen = notesGens[0] || null;
  const activeGen =
    notesGens.find((g: any) => g.status === "DRAFT" || g.status === "PUBLISHED") ||
    latestGen;
  const inFlight = notesGens.some((g: any) => g.status === "QUEUED" || g.status === "PROCESSING");

  useEffect(() => {
    if (!inFlight) return;
    const t = setInterval(() => refetch(), 1500);
    return () => clearInterval(t);
  }, [inFlight, refetch]);

  useEffect(() => {
    const src = activeGen?.editedJson || activeGen?.outputJson;
    if (src) {
      setDraft(JSON.parse(JSON.stringify(src)));
    } else {
      setDraft(null);
    }
  }, [activeGen?.id, activeGen?.updatedAt]);

  const [generate, { isLoading: isGenerating }] = useGenerateLessonAiStudyToolMutation();
  const [patchDraft, { isLoading: isSaving }] = usePatchLessonAiStudyDraftMutation();
  const [publishTool, { isLoading: isPublishing }] = usePublishLessonAiStudyToolMutation();
  const [unpublishTool] = useUnpublishLessonAiStudyToolMutation();
  const [deleteTool] = useDeleteLessonAiStudyToolMutation();

  const errText = (e: any) => e?.data?.error || e?.data?.message || e?.message || "Request failed.";

  const handleGenerate = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res: any = await generate({
        lessonId,
        generationType: "SHORT_NOTES",
        language,
        length,
      }).unwrap();
      setFeedback(res?.cached ? "Loaded cached Short Notes draft." : "Short Notes generation queued...");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handleSave = async () => {
    if (!activeGen || !draft) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await patchDraft({ lessonId, genId: activeGen.id, data: draft }).unwrap();
      setFeedback("Short Notes draft saved.");
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handlePublish = async () => {
    if (!activeGen || !draft) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await patchDraft({ lessonId, genId: activeGen.id, data: draft }).unwrap();
      await publishTool({ lessonId, genId: activeGen.id }).unwrap();
      setFeedback("Short Notes published to students.");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handleUnpublish = async () => {
    if (!activeGen) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await unpublishTool({ lessonId, genId: activeGen.id }).unwrap();
      setFeedback("Short Notes unpublished.");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handleDelete = async () => {
    if (!activeGen) return;
    setErrorMsg(null);
    setFeedback(null);
    try {
      await deleteTool({ lessonId, genId: activeGen.id }).unwrap();
      setDraft(null);
      setFeedback("Short Notes draft deleted.");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const moveConcept = (idx: number, dir: -1 | 1) => {
    if (!draft) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= draft.key_concepts.length) return;
    const arr = [...draft.key_concepts];
    const [item] = arr.splice(idx, 1);
    arr.splice(nextIdx, 0, item);
    setDraft({ ...draft, key_concepts: arr });
  };

  return (
    <div data-testid="ai-short-notes-panel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-sky-500" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            AI Short Notes
          </span>
          {activeGen?.status && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
              {activeGen.status}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Short notes language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </select>
          <select
            aria-label="Short notes length"
            value={length}
            onChange={(e) => setLength(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="brief">Brief</option>
            <option value="detailed">Detailed</option>
          </select>
          <button
            data-testid="ai-generate-short-notes-btn"
            type="button"
            disabled={!hasTranscript || isGenerating || inFlight}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {isGenerating || inFlight ? "Generating..." : "Generate Short Notes"}
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {latestGen?.status === "FAILED" && (
        <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 text-xs text-rose-700 dark:text-rose-300">
          Latest generation failed: {latestGen.errorMessage || "Please retry."}
        </div>
      )}

      {draft && (
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-white text-slate-900 border-b-2 border-blue-600 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center justify-center bg-black px-2.5 py-1 rounded-lg shrink-0">
                <img
                  src="/unisole-brand-logo.png"
                  alt="Unisole"
                  className="h-9 w-auto object-contain block"
                />
              </div>
              <div>
                <div className="text-sm font-extrabold tracking-tight leading-tight text-slate-900">Unisole</div>
                <div className="text-[11px] text-slate-500 font-medium">
                  {courseTitle} &middot; {lessonTitle} &middot; Short Notes
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
            </span>
          </div>
          {activeGen && (
            <AiRefineWithPromptBar lessonId={lessonId} generationId={activeGen.id} onRefined={refetch} />
          )}
          {activeGen?.updatedBy && (
            <p className="text-[11px] text-slate-400">Last edited by: {activeGen.updatedBy}</p>
          )}
          <input
            type="text"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Notes Title"
            className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          />
          <textarea
            rows={3}
            value={draft.overview}
            onChange={(e) => setDraft({ ...draft, overview: e.target.value })}
            placeholder="Overview (2-4 sentences)"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">Key Concepts</span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    key_concepts: [...draft.key_concepts, { term: "", explanation: "" }],
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Concept
              </button>
            </div>
            {draft.key_concepts.map((c, idx) => (
              <div key={idx} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={c.term}
                    onChange={(e) => {
                      const next = [...draft.key_concepts];
                      next[idx] = { ...next[idx], term: e.target.value };
                      setDraft({ ...draft, key_concepts: next });
                    }}
                    placeholder="Concept term"
                    className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                  />
                  <button type="button" onClick={() => moveConcept(idx, -1)} className="p-1 text-slate-400 cursor-pointer"><ArrowUp className="w-3 h-3" /></button>
                  <button type="button" onClick={() => moveConcept(idx, 1)} className="p-1 text-slate-400 cursor-pointer"><ArrowDown className="w-3 h-3" /></button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        key_concepts: draft.key_concepts.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={c.explanation}
                  onChange={(e) => {
                    const next = [...draft.key_concepts];
                    next[idx] = { ...next[idx], explanation: e.target.value };
                    setDraft({ ...draft, key_concepts: next });
                  }}
                  placeholder="Explanation"
                  className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                />
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-200">
            Review carefully: Students will see this once published.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              data-testid="ai-short-notes-pdf-btn"
              type="button"
              onClick={() =>
                exportPdfFromTemplate("short_notes", {
                  courseTitle,
                  lessonTitle,
                  notes: draft,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                data-testid="ai-short-notes-save-btn"
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              {activeGen?.status === "PUBLISHED" ? (
                <button
                  data-testid="ai-short-notes-unpublish-btn"
                  type="button"
                  onClick={handleUnpublish}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Unpublish
                </button>
              ) : (
                <button
                  data-testid="ai-short-notes-publish-btn"
                  type="button"
                  disabled={isPublishing}
                  onClick={handlePublish}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Publish
                </button>
              )}
              <button
                data-testid="ai-short-notes-delete-btn"
                type="button"
                onClick={handleDelete}
                className="px-2.5 py-1.5 rounded-xl text-rose-600 border border-rose-200 dark:border-rose-900 text-xs font-semibold cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
