import React, { useEffect, useMemo, useState } from "react";
import {
  Lightbulb,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Layers,
  FileText,
  HelpCircle,
} from "lucide-react";

export interface StudyBoardFlowVisual {
  type: "flow";
  nodes: string[];
  edges: Array<{ from: string; to: string; label?: string }>;
}

export interface StudyBoardTableVisual {
  type: "table";
  columns: string[];
  rows: string[][];
}

export interface StudyBoardTimelineVisual {
  type: "timeline";
  items: Array<{ label: string; detail: string }>;
}

export type StudyBoardVisual =
  | StudyBoardFlowVisual
  | StudyBoardTableVisual
  | StudyBoardTimelineVisual;

export interface StudyBoardData {
  hook: string;
  prerequisites: string[];
  big_idea: string;
  sections: Array<{
    heading: string;
    bullets: string[];
    visual?: StudyBoardVisual | null;
  }>;
  analogy: string;
  worked_example: {
    problem: string;
    steps: string[];
    answer: string;
  };
  misconceptions: Array<{ myth: string; truth: string }>;
  remember: string[];
}

export interface ShortNotesData {
  title: string;
  overview: string;
  key_concepts: Array<{ term: string; explanation: string }>;
  key_definitions: Array<{ term: string; definition: string }>;
  takeaways: string[];
  common_mistakes: string[];
  quick_check: Array<{ question: string; answer: string }>;
}

const VisualBlock: React.FC<{ visual: StudyBoardVisual }> = ({ visual }) => {
  if (visual.type === "flow") {
    return (
      <div
        data-testid="study-board-flow-visual"
        className="mt-3 p-3.5 rounded-xl border border-sky-200/70 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 overflow-x-auto"
      >
        <div className="flex flex-wrap items-center gap-2">
          {visual.nodes.map((node, i) => (
            <React.Fragment key={`${node}-${i}`}>
              <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs">
                {node}
              </span>
              {i < visual.nodes.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
        {visual.edges.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            {visual.edges.map((e, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded bg-white/70 dark:bg-slate-900/60 border border-sky-100 dark:border-sky-900/40"
              >
                {e.from} &rarr; {e.to}
                {e.label ? ` (${e.label})` : ""}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (visual.type === "table") {
    return (
      <div
        data-testid="study-board-table-visual"
        className="mt-3 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200">
            <tr>
              {visual.columns.map((col, idx) => (
                <th key={idx} className="px-3 py-2 font-bold border-b border-slate-200 dark:border-slate-700">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visual.rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="odd:bg-white even:bg-slate-50/70 dark:odd:bg-[#0B1120] dark:even:bg-[#070A11]/60"
              >
                {row.map((cell, cIdx) => (
                  <td
                    key={cIdx}
                    className="px-3 py-2 text-slate-700 dark:text-slate-300 border-b border-slate-100 dark:border-slate-800"
                  >
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <ol
      data-testid="study-board-timeline-visual"
      className="mt-3 space-y-2 border-l-2 border-violet-300 dark:border-violet-800 pl-3"
    >
      {visual.items.map((item, idx) => (
        <li key={idx} className="text-xs">
          <span className="font-bold text-violet-700 dark:text-violet-300">{item.label}: </span>
          <span className="text-slate-700 dark:text-slate-300">{item.detail}</span>
        </li>
      ))}
    </ol>
  );
};

export const StudyBoardRenderer: React.FC<{
  board: StudyBoardData;
  shortNotes?: ShortNotesData | null;
}> = ({ board, shortNotes }) => {
  const [viewMode, setViewMode] = useState<"step" | "all" | "notes">("all");
  const [frameIndex, setFrameIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [revealedQuickCheck, setRevealedQuickCheck] = useState<Record<number, boolean>>({});

  const frames = useMemo(() => {
    const list: Array<{ id: string; label: string; render: () => React.ReactNode }> = [
      {
        id: "hook",
        label: "Why It Matters",
        render: () => (
          <div className="p-5 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-200 uppercase tracking-wide">
              <Lightbulb className="w-4 h-4 shrink-0" />
              <span>Why It Matters</span>
            </div>
            <p className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-relaxed">
              {board.hook}
            </p>
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-200/70 dark:border-amber-900/40 text-xs text-slate-700 dark:text-slate-200">
              <strong className="text-amber-800 dark:text-amber-300">Big Idea: </strong>
              {board.big_idea}
            </div>
            {board.prerequisites.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {board.prerequisites.map((p, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 text-[11px] text-slate-700 dark:text-slate-300"
                  >
                    Prereq: {p}
                  </span>
                ))}
              </div>
            )}
          </div>
        ),
      },
      ...board.sections.map((sec, idx) => ({
        id: `sec-${idx}`,
        label: sec.heading,
        render: () => (
          <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-3">
            <h5 className="text-sm font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wide">
              {sec.heading}
            </h5>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 dark:text-slate-300">
              {sec.bullets.map((b, bIdx) => (
                <li key={bIdx}>{b}</li>
              ))}
            </ul>
            {sec.visual && <VisualBlock visual={sec.visual} />}
          </div>
        ),
      })),
      {
        id: "worked-example",
        label: "Analogy & Worked Example",
        render: () => (
          <div className="p-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Analogy &amp; Worked Example</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              <strong>Analogy:</strong> {board.analogy}
            </p>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Problem: {board.worked_example.problem}
            </p>
            <ol className="list-decimal pl-5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {board.worked_example.steps.map((s, sIdx) => (
                <li key={sIdx}>{s}</li>
              ))}
            </ol>
            <p className="text-xs font-mono bg-white/90 dark:bg-slate-900/90 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800">
              {board.worked_example.answer}
            </p>
          </div>
        ),
      },
      {
        id: "misconceptions",
        label: "Common Mistakes & Takeaways",
        render: () => (
          <div className="p-5 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 uppercase tracking-wide">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>Misconceptions &amp; Remember</span>
            </div>
            {board.misconceptions.map((m, idx) => (
              <div key={idx} className="text-xs space-y-0.5 p-2.5 rounded-xl bg-white/70 dark:bg-slate-900/50">
                <p className="text-rose-700 dark:text-rose-300">
                  <strong>Myth:</strong> {m.myth}
                </p>
                <p className="text-emerald-700 dark:text-emerald-300">
                  <strong>Truth:</strong> {m.truth}
                </p>
              </div>
            ))}
            <ul className="pt-1 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
              {board.remember.map((r, rIdx) => (
                <li key={rIdx} className="flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>
        ),
      },
    ];
    return list;
  }, [board]);

  useEffect(() => {
    setFrameIndex(0);
    setRevealedQuickCheck({});
  }, [board]);

  useEffect(() => {
    if (viewMode !== "step") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)) return;
      if (e.key === "ArrowRight") setFrameIndex((i) => Math.min(frames.length - 1, i + 1));
      if (e.key === "ArrowLeft") setFrameIndex((i) => Math.max(0, i - 1));
      if (e.key === "Escape" && isFullscreen) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewMode, frames.length, isFullscreen]);

  const containerCls = isFullscreen
    ? "fixed inset-0 z-50 bg-slate-50 dark:bg-[#070A11] overflow-y-auto p-4 sm:p-8 space-y-4"
    : "space-y-4 text-slate-900 dark:text-slate-100";

  return (
    <div data-testid="study-board-view" className={containerCls}>
      {/* SmartBoard Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              viewMode === "all"
                ? "bg-violet-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Full Board
          </button>
          <button
            type="button"
            onClick={() => setViewMode("step")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              viewMode === "step"
                ? "bg-violet-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
            Step-by-Step ({frames.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("notes")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              viewMode === "notes"
                ? "bg-violet-600 text-white"
                : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            Short Notes
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsFullscreen((f) => !f)}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        </button>
      </div>

      {viewMode === "step" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 text-xs">
            <span className="font-bold text-slate-700 dark:text-slate-200">
              Frame {frameIndex + 1} of {frames.length}: {frames[frameIndex]?.label}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={frameIndex === 0}
                onClick={() => setFrameIndex((i) => Math.max(0, i - 1))}
                className="px-3 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
              <button
                type="button"
                disabled={frameIndex >= frames.length - 1}
                onClick={() => setFrameIndex((i) => Math.min(frames.length - 1, i + 1))}
                className="px-3 py-1 rounded-lg bg-violet-600 text-white font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {frames[frameIndex]?.render()}

          <div className="flex flex-wrap gap-1.5">
            {frames.map((f, idx) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFrameIndex(idx)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  idx === frameIndex
                    ? "bg-violet-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                {idx + 1}. {f.label}
              </button>
            ))}
          </div>
        </div>
      ) : viewMode === "notes" ? (
        shortNotes ? (
          <div data-testid="smartboard-short-notes" className="space-y-4">
            <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{shortNotes.title}</h3>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {shortNotes.overview}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400">
                  Key Concepts
                </h4>
                <div className="space-y-2">
                  {shortNotes.key_concepts.map((c, idx) => (
                    <div key={idx} className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{c.term}: </span>
                      <span className="text-slate-700 dark:text-slate-300">{c.explanation}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0B1120] space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wide text-violet-600 dark:text-violet-400">
                  Key Definitions
                </h4>
                <div className="space-y-2">
                  {shortNotes.key_definitions.map((d, idx) => (
                    <div key={idx} className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-slate-100">{d.term}: </span>
                      <span className="text-slate-700 dark:text-slate-300">{d.definition}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {shortNotes.quick_check.length > 0 && (
              <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <HelpCircle className="w-4 h-4" />
                  Quick Check Yourself
                </h4>
                {shortNotes.quick_check.map((qc, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/60 dark:border-emerald-900/40 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Q{idx + 1}. {qc.question}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setRevealedQuickCheck((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 shrink-0 cursor-pointer"
                      >
                        {revealedQuickCheck[idx] ? "Hide" : "Reveal Answer"}
                      </button>
                    </div>
                    {revealedQuickCheck[idx] && (
                      <p className="text-slate-700 dark:text-slate-300 pt-1 border-t border-slate-100 dark:border-slate-800">
                        {qc.answer}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center space-y-1.5">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Short Notes not published for this lecture yet
            </p>
            <p className="text-xs text-slate-500">
              Your instructor can publish Short Notes from the AI Study Tools panel, or you can use the Interactive Board above.
            </p>
          </div>
        )
      ) : (
        <>
          {frames[0].render()}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {board.sections.map((sec, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-2"
              >
                <h5 className="text-xs font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wide">
                  {sec.heading}
                </h5>
                <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx}>{b}</li>
                  ))}
                </ul>
                {sec.visual && <VisualBlock visual={sec.visual} />}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {frames[frames.length - 2].render()}
            {frames[frames.length - 1].render()}
          </div>
        </>
      )}
    </div>
  );
};
