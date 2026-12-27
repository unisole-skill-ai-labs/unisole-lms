import React from "react";
import { Printer, X } from "lucide-react";
import type { LogbookActivityType, LogbookEntry, LogbookSummary } from "../../store/apiSlice";

interface OfficialLogbookPreviewModalProps {
  open: boolean;
  onClose: () => void;
  studentName: string;
  studentPhone?: string;
  studentEmail?: string;
  pathwayTitle: string;
  entries: LogbookEntry[];
  summary: LogbookSummary;
}

const PARTS: Array<{
  type: LogbookActivityType;
  heading: string;
  subtitle: string;
}> = [
  {
    type: "THEORY",
    heading: "Part A — Theory & Orientation Sessions",
    subtitle: "Concepts, lectures, rules, safety & ethics (Target: 30 hrs)",
  },
  {
    type: "PRACTICAL",
    heading: "Part B — Practical & Guided Lab Exercises",
    subtitle: "Hands-on labs, coding tasks, guided practice (Target: 40 hrs)",
  },
  {
    type: "FIELD_WORK",
    heading: "Part C — Field Work & Project Work",
    subtitle: "Project implementation, field work, testing & documentation (Target: 50 hrs)",
  },
];

function escapeHtml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export const OfficialLogbookPreviewModal: React.FC<OfficialLogbookPreviewModalProps> = ({
  open,
  onClose,
  studentName,
  studentPhone,
  studentEmail,
  pathwayTitle,
  entries,
  summary,
}) => {
  if (!open) return null;

  const grouped: Record<LogbookActivityType, LogbookEntry[]> = {
    THEORY: [],
    PRACTICAL: [],
    FIELD_WORK: [],
  };
  for (const e of entries) {
    const t = (e.activityType || "PRACTICAL") as LogbookActivityType;
    if (grouped[t]) grouped[t].push(e);
    else grouped.PRACTICAL.push(e);
  }

  const handlePrint = () => {
    const w = window.open("", "_blank", "width=1024,height=768");
    if (!w) return;

    const partTables = PARTS.map((part) => {
      const list = grouped[part.type];
      const partTotal = list.reduce((acc, item) => acc + Number(item.hoursCompleted || 0), 0);
      const rowsHtml =
        list.length === 0
          ? `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:12px;">No entries recorded yet for ${part.heading}</td></tr>`
          : list
              .map(
                (item, idx) => `
          <tr>
            <td>${idx + 1}</td>
            <td>${escapeHtml(item.entryDate)}<br/><small>Wk ${item.weekNumber}</small></td>
            <td><strong>${escapeHtml(item.title || part.heading)}</strong>${
                  item.location ? `<br/><small>${escapeHtml(item.location)}</small>` : ""
                }</td>
            <td>${escapeHtml(item.learningOutcome || item.summary)}</td>
            <td style="text-align:right;">${Number(item.hoursCompleted).toFixed(2)}h</td>
            <td>${escapeHtml(item.status)}</td>
          </tr>`
              )
              .join("");

      return `
        <h3 style="margin:18px 0 4px 0;font-size:14px;">${part.heading} (${partTotal.toFixed(1)} hrs)</h3>
        <p style="margin:0 0 8px 0;font-size:11px;color:#475569;">${part.subtitle}</p>
        <table>
          <thead>
            <tr>
              <th style="width:40px;">#</th>
              <th style="width:90px;">Date</th>
              <th style="width:180px;">Topic / Activity</th>
              <th>Work Done & Learning Outcome</th>
              <th style="width:65px;text-align:right;">Hours</th>
              <th style="width:90px;">Status</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }).join("");

    w.document.write(`<!doctype html>
<html>
<head>
  <title>Internship Logbook - ${escapeHtml(studentName)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #0f172a; padding: 28px; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px 0; text-align: center; }
    .sub { text-align: center; color: #475569; margin-bottom: 16px; font-size: 12px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; border: 1px solid #cbd5e1; padding: 10px 14px; border-radius: 6px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; text-align: left; font-size: 11px; }
    th { background: #f8fafc; font-weight: bold; }
    .signs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-top: 34px; padding-top: 12px; }
    .sign-box { border-top: 1px solid #334155; padding-top: 6px; text-align: center; font-size: 11px; }
    @media print { body { padding: 12px; } }
  </style>
</head>
<body>
  <h1>HPU NEP 120-Hour Internship Logbook</h1>
  <div class="sub">UNISOLE Skill AI Labs · Official Activity &amp; Hours Record</div>
  <div class="meta">
    <div><strong>Student:</strong> ${escapeHtml(studentName)}</div>
    <div><strong>Program:</strong> ${escapeHtml(pathwayTitle)}</div>
    <div><strong>Phone / Email:</strong> ${escapeHtml(studentPhone || "—")} / ${escapeHtml(studentEmail || "—")}</div>
    <div><strong>Hours:</strong> ${summary.verifiedHours}h Verified / ${summary.totalHours}h Logged (Target ${summary.targetHours}h)</div>
  </div>
  ${partTables}
  <div class="signs">
    <div class="sign-box">Student Signature</div>
    <div class="sign-box">UNISOLE Mentor Verification</div>
    <div class="sign-box">College Supervisor / Coordinator Seal</div>
  </div>
</body>
</html>`);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 250);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid="official-logbook-preview-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-6"
    >
      <div className="flex flex-col w-full max-w-5xl max-h-[90vh] rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-zinc-800">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Official HPU NEP 120-Hour Logbook Preview
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400">
              {studentName} · {pathwayTitle} · {summary.verifiedHours}h verified / {summary.totalHours}h logged
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / Save PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-6">
          {PARTS.map((part) => {
            const list = grouped[part.type];
            const totalPartHours = list.reduce((sum, e) => sum + Number(e.hoursCompleted || 0), 0);
            return (
              <div
                key={part.type}
                className="rounded-xl border border-slate-200 dark:border-zinc-800 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 dark:bg-zinc-950 border-b border-slate-200 dark:border-zinc-800">
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      {part.heading}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-zinc-400">
                      {part.subtitle}
                    </p>
                  </div>
                  <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                    {totalPartHours.toFixed(1)} hrs ({list.length} entries)
                  </span>
                </div>

                {list.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-500 dark:text-zinc-400">
                    No entries logged under {part.heading} yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/70 dark:bg-zinc-900 text-slate-500 text-[11px]">
                        <tr>
                          <th className="px-3 py-2 w-10">#</th>
                          <th className="px-3 py-2 w-28">Date / Wk</th>
                          <th className="px-3 py-2">Topic &amp; Activity</th>
                          <th className="px-3 py-2">Learning Outcome / Summary</th>
                          <th className="px-3 py-2 text-right w-20">Hours</th>
                          <th className="px-3 py-2 w-28">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                        {list.map((e, i) => (
                          <tr key={e.id}>
                            <td className="px-3 py-2 text-slate-500">{i + 1}</td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="font-medium text-slate-800 dark:text-zinc-200">
                                {e.entryDate}
                              </div>
                              <div className="text-[10px] text-slate-500">Week {e.weekNumber}</div>
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {e.title || part.heading}
                              </div>
                              {e.location && (
                                <div className="text-[10px] text-slate-500">{e.location}</div>
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-700 dark:text-zinc-300">
                              {e.learningOutcome || e.summary}
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold">
                              {Number(e.hoursCompleted).toFixed(2)}h
                            </td>
                            <td className="px-3 py-2 font-semibold text-[11px]">{e.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
            <div className="border-t border-slate-300 dark:border-zinc-700 pt-2 text-center text-xs text-slate-500">
              Student Signature ({studentName})
            </div>
            <div className="border-t border-slate-300 dark:border-zinc-700 pt-2 text-center text-xs text-slate-500">
              UNISOLE Mentor Verification
            </div>
            <div className="border-t border-slate-300 dark:border-zinc-700 pt-2 text-center text-xs text-slate-500">
              College Coordinator / Supervisor Seal
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OfficialLogbookPreviewModal;

