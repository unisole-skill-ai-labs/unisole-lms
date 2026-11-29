import React from "react";
import { useGetLessonTranscriptQuery } from "../../store/apiSlice";
import { LessonTranscriptPanel } from "./LessonTranscriptPanel";
import { LessonAiQuizPanel } from "./LessonAiQuizPanel";

interface LessonAiToolsPanelProps {
  lessonId: string;
  lessonTitle: string;
  courseTitle: string;
  isLessonSaved: boolean;
  quizLimits?: { minCount: number; maxCount: number; defaultCount: number };
  onPublishedLesson?: (publishedLessonId: string) => void;
}

export const LessonAiToolsPanel: React.FC<LessonAiToolsPanelProps> = ({
  lessonId,
  lessonTitle,
  courseTitle,
  isLessonSaved,
  quizLimits,
  onPublishedLesson,
}) => {
  const { data: transcriptData, refetch: refetchTranscript } = useGetLessonTranscriptQuery(
    lessonId,
    { skip: !isLessonSaved }
  );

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
    </div>
  );
};

export default LessonAiToolsPanel;
