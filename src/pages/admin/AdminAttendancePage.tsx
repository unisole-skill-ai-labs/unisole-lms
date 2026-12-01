import React, { useMemo, useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  UserCheck,
  UserX,
  AlertCircle,
  Eye,
  X,
} from "lucide-react";
import {
  useDeleteAdminAttendanceSessionMutation,
  useGetAdminAttendanceEnrolledQuery,
  useGetAdminAttendanceSessionDetailQuery,
  useGetAdminAttendanceSessionsQuery,
  useSaveAdminAttendanceSessionMutation,
} from "../../store/apiSlice";
import {
  EnrolledStudentOption,
  NameAliasRule,
  ParsedAttendanceFile,
  ParsedAttendanceRow,
  exportCleanedRowsToCsv,
  formatDurationSeconds,
  loadAttendanceAliases,
  matchAndCleanRows,
  parseAttendanceCsvFile,
  parseAttendancePdfFile,
  saveAttendanceAliases,
} from "../../utils/attendanceParser";

export default function AdminAttendancePage() {
  const [selectedPathway, setSelectedPathway] = useState("cs-agentic");

  const { data: enrolledData, isLoading: isEnrolledLoading } =
    useGetAdminAttendanceEnrolledQuery(selectedPathway);
  const { data: sessionsData, isLoading: isSessionsLoading } =
    useGetAdminAttendanceSessionsQuery(selectedPathway);

  const [saveSession, { isLoading: isSaving }] = useSaveAdminAttendanceSessionMutation();
  const [deleteSession] = useDeleteAdminAttendanceSessionMutation();

  const enrolledStudents: EnrolledStudentOption[] = enrolledData?.students || [];
  const pathwaysList: Array<{ id: string; title: string; slug: string }> =
    enrolledData?.pathways || [];
  const sessions: any[] = sessionsData?.sessions || [];

  const [aliases, setAliases] = useState<NameAliasRule[]>(() => loadAttendanceAliases());
  const [newAliasFrom, setNewAliasFrom] = useState("");
  const [newAliasTo, setNewAliasTo] = useState("");

  const [parsedFile, setParsedFile] = useState<ParsedAttendanceFile | null>(null);
  const [isTitleCustomized, setIsTitleCustomized] = useState(false);
  const [markAbsentForMissing, setMarkAbsentForMissing] = useState(true);
  const [parseError, setParseError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [showUnmatched, setShowUnmatched] = useState(true);
  const [inspectSessionId, setInspectSessionId] = useState<string | null>(null);

  const { data: inspectDetail } = useGetAdminAttendanceSessionDetailQuery(inspectSessionId!, {
    skip: !inspectSessionId,
  });

  const matchedRows = useMemo(
    () => (parsedFile ? parsedFile.rows.filter((r) => r.included && r.matchedStudentId) : []),
    [parsedFile]
  );

  const unmatchedRows = useMemo(
    () => (parsedFile ? parsedFile.rows.filter((r) => !r.included || !r.matchedStudentId) : []),
    [parsedFile]
  );

  const handleFileSelected = async (file: File | null) => {
    if (!file) return;
    setParseError(null);
    setSaveSuccess(null);
    setIsParsing(true);
    try {
      const lower = file.name.toLowerCase();
      let result: ParsedAttendanceFile;
      if (lower.endsWith(".pdf")) {
        result = await parseAttendancePdfFile(file, enrolledStudents, aliases);
      } else if (lower.endsWith(".csv")) {
        result = await parseAttendanceCsvFile(file, enrolledStudents, aliases);
      } else {
        throw new Error("Unsupported file format. Please upload a .csv or .pdf file.");
      }
      setIsTitleCustomized(false);
      setParsedFile({
        ...result,
        title: `Live Class — ${result.meetingDateIso}`,
      });
    } catch (err: any) {
      setParseError(err?.message || "Failed to parse attendance file.");
    } finally {
      setIsParsing(false);
    }
  };

  const reRunCleaning = (updatedAliases: NameAliasRule[]) => {
    if (!parsedFile) return;
    const rawInputs = parsedFile.rows.map((r) => ({
      rawName: r.rawName,
      firstSeenAt: r.firstSeenAt,
      attendedDurationText: r.attendedDurationText,
      attendedDurationSeconds: r.attendedDurationSeconds,
      attendedPercentage: r.attendedPercentage,
    }));
    const reCleaned = matchAndCleanRows(rawInputs, enrolledStudents, updatedAliases);
    setParsedFile({ ...parsedFile, rows: reCleaned });
  };

  const handleAddAlias = () => {
    if (!newAliasFrom.trim() || !newAliasTo.trim()) return;
    const updated = [...aliases, { from: newAliasFrom.trim(), to: newAliasTo.trim() }];
    setAliases(updated);
    saveAttendanceAliases(updated);
    setNewAliasFrom("");
    setNewAliasTo("");
    reRunCleaning(updated);
  };

  const handleRemoveAlias = (index: number) => {
    const updated = aliases.filter((_, i) => i !== index);
    setAliases(updated);
    saveAttendanceAliases(updated);
    reRunCleaning(updated);
  };

  const handleManualMapRow = (rowId: string, studentId: string) => {
    if (!parsedFile) return;
    const student = enrolledStudents.find((s) => s.id === studentId) || null;
    const updatedRows: ParsedAttendanceRow[] = parsedFile.rows.map((r) => {
      if (r.rowId !== rowId) return r;
      if (!student) {
        return {
          ...r,
          matchedStudentId: null,
          matchedStudentName: null,
          matchConfidence: "UNMATCHED",
          included: false,
        };
      }
      return {
        ...r,
        matchedStudentId: student.id,
        matchedStudentName: student.name || student.phone,
        cleanedName: student.name || r.cleanedName,
        matchConfidence: "MANUAL",
        included: true,
      };
    });
    setParsedFile({ ...parsedFile, rows: updatedRows });
  };

  const handleToggleInclude = (rowId: string) => {
    if (!parsedFile) return;
    setParsedFile({
      ...parsedFile,
      rows: parsedFile.rows.map((r) =>
        r.rowId === rowId ? { ...r, included: !r.included } : r
      ),
    });
  };

  const handleSaveAttendance = async () => {
    if (!parsedFile || matchedRows.length === 0) return;
    setParseError(null);
    setSaveSuccess(null);
    try {
      await saveSession({
        pathwayId: selectedPathway,
        title: parsedFile.title,
        meetingCode: parsedFile.meetingCode || null,
        sessionDate: parsedFile.meetingDateIso,
        durationSeconds: parsedFile.meetingDurationSeconds,
        sourceFileName: parsedFile.sourceFileName,
        sourceFormat: parsedFile.sourceFormat,
        totalParticipantsRaw: parsedFile.rows.length,
        matchedCount: matchedRows.length,
        unmatchedCount: unmatchedRows.length,
        markAbsentForMissing,
        records: matchedRows.map((r) => ({
          studentId: r.matchedStudentId!,
          rawName: r.rawName,
          cleanedName: r.matchedStudentName || r.cleanedName,
          status: r.attendedPercentage >= 30 || r.attendedPercentage === 0 ? "PRESENT" : "LATE",
          firstSeenAt: r.firstSeenAt,
          attendedDurationSeconds: r.attendedDurationSeconds,
          attendedPercentage: r.attendedPercentage,
        })),
      }).unwrap();

      setSaveSuccess(
        `Saved "${parsedFile.title}" — ${matchedRows.length} matched students marked present${
          markAbsentForMissing
            ? `, ${Math.max(0, enrolledStudents.length - matchedRows.length)} marked absent`
            : ""
        }.`
      );
      setParsedFile(null);
    } catch (err: any) {
      setParseError(err?.data?.error || err?.message || "Failed to save attendance session.");
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2.5">
            <CalendarCheck className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            Live Class Attendance
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Upload CSV or Meet Attendance PDF reports, clean &amp; map participant names against enrolled students, and publish to student dashboards.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedPathway}
            onChange={(e) => {
              setSelectedPathway(e.target.value);
              setParsedFile(null);
            }}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200"
          >
            {pathwaysList.length > 0 ? (
              pathwaysList.map((p) => (
                <option key={p.id} value={p.slug || p.id}>
                  {p.title}
                </option>
              ))
            ) : (
              <option value="cs-agentic">AI Agent Engineering</option>
            )}
          </select>
          <span className="px-3 py-2 rounded-xl text-xs font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-900/50">
            {isEnrolledLoading ? "Loading..." : `${enrolledStudents.length} Enrolled`}
          </span>
        </div>
      </div>

      {parseError && (
        <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{parseError}</span>
        </div>
      )}
      {saveSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
          <h2 className="text-sm font-black text-zinc-900 dark:text-zinc-100 mb-3 flex items-center gap-2">
            <Upload className="w-4 h-4 text-blue-500" />
            Upload Attendance Report (CSV or PDF)
          </h2>

          <label className="flex flex-col items-center justify-center border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-8 cursor-pointer transition-colors bg-zinc-50/70 dark:bg-zinc-950/40">
            <div className="flex items-center gap-3 mb-2">
              <FileSpreadsheet className="w-7 h-7 text-emerald-500" />
              <FileText className="w-7 h-7 text-rose-500" />
            </div>
            <p className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
              {isParsing ? "Parsing & cleaning attendance..." : "Click to upload CSV or Meet PDF report"}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Supports Google Meet Attendance Tracker PDFs and standard CSV exports
            </p>
            <input
              type="file"
              accept=".csv,.pdf"
              className="hidden"
              disabled={isParsing || isEnrolledLoading}
              onChange={(e) => {
                handleFileSelected(e.target.files?.[0] || null);
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-black text-zinc-900 dark:text-zinc-100 mb-1">
              Name Replacement Rules
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mb-3">
              Automatically replace alias/studio names before matching enrolled students.
            </p>

            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {aliases.map((rule, idx) => (
                <div
                  key={`${rule.from}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                >
                  <div className="truncate">
                    <span className="font-semibold text-zinc-600 dark:text-zinc-400">{rule.from}</span>
                    <span className="mx-1.5 text-zinc-400">→</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">{rule.to}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveAlias(idx)}
                    className="text-zinc-400 hover:text-rose-500 shrink-0"
                    title="Remove rule"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newAliasFrom}
                onChange={(e) => setNewAliasFrom(e.target.value)}
                placeholder="Raw name..."
                className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
              />
              <input
                type="text"
                value={newAliasTo}
                onChange={(e) => setNewAliasTo(e.target.value)}
                placeholder="Student name..."
                className="px-2.5 py-1.5 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
              />
            </div>
            <button
              type="button"
              onClick={handleAddAlias}
              className="w-full py-1.5 px-3 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Replacement Rule
            </button>
          </div>
        </div>
      </div>

      {parsedFile && (
        <div className="bg-white dark:bg-zinc-900 border border-blue-200 dark:border-blue-900/60 rounded-2xl p-5 space-y-5 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                  Session Title
                </label>
                <input
                  type="text"
                  value={parsedFile.title}
                  onChange={(e) => {
                    setIsTitleCustomized(e.target.value.trim().length > 0);
                    setParsedFile({ ...parsedFile, title: e.target.value });
                  }}
                  className="w-full px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                  Session Date
                </label>
                <input
                  type="date"
                  value={parsedFile.meetingDateIso}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    setParsedFile({
                      ...parsedFile,
                      meetingDateIso: nextDate,
                      title: isTitleCustomized ? parsedFile.title : `Live Class — ${nextDate}`,
                    });
                  }}
                  className="w-full px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase text-zinc-500 mb-1">
                  Meeting Code
                </label>
                <input
                  type="text"
                  value={parsedFile.meetingCode}
                  onChange={(e) => setParsedFile({ ...parsedFile, meetingCode: e.target.value })}
                  placeholder="e.g. qzr-zpmh-xtz"
                  className="w-full px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => exportCleanedRowsToCsv(parsedFile)}
                className="px-3 py-2 rounded-xl text-xs font-bold border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Cleaned CSV
              </button>
              <button
                type="button"
                disabled={isSaving || matchedRows.length === 0}
                onClick={handleSaveAttendance}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white flex items-center gap-1.5"
              >
                {isSaving ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                Save &amp; Mark Attendance ({matchedRows.length})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold">
                <UserCheck className="w-3.5 h-3.5" />
                {matchedRows.length} Matched Enrolled Students
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-bold">
                <UserX className="w-3.5 h-3.5" />
                {unmatchedRows.length} Unmatched / Removed
              </span>
            </div>

            <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-600 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={markAbsentForMissing}
                onChange={(e) => setMarkAbsentForMissing(e.target.checked)}
                className="rounded border-zinc-300 text-blue-600"
              />
              Auto-mark ABSENT for enrolled students missing from report
            </label>
          </div>

          <div className="overflow-x-auto border border-zinc-200 dark:border-zinc-800 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Raw Participant</th>
                  <th className="px-3 py-2.5">Matched Enrolled Student</th>
                  <th className="px-3 py-2.5">Match</th>
                  <th className="px-3 py-2.5">First Seen</th>
                  <th className="px-3 py-2.5">Duration</th>
                  <th className="px-3 py-2.5">Attended %</th>
                  <th className="px-3 py-2.5 text-right">Include</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {matchedRows.map((row) => (
                  <tr key={row.rowId} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                    <td className="px-3 py-2 font-medium text-zinc-700 dark:text-zinc-300">
                      {row.rawName}
                    </td>
                    <td className="px-3 py-2">
                      <select
                        value={row.matchedStudentId || ""}
                        onChange={(e) => handleManualMapRow(row.rowId, e.target.value)}
                        className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs font-bold text-zinc-900 dark:text-zinc-100"
                      >
                        <option value="">-- Unmatch --</option>
                        {enrolledStudents.map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.name || st.phone}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                        {row.matchConfidence}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-zinc-500">{row.firstSeenAt || "—"}</td>
                    <td className="px-3 py-2 font-mono text-zinc-600 dark:text-zinc-300">
                      {row.attendedDurationText}
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {row.attendedPercentage}%
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleInclude(row.rowId)}
                        className="text-rose-500 hover:underline font-semibold"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {unmatchedRows.length > 0 && (
            <div className="border border-amber-200/80 dark:border-amber-900/50 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowUnmatched((v) => !v)}
                className="w-full px-4 py-2.5 bg-amber-50/70 dark:bg-amber-950/30 flex items-center justify-between text-xs font-bold text-amber-800 dark:text-amber-300"
              >
                <span>
                  Removed / Unmatched Participants ({unmatchedRows.length}) — Excluded from AI Agent Engineering
                </span>
                <span>{showUnmatched ? "Hide" : "Show"}</span>
              </button>
              {showUnmatched && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                      <tr>
                        <th className="px-3 py-2">Participant Name</th>
                        <th className="px-3 py-2">Duration</th>
                        <th className="px-3 py-2">Attended %</th>
                        <th className="px-3 py-2">Manual Map to Enrolled Student</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {unmatchedRows.map((row) => (
                        <tr key={row.rowId}>
                          <td className="px-3 py-2 font-medium text-zinc-600 dark:text-zinc-400">
                            {row.rawName}
                          </td>
                          <td className="px-3 py-2 font-mono text-zinc-500">
                            {row.attendedDurationText}
                          </td>
                          <td className="px-3 py-2 font-mono text-zinc-500">
                            {row.attendedPercentage}%
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={row.matchedStudentId || ""}
                              onChange={(e) => handleManualMapRow(row.rowId, e.target.value)}
                              className="px-2 py-1 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-xs"
                            >
                              <option value="">Excluded (Not enrolled)</option>
                              {enrolledStudents.map((st) => (
                                <option key={st.id} value={st.id}>
                                  Map to: {st.name || st.phone}
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5">
        <h2 className="text-sm font-black text-zinc-900 dark:text-zinc-100 mb-4">
          Recorded Attendance Sessions
        </h2>
        {isSessionsLoading ? (
          <p className="text-xs text-zinc-500">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-zinc-500">
            No live class attendance sessions recorded yet. Upload a CSV or PDF above to get started.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Session</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Source</th>
                  <th className="px-3 py-2.5">Present</th>
                  <th className="px-3 py-2.5">Absent</th>
                  <th className="px-3 py-2.5">Avg %</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {sessions.map((s) => (
                  <tr key={s.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40">
                    <td className="px-3 py-2.5 font-bold text-zinc-900 dark:text-zinc-100">
                      <div>{s.title}</div>
                      {s.meetingCode && (
                        <div className="text-[10px] font-mono text-zinc-400">{s.meetingCode}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-zinc-600 dark:text-zinc-300">
                      {new Date(s.sessionDate).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-100 dark:bg-zinc-800">
                        {s.sourceFormat}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 font-bold text-emerald-600 dark:text-emerald-400">
                      {s.presentCount}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-rose-600 dark:text-rose-400">
                      {s.absentCount}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold text-blue-600 dark:text-blue-400">
                      {s.avgAttendedPercentage}%
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => setInspectSessionId(s.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 font-semibold"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Delete attendance session "${s.title}"?`)) {
                            deleteSession(s.id);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {inspectSessionId && inspectDetail && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[80vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black text-zinc-900 dark:text-zinc-100">
                  {inspectDetail.session.title}
                </h3>
                <p className="text-xs text-zinc-500">
                  {inspectDetail.records.length} student records
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectSessionId(null)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-5">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-950 text-zinc-500 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2">Student</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">First Seen</th>
                    <th className="px-3 py-2">Duration</th>
                    <th className="px-3 py-2">Attended %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {inspectDetail.records.map((rec: any) => (
                    <tr key={rec.id}>
                      <td className="px-3 py-2 font-bold text-zinc-900 dark:text-zinc-100">
                        {rec.studentName || rec.cleanedName || rec.studentPhone}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            rec.status === "ABSENT"
                              ? "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-500">
                        {rec.firstSeenAt || "—"}
                      </td>
                      <td className="px-3 py-2 font-mono text-zinc-600 dark:text-zinc-300">
                        {formatDurationSeconds(rec.attendedDurationSeconds)}
                      </td>
                      <td className="px-3 py-2 font-mono font-bold">
                        {rec.attendedPercentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
