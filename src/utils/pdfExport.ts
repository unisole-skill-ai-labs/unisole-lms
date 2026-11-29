export interface PdfQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation?: string;
  difficulty?: string;
}

export interface QuizPdfPayload {
  courseTitle: string;
  lessonTitle: string;
  passingScorePercent?: number;
  variant: "questions_only" | "with_answers";
  questions: PdfQuizQuestion[];
}

export type PdfTemplateRenderer<T = any> = (payload: T) => {
  title: string;
  bodyHtml: string;
};

const templateRegistry = new Map<string, PdfTemplateRenderer>();

export function escapeHtml(input: unknown): string {
  const str = String(input ?? "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function sanitizePdfFilename(
  courseTitle: string,
  lessonTitle: string,
  docType: string
): string {
  const slugify = (val: string) =>
    val
      .normalize("NFKD")
      .replace(/[^\p{L}\p{N}\s-]/gu, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 48) || "document";

  return `${slugify(courseTitle)}-${slugify(lessonTitle)}-${slugify(docType)}.pdf`;
}

export function registerPdfTemplate<T>(
  templateName: string,
  renderer: PdfTemplateRenderer<T>
): void {
  templateRegistry.set(templateName, renderer);
}

export function renderPdfDocument<T>(
  templateName: string,
  payload: T
): { title: string; fullHtml: string } {
  const renderer = templateRegistry.get(templateName);
  if (!renderer) {
    throw new Error(`PDF template "${templateName}" is not registered.`);
  }
  const { title, bodyHtml } = renderer(payload);
  const safeTitle = escapeHtml(title);

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 16mm 14mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: "Noto Sans Devanagari", "Noto Sans", "Inter", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.5;
      font-size: 11pt;
    }
    .pdf-header {
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .pdf-course {
      font-size: 9.5pt;
      color: #475569;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      font-weight: 600;
    }
    .pdf-title {
      font-size: 16pt;
      font-weight: 700;
      margin: 4px 0 4px;
      color: #0f172a;
    }
    .pdf-meta {
      font-size: 9.5pt;
      color: #64748b;
    }
    .question-card {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 12px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .question-title {
      font-weight: 600;
      margin-bottom: 8px;
      color: #0f172a;
    }
    .difficulty-badge {
      display: inline-block;
      font-size: 8pt;
      font-weight: 600;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 4px;
      background: #f1f5f9;
      color: #475569;
      margin-left: 6px;
    }
    .options-list {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .option-item {
      padding: 4px 8px;
      margin-bottom: 4px;
      border-radius: 4px;
      border: 1px solid #f1f5f9;
    }
    .option-correct {
      background: #ecfdf5;
      border-color: #6ee7b7;
      font-weight: 600;
      color: #065f46;
    }
    .explanation-box {
      margin-top: 8px;
      padding: 8px 10px;
      background: #f8fafc;
      border-left: 3px solid #0ea5e9;
      font-size: 9.5pt;
      color: #334155;
    }
    .pdf-footer {
      margin-top: 18px;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      font-size: 8.5pt;
      color: #94a3b8;
      text-align: center;
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;

  return { title, fullHtml };
}

registerPdfTemplate<QuizPdfPayload>("quiz", (payload) => {
  const letters = ["A", "B", "C", "D"];
  const withAnswers = payload.variant === "with_answers";
  const filename = sanitizePdfFilename(
    payload.courseTitle,
    payload.lessonTitle,
    withAnswers ? "quiz-with-answers" : "quiz"
  );

  const cardsHtml = payload.questions
    .map((q, idx) => {
      const optionsHtml = q.options
        .map((opt, optIdx) => {
          const isCorrect = withAnswers && optIdx === q.correctOptionIndex;
          return `<li class="option-item${isCorrect ? " option-correct" : ""}">
            <strong>${letters[optIdx] || String(optIdx + 1)}.</strong> ${escapeHtml(opt)}${
            isCorrect ? " &#10003;" : ""
          }
          </li>`;
        })
        .join("\n");

      const explanationHtml =
        withAnswers && q.explanation
          ? `<div class="explanation-box"><strong>Explanation:</strong> ${escapeHtml(
              q.explanation
            )}</div>`
          : "";

      const difficultyHtml = q.difficulty
        ? `<span class="difficulty-badge">${escapeHtml(q.difficulty)}</span>`
        : "";

      return `<div class="question-card">
        <div class="question-title">${idx + 1}. ${escapeHtml(q.question)}${difficultyHtml}</div>
        <ul class="options-list">${optionsHtml}</ul>
        ${explanationHtml}
      </div>`;
    })
    .join("\n");

  const bodyHtml = `
    <div class="pdf-header">
      <div class="pdf-course">${escapeHtml(payload.courseTitle || "Unisole LMS")}</div>
      <div class="pdf-title">${escapeHtml(payload.lessonTitle || "Practice Quiz")}</div>
      <div class="pdf-meta">
        ${payload.questions.length} Questions &middot; ${
          withAnswers ? "Answer Key & Explanations Included" : "Questions Only"
        }${
          payload.passingScorePercent
            ? ` &middot; Passing Score: ${escapeHtml(payload.passingScorePercent)}%`
            : ""
        }
      </div>
    </div>
    ${cardsHtml}
    <div class="pdf-footer">Generated by Unisole LMS &middot; ${escapeHtml(filename)}</div>
  `;

  return {
    title: filename.replace(/\.pdf$/i, ""),
    bodyHtml,
  };
});

export function exportPdfFromTemplate<T>(templateName: string, payload: T): string {
  const { title, fullHtml } = renderPdfDocument(templateName, payload);

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const prevTitle = document.title;
  document.title = title;

  const cleanup = () => {
    document.title = prevTitle;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    throw new Error("Unable to initialize print frame.");
  }

  doc.open();
  doc.write(fullHtml);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(cleanup, 1000);
    }
  }, 150);

  return `${title}.pdf`;
}
