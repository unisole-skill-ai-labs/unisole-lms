import React, { useRef, useState } from "react";
import { FileText, Upload, History, CheckCircle2, AlertCircle } from "lucide-react";
import {
  useGetLessonTranscriptQuery,
  useGetLessonTranscriptVersionsQuery,
  useUploadLessonTranscriptFileMutation,
} from "../../store/apiSlice";

interface LessonTranscriptPanelProps {
  lessonId: string;
  isLessonSaved: boolean;
  onTranscriptUploaded?: () => void;
}

export const LessonTranscriptPanel: React.FC<LessonTranscriptPanelProps> = ({
  lessonId,
  isLessonSaved,
  onTranscriptUploaded,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: activeData, isLoading } = useGetLessonTranscriptQuery(lessonId, {
    skip: !isLessonSaved,
  });
  const { data: versionsData } = useGetLessonTranscriptVersionsQuery(lessonId, {
    skip: !isLessonSaved || !showVersions,
  });

  const [uploadFile, { isLoading: isUploadingFile }] = useUploadLessonTranscriptFileMutation();

  const activeTranscript = activeData?.transcript ?? null;
  const versions = versionsData?.versions ?? [];
  const isSubmitting = isUploadingFile;

  const extractErrMessage = (err: any): string =>
    err?.data?.error || err?.data?.message || err?.message || "Failed to upload transcript.";

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!selectedFile) {
      setErrorMsg("Please choose a .txt, .srt, .vtt, or .md file.");
      return;
    }
    const formData = new FormData();
    formData.append("file", selectedFile);
    formData.append("language", "en");

    try {
      const res: any = await uploadFile({ lessonId, formData }).unwrap();
      const t = res?.transcript;
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setStatusMsg(
        t?.deduplicated
          ? `Transcript unchanged (already active at v${t.version}).`
          : `Uploaded transcript v${t?.version ?? ""} (${t?.wordCount ?? 0} words).`
      );
      onTranscriptUploaded?.();
    } catch (err) {
      setErrorMsg(extractErrMessage(err));
    }
  };

  if (!isLessonSaved) {
    return (
      <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] text-xs text-slate-500">
        Save this lecture lesson first to upload a transcript and use AI study tools.
      </div>
    );
  }

  return (
    <div
      data-testid="lesson-transcript-panel"
      className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-sky-500" />
          <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Lesson Transcript
          </h4>
        </div>
        <div className="flex items-center gap-2">
          {activeTranscript && (
            <button
              type="button"
              onClick={() => setShowVersions((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <History className="w-3 h-3" />
              Versions
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <p className="text-xs text-slate-400">Loading transcript...</p>
      ) : activeTranscript ? (
        <div className="p-3 rounded-xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              {activeTranscript.originalFilename || `Transcript v${activeTranscript.version}`} ({String(activeTranscript.sourceFormat).toUpperCase()})
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              {activeTranscript.wordCount} words
            </span>
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No transcript uploaded (.txt, .srt, .vtt, .md).
        </p>
      )}

      {showVersions && versions.length > 0 && (
        <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070A11]/40 space-y-1">
          <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
            Transcript History
          </p>
          {versions.map((v: any) => (
            <div
              key={v.id}
              className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400"
            >
              <span>
                v{v.version} {v.isActive ? "(Active)" : ""} · {v.sourceFormat}
              </span>
              <span>{v.wordCount} words</span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleFileUpload} className="flex flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          data-testid="transcript-file-input"
          type="file"
          accept=".txt,.srt,.vtt,.md"
          onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
          className="text-xs text-slate-600 dark:text-slate-300 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100"
        />
        <button
          data-testid="transcript-upload-btn"
          type="submit"
          disabled={isSubmitting || !selectedFile}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          {isUploadingFile ? "Uploading..." : "Upload Transcript"}
        </button>
      </form>

      {statusMsg && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div
          data-testid="transcript-error-banner"
          className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
