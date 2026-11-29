import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Layers,
  FileText,
  HelpCircle,
} from "lucide-react";
import "katex/dist/katex.min.css";
import { renderTextWithLatex } from "../../utils/latexHtml";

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

const MathHtml: React.FC<{ text: string; className?: string }> = ({ text, className }) => (
  <span
    className={className}
    dangerouslySetInnerHTML={{ __html: renderTextWithLatex(text) }}
  />
);

const VisualBlock: React.FC<{ visual: StudyBoardVisual }> = ({ visual }) => {
  if (visual.type === "flow") {
    return (
      <div
        data-testid="study-board-flow-visual"
        className="mt-3 p-3.5 rounded-xl border border-blue-200/80 bg-blue-50/40 overflow-x-auto"
      >
        <div className="flex flex-wrap items-center gap-2">
          {visual.nodes.map((node, i) => (
            <React.Fragment key={`${node}-${i}`}>
              <span className="px-3 py-1.5 rounded-lg bg-white border border-blue-300 text-xs font-semibold text-slate-800 shadow-2xs">
                <MathHtml text={node} />
              </span>
              {i < visual.nodes.length - 1 && (
                <ArrowRight className="w-4 h-4 text-rose-600 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
        {visual.edges.length > 0 && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-[11px] text-slate-600">
            {visual.edges.map((e, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded bg-white border border-slate-200"
              >
                <MathHtml text={e.from} /> &rarr; <MathHtml text={e.to} />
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
        className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white"
      >
        <table className="w-full text-left text-xs border-collapse">
          <thead className="bg-slate-100 text-slate-800">
            <tr>
              {visual.columns.map((col, idx) => (
                <th key={idx} className="px-3 py-2 font-bold border-b border-slate-200">
                  <MathHtml text={col} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visual.rows.map((row, rIdx) => (
              <tr key={rIdx} className="odd:bg-white even:bg-slate-50/70">
                {row.map((cell, cIdx) => (
                  <td key={cIdx} className="px-3 py-2 text-slate-700 border-b border-slate-100">
                    <MathHtml text={cell} />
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
      className="mt-3 space-y-2 border-l-2 border-blue-400 pl-3"
    >
      {visual.items.map((item, idx) => (
        <li key={idx} className="text-xs">
          <span className="font-bold text-blue-700">{item.label}: </span>
          <MathHtml text={item.detail} className="text-slate-700" />
        </li>
      ))}
    </ol>
  );
};

/** Renders "Label: explanation" or "Label -> explanation" with blue label + red arrow like a classroom board. */
const BoardBulletLine: React.FC<{ text: string }> = ({ text }) => {
  const colonIdx = text.indexOf(":");
  const arrowIdx = text.indexOf("->");
  const splitIdx =
    arrowIdx > 0 && arrowIdx < 60
      ? arrowIdx
      : colonIdx > 0 && colonIdx < 60
      ? colonIdx
      : -1;

  if (splitIdx > 0) {
    const label = text.slice(0, splitIdx).trim();
    const rest = text.slice(splitIdx + (arrowIdx === splitIdx ? 2 : 1)).trim();
    return (
      <div className="flex flex-wrap items-baseline gap-1.5 text-sm leading-relaxed">
        <span className="font-bold text-blue-700">
          <MathHtml text={label} />
        </span>
        <span className="font-bold text-rose-600">&rarr;</span>
        <MathHtml text={rest} className="text-slate-800" />
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 text-sm leading-relaxed text-slate-800">
      <span className="text-slate-900 font-bold mt-0.5">&bull;</span>
      <MathHtml text={text} />
    </div>
  );
};

export const StudyBoardRenderer: React.FC<{
  board: StudyBoardData;
  shortNotes?: ShortNotesData | null;
  lectureTitle?: string;
  lectureMeta?: string;
}> = ({ board, shortNotes, lectureTitle, lectureMeta }) => {
  const [viewMode, setViewMode] = useState<"step" | "all" | "notes">("all");
  const [frameIndex, setFrameIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [revealedQuickCheck, setRevealedQuickCheck] = useState<Record<number, boolean>>({});

  const frames = useMemo(() => {
    const list: Array<{ id: string; label: string; render: () => React.ReactNode }> = [
      {
        id: "hook",
        label: "Why It Matters & Big Idea",
        render: () => (
          <div className="space-y-3">
            {board.prerequisites.length > 0 && (
              <div className="space-y-1.5">
                {board.prerequisites.map((p, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm text-slate-800">
                    <span className="font-bold">&bull;</span>
                    <MathHtml text={p} />
                  </div>
                ))}
              </div>
            )}
            <div className="px-3.5 py-2.5 rounded-r-lg bg-amber-50 border-l-4 border-amber-400 text-sm italic text-slate-800">
              <strong>Important: </strong>
              <MathHtml text={board.hook} />
            </div>
            <div className="px-3.5 py-2.5 rounded-r-lg bg-amber-50/80 border-l-4 border-amber-400 text-sm text-slate-800">
              <strong className="text-rose-700 not-italic">Big Idea: </strong>
              <MathHtml text={board.big_idea} />
            </div>
          </div>
        ),
      },
      ...board.sections.map((sec, idx) => ({
        id: `sec-${idx}`,
        label: sec.heading,
        render: () => (
          <div className="space-y-2.5 pt-2">
            <h4 className="text-base font-bold text-rose-700 tracking-tight">{sec.heading}</h4>
            <div className="space-y-2 pl-1">
              {sec.bullets.map((b, bIdx) => (
                <BoardBulletLine key={bIdx} text={b} />
              ))}
            </div>
            {sec.visual && <VisualBlock visual={sec.visual} />}
          </div>
        ),
      })),
      {
        id: "worked-example",
        label: "Analogy & Worked Example",
        render: () => (
          <div className="space-y-3 pt-2">
            <h4 className="text-base font-bold text-rose-700 tracking-tight">
              Analogy &amp; Worked Example
            </h4>
            <div className="px-3.5 py-2.5 rounded-r-lg bg-amber-50 border-l-4 border-amber-400 text-sm text-slate-800">
              <strong className="text-blue-700">Analogy &rarr; </strong>
              <MathHtml text={board.analogy} />
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2">
              <p className="text-sm font-bold text-slate-900">
                Problem: <MathHtml text={board.worked_example.problem} />
              </p>
              <ol className="list-decimal pl-5 space-y-1 text-sm text-slate-800">
                {board.worked_example.steps.map((s, sIdx) => (
                  <li key={sIdx}>
                    <MathHtml text={s} />
                  </li>
                ))}
              </ol>
              <div className="text-xs font-mono bg-white p-2.5 rounded-lg border border-emerald-300 text-emerald-900">
                <strong>Answer: </strong>
                <MathHtml text={board.worked_example.answer} />
              </div>
            </div>
          </div>
        ),
      },
      {
        id: "misconceptions",
        label: "Common Mistakes & Remember",
        render: () => (
          <div className="space-y-3 pt-2">
            <h4 className="text-base font-bold text-rose-700 tracking-tight">
              Common Mistakes &amp; Key Takeaways
            </h4>
            <div className="space-y-2">
              {board.misconceptions.map((m, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-rose-200/80 bg-rose-50/40 text-xs space-y-1"
                >
                  <p className="text-rose-700">
                    <strong>Myth:</strong> <MathHtml text={m.myth} />
                  </p>
                  <p className="text-emerald-800">
                    <strong>Truth:</strong> <MathHtml text={m.truth} />
                  </p>
                </div>
              ))}
            </div>
            <ul className="space-y-1.5 text-sm text-slate-800">
              {board.remember.map((r, rIdx) => (
                <li key={rIdx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <MathHtml text={r} />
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
    ? "fixed inset-0 z-50 bg-slate-100 overflow-y-auto p-4 sm:p-8 space-y-4"
    : "space-y-3";

  return (
    <div data-testid="study-board-view" className={containerCls}>
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120]">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMode("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              viewMode === "all"
                ? "bg-blue-600 text-white"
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
                ? "bg-blue-600 text-white"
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
                ? "bg-blue-600 text-white"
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

      {/* Ruled White Classroom Board Canvas */}
      <div
        className="rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-7 text-slate-900 space-y-5"
        style={{
          backgroundColor: "#ffffff",
          backgroundImage:
            "repeating-linear-gradient(transparent, transparent 31px, #f1f5f9 31px, #f1f5f9 32px)",
        }}
      >
        {/* Board Header */}
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-blue-700 border-b-2 border-blue-600 inline-block pb-0.5">
              {lectureTitle || "Lecture Study Board"}
            </h2>
            {lectureMeta && (
              <p className="text-xs text-slate-500 mt-1 font-medium">{lectureMeta}</p>
            )}
          </div>
          <span className="text-[11px] font-semibold text-slate-500">
            {viewMode === "notes" ? "Short Notes" : viewMode === "step" ? "Step-by-Step" : "Full notes"}
          </span>
        </div>

        {viewMode === "step" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-100/90 text-xs">
              <span className="font-bold text-slate-700">
                Step {frameIndex + 1} of {frames.length}: {frames[frameIndex]?.label}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={frameIndex === 0}
                  onClick={() => setFrameIndex((i) => Math.max(0, i - 1))}
                  className="px-3 py-1 rounded-lg bg-white border border-slate-300 font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </button>
                <button
                  type="button"
                  disabled={frameIndex >= frames.length - 1}
                  onClick={() => setFrameIndex((i) => Math.min(frames.length - 1, i + 1))}
                  className="px-3 py-1 rounded-lg bg-blue-600 text-white font-semibold disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {frames[frameIndex]?.render()}

            <div className="flex flex-wrap gap-1.5 pt-2">
              {frames.map((f, idx) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFrameIndex(idx)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    idx === frameIndex
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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
              <div>
                <h3 className="text-base font-bold text-rose-700 mb-1">{shortNotes.title}</h3>
                <p className="text-sm text-slate-800 leading-relaxed">
                  <MathHtml text={shortNotes.overview} />
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-base font-bold text-rose-700">Key Concepts</h4>
                {shortNotes.key_concepts.map((c, idx) => (
                  <div key={idx} className="text-sm leading-relaxed">
                    <span className="font-bold text-blue-700">{c.term}</span>{" "}
                    <span className="font-bold text-rose-600">&rarr;</span>{" "}
                    <MathHtml text={c.explanation} className="text-slate-800" />
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <h4 className="text-base font-bold text-rose-700">Key Definitions</h4>
                {shortNotes.key_definitions.map((d, idx) => (
                  <div key={idx} className="text-sm leading-relaxed">
                    <span className="font-bold text-blue-700">{d.term}</span>{" "}
                    <span className="font-bold text-rose-600">&rarr;</span>{" "}
                    <MathHtml text={d.definition} className="text-slate-800" />
                  </div>
                ))}
              </div>

              {shortNotes.quick_check.length > 0 && (
                <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-800 flex items-center gap-1.5">
                    <HelpCircle className="w-4 h-4" />
                    Quick Check Yourself
                  </h4>
                  {shortNotes.quick_check.map((qc, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-white border border-emerald-200 space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold text-slate-900">
                          Q{idx + 1}. <MathHtml text={qc.question} />
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedQuickCheck((prev) => ({ ...prev, [idx]: !prev[idx] }))
                          }
                          className="text-[11px] font-bold text-blue-600 shrink-0 cursor-pointer"
                        >
                          {revealedQuickCheck[idx] ? "Hide" : "Reveal Answer"}
                        </button>
                      </div>
                      {revealedQuickCheck[idx] && (
                        <p className="text-slate-700 pt-1 border-t border-slate-100">
                          <MathHtml text={qc.answer} />
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                Short Notes not published for this lecture yet
              </p>
              <p className="text-xs text-slate-500">
                Your instructor can publish Short Notes from the AI Study Tools panel, or you can use Full Board / Step-by-Step mode.
              </p>
            </div>
          )
        ) : (
          <div className="space-y-5">
            {frames.map((frame) => (
              <div key={frame.id}>{frame.render()}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
