import * as pdfjsLib from "pdfjs-dist";
import pdfjsWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export interface EnrolledStudentOption {
  id: string;
  name: string | null;
  email: string | null;
  phone: string;
  collegeName?: string | null;
}

export interface ParsedAttendanceRow {
  rowId: string;
  rawName: string;
  cleanedName: string;
  firstSeenAt: string;
  attendedDurationText: string;
  attendedDurationSeconds: number;
  attendedPercentage: number;
  matchedStudentId: string | null;
  matchedStudentName: string | null;
  matchConfidence: "EXACT" | "FIRST_NAME" | "ALIAS" | "MANUAL" | "UNMATCHED";
  included: boolean;
}

export interface ParsedAttendanceFile {
  sourceFormat: "CSV" | "PDF";
  sourceFileName: string;
  meetingCode: string;
  meetingDateIso: string;
  meetingDurationSeconds: number;
  title: string;
  rows: ParsedAttendanceRow[];
}

export interface NameAliasRule {
  from: string;
  to: string;
}

const ALIAS_STORAGE_KEY = "unisole-lms:attendanceAliases";

export const DEFAULT_ATTENDANCE_ALIASES: NameAliasRule[] = [
  { from: "CHIRANJI DIGITAL STUDIO", to: "Anshika" },
];

export function loadAttendanceAliases(): NameAliasRule[] {
  try {
    const raw = localStorage.getItem(ALIAS_STORAGE_KEY);
    if (!raw) return DEFAULT_ATTENDANCE_ALIASES;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_ATTENDANCE_ALIASES;
    return parsed;
  } catch {
    return DEFAULT_ATTENDANCE_ALIASES;
  }
}

export function saveAttendanceAliases(rules: NameAliasRule[]) {
  try {
    localStorage.setItem(ALIAS_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // ignore storage quota errors
  }
}

export function parseDurationToSeconds(text: string): number {
  if (!text) return 0;
  const s = text.trim().toLowerCase();
  if (/^\d+$/.test(s)) return Number(s);

  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) {
    const parts = s.split(":").map(Number);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
  }

  let total = 0;
  const hrMatch = s.match(/(\d+)\s*(?:hr|hrs|hour|hours|h)\b/);
  const minMatch = s.match(/(\d+)\s*(?:min|mins|minute|minutes|m)\b/);
  const secMatch = s.match(/(\d+)\s*(?:sec|secs|second|seconds|s)\b/);
  if (hrMatch) total += Number(hrMatch[1]) * 3600;
  if (minMatch) total += Number(minMatch[1]) * 60;
  if (secMatch) total += Number(secMatch[1]);
  return total;
}

export function formatDurationSeconds(seconds: number): string {
  const s = Math.max(0, Math.round(seconds || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0 || hrs > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);
  return parts.join(" ");
}

function parseFlexibleDateToIso(dateStr: string): string {
  const trimmed = (dateStr || "").trim();
  if (!trimmed) return new Date().toISOString().slice(0, 10);

  const dmyMonth = trimmed.match(/^(\d{1,2})[-/\s]([A-Za-z]{3,9})[-/\s](\d{4})$/);
  if (dmyMonth) {
    const parsed = new Date(`${dmyMonth[2]} ${dmyMonth[1]}, ${dmyMonth[3]}`);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function normalizeName(name: string): string {
  return (name || "")
    .toLowerCase()
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchAndCleanRows(
  rawRows: Array<{
    rawName: string;
    firstSeenAt: string;
    attendedDurationText: string;
    attendedDurationSeconds: number;
    attendedPercentage: number;
  }>,
  enrolledStudents: EnrolledStudentOption[],
  aliases: NameAliasRule[]
): ParsedAttendanceRow[] {
  const aliasMap = new Map<string, string>();
  for (const rule of aliases) {
    if (rule.from.trim() && rule.to.trim()) {
      aliasMap.set(normalizeName(rule.from), rule.to.trim());
    }
  }

  const deduped = new Map<
    string,
    {
      rawName: string;
      cleanedName: string;
      usedAlias: boolean;
      firstSeenAt: string;
      attendedDurationText: string;
      attendedDurationSeconds: number;
      attendedPercentage: number;
    }
  >();

  for (const item of rawRows) {
    const rawTrimmed = (item.rawName || "").trim();
    if (!rawTrimmed) continue;
    const normRaw = normalizeName(rawTrimmed);
    const aliasTarget = aliasMap.get(normRaw);
    const cleanedName = aliasTarget
      ? aliasTarget
      : rawTrimmed.replace(/[.,]+$/g, "").replace(/\s+/g, " ").trim();
    const normClean = normalizeName(cleanedName);
    if (!normClean) continue;

    const existing = deduped.get(normClean);
    if (!existing) {
      deduped.set(normClean, {
        rawName: rawTrimmed,
        cleanedName,
        usedAlias: Boolean(aliasTarget),
        firstSeenAt: item.firstSeenAt || "",
        attendedDurationText:
          item.attendedDurationText || formatDurationSeconds(item.attendedDurationSeconds),
        attendedDurationSeconds: item.attendedDurationSeconds || 0,
        attendedPercentage: Math.min(100, Math.max(0, Math.round(item.attendedPercentage || 0))),
      });
    } else {
      const keepNewDuration = item.attendedDurationSeconds > existing.attendedDurationSeconds;
      deduped.set(normClean, {
        ...existing,
        firstSeenAt:
          existing.firstSeenAt && item.firstSeenAt
            ? existing.firstSeenAt < item.firstSeenAt
              ? existing.firstSeenAt
              : item.firstSeenAt
            : existing.firstSeenAt || item.firstSeenAt,
        attendedDurationSeconds: Math.max(
          existing.attendedDurationSeconds,
          item.attendedDurationSeconds
        ),
        attendedDurationText: keepNewDuration
          ? item.attendedDurationText || formatDurationSeconds(item.attendedDurationSeconds)
          : existing.attendedDurationText,
        attendedPercentage: Math.max(existing.attendedPercentage, item.attendedPercentage),
      });
    }
  }

  const exactLookup = new Map<string, EnrolledStudentOption>();
  const firstNameBuckets = new Map<string, EnrolledStudentOption[]>();

  for (const st of enrolledStudents) {
    const norm = normalizeName(st.name || "");
    if (!norm) continue;
    exactLookup.set(norm, st);
    const firstToken = norm.split(" ")[0];
    if (firstToken && firstToken.length >= 3) {
      const list = firstNameBuckets.get(firstToken) || [];
      list.push(st);
      firstNameBuckets.set(firstToken, list);
    }
  }

  const results: ParsedAttendanceRow[] = [];
  let idx = 0;

  for (const entry of deduped.values()) {
    idx += 1;
    const normClean = normalizeName(entry.cleanedName);
    let matched: EnrolledStudentOption | undefined = exactLookup.get(normClean);
    let confidence: ParsedAttendanceRow["matchConfidence"] = matched
      ? entry.usedAlias
        ? "ALIAS"
        : "EXACT"
      : "UNMATCHED";

    if (!matched) {
      const tokens = normClean.split(" ");
      if (tokens.length === 1 && tokens[0].length >= 3) {
        const candidates = firstNameBuckets.get(tokens[0]) || [];
        if (candidates.length === 1) {
          matched = candidates[0];
          confidence = entry.usedAlias ? "ALIAS" : "FIRST_NAME";
        }
      } else if (tokens.length >= 2) {
        const fuzzy = enrolledStudents.filter((st) => {
          const stNorm = normalizeName(st.name || "");
          return tokens.every((t) => stNorm.includes(t));
        });
        if (fuzzy.length === 1) {
          matched = fuzzy[0];
          confidence = entry.usedAlias ? "ALIAS" : "FIRST_NAME";
        }
      }
    }

    results.push({
      rowId: `row_${idx}_${normClean.slice(0, 16)}`,
      rawName: entry.rawName,
      cleanedName: entry.cleanedName,
      firstSeenAt: entry.firstSeenAt,
      attendedDurationText: entry.attendedDurationText,
      attendedDurationSeconds: entry.attendedDurationSeconds,
      attendedPercentage: entry.attendedPercentage,
      matchedStudentId: matched?.id || null,
      matchedStudentName: matched?.name || null,
      matchConfidence: confidence,
      included: Boolean(matched),
    });
  }

  return results;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export async function parseAttendanceCsvFile(
  file: File,
  enrolledStudents: EnrolledStudentOption[],
  aliases: NameAliasRule[]
): Promise<ParsedAttendanceFile> {
  const text = await file.text();
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("CSV file must contain a header row and at least one participant row.");
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const nameIdx = headers.findIndex((h) =>
    ["participant name", "name", "student", "student name", "full name"].some((k) => h.includes(k))
  );
  const seenIdx = headers.findIndex((h) =>
    ["first seen", "join", "time"].some((k) => h.includes(k))
  );
  const durIdx = headers.findIndex((h) => h.includes("duration"));
  const pctIdx = headers.findIndex((h) => h.includes("percentage") || h.includes("%"));

  const resolvedNameIdx = nameIdx >= 0 ? nameIdx : 0;

  const rawRows: Array<{
    rawName: string;
    firstSeenAt: string;
    attendedDurationText: string;
    attendedDurationSeconds: number;
    attendedPercentage: number;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const rawName = cols[resolvedNameIdx] || "";
    if (!rawName) continue;
    const firstSeenAt = seenIdx >= 0 ? cols[seenIdx] || "" : "";
    const durText = durIdx >= 0 ? cols[durIdx] || "" : "";
    const durSec = parseDurationToSeconds(durText);
    const pctRaw = pctIdx >= 0 ? cols[pctIdx] || "" : "";
    const pctNum = Number(String(pctRaw).replace(/[^0-9.]/g, "")) || 100;

    rawRows.push({
      rawName,
      firstSeenAt,
      attendedDurationText: durText || formatDurationSeconds(durSec),
      attendedDurationSeconds: durSec,
      attendedPercentage: Math.min(100, Math.max(0, Math.round(pctNum))),
    });
  }

  const dateMatch = file.name.match(/(\d{1,2}-[A-Za-z]{3}-\d{4}|\d{4}-\d{2}-\d{2})/);
  const meetingDateIso = parseFlexibleDateToIso(dateMatch?.[1] || "");
  const cleanedRows = matchAndCleanRows(rawRows, enrolledStudents, aliases);

  return {
    sourceFormat: "CSV",
    sourceFileName: file.name,
    meetingCode: "",
    meetingDateIso,
    meetingDurationSeconds: 0,
    title: `Live Class — ${meetingDateIso}`,
    rows: cleanedRows,
  };
}

export async function parseAttendancePdfFile(
  file: File,
  enrolledStudents: EnrolledStudentOption[],
  aliases: NameAliasRule[]
): Promise<ParsedAttendanceFile> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  const allLines: string[] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lineBuckets = new Map<number, Array<{ x: number; str: string }>>();

    for (const item of content.items as any[]) {
      const str = (item.str || "").trim();
      if (!str) continue;
      const x = Math.round(item.transform?.[4] ?? 0);
      const y = Math.round((item.transform?.[5] ?? 0) / 3) * 3;
      const bucket = lineBuckets.get(y) || [];
      bucket.push({ x, str });
      lineBuckets.set(y, bucket);
    }

    const sortedYs = Array.from(lineBuckets.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const tokens = (lineBuckets.get(y) || []).sort((a, b) => a.x - b.x);
      allLines.push(tokens.map((t) => t.str).join(" ").replace(/\s+/g, " ").trim());
    }
  }

  const fullText = allLines.join("\n");

  let meetingCode = "";
  let meetingDurationSeconds = 0;
  let meetingDateIso = "";

  const codeMatch =
    file.name.match(/([a-z]{3}-[a-z]{4}-[a-z]{3})/i) ||
    fullText.match(/\b([a-z]{3}-[a-z]{4}-[a-z]{3})\b/i);
  if (codeMatch) meetingCode = codeMatch[1];

  const dateMatch =
    fullText.match(/\b(\d{1,2}-[A-Za-z]{3}-\d{4})\b/) ||
    file.name.match(/\b(\d{1,2}-[A-Za-z]{3}-\d{4}|\d{4}-\d{2}-\d{2})\b/);
  meetingDateIso = parseFlexibleDateToIso(dateMatch?.[1] || "");

  const durLineMatch = fullText.match(
    /Meeting Duration[\s\S]{0,120}?(\d+\s*hr(?:\s*\d+\s*min)?(?:\s*\d+\s*s)?|\d+\s*min(?:\s*\d+\s*s)?)/i
  );
  if (durLineMatch) {
    meetingDurationSeconds = parseDurationToSeconds(durLineMatch[1]);
  }

  const rawRows: Array<{
    rawName: string;
    firstSeenAt: string;
    attendedDurationText: string;
    attendedDurationSeconds: number;
    attendedPercentage: number;
  }> = [];

  const rowRegex = /^\d+\s+(.+?)\s+(\d{1,2}:\d{2}:\d{2})\s+(.+?)\s+(\d{1,3})%$/;

  for (const line of allLines) {
    const m = line.match(rowRegex);
    if (m) {
      const rawName = m[1].trim();
      const firstSeenAt = m[2].trim();
      const durText = m[3].trim();
      const pct = Number(m[4]);
      rawRows.push({
        rawName,
        firstSeenAt,
        attendedDurationText: durText,
        attendedDurationSeconds: parseDurationToSeconds(durText),
        attendedPercentage: pct,
      });
    }
  }

  if (rawRows.length === 0) {
    throw new Error(
      "Could not detect participant rows in this PDF. Please verify it is a Meet Attendance Tracker report or upload a CSV."
    );
  }

  const cleanedRows = matchAndCleanRows(rawRows, enrolledStudents, aliases);

  return {
    sourceFormat: "PDF",
    sourceFileName: file.name,
    meetingCode,
    meetingDateIso,
    meetingDurationSeconds,
    title: meetingCode
      ? `Live Class (${meetingCode}) — ${meetingDateIso}`
      : `Live Class — ${meetingDateIso}`,
    rows: cleanedRows,
  };
}

export function exportCleanedRowsToCsv(parsed: ParsedAttendanceFile) {
  const included = parsed.rows.filter((r) => r.included && r.matchedStudentId);
  const headers = [
    "Student Name",
    "Raw Name",
    "First Seen At",
    "Attended Duration",
    "Attended Percentage",
    "Match Type",
  ];
  const escape = (val: string | number) => {
    const s = String(val ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    headers.join(","),
    ...included.map((r) =>
      [
        escape(r.matchedStudentName || r.cleanedName),
        escape(r.rawName),
        escape(r.firstSeenAt),
        escape(r.attendedDurationText),
        escape(`${r.attendedPercentage}%`),
        escape(r.matchConfidence),
      ].join(",")
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `cleaned-attendance-${parsed.meetingDateIso || "session"}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
