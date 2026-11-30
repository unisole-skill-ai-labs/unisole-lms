import React, { useEffect, useMemo, useState } from "react";
import { BookOpen, Download, Plus, Trash2, Save, CheckCircle2, AlertTriangle, ArrowUp, ArrowDown, Eye, Pencil, Maximize2, X } from "lucide-react";
import "katex/dist/katex.min.css";
import { renderTextWithLatex } from "../../utils/latexHtml";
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
  const [editMode, setEditMode] = useState(false);
  const [fullPagePreview, setFullPagePreview] = useState(false);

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
  const hasGenerated = notesGens.some((g: any) => g.status === "DRAFT" || g.status === "PUBLISHED");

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
    if (hasGenerated || inFlight) return;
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
            disabled={!hasTranscript || isGenerating || inFlight || hasGenerated}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
          >
            {isGenerating || inFlight
              ? "Generating..."
              : hasGenerated
              ? "Already Generated"
              : "Generate Short Notes"}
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
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold text-slate-500">
                {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
              </span>
              <button
                type="button"
                onClick={() => setFullPagePreview(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-blue-700 hover:bg-blue-50 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3" />
                Full Page
              </button>
              <button
                type="button"
                onClick={() => setEditMode((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {editMode ? <Eye className="w-3 h-3" /> : <Pencil className="w-3 h-3" />}
                {editMode ? "Preview Sheet" : "Edit"}
              </button>
            </div>
          </div>
          {activeGen && (
            <AiRefineWithPromptBar lessonId={lessonId} generationId={activeGen.id} onRefined={refetch} />
          )}
          {activeGen?.updatedBy && (
            <p className="text-[11px] text-slate-400">Last edited by: {activeGen.updatedBy}</p>
          )}
          {!editMode ? (
            <div className="p-5 rounded-xl bg-white text-slate-900 border border-slate-200 space-y-4 text-xs">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">{draft.title}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {courseTitle} &middot; {lessonTitle} &middot; 2-Page Revision Notes
                </p>
              </div>
              <div
                className="p-3 rounded-lg bg-slate-50 border-l-3 border-blue-600 text-slate-700 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderTextWithLatex(draft.overview) }}
              />
              <div>
                <h4 className="font-bold text-blue-700 mb-1.5">Key Concepts</h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-800">
                  {draft.key_concepts.map((c, idx) => (
                    <li key={idx}>
                      <strong>{c.term}: </strong>
                      <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(c.explanation) }} />
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="font-bold text-blue-700 mb-1.5">Key Definitions</h4>
                <ul className="list-disc pl-5 space-y-1 text-slate-800">
                  {draft.key_definitions.map((d, idx) => (
                    <li key={idx}>
                      <strong>{d.term}: </strong>
                      <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(d.definition) }} />
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200/70">
                  <h4 className="font-bold text-emerald-800 mb-1">Key Takeaways</h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-800">
                    {draft.takeaways.map((t, idx) => (
                      <li key={idx} dangerouslySetInnerHTML={{ __html: renderTextWithLatex(t) }} />
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-rose-50/50 border border-rose-200/70">
                  <h4 className="font-bold text-rose-800 mb-1">Common Mistakes</h4>
                  <ul className="list-disc pl-4 space-y-1 text-slate-800">
                    {draft.common_mistakes.map((m, idx) => (
                      <li key={idx} dangerouslySetInnerHTML={{ __html: renderTextWithLatex(m) }} />
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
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
          </div>
          )}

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

      {fullPagePreview && draft && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs overflow-y-auto p-4 sm:p-8 flex justify-center items-start">
          <div className="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full p-6 sm:p-10 space-y-5 my-4">
            <div className="flex items-center justify-between pb-4 border-b-2 border-blue-600">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center justify-center bg-black px-3 py-1.5 rounded-lg shrink-0">
                  <img
                    src="/unisole-brand-logo.png"
                    alt="Unisole"
                    className="h-10 w-auto object-contain block"
                  />
                </div>
                <div>
                  <div className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">Unisole</div>
                  <div className="text-xs text-slate-500 font-medium">
                    {courseTitle} &middot; {lessonTitle} &middot; Short Notes
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    exportPdfFromTemplate("short_notes", {
                      courseTitle,
                      lessonTitle,
                      notes: draft,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold hover:bg-blue-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setFullPagePreview(false)}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{draft.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {courseTitle} &middot; {lessonTitle} &middot; 2-Page Revision Notes
              </p>
            </div>
            <div
              className="p-4 rounded-xl bg-slate-50 border-l-4 border-blue-600 text-sm text-slate-800 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderTextWithLatex(draft.overview) }}
            />
            <div className="space-y-2 text-sm">
              <h3 className="font-bold text-blue-700">Key Concepts</h3>
              <ul className="list-disc pl-5 space-y-1.5">
                {draft.key_concepts.map((c, idx) => (
                  <li key={idx}>
                    <strong>{c.term}: </strong>
                    <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(c.explanation) }} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-2 text-sm">
              <h3 className="font-bold text-blue-700">Key Definitions</h3>
              <ul className="list-disc pl-5 space-y-1.5">
                {draft.key_definitions.map((d, idx) => (
                  <li key={idx}>
                    <strong>{d.term}: </strong>
                    <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(d.definition) }} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200">
                <h4 className="font-bold text-emerald-800 mb-2">Key Takeaways</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {draft.takeaways.map((t, idx) => (
                    <li key={idx} dangerouslySetInnerHTML={{ __html: renderTextWithLatex(t) }} />
                  ))}
                </ul>
              </div>
              <div className="p-4 rounded-xl bg-rose-50/50 border border-rose-200">
                <h4 className="font-bold text-rose-800 mb-2">Common Mistakes</h4>
                <ul className="list-disc pl-4 space-y-1">
                  {draft.common_mistakes.map((m, idx) => (
                    <li key={idx} dangerouslySetInnerHTML={{ __html: renderTextWithLatex(m) }} />
                  ))}
                </ul>
              </div>
            </div>
            {draft.quick_check.length > 0 && (
              <div className="space-y-2 text-xs">
                <h4 className="font-bold text-blue-700">Quick Check Yourself</h4>
                {draft.quick_check.map((q, idx) => (
                  <div key={idx} className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
                    <p className="font-bold">
                      Q{idx + 1}. <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.question) }} />
                    </p>
                    <p className="text-slate-700 mt-1">
                      Ans: <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.answer) }} />
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
