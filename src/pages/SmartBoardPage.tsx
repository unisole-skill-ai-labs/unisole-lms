import React, { useEffect, useMemo, useState } from "react";
import { Sparkles, Printer, BookOpen, RefreshCw } from "lucide-react";
import {
  useGetStudentSmartBoardLecturesQuery,
  useGetStudentSmartBoardLessonQuery,
} from "../store/apiSlice";
import { StudyBoardRenderer } from "../components/lms/StudyBoardRenderer";

export default function SmartBoardPage() {
  const {
    data: lecturesData,
    isLoading: isLecturesLoading,
    isError: isLecturesError,
    refetch: refetchLectures,
  } = useGetStudentSmartBoardLecturesQuery();

  const lectures = lecturesData?.lectures ?? [];
  const [selectedLessonId, setSelectedLessonId] = useState<string>("");
  const [language, setLanguage] = useState<string>("");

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

  const handlePrint = async () => {
    if (!boardData?.studyBoard || !activeLecture) return;
    const { exportPdfFromTemplate } = await import("../utils/pdfExport");
    exportPdfFromTemplate("study_board", {
      courseTitle: activeLecture.courseTitle,
      weekTitle: activeLecture.moduleTitle,
      lessonTitle: activeLecture.lessonTitle,
      board: boardData.studyBoard,
    });
  };

  return (
    <div
      data-testid="smartboard-page"
      className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-400 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              SmartBoard
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Interactive whiteboard study view built from your cached lecture transcripts
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select lecture for SmartBoard"
            data-testid="smartboard-lecture-select"
            value={selectedLessonId}
            onChange={(e) => setSelectedLessonId(e.target.value)}
            disabled={lectures.length === 0}
            className="px-3 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 max-w-xs sm:max-w-sm"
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
            className="px-2.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100"
          >
            <option value="">Default Language</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </select>

          {boardData?.studyBoard && (
            <button
              type="button"
              data-testid="smartboard-print-btn"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          )}
        </div>
      </div>

      {isLecturesLoading ? (
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center text-xs text-slate-500">
          Loading lectures with transcript cache...
        </div>
      ) : isLecturesError ? (
        <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center space-y-2">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            SmartBoard is currently unavailable.
          </p>
          <button
            type="button"
            onClick={() => refetchLectures()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 text-white text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry
          </button>
        </div>
      ) : lectures.length === 0 ? (
        <div
          data-testid="smartboard-empty-state"
          className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center space-y-2"
        >
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No cached lecture transcripts available yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Once an instructor uploads a lecture transcript, that lecture will appear here for interactive SmartBoard study.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeLecture && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {activeLecture.courseTitle} &rsaquo; {activeLecture.moduleTitle} &rsaquo;{" "}
                <span className="text-violet-600 dark:text-violet-400">{activeLecture.lessonTitle}</span>
              </span>
              <span className="text-[11px] text-slate-500">
                {boardData?.cached ? "Served from cache" : "Generated from transcript cache"} ·{" "}
                {activeLecture.wordCount} words
              </span>
            </div>
          )}

          {isBoardLoading || isBoardFetching ? (
            <div className="p-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-center text-xs text-slate-500">
              Preparing SmartBoard from transcript cache...
            </div>
          ) : isBoardError || !boardData?.studyBoard ? (
            <div className="p-6 rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 text-xs text-rose-700 dark:text-rose-300">
              Unable to load SmartBoard for this lecture right now.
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
    </div>
  );
}
