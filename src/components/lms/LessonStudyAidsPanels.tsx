import React, { useState } from "react";
import { BookOpen, LayoutGrid, Printer } from "lucide-react";
import { useGetStudentLessonStudyAidsQuery } from "../../store/apiSlice";
import { StudyBoardData, StudyBoardRenderer } from "./StudyBoardRenderer";

export interface ShortNotesData {
  title: string;
  overview: string;
  key_concepts: Array<{ term: string; explanation: string }>;
  key_definitions: Array<{ term: string; definition: string }>;
  takeaways: string[];
  common_mistakes: string[];
  quick_check: Array<{ question: string; answer: string }>;
}

interface LessonStudyAidsPanelsProps {
  lessonId: string;
  courseTitle?: string;
  lessonTitle?: string;
}

export const LessonStudyAidsPanels: React.FC<LessonStudyAidsPanelsProps> = ({
  lessonId,
  courseTitle = "Course",
  lessonTitle = "Lesson",
}) => {
  const { data, isError } = useGetStudentLessonStudyAidsQuery(lessonId, {
    skip: !lessonId,
  });
  const [activeTab, setActiveTab] = useState<"none" | "short_notes" | "study_board">("none");

  if (isError || !data) return null;
  const shortNotes = data.shortNotes as ShortNotesData | null;
  const studyBoard = data.studyBoard as StudyBoardData | null;

  if (!shortNotes && !studyBoard) return null;

  const effectiveTab =
    activeTab === "short_notes" && shortNotes
      ? "short_notes"
      : activeTab === "study_board" && studyBoard
      ? "study_board"
      : "none";

  const handlePrintNotes = async () => {
    if (!shortNotes) return;
    const { exportPdfFromTemplate } = await import("../../utils/pdfExport");
    exportPdfFromTemplate("short_notes", {
      courseTitle,
      lessonTitle,
      notes: shortNotes,
    });
  };

  const handlePrintBoard = async () => {
    if (!studyBoard) return;
    const { exportPdfFromTemplate } = await import("../../utils/pdfExport");
    exportPdfFromTemplate("study_board", {
      courseTitle,
      lessonTitle,
      board: studyBoard,
    });
  };

  return (
    <div data-testid="student-study-aids-bar" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {shortNotes && (
          <button
            type="button"
            data-testid="student-short-notes-tab"
            onClick={() =>
              setActiveTab((t) => (t === "short_notes" ? "none" : "short_notes"))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              effectiveTab === "short_notes"
                ? "bg-sky-500 text-white border-sky-500"
                : "bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Short notes
          </button>
        )}
        {studyBoard && (
          <button
            type="button"
            data-testid="student-study-board-tab"
            onClick={() =>
              setActiveTab((t) => (t === "study_board" ? "none" : "study_board"))
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
              effectiveTab === "study_board"
                ? "bg-violet-600 text-white border-violet-600"
                : "bg-white dark:bg-[#0B1120] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50"
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Study board
          </button>
        )}
      </div>

      {effectiveTab === "short_notes" && shortNotes && (
        <div
          data-testid="student-short-notes-content"
          className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {shortNotes.title}
            </h3>
            <button
              type="button"
              onClick={handlePrintNotes}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Printer className="w-3 h-3" />
              Print / PDF
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            {shortNotes.overview}
          </p>
          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Key Concepts
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {shortNotes.key_concepts.map((c, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070A11]/50"
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {c.term}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {c.explanation}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Key Definitions
            </h4>
            <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              {shortNotes.key_definitions.map((d, idx) => (
                <li key={idx}>
                  <strong>{d.term}:</strong> {d.definition}
                </li>
              ))}
            </ul>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-1">
                Takeaways
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {shortNotes.takeaways.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1">
                Common Mistakes
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-300">
                {shortNotes.common_mistakes.map((m, idx) => (
                  <li key={idx}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <h4 className="text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-400">
              Quick Recall Check
            </h4>
            <div className="space-y-2">
              {shortNotes.quick_check.map((q, idx) => (
                <details
                  key={idx}
                  className="p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 text-xs"
                >
                  <summary className="font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                    {idx + 1}. {q.question}
                  </summary>
                  <p className="mt-1.5 text-emerald-700 dark:text-emerald-300">{q.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      )}

      {effectiveTab === "study_board" && studyBoard && (
        <div
          data-testid="student-study-board-content"
          className="p-4 sm:p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-3"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <span className="text-xs font-bold text-violet-700 dark:text-violet-300">
              Interactive Study Board
            </span>
            <button
              type="button"
              onClick={handlePrintBoard}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <Printer className="w-3 h-3" />
              Print / PDF
            </button>
          </div>
          <StudyBoardRenderer board={studyBoard} />
        </div>
      )}
    </div>
  );
};

export default LessonStudyAidsPanels;
