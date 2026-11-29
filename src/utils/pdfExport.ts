import { renderTextWithLatex } from "./latexHtml";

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
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
  <style>
    @page {
      size: A4 portrait;
      margin: 16mm 16mm 18mm 16mm;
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
      font-family: "Inter", "Noto Sans Devanagari", "Noto Sans", system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      line-height: 1.55;
      font-size: 10.5pt;
    }
    .pdf-header {
      margin-bottom: 18px;
    }
    .pdf-brand-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 12px;
      margin-bottom: 14px;
      border-bottom: 2px solid #2563eb;
      background: #ffffff;
      color: #0f172a;
    }
    .pdf-brand-left {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .pdf-brand-mark {
      width: 34px;
      height: 34px;
      flex-shrink: 0;
    }
    .pdf-brand-name {
      font-size: 13pt;
      font-weight: 800;
      letter-spacing: -0.01em;
      color: #0f172a;
      line-height: 1.15;
    }
    .pdf-brand-sub {
      font-size: 8.5pt;
      color: #64748b;
      font-weight: 500;
    }
    .pdf-brand-date {
      font-size: 9pt;
      color: #64748b;
      font-weight: 500;
    }
    .pdf-doc-title {
      font-size: 16pt;
      font-weight: 800;
      margin: 0 0 4px;
      color: #0f172a;
    }
    .pdf-meta {
      font-size: 9.5pt;
      color: #475569;
      margin-bottom: 16px;
    }
    .paper-q {
      margin-bottom: 14px;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .paper-q-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 14px;
    }
    .paper-q-text {
      font-size: 10.5pt;
      color: #0f172a;
    }
    .paper-q-num {
      font-weight: 700;
      margin-right: 6px;
    }
    .paper-q-marks {
      font-weight: 700;
      font-size: 10pt;
      color: #0f172a;
      white-space: nowrap;
    }
    .paper-q-hint {
      margin: 4px 0 0 22px;
      font-size: 9pt;
      color: #64748b;
      font-style: italic;
    }
    .paper-options-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 4px 20px;
      margin: 6px 0 0 22px;
      font-size: 10pt;
    }
    .paper-opt {
      padding: 2px 4px;
      border-radius: 4px;
    }
    .paper-opt-correct {
      background: #ecfdf5;
      color: #065f46;
      font-weight: 600;
    }
    .marking-heading {
      font-size: 11.5pt;
      font-weight: 700;
      color: #1d4ed8;
      margin: 22px 0 8px;
    }
    .marking-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9.5pt;
      border-left: 3px solid #2563eb;
    }
    .marking-table th {
      text-align: left;
      padding: 7px 10px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      border-bottom: 1px solid #cbd5e1;
      color: #0f172a;
      font-weight: 700;
    }
    .marking-table td {
      padding: 7px 10px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: top;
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
      font-weight: 700;
      margin-bottom: 6px;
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
    .explanation-box {
      margin-top: 6px;
      margin-left: 22px;
      padding: 6px 10px;
      background: #f8fafc;
      border-left: 3px solid #2563eb;
      font-size: 9.2pt;
      color: #334155;
    }
    .pdf-footer {
      margin-top: 22px;
      padding-top: 10px;
      border-top: 1px solid #e2e8f0;
      font-size: 8.5pt;
      color: #64748b;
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
          return `<div class="paper-opt${isCorrect ? " paper-opt-correct" : ""}">
            <strong>(${letters[optIdx] || String(optIdx + 1)})</strong> ${renderTextWithLatex(opt)}${
            isCorrect ? " &#10003;" : ""
          }
          </div>`;
        })
        .join("\n");

      const explanationHtml =
        withAnswers && q.explanation
          ? `<div class="explanation-box"><strong>Explanation:</strong> ${renderTextWithLatex(
              q.explanation
            )}</div>`
          : "";

      return `<div class="paper-q">
        <div class="paper-q-row">
          <div class="paper-q-text"><span class="paper-q-num">${idx + 1}.</span>${renderTextWithLatex(q.question)}</div>
          <div class="paper-q-marks">[1]</div>
        </div>
        <div class="paper-options-grid">${optionsHtml}</div>
        ${explanationHtml}
      </div>`;
    })
    .join("\n");

  const markingSchemeHtml = withAnswers
    ? `<div class="marking-heading">Marking scheme</div>
       <table class="marking-table">
         <thead>
           <tr>
             <th style="width:48px;">Q</th>
             <th>Answer</th>
             <th style="width:72px;">Marks</th>
           </tr>
         </thead>
         <tbody>
           ${payload.questions
             .map(
               (q, idx) => `<tr>
                 <td>${idx + 1}</td>
                 <td>(${letters[q.correctOptionIndex] || "A"}) ${renderTextWithLatex(
                   q.options[q.correctOptionIndex] || ""
                 )}</td>
                 <td>1</td>
               </tr>`
             )
             .join("")}
         </tbody>
       </table>`
    : "";

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner(payload.courseTitle || "Unisole LMS", payload.lessonTitle || "Practice Quiz")}
      <h1 class="pdf-doc-title">${escapeHtml(payload.lessonTitle || "Practice Quiz")}</h1>
      <div class="pdf-meta">
        ${escapeHtml(payload.courseTitle || "Unisole LMS")} &middot; ${payload.questions.length} questions &middot; ${payload.questions.length} marks${
          payload.passingScorePercent
            ? ` &middot; Passing: ${escapeHtml(payload.passingScorePercent)}%`
            : ""
        }
      </div>
    </div>
    ${cardsHtml}
    ${markingSchemeHtml}
    <div class="pdf-footer">Generated from the Unisole LMS portal</div>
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
  const subHeader = [payload.courseTitle, payload.weekTitle, payload.lessonTitle]
    .filter(Boolean)
    .join(" \u00B7 ");

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner(subHeader || "Revision Sheet")}
      <div class="pdf-title">${renderTextWithLatex(n.title || payload.lessonTitle)}</div>
      <div class="pdf-meta">Short Notes (2-Page Revision Sheet) &middot; ${escapeHtml(dateStr)}</div>
    </div>

    ${
      n.overview
        ? `<div class="pdf-section-box">
             <div class="pdf-section-title">1. Overview</div>
             <div>${renderTextWithLatex(n.overview)}</div>
           </div>`
        : ""
    }

    ${
      n.key_concepts.length > 0
        ? `<div class="pdf-section-box">
             <div class="pdf-section-title">2. Key Concepts</div>
             <ul>
               ${n.key_concepts
                 .map(
                   (c) =>
                     `<li><strong>${renderTextWithLatex(c.term)}:</strong> ${renderTextWithLatex(c.explanation)}</li>`
                 )
                 .join("")}
             </ul>
           </div>`
        : ""
    }

    ${
      n.key_definitions.length > 0
        ? `<div class="pdf-section-box">
             <div class="pdf-section-title">3. Key Definitions</div>
             <ul>
               ${n.key_definitions
                 .map(
                   (d) =>
                     `<li><strong>${renderTextWithLatex(d.term)}:</strong> ${renderTextWithLatex(d.definition)}</li>`
                 )
                 .join("")}
             </ul>
           </div>`
        : ""
    }

    ${
      n.takeaways.length > 0
        ? `<div class="pdf-section-box" style="page-break-before: auto;">
             <div class="pdf-section-title">4. Key Takeaways</div>
             <ul>${n.takeaways.map((t) => `<li>${renderTextWithLatex(t)}</li>`).join("")}</ul>
           </div>`
        : ""
    }

    ${
      n.common_mistakes.length > 0
        ? `<div class="pdf-section-box">
             <div class="pdf-section-title">5. Common Mistakes to Avoid</div>
             <ul>${n.common_mistakes.map((m) => `<li>${renderTextWithLatex(m)}</li>`).join("")}</ul>
           </div>`
        : ""
    }

    ${
      n.quick_check.length > 0
        ? `<div class="pdf-section-box">
             <div class="pdf-section-title">6. Quick Self-Check</div>
             <ul>
               ${n.quick_check
                 .map(
                   (q, idx) =>
                     `<li><strong>Q${idx + 1}. ${renderTextWithLatex(q.question)}</strong><br/><em>Answer:</em> ${renderTextWithLatex(q.answer)}</li>`
                 )
                 .join("")}
             </ul>
           </div>`
        : ""
    }

    <div class="pdf-footer">Generated from the Unisole LMS portal &middot; ${escapeHtml(filename)}</div>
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

function renderBrandBanner(subtitleLeft: string, _docTypeLabel?: string): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const logoUrl = `${origin}/unisole-brand-logo.png`;
  const dateStr = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return `
    <div class="pdf-brand-row">
      <div class="pdf-brand-left">
        <div style="display:inline-flex; align-items:center; justify-content:center; background:#000000; padding:4px 10px; border-radius:8px;">
          <img src="${escapeHtml(logoUrl)}" alt="Unisole" style="height:40px; width:auto; object-fit:contain; display:block;" />
        </div>
        <div>
          <div class="pdf-brand-name">Unisole</div>
          <div class="pdf-brand-sub">${escapeHtml(subtitleLeft)}</div>
        </div>
      </div>
      <div class="pdf-brand-date">${escapeHtml(dateStr)}</div>
    </div>
  `;
}

registerPdfTemplate<AssignmentPdfPayload>("assignment", (payload) => {
  const filename = sanitizePdfFilename(payload.courseTitle, payload.lessonTitle, "assignment");
  const a = payload.assignment;
  const questions = Array.isArray(a.questions) ? a.questions : [];
  const totalMarks = questions.reduce((sum, q) => sum + Number(q.marks || 0), 0);
  const subHeader = [payload.courseTitle, payload.weekTitle].filter(Boolean).join(" · ");

  const questionsHtml =
    questions.length > 0
      ? questions
          .map(
            (q, idx) => `
            <div class="paper-q">
              <div class="paper-q-row">
                <div class="paper-q-text"><span class="paper-q-num">${idx + 1}.</span>${renderTextWithLatex(q.question)}</div>
                <div class="paper-q-marks">[${escapeHtml(q.marks || 10)}]</div>
              </div>
              ${q.hint ? `<div class="paper-q-hint">Hint: ${renderTextWithLatex(q.hint)}</div>` : ""}
            </div>`
          )
          .join("")
      : "";

  const bodyHtml = `
    <div class="pdf-header">
      ${renderBrandBanner(subHeader || "Unisole LMS")}
      <h1 class="pdf-doc-title">${escapeHtml(a.title || payload.lessonTitle)}</h1>
      <div class="pdf-meta">
        ${escapeHtml(payload.courseTitle)} &middot; ${escapeHtml(payload.lessonTitle)}${
          questions.length > 0 ? ` &middot; ${questions.length} questions` : ""
        }${totalMarks > 0 ? ` &middot; ${totalMarks} marks` : ""} &middot; Est. ${escapeHtml(a.estimated_time_minutes)} mins
      </div>
    </div>
    <div class="question-card" style="border-left:3px solid #2563eb; background:#f8fafc;">
      <div class="question-title">Brief</div>
      <div>${renderTextWithLatex(a.brief)}</div>
      <p style="margin:6px 0 0; font-size:9.5pt;"><strong>Submission Format:</strong> ${escapeHtml(a.submission_format)}</p>
    </div>
    ${questionsHtml}
    <div class="question-card">
      <div class="question-title">Deliverables &amp; Steps</div>
      <ul style="margin:4px 0 8px; padding-left:18px;">${a.deliverables.map((d) => `<li>${renderTextWithLatex(d)}</li>`).join("")}</ul>
      <ol style="margin:4px 0 0; padding-left:18px;">${a.steps.map((s) => `<li>${renderTextWithLatex(s)}</li>`).join("")}</ol>
    </div>
    <div class="marking-heading">Marking scheme</div>
    <table class="marking-table">
      <thead>
        <tr>
          <th>Criterion</th>
          <th style="width:70px;">Weight</th>
          <th>Performance Levels</th>
        </tr>
      </thead>
      <tbody>
        ${a.rubric
          .map(
            (r) => `<tr>
              <td style="font-weight:600;">${escapeHtml(r.criterion)}</td>
              <td>${escapeHtml(r.weight)}%</td>
              <td>${r.levels
                .map((l) => `${escapeHtml(l.score)} pts: ${renderTextWithLatex(l.description)}`)
                .join("<br/>")}</td>
            </tr>`
          )
          .join("")}
      </tbody>
    </table>
    <div class="pdf-footer">Generated from the Unisole LMS portal</div>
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
