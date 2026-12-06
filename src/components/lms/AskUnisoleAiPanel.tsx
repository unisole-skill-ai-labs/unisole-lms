import React, { useEffect, useRef, useState } from "react";
import {
  BookMarked,
  ChevronDown,
  ChevronUp,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
} from "lucide-react";
import {
  useAskLessonAiMutation,
  useGetLessonAskAiStatusQuery,
} from "../../store/apiSlice";
import { renderMarkdownToHtml } from "../../utils/formatContent";

interface ReferenceItem {
  chunkLabel: string;
  quote: string;
  startSec: number | null;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  references?: ReferenceItem[];
  suggestedFollowUps?: string[];
  error?: boolean;
}

interface AskUnisoleAiPanelProps {
  lessonId: string;
  lessonTitle?: string;
}

const STARTER_QUESTIONS = [
  "Summarize the key concepts taught in this lecture",
  "Explain the main examples or code from this lecture",
  "What are the most important takeaways to remember?",
];

export const AskUnisoleAiPanel: React.FC<AskUnisoleAiPanelProps> = ({
  lessonId,
  lessonTitle = "this lecture",
}) => {
  const { data: status, isError } = useGetLessonAskAiStatusQuery(lessonId, {
    skip: !lessonId,
  });
  const [askLessonAi, { isLoading: isAsking }] = useAskLessonAiMutation();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [expandedRefs, setExpandedRefs] = useState<Record<string, boolean>>({});
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Reset conversation when switching to a different lecture
  useEffect(() => {
    setMessages([]);
    setInput("");
    setExpandedRefs({});
    setIsOpen(false);
  }, [lessonId]);

  useEffect(() => {
    if (isOpen && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isAsking, isOpen]);

  if (isError || !status?.hasTranscript) {
    return null;
  }

  const sendQuestion = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || isAsking) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: question,
    };

    const history = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    if (!isOpen) setIsOpen(true);

    try {
      const res = await askLessonAi({
        lessonId,
        question,
        history,
      }).unwrap();

      const aiMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: "assistant",
        content: res.answer,
        references: res.references || [],
        suggestedFollowUps: res.suggestedFollowUps || [],
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err: any) {
      const errMsg =
        err?.data?.error ||
        err?.data?.message ||
        "Could not get an answer right now. Please try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: "assistant",
          content: errMsg,
          error: true,
        },
      ]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div data-testid="ask-unisole-ai-container" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="ask-unisole-ai-toggle"
          onClick={() => setIsOpen((v) => !v)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-sm ${
            isOpen
              ? "bg-gradient-to-r from-indigo-600 to-sky-600 text-white border-indigo-600"
              : "bg-gradient-to-r from-indigo-50 to-sky-50 dark:from-indigo-950/60 dark:to-sky-950/60 text-indigo-700 dark:text-sky-300 border-indigo-200 dark:border-indigo-500/40 hover:border-indigo-400"
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span>Ask Unisole AI</span>
          {isOpen ? (
            <ChevronUp className="w-3.5 h-3.5 opacity-80" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 opacity-80" />
          )}
        </button>
        {!isOpen && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Ask doubts about this lecture — powered by lecture transcript
          </span>
        )}
      </div>

      {isOpen && (
        <div
          data-testid="ask-unisole-ai-panel"
          className="rounded-2xl border border-indigo-200/80 dark:border-indigo-500/30 bg-white dark:bg-[#0B1120] shadow-sm overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100 dark:border-slate-800/80 bg-gradient-to-r from-indigo-50/70 via-sky-50/50 to-transparent dark:from-indigo-950/40 dark:via-sky-950/20 dark:to-transparent">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  Unisole AI · Lecture Assistant
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Grounded in transcript for {lessonTitle}
                </p>
              </div>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setExpandedRefs({});
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                Clear
              </button>
            )}
          </div>

          {/* Messages / Starter Chips */}
          <div
            ref={scrollRef}
            className="p-4 space-y-4 max-h-[420px] overflow-y-auto bg-slate-50/40 dark:bg-[#070A11]/50"
          >
            {messages.length === 0 ? (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Have a doubt while watching? Ask anything about this lecture and Unisole AI will answer using the lecture transcript with exact section references.
                </p>
                <div className="flex flex-wrap gap-2">
                  {STARTER_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="text-left text-[11px] font-medium px-3 py-1.5 rounded-xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {msg.role === "user" ? (
                    <div className="max-w-[85%] rounded-2xl rounded-br-sm px-3.5 py-2.5 bg-indigo-600 text-white text-xs sm:text-sm leading-relaxed shadow-xs">
                      {msg.content}
                    </div>
                  ) : (
                    <div
                      className={`max-w-[92%] rounded-2xl rounded-bl-sm px-4 py-3 border text-xs sm:text-sm space-y-3 ${
                        msg.error
                          ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                          : "bg-white dark:bg-[#0B1120] border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200"
                      }`}
                    >
                      <div
                        className="prose prose-slate dark:prose-invert prose-sm max-w-none leading-relaxed [&>p]:my-1.5 [&>ul]:my-1.5 [&>ol]:my-1.5 [&>pre]:my-2 [&>pre]:rounded-xl [&>pre]:p-3"
                        dangerouslySetInnerHTML={{
                          __html: renderMarkdownToHtml(msg.content),
                        }}
                      />

                      {msg.references && msg.references.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRefs((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-600 dark:text-sky-400 hover:underline cursor-pointer"
                          >
                            <BookMarked className="w-3.5 h-3.5" />
                            <span>
                              Transcript References ({msg.references.length})
                            </span>
                            {expandedRefs[msg.id] ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>

                          {expandedRefs[msg.id] && (
                            <div className="space-y-1.5">
                              {msg.references.map((ref, rIdx) => (
                                <div
                                  key={`${msg.id}_ref_${rIdx}`}
                                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-[#070A11] border border-slate-200/70 dark:border-slate-800 text-[11px] space-y-1"
                                >
                                  <span className="inline-block font-bold text-indigo-600 dark:text-sky-400">
                                    {ref.chunkLabel}
                                  </span>
                                  <p className="text-slate-600 dark:text-slate-300 italic leading-snug">
                                    "{ref.quote}"
                                  </p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {msg.suggestedFollowUps.map((f) => (
                            <button
                              key={f}
                              type="button"
                              disabled={isAsking}
                              onClick={() => void sendQuestion(f)}
                              className="text-left text-[11px] font-medium px-2.5 py-1 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-sky-300 border border-indigo-200/70 dark:border-indigo-500/30 hover:border-indigo-400 cursor-pointer disabled:opacity-50"
                            >
                              {f}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {isAsking && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600 dark:text-sky-400" />
                  <span>Searching lecture transcript &amp; thinking...</span>
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 p-3 border-t border-slate-100 dark:border-slate-800/80 bg-white dark:bg-[#0B1120]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a question about this lecture..."
              maxLength={1500}
              disabled={isAsking}
              data-testid="ask-unisole-ai-input"
              className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-[#070A11] border border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
            />
            <button
              type="submit"
              disabled={isAsking || input.trim().length < 2}
              data-testid="ask-unisole-ai-submit"
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ask</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

export default AskUnisoleAiPanel;

