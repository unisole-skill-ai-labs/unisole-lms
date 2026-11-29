import React from "react";
import { Lightbulb, AlertTriangle, CheckCircle2, ArrowRight, BookOpen } from "lucide-react";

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

const VisualBlock: React.FC<{ visual: StudyBoardVisual }> = ({ visual }) => {
  if (visual.type === "flow") {
    return (
      <div
        data-testid="study-board-flow-visual"
        className="mt-3 p-3 rounded-xl border border-sky-200/70 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 overflow-x-auto"
      >
        <div className="flex flex-wrap items-center gap-2">
          {visual.nodes.map((node, i) => (
            <React.Fragment key={`${node}-${i}`}>
              <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-xs font-semibold text-slate-800 dark:text-slate-100 shadow-2xs">
                {node}
              </span>
              {i < visual.nodes.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-sky-500 shrink-0" />
              )}
            </React.Fragment>
          ))}
        </div>
        {visual.edges.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            {visual.edges.map((e, idx) => (
              <span key={idx}>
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

export const StudyBoardRenderer: React.FC<{ board: StudyBoardData }> = ({ board }) => {
  return (
    <div data-testid="study-board-view" className="space-y-4 text-slate-900 dark:text-slate-100">
      <div className="p-4 rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 space-y-2">
        <div className="flex items-center gap-2 text-xs font-bold text-amber-800 dark:text-amber-200">
          <Lightbulb className="w-4 h-4 shrink-0" />
          <span>Why It Matters</span>
        </div>
        <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{board.hook}</p>
        <p className="text-xs text-slate-700 dark:text-slate-300">
          <strong>Big Idea:</strong> {board.big_idea}
        </p>
        {board.prerequisites.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {board.prerequisites.map((p, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 text-[11px] text-slate-700 dark:text-slate-300"
              >
                Prereq: {p}
              </span>
            ))}
          </div>
        )}
      </div>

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
        <div className="p-4 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>Analogy &amp; Worked Example</span>
          </div>
          <p className="text-xs text-slate-700 dark:text-slate-300">
            <strong>Analogy:</strong> {board.analogy}
          </p>
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Problem: {board.worked_example.problem}
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
            {board.worked_example.steps.map((s, sIdx) => (
              <li key={sIdx}>{s}</li>
            ))}
          </ol>
          <p className="text-xs font-mono bg-white/80 dark:bg-slate-900/80 p-2 rounded-lg border border-emerald-200 dark:border-emerald-800">
            {board.worked_example.answer}
          </p>
        </div>

        <div className="p-4 rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Misconceptions &amp; Remember</span>
          </div>
          {board.misconceptions.map((m, idx) => (
            <div key={idx} className="text-xs space-y-0.5">
              <p className="text-rose-700 dark:text-rose-300">
                <strong>Myth:</strong> {m.myth}
              </p>
              <p className="text-emerald-700 dark:text-emerald-300">
                <strong>Truth:</strong> {m.truth}
              </p>
            </div>
          ))}
          <ul className="pt-1 space-y-1 text-xs text-slate-700 dark:text-slate-300">
            {board.remember.map((r, rIdx) => (
              <li key={rIdx} className="flex items-start gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
