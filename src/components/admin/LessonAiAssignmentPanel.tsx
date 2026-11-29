import React, { useEffect, useMemo, useState } from "react";
import { ClipboardList, Download, Save, CheckCircle2, AlertTriangle, Plus, Trash2, Eye, Pencil, Maximize2, X } from "lucide-react";
import "katex/dist/katex.min.css";
import { renderTextWithLatex } from "../../utils/latexHtml";
import {
  useDeleteLessonAiStudyToolMutation,
  useGenerateLessonAiStudyToolMutation,
  useGetLessonAiGenerationsQuery,
  usePatchLessonAiStudyDraftMutation,
  usePublishLessonAiStudyToolMutation,
} from "../../store/apiSlice";
import { exportPdfFromTemplate } from "../../utils/pdfExport";
import { AiRefineWithPromptBar } from "./AiRefineWithPromptBar";

interface RubricItem {
  criterion: string;
  weight: number;
  levels: Array<{ score: number; description: string }>;
}

interface AssignmentQuestion {
  id: string;
  question: string;
  marks: number;
  hint?: string;
}

interface AssignmentDraft {
  title: string;
  brief: string;
  questions?: AssignmentQuestion[];
  learning_objectives: string[];
  deliverables: string[];
  steps: string[];
  constraints: string[];
  estimated_time_minutes: number;
  rubric: RubricItem[];
  resources_hint: string[];
  submission_format: string;
}

interface Props {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  hasTranscript: boolean;
  modules?: Array<{ id: string; title: string }>;
  onPublishedLesson?: (publishedLessonId: string) => void;
}

export const LessonAiAssignmentPanel: React.FC<Props> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  hasTranscript,
  modules = [],
  onPublishedLesson,
}) => {
  const [language, setLanguage] = useState<"en" | "hi" | "hinglish">("en");
  const [difficulty, setDifficulty] = useState<"mixed" | "easy" | "medium" | "hard">("mixed");
  const [draft, setDraft] = useState<AssignmentDraft | null>(null);
  const [targetModuleId, setTargetModuleId] = useState<string>(modules[0]?.id || "");
  const [allowStudentDownload, setAllowStudentDownload] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [fullPagePreview, setFullPagePreview] = useState(false);

  const { data: gensData, refetch } = useGetLessonAiGenerationsQuery(lessonId);
  const assignGens = useMemo(
    () => (gensData?.generations ?? []).filter((g: any) => g.generationType === "ASSIGNMENT"),
    [gensData]
  );
  const latestGen = assignGens[0] || null;
  const activeGen =
    assignGens.find((g: any) => g.status === "DRAFT" || g.status === "PUBLISHED") ||
    latestGen;
  const inFlight = assignGens.some((g: any) => g.status === "QUEUED" || g.status === "PROCESSING");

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
  const [deleteTool] = useDeleteLessonAiStudyToolMutation();

  const errText = (e: any) => e?.data?.error || e?.data?.message || e?.message || "Request failed.";
  const rubricSum = draft ? draft.rubric.reduce((s, r) => s + Number(r.weight || 0), 0) : 0;

  const handleGenerate = async () => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res: any = await generate({
        lessonId,
        generationType: "ASSIGNMENT",
        language,
        difficulty,
      }).unwrap();
      setFeedback(res?.cached ? "Loaded cached Assignment draft." : "Assignment generation queued...");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handleSave = async () => {
    if (!activeGen || !draft) return;
    if (rubricSum !== 100) {
      setErrorMsg(`Rubric weights must add up to 100 (currently ${rubricSum}).`);
      return;
    }
    setErrorMsg(null);
    setFeedback(null);
    try {
      await patchDraft({ lessonId, genId: activeGen.id, data: draft }).unwrap();
      setFeedback("Assignment draft saved.");
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  const handlePublish = async () => {
    if (!activeGen || !draft) return;
    if (rubricSum !== 100) {
      setErrorMsg(`Rubric weights must add up to 100 (currently ${rubricSum}).`);
      return;
    }
    setErrorMsg(null);
    setFeedback(null);
    try {
      await patchDraft({ lessonId, genId: activeGen.id, data: draft }).unwrap();
      const res: any = await publishTool({
        lessonId,
        genId: activeGen.id,
        payload: {
          moduleId: targetModuleId || undefined,
          title: draft.title,
          allowStudentDownload,
        },
      }).unwrap();
      setFeedback(`Published assignment "${res?.publishedLesson?.title || draft.title}".`);
      refetch();
      if (res?.publishedLesson?.id && onPublishedLesson) {
        onPublishedLesson(res.publishedLesson.id);
      }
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
      setFeedback("Assignment draft deleted.");
      refetch();
    } catch (e) {
      setErrorMsg(errText(e));
    }
  };

  return (
    <div data-testid="ai-assignment-panel" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-emerald-500" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            AI Assignment Generator
          </span>
          {activeGen?.status && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800">
              {activeGen.status}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Assignment language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </select>
          <select
            aria-label="Assignment difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="mixed">Mixed</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button
            data-testid="ai-generate-assignment-btn"
            type="button"
            disabled={!hasTranscript || isGenerating || inFlight}
            onClick={handleGenerate}
            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
          >
            {isGenerating || inFlight ? "Generating..." : "Generate Assignment"}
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
        <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Latest generation failed: </span>
            <span>{latestGen.errorMessage || "Validation or LLM provider error. Please click Generate Assignment to retry."}</span>
          </div>
        </div>
      )}

      {draft && (
        <div className="space-y-3 border-t border-slate-200 dark:border-slate-800 pt-3">
          {activeGen && (
            <AiRefineWithPromptBar lessonId={lessonId} generationId={activeGen.id} onRefined={refetch} />
          )}
          {activeGen?.updatedBy && (
            <p className="text-[11px] text-slate-400">Last edited by: {activeGen.updatedBy}</p>
          )}
          <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-white text-slate-900 border-b-2 border-blue-600 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <svg className="w-8 h-8 shrink-0" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Unisole">
                <path d="M26 10 C12 22, 12 42, 28 50" stroke="#60a5fa" strokeWidth="6" strokeLinecap="round"/>
                <path d="M24 22 C40 28, 42 42, 26 56" stroke="#1e293b" strokeWidth="6" strokeLinecap="round"/>
                <path d="M40 40 L52 28" stroke="#60a5fa" strokeWidth="5.5" strokeLinecap="round"/>
                <circle cx="53" cy="26" r="2.5" fill="#1e293b"/>
              </svg>
              <div>
                <div className="text-sm font-extrabold tracking-tight leading-tight text-slate-900">Unisole</div>
                <div className="text-[11px] text-slate-500 font-medium">
                  {courseTitle} &middot; {lessonTitle}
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
                title="Open clean full-page sheet"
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

          {!editMode ? (
            <div className="p-5 rounded-xl bg-white text-slate-900 border border-slate-200 space-y-4">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">{draft.title}</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {courseTitle} &middot; {lessonTitle} &middot; {(draft.questions || []).length} questions
                  {(draft.questions || []).length > 0 &&
                    ` · ${(draft.questions || []).reduce((s, q) => s + Number(q.marks || 0), 0)} marks`}
                  {` · Est. ${draft.estimated_time_minutes} mins`}
                </p>
              </div>

              <div
                className="p-3 rounded-lg bg-slate-50 border-l-3 border-blue-600 text-xs text-slate-700 leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderTextWithLatex(draft.brief) }}
              />

              {(draft.questions || []).length === 0 ? (
                <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
                  <span>
                    This draft was generated before structured questions were enabled. Click <strong>Generate Assignment</strong> to create logic &amp; reasoning questions from the transcript.
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  {(draft.questions || []).map((q, qIdx) => (
                    <div key={q.id || qIdx} className="space-y-1">
                      <div className="flex items-baseline justify-between gap-4 text-xs text-slate-900">
                        <div className="leading-relaxed">
                          <span className="font-bold mr-1.5">{qIdx + 1}.</span>
                          <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.question) }} />
                        </div>
                        <span className="font-bold shrink-0">[{q.marks || 10}]</span>
                      </div>
                      {q.hint && (
                        <p className="text-[11px] text-slate-500 italic pl-4">
                          Hint: <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.hint) }} />
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2">
                <div className="text-xs font-bold text-blue-700 mb-1.5">Marking scheme</div>
                <table className="w-full text-left text-[11px] border-collapse border-l-2 border-blue-600">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200">
                      <th className="py-1.5 px-2.5 font-bold">Criterion</th>
                      <th className="py-1.5 px-2.5 font-bold w-16">Weight</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.rubric.map((r, idx) => (
                      <tr key={idx} className="border-b border-slate-100">
                        <td className="py-1.5 px-2.5 font-medium">{r.criterion}</td>
                        <td className="py-1.5 px-2.5">{r.weight}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
          <input
            type="text"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Assignment Title"
            className="w-full px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          />
          <textarea
            rows={3}
            value={draft.brief}
            onChange={(e) => setDraft({ ...draft, brief: e.target.value })}
            placeholder="Assignment Brief"
            className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={draft.submission_format}
              onChange={(e) => setDraft({ ...draft, submission_format: e.target.value })}
              placeholder="Submission Format"
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              Est. mins:
              <input
                type="number"
                min={5}
                max={1200}
                value={draft.estimated_time_minutes}
                onChange={(e) =>
                  setDraft({ ...draft, estimated_time_minutes: Number(e.target.value) || 30 })
                }
                className="w-20 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Assignment Questions for Students ({(draft.questions || []).length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    questions: [
                      ...(draft.questions || []),
                      {
                        id: `q${(draft.questions || []).length + 1}`,
                        question: "",
                        marks: 10,
                        hint: "",
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Question
              </button>
            </div>
            {(draft.questions || []).length === 0 ? (
              <p className="text-[11px] text-slate-400 italic">
                No questions yet. Click &ldquo;Add Question&rdquo; or regenerate to ask students structured questions.
              </p>
            ) : (
              <div className="space-y-2">
                {(draft.questions || []).map((q, qIdx) => (
                  <div
                    key={q.id || qIdx}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 bg-slate-50/50 dark:bg-[#070A11]/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
                        Question {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="text-[11px] text-slate-500 flex items-center gap-1">
                          Marks:
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={q.marks}
                            onChange={(e) => {
                              const next = [...(draft.questions || [])];
                              next[qIdx] = { ...next[qIdx], marks: Number(e.target.value) || 10 };
                              setDraft({ ...draft, questions: next });
                            }}
                            className="w-14 px-1.5 py-0.5 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (draft.questions || []).filter((_, i) => i !== qIdx);
                            setDraft({ ...draft, questions: next });
                          }}
                          className="text-rose-500 p-1 cursor-pointer"
                          title="Remove question"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={2}
                      value={q.question}
                      onChange={(e) => {
                        const next = [...(draft.questions || [])];
                        next[qIdx] = { ...next[qIdx], question: e.target.value };
                        setDraft({ ...draft, questions: next });
                      }}
                      placeholder="Question to ask students..."
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                    />
                    <input
                      type="text"
                      value={q.hint || ""}
                      onChange={(e) => {
                        const next = [...(draft.questions || [])];
                        next[qIdx] = { ...next[qIdx], hint: e.target.value };
                        setDraft({ ...draft, questions: next });
                      }}
                      placeholder="Optional hint for students..."
                      className="w-full px-2.5 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">
                Grading Rubric (Total Weight:{" "}
                <span className={rubricSum === 100 ? "text-emerald-600" : "text-rose-600"}>
                  {rubricSum}%
                </span>
                )
              </span>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    rubric: [
                      ...draft.rubric,
                      {
                        criterion: "New Criterion",
                        weight: Math.max(1, 100 - rubricSum),
                        levels: [
                          { score: 10, description: "Meets expectations" },
                          { score: 5, description: "Needs improvement" },
                        ],
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 text-[11px] text-sky-600 font-semibold cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Criterion
              </button>
            </div>
            {draft.rubric.map((r, idx) => (
              <div key={idx} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={r.criterion}
                  onChange={(e) => {
                    const next = [...draft.rubric];
                    next[idx] = { ...next[idx], criterion: e.target.value };
                    setDraft({ ...draft, rubric: next });
                  }}
                  className="flex-1 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                />
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={r.weight}
                  onChange={(e) => {
                    const next = [...draft.rubric];
                    next[idx] = { ...next[idx], weight: Number(e.target.value) || 0 };
                    setDraft({ ...draft, rubric: next });
                  }}
                  className="w-16 px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, rubric: draft.rubric.filter((_, i) => i !== idx) })
                  }
                  className="p-1 text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
            </div>
          )}

          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070A11]/40 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold">
                Publish Destination:{" "}
                {modules.find((m) => m.id === targetModuleId)?.title || "Current Module (right after this lecture)"}
              </span>
              {modules.length > 0 && (
                <select
                  aria-label="Target week or module"
                  value={targetModuleId}
                  onChange={(e) => setTargetModuleId(e.target.value)}
                  className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                >
                  {modules.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={allowStudentDownload}
                onChange={(e) => setAllowStudentDownload(e.target.checked)}
              />
              <span>Allow students to download the assignment sheet</span>
            </label>
          </div>

          <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 text-[11px] text-amber-800 dark:text-amber-200">
            Review carefully: Students will see this published assignment in the selected week.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              data-testid="ai-assignment-pdf-btn"
              type="button"
              onClick={() =>
                exportPdfFromTemplate("assignment", {
                  courseTitle,
                  lessonTitle,
                  assignment: draft,
                })
              }
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download PDF
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                data-testid="ai-assignment-save-btn"
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              <button
                data-testid="ai-assignment-publish-btn"
                type="button"
                disabled={isPublishing || rubricSum !== 100}
                onClick={handlePublish}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                Publish Assignment
              </button>
              <button
                data-testid="ai-assignment-delete-btn"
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
          <div className="bg-white text-slate-900 rounded-2xl shadow-2xl max-w-4xl w-full p-6 sm:p-10 space-y-6 my-4">
            <div className="flex items-center justify-between pb-4 border-b-2 border-blue-600">
              <div className="flex items-center gap-3">
                <svg className="w-10 h-10 shrink-0" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Unisole">
                  <path d="M26 10 C12 22, 12 42, 28 50" stroke="#60a5fa" strokeWidth="6" strokeLinecap="round"/>
                  <path d="M24 22 C40 28, 42 42, 26 56" stroke="#1e293b" strokeWidth="6" strokeLinecap="round"/>
                  <path d="M40 40 L52 28" stroke="#60a5fa" strokeWidth="5.5" strokeLinecap="round"/>
                  <circle cx="53" cy="26" r="2.5" fill="#1e293b"/>
                </svg>
                <div>
                  <div className="text-lg font-extrabold tracking-tight text-slate-900 leading-tight">Unisole</div>
                  <div className="text-xs text-slate-500 font-medium">
                    {courseTitle} &middot; {lessonTitle}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500 mr-2">
                  {new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    exportPdfFromTemplate("assignment", {
                      courseTitle,
                      lessonTitle,
                      assignment: draft,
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
                  title="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div>
              <h2 className="text-xl font-extrabold text-slate-900">{draft.title}</h2>
              <p className="text-xs text-slate-500 mt-1">
                {courseTitle} &middot; {lessonTitle} &middot; {(draft.questions || []).length} questions
                {(draft.questions || []).length > 0 &&
                  ` · ${(draft.questions || []).reduce((s, q) => s + Number(q.marks || 0), 0)} marks`}
                {` · Est. ${draft.estimated_time_minutes} mins`}
              </p>
            </div>

            <div
              className="p-4 rounded-xl bg-slate-50 border-l-4 border-blue-600 text-sm text-slate-800 leading-relaxed"
              dangerouslySetInnerHTML={{ __html: renderTextWithLatex(draft.brief) }}
            />

            {(draft.questions || []).length > 0 && (
              <div className="space-y-4">
                {(draft.questions || []).map((q, qIdx) => (
                  <div key={q.id || qIdx} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-6 text-sm text-slate-900">
                      <div className="leading-relaxed">
                        <span className="font-bold mr-2">{qIdx + 1}.</span>
                        <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.question) }} />
                      </div>
                      <span className="font-bold shrink-0">[{q.marks || 10}]</span>
                    </div>
                    {q.hint && (
                      <p className="text-xs text-slate-500 italic pl-5">
                        Hint: <span dangerouslySetInnerHTML={{ __html: renderTextWithLatex(q.hint) }} />
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3">
              <div className="text-sm font-bold text-blue-700 mb-2">Marking scheme</div>
              <table className="w-full text-left text-xs border-collapse border-l-3 border-blue-600">
                <thead>
                  <tr className="bg-slate-50 border-y border-slate-200">
                    <th className="py-2 px-3 font-bold">Criterion</th>
                    <th className="py-2 px-3 font-bold w-20">Weight</th>
                    <th className="py-2 px-3 font-bold">Performance Levels</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.rubric.map((r, idx) => (
                    <tr key={idx} className="border-b border-slate-200">
                      <td className="py-2 px-3 font-semibold">{r.criterion}</td>
                      <td className="py-2 px-3">{r.weight}%</td>
                      <td className="py-2 px-3 text-slate-600">
                        {r.levels.map((l) => `${l.score} pts: ${l.description}`).join(" · ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-4 border-t border-slate-200 text-center text-[11px] text-slate-400">
              Generated from the Unisole LMS portal
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
