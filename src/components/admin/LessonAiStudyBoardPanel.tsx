import React, { useEffect, useMemo, useState } from "react";
import { LayoutGrid, Download, Eye, Edit3, Save, CheckCircle2, AlertTriangle, Plus, Trash2 } from "lucide-react";
import {
  useDeleteLessonAiStudyToolMutation,
  useGenerateLessonAiStudyToolMutation,
  useGetLessonAiGenerationsQuery,
  usePatchLessonAiStudyDraftMutation,
  usePublishLessonAiStudyToolMutation,
  useUnpublishLessonAiStudyToolMutation,
} from "../../store/apiSlice";
import { StudyBoardData, StudyBoardRenderer } from "../lms/StudyBoardRenderer";
import { exportPdfFromTemplate } from "../../utils/pdfExport";

interface Props {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  hasTranscript: boolean;
}

export const LessonAiStudyBoardPanel: React.FC<Props> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  hasTranscript,
}) => {
  const [language, setLanguage] = useState<"en" | "hi" | "hinglish">("en");
  const [draft, setDraft] = useState<StudyBoardData | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: gensData, refetch } = useGetLessonAiGenerationsQuery(lessonId);
  const boardGens = useMemo(
    () => (gensData?.generations ?? []).filter((g: any) => g.generationType === "STUDY_BOARD"),
    [gensData]
  );
  const activeGen = boardGens[0] || null;
  const inFlight = boardGens.some((g: any) => g.status === "QUEUED" || g.status === "PROCESSING");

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
        generationType: "STUDY_BOARD",
        language,
      }).unwrap();
      setFeedback(res?.cached ? "Loaded cached Study Board draft." : "Study Board generation queued...");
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
      setFeedback("Study Board draft saved.");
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
      setFeedback("Study Board published to students.");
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
      setFeedback("Study Board unpublished.");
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
      setFeedback("Study Board draft deleted.");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  return (
    <div data-testid="ai-study-board-panel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LayoutGrid className="w-4 h-4 text-violet-500" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            AI Study Board
          </span>
          {activeGen?.status && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
              {activeGen.status}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Study board language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </select>
          {draft && (
            <button
              data-testid="ai-study-board-preview-toggle"
              type="button"
              onClick={() => setPreviewMode((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {previewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {previewMode ? "Edit" : "Live Preview"}
            </button>
          )}
          <button
            data-testid="ai-generate-study-board-btn"
            type="button"
            disabled={!hasTranscript || isGenerating || inFlight}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {isGenerating || inFlight ? "Generating..." : "Generate Study Board"}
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

      {draft && (
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
          {previewMode ? (
            <StudyBoardRenderer board={draft} />
          ) : (
            <div className="space-y-3">
              {activeGen?.updatedBy && (
                <p className="text-[11px] text-slate-400">Last edited by: {activeGen.updatedBy}</p>
              )}
              <input
                type="text"
                value={draft.hook}
                onChange={(e) => setDraft({ ...draft, hook: e.target.value })}
                placeholder="Hook (why it matters)"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
              />
              <textarea
                rows={2}
                value={draft.big_idea}
                onChange={(e) => setDraft({ ...draft, big_idea: e.target.value })}
                placeholder="Big Idea"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
              />
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Sections ({draft.sections.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        sections: [
                          ...draft.sections,
                          { heading: "New Section", bullets: ["Key point"], visual: null },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-semibold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Add Section
                  </button>
                </div>
                {draft.sections.map((sec, sIdx) => (
                  <div key={sIdx} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={sec.heading}
                        onChange={(e) => {
                          const next = [...draft.sections];
                          next[sIdx] = { ...next[sIdx], heading: e.target.value };
                          setDraft({ ...draft, sections: next });
                        }}
                        className="flex-1 px-2 py-1 text-xs font-semibold rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            sections: draft.sections.filter((_, i) => i !== sIdx),
                          })
                        }
                        className="p-1 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <textarea
                      rows={2}
                      value={sec.bullets.join("\n")}
                      onChange={(e) => {
                        const next = [...draft.sections];
                        next[sIdx] = {
                          ...next[sIdx],
                          bullets: e.target.value.split("\n").filter((x) => x.trim().length > 0),
                        };
                        setDraft({ ...draft, sections: next });
                      }}
                      placeholder="One bullet per line"
                      className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                    />
                    {sec.visual && (
                      <p className="text-[11px] text-slate-500">
                        Structured visual attached: <strong>{sec.visual.type}</strong> (switch to Live Preview to inspect)
                      </p>
                    )}
                  </div>
                ))}
              </div>
              <textarea
                rows={2}
                value={draft.analogy}
                onChange={(e) => setDraft({ ...draft, analogy: e.target.value })}
                placeholder="Analogy"
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
              />
            </div>
          )}

          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-200">
            Review carefully: Students will see this Study Board once published.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              data-testid="ai-study-board-pdf-btn"
              type="button"
              onClick={() =>
                exportPdfFromTemplate("study_board", {
                  courseTitle,
                  lessonTitle,
                  board: draft,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                data-testid="ai-study-board-save-btn"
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
                  data-testid="ai-study-board-unpublish-btn"
                  type="button"
                  onClick={handleUnpublish}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Unpublish
                </button>
              ) : (
                <button
                  data-testid="ai-study-board-publish-btn"
                  type="button"
                  disabled={isPublishing}
                  onClick={handlePublish}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Publish
                </button>
              )}
              <button
                data-testid="ai-study-board-delete-btn"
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
