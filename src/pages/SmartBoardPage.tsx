import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  Printer,
  BookOpen,
  RefreshCw,
  HelpCircle,
  Bookmark,
  Trash2,
  Send,
  Layers,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  useDeleteSmartboardNoteMutation,
  useGenerateSmartboardPlanMutation,
  useGetSmartboardNotesQuery,
  useGetStudentSmartBoardLecturesQuery,
  useGetStudentSmartBoardLessonQuery,
  useSaveSmartboardNoteMutation,
} from "../store/apiSlice";
import { StudyBoardData, StudyBoardRenderer } from "../components/lms/StudyBoardRenderer";
import {
  SmartboardPlan,
  TldrawSmartboardCanvas,
  TldrawSmartboardHandle,
} from "../components/lms/TldrawSmartboardCanvas";

interface ProcessedChunk {
  index: number;
  totalChunks: number;
  title: string;
  summary: string;
  detailedExplanation: string;
  keyPoints: string[];
  keyTerms: string[];
  formulaOrCode?: string;
  workedExample?: string;
  smartboardSteps: Array<{
    title: string;
    formula: string;
    detail: string;
    highlightLabel: string;
  }>;
  diagramNodes: string[];
  contextCarryover: string;
  wordCount: number;
}

function convertChunkToPlan(lessonTitle: string, chunk: ProcessedChunk): SmartboardPlan {
  const nodes = (chunk.diagramNodes?.length ? chunk.diagramNodes : chunk.keyTerms).slice(0, 5);
  const steps = (chunk.smartboardSteps || []).slice(0, 4).map((s, idx) => ({
    title: s.title || `Step ${idx + 1}`,
    formula: s.formula || (idx === 0 ? chunk.formulaOrCode || "" : ""),
    detail: s.detail,
    highlightLabel: s.highlightLabel || s.title,
  }));

  return {
    title: `${lessonTitle} — Part ${chunk.index}/${chunk.totalChunks}: ${chunk.title}`,
    whyItMatters: chunk.summary,
    diagram: {
      type: "concept_map",
      title: chunk.title,
      labels: nodes,
      nodes,
    },
    steps:
      steps.length > 0
        ? steps
        : [
            {
              title: chunk.title,
              formula: chunk.formulaOrCode || "",
              detail: chunk.detailedExplanation.slice(0, 400),
              highlightLabel: chunk.title,
            },
          ],
    tip: chunk.keyPoints?.[0] || chunk.contextCarryover || "Review key terms carefully.",
    summary: chunk.summary,
  };
}

function convertChunksToDeckPlan(lessonTitle: string, chunks: ProcessedChunk[]): SmartboardPlan {
  const steps =
    chunks.length >= 10
      ? chunks.map((ch) => ({
          title: `${ch.index}. ${ch.title}`,
          formula: ch.formulaOrCode || "",
          detail: ch.keyPoints?.length
            ? ch.keyPoints.slice(0, 3).join(" • ")
            : ch.summary,
          highlightLabel: ch.title,
          diagramNodes: (ch.diagramNodes?.length ? ch.diagramNodes : ch.keyTerms).slice(0, 4),
        }))
      : chunks.flatMap((ch) => {
          const chNodes = (ch.diagramNodes?.length ? ch.diagramNodes : ch.keyTerms).slice(0, 4);
          if (ch.smartboardSteps?.length) {
            return ch.smartboardSteps.map((s) => ({
              title: `[Part ${ch.index}] ${s.title}`,
              formula: s.formula || ch.formulaOrCode || "",
              detail: s.detail,
              highlightLabel: s.highlightLabel || ch.title,
              diagramNodes: chNodes,
            }));
          }
          return [
            {
              title: `${ch.index}. ${ch.title}`,
              formula: ch.formulaOrCode || "",
              detail: ch.summary,
              highlightLabel: ch.title,
              diagramNodes: chNodes,
            },
          ];
        });

  const firstNodes = (chunks[0]?.diagramNodes?.length
    ? chunks[0].diagramNodes
    : chunks.map((c) => c.title)
  ).slice(0, 4);

  return {
    title: lessonTitle,
    whyItMatters: chunks[0]?.summary || "",
    diagram: {
      type: "concept_map",
      title: lessonTitle,
      labels: firstNodes,
      nodes: firstNodes,
    },
    steps,
    tip: chunks[chunks.length - 1]?.keyPoints?.[0] || "Review all sequential slides carefully.",
    summary: chunks[chunks.length - 1]?.summary || lessonTitle,
  };
}

function convertStudyBoardToPlan(
  lessonTitle: string,
  board: StudyBoardData
): SmartboardPlan {
  const steps = [
    {
      title: "1. Core Idea & Prerequisites",
      formula: board.prerequisites.slice(0, 2).join(" · "),
      detail: board.big_idea,
      highlightLabel: "Core Concept",
      diagramNodes: [
        ...board.prerequisites.slice(0, 2),
        ...board.sections.slice(0, 2).map((s) => s.heading),
      ].slice(0, 4),
    },
    ...board.sections.map((sec, idx) => {
      const flowNodes =
        sec.visual?.type === "flow"
          ? sec.visual.nodes
          : sec.visual?.type === "timeline"
          ? sec.visual.items.map((it) => it.label)
          : sec.visual?.type === "table"
          ? sec.visual.columns
          : sec.bullets.slice(0, 3);
      return {
        title: `${idx + 2}. ${sec.heading}`,
        formula: "",
        detail: sec.bullets.slice(0, 3).join(" • "),
        highlightLabel: sec.heading,
        diagramNodes: flowNodes.slice(0, 4),
      };
    }),
    {
      title: `${board.sections.length + 2}. Worked Example`,
      formula: board.worked_example.answer,
      detail: `${board.worked_example.problem} → ${board.worked_example.steps.slice(0, 3).join(" → ")}`,
      highlightLabel: "Worked Example",
      diagramNodes: ["Problem", ...board.worked_example.steps.slice(0, 2), "Result"].slice(0, 4),
    },
    {
      title: `${board.sections.length + 3}. Key Takeaways & Misconceptions`,
      formula: board.misconceptions?.[0] ? `Myth vs Truth: ${board.misconceptions[0].truth}` : "",
      detail: board.remember.slice(0, 3).join(" • "),
      highlightLabel: "Summary",
      diagramNodes: board.remember.slice(0, 4),
    },
  ];

  const firstFlow = board.sections.find((s) => s.visual?.type === "flow")?.visual as
    | { type: "flow"; nodes: string[] }
    | undefined;

  return {
    title: lessonTitle,
    whyItMatters: board.hook,
    diagram: {
      type: "concept_map",
      title: lessonTitle,
      labels: (firstFlow?.nodes || board.sections.map((s) => s.heading)).slice(0, 4),
      nodes: (firstFlow?.nodes || board.sections.map((s) => s.heading)).slice(0, 4),
    },
    steps,
    tip:
      board.misconceptions?.[0]?.truth ||
      board.remember?.[0] ||
      "Review the worked example carefully.",
    summary: board.big_idea,
  };
}

export default function SmartBoardPage() {
  const canvasRef = useRef<TldrawSmartboardHandle | null>(null);
  const [mode, setMode] = useState<"learn" | "doubt" | "saved">("learn");
  const [learnView, setLearnView] = useState<"canvas" | "notes">("canvas");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const {
    data: lecturesData,
    isLoading: isLecturesLoading,
    isError: isLecturesError,
    refetch: refetchLectures,
  } = useGetStudentSmartBoardLecturesQuery();

  const lectures = lecturesData?.lectures ?? [];
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [language, setLanguage] = useState<string>("");
  const [selectedChunkIdx, setSelectedChunkIdx] = useState<number>(0);

  useEffect(() => {
    setSelectedChunkIdx(0);
  }, [selectedLessonId]);

  useEffect(() => {
    if (!selectedLessonId && lectures.length > 0) {
      setSelectedLessonId(lectures[0].lessonId);
    }
  }, [lectures, selectedLessonId]);

  const activeLecture = useMemo(
    () => lectures.find((l) => l.lessonId === selectedLessonId) || null,
    [lectures, selectedLessonId]
  );

  const {
    data: boardData,
    isLoading: isBoardLoading,
    isFetching: isBoardFetching,
    isError: isBoardError,
  } = useGetStudentSmartBoardLessonQuery(
    { lessonId: selectedLessonId, language: language || undefined },
    { skip: !selectedLessonId }
  );

  // Doubt solver state
  const [doubtText, setDoubtText] = useState("");
  const [doubtSubject, setDoubtSubject] = useState("AI & Computer Science");
  const [doubtPlan, setDoubtPlan] = useState<SmartboardPlan | null>(null);
  const [generatePlan, { isLoading: isGeneratingDoubt }] = useGenerateSmartboardPlanMutation();

  // Saved notes state
  const { data: savedNotesData } = useGetSmartboardNotesQuery(undefined);
  const [saveNoteApi] = useSaveSmartboardNoteMutation();
  const [deleteNoteApi] = useDeleteSmartboardNoteMutation();
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [activeSavedNote, setActiveSavedNote] = useState<SmartboardPlan | null>(null);

  const processedChunks = boardData?.processedChunks ?? [];
  const activeChunk =
    processedChunks.length > 0
      ? processedChunks[Math.min(selectedChunkIdx, processedChunks.length - 1)]
      : null;

  const learnPlan = useMemo(() => {
    if (!activeLecture) return null;
    if (processedChunks.length > 0) {
      return convertChunksToDeckPlan(activeLecture.lessonTitle, processedChunks);
    }
    if (!boardData?.studyBoard) return null;
    return convertStudyBoardToPlan(activeLecture.lessonTitle, boardData.studyBoard);
  }, [boardData, activeLecture, processedChunks]);

  const activeCanvasPlan =
    mode === "doubt"
      ? doubtPlan
      : mode === "saved"
      ? activeSavedNote
      : learnPlan;

  const handleSolveDoubt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!doubtText.trim()) return;
    setSavedBanner(null);
    const res = await generatePlan({
      questionText: doubtText.trim(),
      subject: doubtSubject,
    }).unwrap();
    setDoubtPlan(res);
  };

  const handleSaveCurrentNotes = async () => {
    const targetPlan = activeCanvasPlan;
    if (!targetPlan) return;
    try {
      await saveNoteApi({
        topicId: mode === "learn" ? selectedLessonId : `doubt_${Date.now()}`,
        title: targetPlan.title,
        subject: mode === "learn" ? activeLecture?.courseTitle : doubtSubject,
        diagramSpec: targetPlan.diagram,
        steps: targetPlan.steps,
        tip: targetPlan.tip,
        summary: targetPlan.summary,
      }).unwrap();
      setSavedBanner(`Saved "${targetPlan.title}" to My Notes.`);
    } catch {
      setSavedBanner("Could not save note right now.");
    }
  };

  const handlePrint = async () => {
    if (mode === "learn" && boardData?.studyBoard && activeLecture) {
      const { exportPdfFromTemplate } = await import("../utils/pdfExport");
      exportPdfFromTemplate("study_board", {
        courseTitle: activeLecture.courseTitle,
        weekTitle: activeLecture.moduleTitle,
        lessonTitle: activeLecture.lessonTitle,
        board: boardData.studyBoard,
      });
      return;
    }
    window.print();
  };

  const savedNotes: any[] = savedNotesData?.notes || [];

  return (
    <div
      data-testid="smartboard-page"
      className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5"
    >
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              AI SmartBoard
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Interactive visual whiteboard, step-by-step derivations, doubt solver &amp; saved notes
            </p>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setMode("learn")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              mode === "learn"
                ? "bg-[#2563eb] text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            Learn a Topic
          </button>
          <button
            type="button"
            onClick={() => setMode("doubt")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === "doubt"
                ? "bg-[#2563eb] text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            Solve a Doubt
          </button>
          <button
            type="button"
            onClick={() => setMode("saved")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              mode === "saved"
                ? "bg-[#2563eb] text-white"
                : "text-slate-600 dark:text-slate-300"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            Saved Notes ({savedNotes.length})
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {savedBanner}
          </span>
          <button
            type="button"
            onClick={() => setSavedBanner(null)}
            className="text-emerald-700 font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* LEARN MODE */}
      {mode === "learn" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select lecture for SmartBoard"
                data-testid="smartboard-lecture-select"
                value={selectedLessonId}
                onChange={(e) => setSelectedLessonId(e.target.value)}
                disabled={lectures.length === 0}
                className="px-3 py-2 text-xs font-semibold rounded-xl border border-[#cbd5e1] dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 max-w-xs sm:max-w-md"
              >
                {lectures.length === 0 ? (
                  <option value="">No cached lectures available</option>
                ) : (
                  lectures.map((lec) => (
                    <option key={lec.lessonId} value={lec.lessonId}>
                      {lec.courseTitle} — {lec.moduleTitle}: {lec.lessonTitle}
                    </option>
                  ))
                )}
              </select>

              <select
                aria-label="SmartBoard language"
                data-testid="smartboard-language-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-[#cbd5e1] dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100"
              >
                <option value="">Default Language</option>
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLearnView(learnView === "canvas" ? "notes" : "canvas")}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#cbd5e1] dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5 text-[#2563eb]" />
                {learnView === "canvas" ? "Ruled Notes & Short Notes" : "Interactive Canvas"}
              </button>
              {boardData?.studyBoard && (
                <button
                  type="button"
                  data-testid="smartboard-print-btn"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#cbd5e1] dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print / PDF
                </button>
              )}
            </div>
          </div>

          {isLecturesLoading ? (
            <div className="p-8 rounded-2xl border border-[#cbd5e1] bg-white text-center text-xs text-slate-500">
              Loading lectures with transcript cache...
            </div>
          ) : isLecturesError ? (
            <div className="p-8 rounded-2xl border border-[#cbd5e1] bg-white text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">
                SmartBoard is currently unavailable.
              </p>
              <button
                type="button"
                onClick={() => refetchLectures()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#2563eb] text-white text-xs font-semibold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          ) : lectures.length === 0 ? (
            <div
              data-testid="smartboard-empty-state"
              className="p-8 rounded-2xl border border-[#cbd5e1] bg-white text-center space-y-2"
            >
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
                No cached lecture transcripts available yet
              </p>
              <p className="text-xs text-slate-500">
                Once an instructor uploads a lecture transcript, that lecture will appear here for interactive SmartBoard study.
              </p>
            </div>
          ) : isBoardLoading || isBoardFetching ? (
            <div className="p-8 rounded-2xl border border-[#cbd5e1] bg-white text-center text-xs text-slate-500">
              Preparing SmartBoard from transcript cache...
            </div>
          ) : isBoardError || !boardData?.studyBoard ? (
            <div className="p-6 rounded-2xl border border-rose-200 bg-rose-50/50 text-xs text-rose-700">
              Unable to load SmartBoard for this lecture right now.
            </div>
          ) : learnView === "canvas" && learnPlan ? (
            <div className="space-y-4">
              {processedChunks.length > 0 && activeChunk && (
                <div className="p-3.5 rounded-2xl border border-[#cbd5e1] bg-white space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wide text-[#2563eb]">
                        Sequential Lecture Chunk {activeChunk.index} of {processedChunks.length}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">
                        {activeChunk.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={selectedChunkIdx <= 0}
                        onClick={() => setSelectedChunkIdx((i) => Math.max(0, i - 1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50 cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev Chunk
                      </button>
                      <button
                        type="button"
                        disabled={selectedChunkIdx >= processedChunks.length - 1}
                        onClick={() =>
                          setSelectedChunkIdx((i) => Math.min(processedChunks.length - 1, i + 1))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#2563eb] text-white text-xs font-semibold disabled:opacity-40 hover:bg-blue-700 cursor-pointer"
                      >
                        Next Chunk
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {processedChunks.map((ch, idx) => (
                      <button
                        key={ch.index}
                        type="button"
                        onClick={() => setSelectedChunkIdx(idx)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer ${
                          idx === selectedChunkIdx
                            ? "bg-[#2563eb] text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {ch.index}. {ch.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <TldrawSmartboardCanvas
                ref={canvasRef}
                plan={learnPlan}
                onSaveNotes={handleSaveCurrentNotes}
                onPrintNotes={handlePrint}
                isFullscreen={isFullscreen}
                onToggleFullscreen={() => setIsFullscreen((f) => !f)}
              />

              {activeChunk && (
                <div className="p-4 rounded-2xl border border-[#cbd5e1] bg-white space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900">
                      Chunk {activeChunk.index} Detailed Explanation: {activeChunk.title}
                    </h4>
                    <span className="text-[11px] font-medium text-slate-500">
                      {activeChunk.wordCount} words
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                    {activeChunk.detailedExplanation}
                  </p>
                  {activeChunk.keyPoints.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                      {activeChunk.keyPoints.map((pt, i) => (
                        <li key={i}>{pt}</li>
                      ))}
                    </ul>
                  )}
                  {activeChunk.workedExample && (
                    <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs text-slate-800">
                      <span className="font-semibold text-[#2563eb]">Example: </span>
                      {activeChunk.workedExample}
                    </div>
                  )}
                  {activeChunk.keyTerms.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {activeChunk.keyTerms.map((term, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-slate-100 text-[11px] font-medium text-slate-700"
                        >
                          {term}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <StudyBoardRenderer
              board={boardData.studyBoard}
              shortNotes={boardData.shortNotes}
              lectureTitle={activeLecture?.lessonTitle}
              lectureMeta={
                activeLecture
                  ? `${activeLecture.courseTitle} • ${activeLecture.moduleTitle}`
                  : undefined
              }
            />
          )}
        </div>
      )}

      {/* DOUBT MODE */}
      {mode === "doubt" && (
        <div className="space-y-4">
          <form
            onSubmit={handleSolveDoubt}
            className="p-4 rounded-2xl border border-[#cbd5e1] bg-white dark:bg-[#0B1120] flex flex-col sm:flex-row gap-3"
          >
            <input
              type="text"
              value={doubtSubject}
              onChange={(e) => setDoubtSubject(e.target.value)}
              placeholder="Subject (e.g. Physics, Python, AI Agents)"
              className="sm:w-56 px-3 py-2 rounded-xl text-xs font-semibold border border-[#cbd5e1] dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <input
              type="text"
              value={doubtText}
              onChange={(e) => setDoubtText(e.target.value)}
              placeholder="Ask any question or paste a problem to draw on the Smartboard..."
              className="flex-1 px-3 py-2 rounded-xl text-xs border border-[#cbd5e1] dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <button
              type="submit"
              disabled={isGeneratingDoubt || !doubtText.trim()}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-[#2563eb] hover:bg-blue-700 disabled:opacity-50 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {isGeneratingDoubt ? "Drawing Board..." : "Solve on Board"}
            </button>
          </form>

          {doubtPlan ? (
            <TldrawSmartboardCanvas
              ref={canvasRef}
              plan={doubtPlan}
              onSaveNotes={handleSaveCurrentNotes}
              onPrintNotes={handlePrint}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((f) => !f)}
            />
          ) : (
            <div className="p-10 rounded-2xl border border-dashed border-[#cbd5e1] bg-white text-center text-xs text-slate-500">
              Enter a question above (e.g., &ldquo;Explain Series LCR circuit resonance&rdquo; or &ldquo;How does Coulomb&apos;s law work?&rdquo;) to generate an interactive two-column Smartboard lesson.
            </div>
          )}
        </div>
      )}

      {/* SAVED NOTES MODE */}
      {mode === "saved" && (
        <div className="space-y-4">
          {savedNotes.length === 0 ? (
            <div className="p-10 rounded-2xl border border-dashed border-[#cbd5e1] bg-white text-center text-xs text-slate-500">
              No saved Smartboard notes yet. Click <strong>Save Notes</strong> on any board to bookmark it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {savedNotes.map((n) => (
                <div
                  key={n.id}
                  className="p-4 rounded-2xl border border-[#cbd5e1] bg-white flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-[10px] font-bold uppercase text-[#2563eb]">
                      {n.subject || "Smartboard Note"}
                    </div>
                    <h3 className="text-sm font-bold text-[#0f172a] mt-0.5">{n.title}</h3>
                    {n.summary && (
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{n.summary}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSavedNote({
                          title: n.title,
                          whyItMatters: n.summary,
                          diagram: n.diagramSpec || {
                            type: "concept_map",
                            title: n.title,
                            labels: [],
                            nodes: [],
                          },
                          steps: Array.isArray(n.steps) ? n.steps : [],
                          tip: n.tip,
                          summary: n.summary,
                        })
                      }
                      className="text-xs font-bold text-[#2563eb] hover:underline cursor-pointer"
                    >
                      Open on Board
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNoteApi(n.id)}
                      className="text-rose-500 p-1 cursor-pointer"
                      title="Delete note"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeSavedNote && (
            <TldrawSmartboardCanvas
              ref={canvasRef}
              plan={activeSavedNote}
              onPrintNotes={handlePrint}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((f) => !f)}
            />
          )}
        </div>
      )}
    </div>
  );
}
