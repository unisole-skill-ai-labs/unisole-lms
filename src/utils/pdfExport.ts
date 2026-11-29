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
      margin: 16mm 14mm 18mm 14mm;
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-size: 8.5pt;
        color: #64748b;
      }
    }
    * {
      box-sizing: border-box;
    }
    body {
      font-family: "Noto Sans Devanagari", "Nirmala UI", "Mangal", "Noto Sans", "Inter", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.5;
      font-size: 11pt;
    }
    .pdf-header {
      border-bottom: 2px solid #0ea5e9;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .pdf-brand-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 10px;
      padding: 8px 12px;
      background: #0b1120;
      border-radius: 8px;
      color: #ffffff;
    }
    .pdf-brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .pdf-brand-logo {
      height: 36px;
      width: auto;
      object-fit: contain;
      border-radius: 4px;
    }
    .pdf-brand-name {
      font-size: 13pt;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: #ffffff;
      line-height: 1.1;
    }
    .pdf-brand-sub {
      font-size: 7pt;
      letter-spacing: 0.18em;
      color: #93c5fd;
      text-transform: uppercase;
    }
    .pdf-brand-tag {
      font-size: 8.5pt;
      font-weight: 600;
      color: #cbd5e1;
      text-transform: uppercase;
      letter-spacing: 0.06em;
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
      ${renderBrandBanner("Practice Quiz")}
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

export interface ShortNotesPdfPayload {
  courseTitle: string;
  weekTitle?: string;
  lessonTitle: string;
  notes: {
    title: string;
    overview: string;
    key_concepts: Array<{ term: string; explanation: string }>;
    key_definitions: Array<{ term: string; definition: string }>;
    takeaways: string[];
    common_mistakes: string[];
    quick_check: Array<{ question: string; answer: string }>;
  };
}

registerPdfTemplate<ShortNotesPdfPayload>("short_notes", (payload) => {
  const filename = sanitizePdfFilename(payload.courseTitle, payload.lessonTitle, "short-notes");
  const n = payload.notes;
  const dateStr = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner("Short Notes")}
      <div class="pdf-course">${escapeHtml(payload.courseTitle)}${payload.weekTitle ? ` &middot; ${escapeHtml(payload.weekTitle)}` : ""}</div>
      <div class="pdf-title">${escapeHtml(n.title || payload.lessonTitle)}</div>
      <div class="pdf-meta">Short Notes &middot; ${escapeHtml(dateStr)}</div>
    </div>
    <div class="question-card">
      <div class="question-title">Overview</div>
      <div>${escapeHtml(n.overview)}</div>
    </div>
    <div class="question-card">
      <div class="question-title">Key Concepts</div>
      ${n.key_concepts
        .map(
          (c) => `<p><strong>${escapeHtml(c.term)}:</strong> ${escapeHtml(c.explanation)}</p>`
        )
        .join("")}
    </div>
    <div class="question-card">
      <div class="question-title">Key Definitions</div>
      ${n.key_definitions
        .map(
          (d) => `<p><strong>${escapeHtml(d.term)}:</strong> ${escapeHtml(d.definition)}</p>`
        )
        .join("")}
    </div>
    <div class="question-card">
      <div class="question-title">Key Takeaways</div>
      <ul>${n.takeaways.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul>
    </div>
    <div class="question-card">
      <div class="question-title">Common Mistakes</div>
      <ul>${n.common_mistakes.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>
    </div>
    <div class="question-card">
      <div class="question-title">Quick Self-Check</div>
      ${n.quick_check
        .map(
          (q, idx) =>
            `<p><strong>${idx + 1}. ${escapeHtml(q.question)}</strong><br/><em>Answer:</em> ${escapeHtml(q.answer)}</p>`
        )
        .join("")}
    </div>
    <div class="pdf-footer">Generated by Unisole LMS &middot; ${escapeHtml(filename)}</div>
  `;

  return { title: filename.replace(/\.pdf$/i, ""), bodyHtml };
});

export interface AssignmentPdfPayload {
  courseTitle: string;
  weekTitle?: string;
  lessonTitle: string;
  assignment: {
    title: string;
    brief: string;
    questions?: Array<{
      id?: string;
      question: string;
      marks?: number;
      hint?: string;
    }>;
    learning_objectives: string[];
    deliverables: string[];
    steps: string[];
    constraints: string[];
    estimated_time_minutes: number;
    rubric: Array<{
      criterion: string;
      weight: number;
      levels: Array<{ score: number; description: string }>;
    }>;
    resources_hint: string[];
    submission_format: string;
  };
}

function renderBrandBanner(docTypeLabel: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const logoUrl = `${origin}/unisole-brand-logo.png`;
  return `
    <div class="pdf-brand-row">
      <div class="pdf-brand-left">
        <img src="${escapeHtml(logoUrl)}" alt="Unisole" class="pdf-brand-logo" onerror="this.style.display='none'" />
        <div>
          <div class="pdf-brand-name">Unisole</div>
          <div class="pdf-brand-sub">FLOWERS OF THE SKY</div>
        </div>
      </div>
      <div class="pdf-brand-tag">${escapeHtml(docTypeLabel)}</div>
    </div>
  `;
}

registerPdfTemplate<AssignmentPdfPayload>("assignment", (payload) => {
  const filename = sanitizePdfFilename(payload.courseTitle, payload.lessonTitle, "assignment");
  const a = payload.assignment;
  const dateStr = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });
  const questions = Array.isArray(a.questions) ? a.questions : [];
  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);

  const questionsHtml =
    questions.length > 0
      ? `<div class="question-card" style="border-color:#0ea5e9; background:#f8fafc;">
          <div class="question-title" style="font-size:11.5pt; color:#0f172a;">
            Assignment Questions${totalMarks > 0 ? ` <span class="difficulty-badge">Total ${totalMarks} Marks</span>` : ""}
          </div>
          ${questions
            .map(
              (q, idx) => `
              <div style="margin-top:10px; padding:10px 12px; background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; page-break-inside:avoid;">
                <div style="font-weight:700; color:#0f172a;">
                  Q${idx + 1}. ${escapeHtml(q.question)}
                  ${q.marks ? `<span class="difficulty-badge">${escapeHtml(q.marks)} Marks</span>` : ""}
                </div>
                ${q.hint ? `<div style="margin-top:4px; font-size:9pt; color:#475569;"><em>Hint: ${escapeHtml(q.hint)}</em></div>` : ""}
              </div>`
            )
            .join("")}
        </div>`
      : "";

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner("Official Assignment Sheet")}
      <div class="pdf-course">${escapeHtml(payload.courseTitle)}${payload.weekTitle ? ` &middot; ${escapeHtml(payload.weekTitle)}` : ""}</div>
      <div class="pdf-title">${escapeHtml(a.title || payload.lessonTitle)}</div>
      <div class="pdf-meta">Est. ${escapeHtml(a.estimated_time_minutes)} mins &middot; ${escapeHtml(dateStr)}</div>
    </div>
    <div class="question-card">
      <div class="question-title">Brief</div>
      <div>${escapeHtml(a.brief)}</div>
      <p style="margin-top:8px;"><strong>Submission Format:</strong> ${escapeHtml(a.submission_format)}</p>
    </div>
    ${questionsHtml}
    <div class="question-card">
      <div class="question-title">Learning Objectives</div>
      <ul>${a.learning_objectives.map((o) => `<li>${escapeHtml(o)}</li>`).join("")}</ul>
    </div>
    <div class="question-card">
      <div class="question-title">Deliverables</div>
      <ul>${a.deliverables.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ul>
    </div>
    <div class="question-card">
      <div class="question-title">Steps &amp; Constraints</div>
      <ol>${a.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
      <p><strong>Constraints:</strong></p>
      <ul>${a.constraints.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>
    </div>
    <div class="question-card">
      <div class="question-title">Grading Rubric (Total 100%)</div>
      <table style="width:100%; border-collapse:collapse; font-size:9.5pt;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="text-align:left; padding:6px; border:1px solid #cbd5e1;">Criterion</th>
            <th style="text-align:left; padding:6px; border:1px solid #cbd5e1;">Weight</th>
            <th style="text-align:left; padding:6px; border:1px solid #cbd5e1;">Performance Levels</th>
          </tr>
        </thead>
        <tbody>
          ${a.rubric
            .map(
              (r) => `<tr>
                <td style="padding:6px; border:1px solid #cbd5e1; font-weight:600;">${escapeHtml(r.criterion)}</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${escapeHtml(r.weight)}%</td>
                <td style="padding:6px; border:1px solid #cbd5e1;">${r.levels
                  .map((l) => `${escapeHtml(l.score)} pts: ${escapeHtml(l.description)}`)
                  .join("<br/>")}</td>
              </tr>`
            )
            .join("")}
        </tbody>
      </table>
    </div>
    <div class="pdf-footer">Generated by Unisole LMS &middot; ${escapeHtml(filename)}</div>
  `;

  return { title: filename.replace(/\.pdf$/i, ""), bodyHtml };
});

export interface StudyBoardPdfPayload {
  courseTitle: string;
  weekTitle?: string;
  lessonTitle: string;
  board: {
    hook: string;
    prerequisites: string[];
    big_idea: string;
    sections: Array<{
      heading: string;
      bullets: string[];
      visual?: any;
    }>;
    analogy: string;
    worked_example: { problem: string; steps: string[]; answer: string };
    misconceptions: Array<{ myth: string; truth: string }>;
    remember: string[];
  };
}

registerPdfTemplate<StudyBoardPdfPayload>("study_board", (payload) => {
  const filename = sanitizePdfFilename(payload.courseTitle, payload.lessonTitle, "study-board");
  const b = payload.board;
  const dateStr = new Date().toLocaleDateString("en-IN", { year: "numeric", month: "short", day: "numeric" });

  const renderVisualHtml = (v: any): string => {
    if (!v) return "";
    if (v.type === "table" && Array.isArray(v.columns) && Array.isArray(v.rows)) {
      return `<table style="width:100%; border-collapse:collapse; margin-top:8px; font-size:9pt;">
        <thead><tr style="background:#f1f5f9;">${v.columns
          .map((c: string) => `<th style="padding:5px; border:1px solid #cbd5e1; text-align:left;">${escapeHtml(c)}</th>`)
          .join("")}</tr></thead>
        <tbody>${v.rows
          .map(
            (r: string[]) =>
              `<tr>${r
                .map((cell: string) => `<td style="padding:5px; border:1px solid #cbd5e1;">${escapeHtml(cell)}</td>`)
                .join("")}</tr>`
          )
          .join("")}</tbody>
      </table>`;
    }
    if (v.type === "flow" && Array.isArray(v.nodes)) {
      return `<div style="margin-top:8px; padding:6px 8px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; font-size:9pt;">
        <strong>Flow:</strong> ${v.nodes.map((n: string) => escapeHtml(n)).join(" &rarr; ")}
      </div>`;
    }
    if (v.type === "timeline" && Array.isArray(v.items)) {
      return `<ul style="margin-top:8px; font-size:9pt;">${v.items
        .map((it: any) => `<li><strong>${escapeHtml(it.label)}:</strong> ${escapeHtml(it.detail)}</li>`)
        .join("")}</ul>`;
    }
    return "";
  };

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner("SmartBoard Study Notes")}
      <div class="pdf-course">${escapeHtml(payload.courseTitle)}${payload.weekTitle ? ` &middot; ${escapeHtml(payload.weekTitle)}` : ""}</div>
      <div class="pdf-title">${escapeHtml(payload.lessonTitle)} &mdash; Study Board</div>
      <div class="pdf-meta">Visual Study Board &middot; ${escapeHtml(dateStr)}</div>
    </div>
    <div class="question-card">
      <div class="question-title">Why It Matters</div>
      <div>${escapeHtml(b.hook)}</div>
      <p style="margin-top:6px;"><strong>Big Idea:</strong> ${escapeHtml(b.big_idea)}</p>
      <p style="margin-top:6px;"><strong>Prerequisites:</strong> ${b.prerequisites.map((p) => escapeHtml(p)).join(" &middot; ")}</p>
    </div>
    ${b.sections
      .map(
        (sec) => `<div class="question-card">
          <div class="question-title">${escapeHtml(sec.heading)}</div>
          <ul>${sec.bullets.map((bl) => `<li>${escapeHtml(bl)}</li>`).join("")}</ul>
          ${renderVisualHtml(sec.visual)}
        </div>`
      )
      .join("")}
    <div class="question-card">
      <div class="question-title">Analogy &amp; Worked Example</div>
      <p><strong>Analogy:</strong> ${escapeHtml(b.analogy)}</p>
      <p><strong>Problem:</strong> ${escapeHtml(b.worked_example.problem)}</p>
      <ol>${b.worked_example.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ol>
      <p><strong>Answer:</strong> ${escapeHtml(b.worked_example.answer)}</p>
    </div>
    <div class="question-card">
      <div class="question-title">Common Misconceptions &amp; Key Points</div>
      ${b.misconceptions
        .map((m) => `<p><strong>Myth:</strong> ${escapeHtml(m.myth)}<br/><strong>Truth:</strong> ${escapeHtml(m.truth)}</p>`)
        .join("")}
      <ul>${b.remember.map((r) => `<li>${escapeHtml(r)}</li>`).join("")}</ul>
    </div>
    <div class="pdf-footer">Generated by Unisole LMS &middot; ${escapeHtml(filename)}</div>
  `;

  return { title: filename.replace(/\.pdf$/i, ""), bodyHtml };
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
