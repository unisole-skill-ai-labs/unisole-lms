import React, { useState } from "react";
import { Wand2 } from "lucide-react";
import { useRefineLessonAiStudyDraftMutation } from "../../store/apiSlice";

interface AiRefineWithPromptBarProps {
  lessonId: string;
  generationId: string;
  onRefined?: () => void;
}

export const AiRefineWithPromptBar: React.FC<AiRefineWithPromptBarProps> = ({
  lessonId,
  generationId,
  onRefined,
}) => {
  const [instruction, setInstruction] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refine, { isLoading }] = useRefineLessonAiStudyDraftMutation();

  const handleRefine = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatus(null);
    const trimmed = instruction.trim();
    if (trimmed.length < 3) {
      setError("Enter at least 3 characters describing what to change.");
      return;
    }
    try {
      await refine({ lessonId, genId: generationId, instruction: trimmed }).unwrap();
      setInstruction("");
      setStatus("Updated draft with your prompt.");
      onRefined?.();
    } catch (err: any) {
      setError(err?.data?.error || err?.data?.message || err?.message || "Failed to update with prompt.");
    }
  };

  return (
    <form
      onSubmit={handleRefine}
      data-testid="ai-refine-prompt-form"
      className="p-2.5 rounded-xl border border-violet-200/80 dark:border-violet-900/60 bg-violet-50/40 dark:bg-violet-950/20 space-y-1.5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <input
          data-testid="ai-refine-prompt-input"
          type="text"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          placeholder="Change with prompt (e.g. 'make questions harder' or 'add a Python example')..."
          className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100"
        />
        <button
          data-testid="ai-refine-prompt-btn"
          type="submit"
          disabled={isLoading || instruction.trim().length < 3}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          <Wand2 className="w-3.5 h-3.5" />
          {isLoading ? "Updating..." : "Update with Prompt"}
        </button>
      </div>
      {status && <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">{status}</p>}
      {error && <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
    </form>
  );
};
