import katex from "katex";

function escapeHtmlBasic(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Safely renders plain text with inline ($...$) and display ($$...$$) LaTeX
 * into HTML using KaTeX, escaping all non-math text.
 */
export function renderTextWithLatex(input: unknown): string {
  const text = String(input ?? "");
  if (!text.includes("$")) {
    return escapeHtmlBasic(text);
  }

  // Match $$...$$ (display) or $...$ (inline, non-greedy, not starting/ending with space if single-line)
  const tokenRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let result = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtmlBasic(text.slice(lastIndex, match.index));
    }
    const isDisplay = match[1] !== undefined;
    const expr = (isDisplay ? match[1] : match[2]) || "";
    try {
      result += katex.renderToString(expr.trim(), {
        displayMode: isDisplay,
        throwOnError: false,
        strict: false,
      });
    } catch {
      result += escapeHtmlBasic(match[0]);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    result += escapeHtmlBasic(text.slice(lastIndex));
  }

  return result;
}
