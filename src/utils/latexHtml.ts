import katex from "katex";

function escapeHtmlBasic(input: unknown): string {
  return String(input ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderPlainWithCode(raw: string): string {
  // Replace fenced code blocks and inline code without touching underscores/LaTeX
  const blocks: string[] = [];
  let text = raw.replace(/```([a-zA-Z0-9_-]*)\r?\n?([\s\S]*?)```/g, (_m, _lang, code) => {
    const token = `%%LATEXCODEBLOCK${blocks.length}%%`;
    blocks.push(
      `<pre style="margin:6px 0;padding:8px 10px;border-radius:6px;background:#0f172a;color:#f8fafc;font-family:monospace;font-size:11px;overflow-x:auto;white-space:pre-wrap;"><code>${escapeHtmlBasic(String(code).trim())}</code></pre>`
    );
    return token;
  });

  const inlines: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, inner) => {
    const token = `%%LATEXINLINECODE${inlines.length}%%`;
    inlines.push(
      `<code style="padding:1px 4px;border-radius:4px;background:#f1f5f9;color:#4f46e5;font-family:monospace;font-size:0.9em;">${escapeHtmlBasic(inner)}</code>`
    );
    return token;
  });

  let escaped = escapeHtmlBasic(text).replace(/\r?\n/g, "<br/>");
  escaped = escaped.replace(/%%LATEXINLINECODE(\d+)%%/g, (_m, i) => inlines[Number(i)] || "");
  escaped = escaped.replace(/%%LATEXCODEBLOCK(\d+)%%/g, (_m, i) => blocks[Number(i)] || "");
  return escaped;
}

/**
 * Safely renders plain text with inline ($...$) and display ($$...$$) LaTeX
 * into HTML using KaTeX, plus fenced/inline code blocks.
 */
export function renderTextWithLatex(input: unknown): string {
  const text = String(input ?? "");
  if (!text.includes("$")) {
    return renderPlainWithCode(text);
  }

  // Extract code blocks & inline code first so $ inside code is not treated as LaTeX
  const blocks: string[] = [];
  let prepped = text.replace(/```([a-zA-Z0-9_-]*)\r?\n?([\s\S]*?)```/g, (_m, _lang, code) => {
    const token = `%%LATEXCODEBLOCK${blocks.length}%%`;
    blocks.push(
      `<pre style="margin:6px 0;padding:8px 10px;border-radius:6px;background:#0f172a;color:#f8fafc;font-family:monospace;font-size:11px;overflow-x:auto;white-space:pre-wrap;"><code>${escapeHtmlBasic(String(code).trim())}</code></pre>`
    );
    return token;
  });
  const inlines: string[] = [];
  prepped = prepped.replace(/`([^`\n]+)`/g, (_m, inner) => {
    const token = `%%LATEXINLINECODE${inlines.length}%%`;
    inlines.push(
      `<code style="padding:1px 4px;border-radius:4px;background:#f1f5f9;color:#4f46e5;font-family:monospace;font-size:0.9em;">${escapeHtmlBasic(inner)}</code>`
    );
    return token;
  });

  // Match $$...$$ (display) or $...$ (inline)
  const tokenRegex = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
  let result = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(prepped)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtmlBasic(prepped.slice(lastIndex, match.index)).replace(/\r?\n/g, "<br/>");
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

  if (lastIndex < prepped.length) {
    result += escapeHtmlBasic(prepped.slice(lastIndex)).replace(/\r?\n/g, "<br/>");
  }

  result = result.replace(/%%LATEXINLINECODE(\d+)%%/g, (_m, i) => inlines[Number(i)] || "");
  result = result.replace(/%%LATEXCODEBLOCK(\d+)%%/g, (_m, i) => blocks[Number(i)] || "");
  return result;
}

