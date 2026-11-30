/**
 * Helper to parse lesson content (which can be either a JSON string from the CMS studio
 * or raw legacy markdown / HTML string) and render formatted HTML safely.
 */

export interface ParsedLessonPayload {
  type: "READING" | "QUIZ" | "ASSIGNMENT";
  contentMarkdown?: string;
  contentHtml: string;
  codeLanguage?: string;
  codeSnippet?: string;
  quiz?: {
    passingScorePercent: number;
    questions: Array<{
      id: string;
      question: string;
      options: string[];
      correctOptionIndex: number;
      explanation?: string;
    }>;
  };
  assignment?: {
    instructions: string;
    allowedTypes: ("URL" | "GITHUB" | "FILE" | "TEXT")[];
    maxPoints?: number;
  };
  attachments?: Array<{
    id: string;
    name: string;
    url: string;
    size?: string;
  }>;
}

/**
 * Converts markdown formatting to clean, styled HTML:
 * - **bold** or __bold__
 * - *italic* or _italic_
 * - ### Heading 3, ## Heading 2, # Heading 1
 * - `inline code`
 * - [link](url)
 * - Bullet lists (- item)
 */
export function renderMarkdownToHtml(input: string): string {
  if (!input) return "";

  // If input is already full rich HTML (contains tags and no unparsed markdown tokens), return as is
  const hasHtml = /<(p|div|h[1-6]|ul|ol|li|strong|b|em|i|blockquote)[^>]*>/i.test(input);
  const hasMarkdown = /(\*\*|__|\*|_|###|##|#|`|^\s*-\s+)/m.test(input);

  if (hasHtml && !hasMarkdown) {
    return input;
  }

  let text = input;

  // 0a. Fenced Code Blocks (```lang ... ```) — use underscore-free placeholders
  const codeBlocks: string[] = [];
  text = text.replace(/```([a-zA-Z0-9_-]*)\r?\n([\s\S]*?)```/g, (_m, _lang, code) => {
    const escaped = String(code)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .trimEnd();
    const token = `%%CODEBLOCK${codeBlocks.length}%%`;
    codeBlocks.push(
      `<pre class="my-3 p-3.5 rounded-xl bg-zinc-900 text-zinc-100 font-mono text-xs overflow-x-auto leading-relaxed"><code>${escaped}</code></pre>`
    );
    return `\n\n${token}\n\n`;
  });

  // 0b. Inline Code (`code`) — extract BEFORE bold/italic so underscores inside snake_case never become <em>
  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, inner) => {
    const escaped = String(inner)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    const token = `%%INLINECODE${inlineCodes.length}%%`;
    inlineCodes.push(
      `<code class="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-indigo-600 dark:text-indigo-400 font-mono text-xs">${escaped}</code>`
    );
    return token;
  });

  // 1. Headings
  text = text.replace(/^### (.*$)/gim, '<h3 class="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-5 mb-2">$1</h3>');
  text = text.replace(/^## (.*$)/gim, '<h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-100 mt-6 mb-2.5 border-b border-zinc-200 dark:border-zinc-800 pb-1">$1</h2>');
  text = text.replace(/^# (.*$)/gim, '<h1 class="text-xl font-extrabold text-zinc-900 dark:text-zinc-100 mt-6 mb-3">$1</h1>');

  // 2. Bold (**text** or __text__)
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-zinc-900 dark:text-zinc-100">$1</strong>');
  text = text.replace(/(^|[\s(])__([^_\n]+?)__([\s.,;:)!?]|$)/g, '$1<strong class="font-bold text-zinc-900 dark:text-zinc-100">$2</strong>$3');

  // 3. Italic (*text* or _text_ — word-boundary only so snake_case never turns into <em>)
  text = text.replace(/(^|[^*])\*([^*\n]+?)\*([^*]|$)/g, '$1<em class="italic text-zinc-800 dark:text-zinc-200">$2</em>$3');
  text = text.replace(/(^|[\s(])_([^_\n]+?)_([\s.,;:)!?]|$)/g, '$1<em class="italic text-zinc-800 dark:text-zinc-200">$2</em>$3');

  // 4. Markdown Links [title](url)
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer" class="text-indigo-600 dark:text-indigo-400 underline font-medium hover:text-indigo-700">$1</a>');

  // 6. Markdown Pipe Tables (| col1 | col2 |) — line-by-line parser
  const tableBlocks: string[] = [];
  {
    const rawLines = text.split(/\r?\n/);
    const outLines: string[] = [];
    let i = 0;
    const isPipeRow = (ln: string) => {
      const t = ln.trim();
      return t.startsWith("|") && t.indexOf("|", 1) > 0;
    };
    const isSepRow = (ln: string) => /^[\s|:-]+$/.test(ln.trim()) && ln.includes("-");
    const parseCells = (row: string) =>
      row
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());

    while (i < rawLines.length) {
      if (isPipeRow(rawLines[i]) && i + 1 < rawLines.length && isSepRow(rawLines[i + 1])) {
        const headers = parseCells(rawLines[i]);
        i += 2; // skip header + separator
        const bodyRows: string[][] = [];
        while (i < rawLines.length && isPipeRow(rawLines[i])) {
          bodyRows.push(parseCells(rawLines[i]));
          i++;
        }
        const thead = `<thead class="bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200"><tr>${headers
          .map(
            (h) =>
              `<th class="px-3.5 py-2.5 text-left font-bold border-b border-zinc-200 dark:border-zinc-700">${h}</th>`
          )
          .join("")}</tr></thead>`;
        const tbody = `<tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">${bodyRows
          .map(
            (cells) =>
              `<tr class="odd:bg-white even:bg-zinc-50/60 dark:odd:bg-zinc-900 dark:even:bg-zinc-900/50">${cells
                .map(
                  (c) =>
                    `<td class="px-3.5 py-2.5 text-zinc-700 dark:text-zinc-300 align-top">${c}</td>`
                )
                .join("")}</tr>`
          )
          .join("")}</tbody>`;
        const token = `%%TABLEBLOCK${tableBlocks.length}%%`;
        tableBlocks.push(
          `<div class="my-4 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800"><table class="w-full text-left text-xs sm:text-sm border-collapse">${thead}${tbody}</table></div>`
        );
        outLines.push("", token, "");
      } else {
        outLines.push(rawLines[i]);
        i++;
      }
    }
    text = outLines.join("\n");
  }

  // 7. Bullet Lists & Numbered Lists
  text = text.replace(/^\s*-\s+(.*$)/gim, '<li class="ml-4 list-disc text-zinc-700 dark:text-zinc-300 my-0.5">$1</li>');
  text = text.replace(/^\s*\d+\.\s+(.*$)/gim, '<li class="ml-5 list-decimal text-zinc-700 dark:text-zinc-300 my-0.5">$1</li>');

  // 8. Paragraph & Line Breaks (always format paragraphs when markdown was converted)
  const paragraphs = text.split(/\n\n+/);
  text = paragraphs
    .map((p) => {
      const trimmed = p.trim();
      if (!trimmed) return "";
      if (
        trimmed.startsWith("<h1") ||
        trimmed.startsWith("<h2") ||
        trimmed.startsWith("<h3") ||
        trimmed.startsWith("<li") ||
        trimmed.startsWith("<div") ||
        trimmed.startsWith("<table") ||
        trimmed.startsWith("%%CODEBLOCK") ||
        trimmed.startsWith("%%TABLEBLOCK")
      ) {
        return trimmed.startsWith("<div") ||
          trimmed.startsWith("<table") ||
          trimmed.startsWith("%%CODEBLOCK") ||
          trimmed.startsWith("%%TABLEBLOCK")
          ? trimmed
          : trimmed.replace(/\n/g, "<br />");
      }
      return `<p class="mb-3 leading-relaxed">${trimmed.replace(/\n/g, "<br />")}</p>`;
    })
    .filter(Boolean)
    .join("");

  // Restore inline code, tables & fenced code blocks
  text = text.replace(/%%INLINECODE(\d+)%%/g, (_m, idx) => inlineCodes[Number(idx)] || "");
  text = text.replace(/%%TABLEBLOCK(\d+)%%/g, (_m, idx) => tableBlocks[Number(idx)] || "");
  text = text.replace(/%%CODEBLOCK(\d+)%%/g, (_m, idx) => codeBlocks[Number(idx)] || "");

  return sanitizeHtml(text);
}

const ALLOWED_TAGS = new Set([
  "P", "BR", "STRONG", "B", "EM", "I", "U", "S",
  "H1", "H2", "H3", "H4", "H5", "H6",
  "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "A", "SPAN", "DIV", "HR",
  "TABLE", "THEAD", "TBODY", "TR", "TH", "TD",
]);

/**
 * Sanitizes rendered HTML using a strict tag and attribute allowlist (prevents XSS).
 */
export function sanitizeHtml(html: string): string {
  if (!html) return "";
  if (typeof window === "undefined" || typeof DOMParser === "undefined") {
    return html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "");
  }

  const doc = new DOMParser().parseFromString(html, "text/html");
  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as Element;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          if (el.tagName === "SCRIPT" || el.tagName === "STYLE" || el.tagName === "IFRAME") {
            el.remove();
          } else {
            const textNode = doc.createTextNode(el.textContent || "");
            el.replaceWith(textNode);
          }
          continue;
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name.startsWith("on")) {
            el.removeAttribute(attr.name);
            continue;
          }
          if (el.tagName === "A" && name === "href") {
            const href = attr.value.trim().toLowerCase();
            if (!(href.startsWith("http://") || href.startsWith("https://") || href.startsWith("/"))) {
              el.removeAttribute(attr.name);
            }
          } else if (!["class", "target", "rel"].includes(name)) {
            el.removeAttribute(attr.name);
          }
        }
        if (el.tagName === "A") {
          el.setAttribute("rel", "noopener noreferrer");
          el.setAttribute("target", "_blank");
        }
        cleanNode(el);
      }
    }
  };
  cleanNode(doc.body);
  return doc.body.innerHTML;
}

export function parseLessonContent(raw: string | null | undefined): ParsedLessonPayload {
  if (!raw || typeof raw !== "string") {
    return {
      type: "READING",
      contentMarkdown: "",
      contentHtml: "",
    };
  }

  const trimmed = raw.trim();

  // 1. If it's a JSON string from CMS
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      const rawText = parsed.contentHtml || parsed.contentMarkdown || "";
      const finalHtml = parsed.contentHtml || renderMarkdownToHtml(parsed.contentMarkdown || "");

      return {
        type: parsed.type || "READING",
        contentMarkdown: parsed.contentMarkdown || rawText,
        contentHtml: finalHtml,
        codeLanguage: parsed.codeLanguage || "typescript",
        codeSnippet: parsed.codeSnippet || "",
        quiz: parsed.quiz,
        assignment: parsed.assignment,
        attachments: parsed.attachments || [],
      };
    } catch {
      // JSON parse error, treat as raw text below
    }
  }

  // 2. Raw markdown or HTML string
  return {
    type: "READING",
    contentMarkdown: raw,
    contentHtml: renderMarkdownToHtml(raw),
  };
}

/**
 * Utility to strip out technical/verbose prefixes from lesson titles
 * e.g. "1.1 Concept Lecture: What is an AI Agent?" -> "What is an AI Agent?"
 *      "1.2 Knowledge Check: MCQ Quiz (3 Questions)" -> "MCQ Quiz (3 Questions)"
 *      "1.3 Hands-on Practical: Build a ReAct agent" -> "Build a ReAct agent"
 */
export function cleanLessonTitle(rawTitle: string): string {
  if (!rawTitle) return "";
  let title = rawTitle.trim();
  // Strip numbers like "1.1 ", "1. ", "W1.1 ", "Week 1: "
  title = title.replace(/^(?:Week\s*\d+|Weekend\s*\d+|[wW]?\d+(\.\d+)*)\s*[:.-]?\s*/i, "");
  // Strip verbose category prefixes
  title = title.replace(
    /^(?:Concept Lecture|Lecture Videos?|Lecture|Knowledge Check|Quiz MCQ|Questions? & Quizzes|Question|Hands-on Practical|Hands-on Assignments?|Hands-on|Practical Project|Assignment|Live Class|Live Session|Live Architectural Workshop|Milestone Deliverable|Graded Quiz)\s*[:–-]\s*/i,
    ""
  );
  // Also strip any remaining leading numbering like "1.1 " if it occurred after category
  title = title.replace(/^[wW]?\d+(\.\d+)*\s*[:.-]?\s*/, "");
  return title.trim() || rawTitle;
}
