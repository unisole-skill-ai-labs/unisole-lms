import React, { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  Save,
} from "lucide-react";
import { DeadlineTimer } from "../common/DeadlineTimer";
import {
  useGenerateLessonAiQuizMutation,
  useGetLessonAiGenerationsQuery,
  usePatchLessonAiGenerationMutation,
  usePublishLessonAiQuizMutation,
} from "../../store/apiSlice";
import { exportPdfFromTemplate } from "../../utils/pdfExport";
import { AiRefineWithPromptBar } from "./AiRefineWithPromptBar";

interface QuizQuestionDraft {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
  sourceTimestampSec?: number | null;
  sourceQuote?: string | null;
}

interface LessonAiQuizPanelProps {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  hasTranscript: boolean;
  minCount?: number;
  maxCount?: number;
  defaultCount?: number;
  onPublishedLesson?: (publishedLessonId: string) => void;
}

export const LessonAiQuizPanel: React.FC<LessonAiQuizPanelProps> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  hasTranscript,
  minCount = 3,
  maxCount = 20,
  defaultCount = 5,
  onPublishedLesson,
}) => {
  const [count, setCount] = useState(defaultCount);
  const [difficulty, setDifficulty] = useState("mixed");
  const [language, setLanguage] = useState<"en" | "hi" | "hinglish">("en");
  const [selectedGenId, setSelectedGenId] = useState<string | null>(null);
  const [draftQuestions, setDraftQuestions] = useState<QuizQuestionDraft[]>([]);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [publishTitle, setPublishTitle] = useState(`${lessonTitle} - Practice Quiz`);

  useEffect(() => {
    setPublishTitle(`${lessonTitle} - Practice Quiz`);
    setSelectedGenId(null);
    setFeedbackMsg(null);
    setErrorMsg(null);
  }, [lessonId, lessonTitle]);
  const [passingScore, setPassingScore] = useState(70);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pdfMenuOpen, setPdfMenuOpen] = useState(false);

  const { data: gensData, refetch } = useGetLessonAiGenerationsQuery(lessonId, {
    pollingInterval: 0,
  });

  const generations: any[] = useMemo(
    () => (gensData?.generations ?? []).filter((g: any) => !g.generationType || g.generationType === "QUIZ"),
    [gensData]
  );

  const hasInFlight = useMemo(
    () => generations.some((g) => g.status === "QUEUED" || g.status === "PROCESSING"),
    [generations]
  );

  useEffect(() => {
    if (!hasInFlight) return;
    const timer = setInterval(() => {
      refetch();
    }, 1500);
    return () => clearInterval(timer);
  }, [hasInFlight, refetch]);

  const activeGen = useMemo(() => {
    if (selectedGenId) {
      return generations.find((g) => g.id === selectedGenId) || generations[0] || null;
    }
    return generations[0] || null;
  }, [generations, selectedGenId]);

  useEffect(() => {
    const source = activeGen?.editedJson?.questions || activeGen?.outputJson?.questions;
    if (Array.isArray(source)) {
      const cloned: QuizQuestionDraft[] = source.map((q: any) => ({
        id: String(q.id),
        question: String(q.question || ""),
        options: Array.isArray(q.options) ? q.options.map((o: any) => String(o || "")) : ["", "", "", ""],
        correctOptionIndex: Number(q.correctOptionIndex ?? 0),
        explanation: String(q.explanation || ""),
        difficulty: (q.difficulty || "medium") as "easy" | "medium" | "hard",
        sourceTimestampSec: q.sourceTimestampSec ?? null,
        sourceQuote: q.sourceQuote ?? null,
      }));
      setDraftQuestions(cloned);
      setCheckedIds(new Set(cloned.map((q) => q.id)));
    } else {
      setDraftQuestions([]);
      setCheckedIds(new Set());
    }
  }, [activeGen?.id, activeGen?.updatedAt]);

  const [generateQuiz, { isLoading: isGenerating }] = useGenerateLessonAiQuizMutation();
  const [patchDraft, { isLoading: isSavingDraft }] = usePatchLessonAiGenerationMutation();
  const [publishQuiz, { isLoading: isPublishing }] = usePublishLessonAiQuizMutation();

  const extractErr = (err: any) =>
    err?.data?.error || err?.data?.message || err?.message || "AI request failed.";

  const hasGenerated = useMemo(
    () => generations.some((g) => g.status === "DRAFT" || g.status === "PUBLISHED"),
    [generations]
  );

  const handleGenerate = async () => {
    if (hasGenerated || hasInFlight) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res: any = await generateQuiz({ lessonId, count, difficulty, language }).unwrap();
      if (res?.generationId) {
        setSelectedGenId(res.generationId);
      }
      if (res?.cached) {
        setFeedbackMsg("Loaded cached AI quiz draft (no new LLM call).");
      } else {
        setFeedbackMsg("Quiz generation queued...");
      }
      refetch();
    } catch (err) {
      setErrorMsg(extractErr(err));
    }
  };

  const handleQuestionChange = (
    qId: string,
    patch: Partial<QuizQuestionDraft>
  ) => {
    setDraftQuestions((prev) =>
      prev.map((q) => (q.id === qId ? { ...q, ...patch } : q))
    );
  };

  const handleOptionChange = (qId: string, optIdx: number, val: string) => {
    setDraftQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleDeleteQuestion = (qId: string) => {
    setDraftQuestions((prev) => prev.filter((q) => q.id !== qId));
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.delete(qId);
      return next;
    });
  };

  const toggleChecked = (qId: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(qId)) next.delete(qId);
      else next.add(qId);
      return next;
    });
  };

  const handleSaveDraft = async () => {
    if (!activeGen) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await patchDraft({
        lessonId,
        genId: activeGen.id,
        questions: draftQuestions,
      }).unwrap();
      setFeedbackMsg("Draft edits saved.");
    } catch (err) {
      setErrorMsg(extractErr(err));
    }
  };

  const isPublished =
    activeGen?.status === "PUBLISHED" || Boolean(activeGen?.publishedLessonId);

  const handlePublish = async () => {
    if (!activeGen || isPublished) return;
    setErrorMsg(null);
    setFeedbackMsg(null);
    const questionIds = draftQuestions
      .filter((q) => checkedIds.has(q.id))
      .map((q) => q.id);

    if (questionIds.length === 0) {
      setErrorMsg("Select at least one question to publish.");
      return;
    }

    try {
      // Save any local edits first before publishing
      await patchDraft({
        lessonId,
        genId: activeGen.id,
        questions: draftQuestions,
      }).unwrap();

      const res: any = await publishQuiz({
        lessonId,
        genId: activeGen.id,
        questionIds,
        title: publishTitle.trim() || undefined,
        passingScorePercent: passingScore,
      }).unwrap();

      setFeedbackMsg(
        `Published ${questionIds.length} question(s) as "${res?.publishedLesson?.title || publishTitle}".`
      );
      await refetch();
      if (res?.publishedLesson?.id && onPublishedLesson) {
        onPublishedLesson(res.publishedLesson.id);
      }
    } catch (err) {
      setErrorMsg(extractErr(err));
    }
  };

  const handleDownloadPdf = (variant: "questions_only" | "with_answers") => {
    setPdfMenuOpen(false);
    const selected = draftQuestions.filter((q) => checkedIds.has(q.id));
    const questionsForPdf = selected.length > 0 ? selected : draftQuestions;
    exportPdfFromTemplate("quiz", {
      courseTitle,
      lessonTitle: publishTitle || lessonTitle,
      passingScorePercent: passingScore,
      variant,
      questions: questionsForPdf,
    });
  };

  return (
    <div
      data-testid="lesson-ai-quiz-panel"
      className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-violet-500" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            AI Quiz Generator (from Transcript)
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] text-slate-500">
            Questions:
            <input
              data-testid="ai-quiz-count-input"
              type="number"
              min={minCount}
              max={maxCount}
              value={count}
              onChange={(e) => setCount(Math.max(minCount, Math.min(maxCount, Number(e.target.value) || minCount)))}
              className="ml-1 w-14 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
            />
          </label>
          <select
            aria-label="Quiz language"
            value={language}
            onChange={(e) => setLanguage(e.target.value as any)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </select>
          <select
            aria-label="Quiz difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
          >
            <option value="mixed">Mixed</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>
          <button
            data-testid="ai-generate-quiz-btn"
            type="button"
            disabled={!hasTranscript || isGenerating || hasInFlight || hasGenerated}
            onClick={handleGenerate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isGenerating || hasInFlight
              ? "Generating..."
              : hasGenerated
              ? "Already Generated"
              : "Generate Quiz"}
          </button>
        </div>
      </div>

      {!hasTranscript && (
        <p className="text-xs text-slate-500">
          Upload a transcript above to enable AI quiz generation.
        </p>
      )}

      {feedbackMsg && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedbackMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          data-testid="ai-quiz-error-banner"
          className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {activeGen && (activeGen.status === "QUEUED" || activeGen.status === "PROCESSING") && (
        <div className="p-3 rounded-xl border border-violet-200 dark:border-violet-900 bg-violet-50/50 dark:bg-violet-950/20 text-xs text-violet-700 dark:text-violet-300">
          Generating quiz questions ({activeGen.status})...
        </div>
      )}

      {activeGen && activeGen.status === "FAILED" && (
        <div
          data-testid="ai-generation-failed-box"
          className="p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 flex items-center justify-between gap-3"
        >
          <div className="text-xs text-rose-700 dark:text-rose-300">
            <strong>Generation failed:</strong> {activeGen.errorMessage || "Unknown provider error"}
          </div>
          <button
            data-testid="ai-retry-btn"
            type="button"
            onClick={handleGenerate}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {activeGen && (activeGen.status === "DRAFT" || activeGen.status === "PUBLISHED") && draftQuestions.length > 0 && (
        <div className="space-y-3">
          <div className="p-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
            <span className="font-semibold">
              AI generated: review before publishing ({activeGen.provider} · {activeGen.model})
            </span>
            <div className="relative flex items-center gap-2">
              <button
                data-testid="ai-pdf-menu-btn"
                type="button"
                onClick={() => setPdfMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PDF
              </button>
              {pdfMenuOpen && (
                <div className="absolute right-0 top-8 z-20 w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 text-xs">
                  <button
                    data-testid="ai-pdf-questions-only"
                    type="button"
                    onClick={() => handleDownloadPdf("questions_only")}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Questions only
                  </button>
                  <button
                    data-testid="ai-pdf-with-answers"
                    type="button"
                    onClick={() => handleDownloadPdf("with_answers")}
                    className="w-full text-left px-3 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    With answers
                  </button>
                </div>
              )}
            </div>
          </div>
          <AiRefineWithPromptBar lessonId={lessonId} generationId={activeGen.id} onRefined={refetch} />

          {activeGen.publishedLessonId && (
            <div className="p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold">
                  Published MCQ Lesson ID: {activeGen.publishedLessonId}
                </span>
                {activeGen.deadlineAt && <DeadlineTimer deadlineAt={activeGen.deadlineAt} />}
              </div>
              {onPublishedLesson && (
                <button
                  data-testid="open-published-quiz-btn"
                  type="button"
                  onClick={() => onPublishedLesson(activeGen.publishedLessonId)}
                  className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
                >
                  Open Published Quiz <ExternalLink className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          <div className="space-y-3">
            {draftQuestions.map((q, idx) => (
              <div
                key={q.id}
                data-testid={`ai-question-card-${idx}`}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070A11]/40 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkedIds.has(q.id)}
                      onChange={() => toggleChecked(q.id)}
                    />
                    Question {idx + 1} ({q.difficulty})
                  </label>
                  <button
                    type="button"
                    aria-label={`Delete question ${idx + 1}`}
                    onClick={() => handleDeleteQuestion(q.id)}
                    className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={q.question}
                  onChange={(e) => handleQuestionChange(q.id, { question: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100"
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {q.options.map((opt, optIdx) => (
                    <div key={optIdx} className="flex items-center gap-1.5">
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctOptionIndex === optIdx}
                        onChange={() => handleQuestionChange(q.id, { correctOptionIndex: optIdx })}
                      />
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) => handleOptionChange(q.id, optIdx, e.target.value)}
                        className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  ))}
                </div>

                <input
                  type="text"
                  value={q.explanation}
                  onChange={(e) => handleQuestionChange(q.id, { explanation: e.target.value })}
                  placeholder="Explanation..."
                  className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-300"
                />
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={publishTitle}
                onChange={(e) => setPublishTitle(e.target.value)}
                placeholder="Published Quiz Title"
                className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
              />
              <label className="text-[11px] text-slate-500">
                Pass %:
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value) || 70)}
                  className="ml-1 w-14 px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                data-testid="ai-save-draft-btn"
                type="button"
                disabled={isSavingDraft || isPublished}
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <Save className="w-3.5 h-3.5" />
                {isSavingDraft ? "Saving..." : "Save Edits"}
              </button>
              <button
                data-testid="ai-publish-quiz-btn"
                type="button"
                disabled={isPublishing || checkedIds.size === 0 || isPublished}
                onClick={handlePublish}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
              >
                {isPublished ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Published
                  </>
                ) : isPublishing ? (
                  "Publishing..."
                ) : (
                  `Publish Selected (${checkedIds.size})`
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
