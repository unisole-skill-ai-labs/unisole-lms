import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { useGetLessonTranscriptQuery } from "../../store/apiSlice";
import { LessonTranscriptPanel } from "./LessonTranscriptPanel";
import { LessonAiQuizPanel } from "./LessonAiQuizPanel";
import { LessonAiShortNotesPanel } from "./LessonAiShortNotesPanel";
import { LessonAiAssignmentPanel } from "./LessonAiAssignmentPanel";
import { LessonAiStudyBoardPanel } from "./LessonAiStudyBoardPanel";

interface LessonAiToolsPanelProps {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  isLessonSaved: boolean;
  aiEnabled?: boolean;
  quizLimits?: { minCount: number; maxCount: number; defaultCount: number };
  usage?: { usedToday: number; dailyLimit: number; hourlyUsed: number; hourlyLimit: number } | null;
  modules?: Array<{ id: string; title: string }>;
  onPublishedLesson?: (publishedLessonId: string) => void;
}

type StudyToolTab = "QUIZ" | "ASSIGNMENT" | "SHORT_NOTES" | "STUDY_BOARD";

export const LessonAiToolsPanel: React.FC<LessonAiToolsPanelProps> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  isLessonSaved,
  aiEnabled = true,
  quizLimits,
  usage,
  modules,
  onPublishedLesson,
}) => {
  const [activeTab, setActiveTab] = useState<StudyToolTab>("QUIZ");
  const { data: transcriptData, refetch: refetchTranscript } = useGetLessonTranscriptQuery(
    lessonId,
    { skip: !isLessonSaved || !aiEnabled }
  );

  if (!aiEnabled) {
    return (
      <div
        data-testid="ai-tools-disabled-notice"
        className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/70 dark:bg-[#0B1120] text-xs text-slate-600 dark:text-slate-300"
      >
        AI tools are off on this server.
      </div>
    );
  }

  const hasTranscript = Boolean(transcriptData?.transcript);

  return (
    <div className="space-y-4">
      <LessonTranscriptPanel
        lessonId={lessonId}
        isLessonSaved={isLessonSaved}
        onTranscriptUploaded={() => {
          refetchTranscript();
        }}
      />
      {isLessonSaved && (
        <div
          data-testid="ai-study-tools-tabs-container"
          className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-violet-500" />
              <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                AI Study Tools
              </h4>
            </div>
            {usage && (
              <span
                data-testid="ai-usage-counter"
                className="text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                {usage.usedToday} generations today of {usage.dailyLimit}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "QUIZ", label: "Quiz" },
                { id: "ASSIGNMENT", label: "Assignment" },
                { id: "SHORT_NOTES", label: "Short notes" },
                { id: "STUDY_BOARD", label: "Study board" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-testid={`ai-tab-${tab.id.toLowerCase()}`}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? "bg-slate-900 dark:bg-sky-500 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "QUIZ" && (
            <LessonAiQuizPanel
              lessonId={lessonId}
              lessonTitle={lessonTitle}
              courseTitle={courseTitle}
              hasTranscript={hasTranscript}
              minCount={quizLimits?.minCount}
              maxCount={quizLimits?.maxCount}
              defaultCount={quizLimits?.defaultCount}
              onPublishedLesson={onPublishedLesson}
            />
          )}

          {activeTab === "ASSIGNMENT" && (
            <LessonAiAssignmentPanel
              lessonId={lessonId}
              lessonTitle={lessonTitle}
              courseTitle={courseTitle}
              hasTranscript={hasTranscript}
              modules={modules}
              onPublishedLesson={onPublishedLesson}
            />
          )}

          {activeTab === "SHORT_NOTES" && (
            <LessonAiShortNotesPanel
              lessonId={lessonId}
              lessonTitle={lessonTitle}
              courseTitle={courseTitle}
              hasTranscript={hasTranscript}
            />
          )}

          {activeTab === "STUDY_BOARD" && (
            <LessonAiStudyBoardPanel
              lessonId={lessonId}
              lessonTitle={lessonTitle}
              courseTitle={courseTitle}
              hasTranscript={hasTranscript}
            />
          )}
        </div>
      )}
    </div>
  );
};

export default LessonAiToolsPanel;
