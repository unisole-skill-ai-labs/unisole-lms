import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  BookOpenCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  LogOut,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  API_BASE_URL,
  useGetCollegeBatchesQuery,
  useGetCollegeCollegesQuery,
  useGetCollegeFacultyQuery,
  useGetCollegeLogbooksQuery,
  useGetCollegeMeQuery,
  useGetCollegeReportsQuery,
  useGetCollegeStudentsQuery,
  useRemoveCollegeFacultyRoleMutation,
  useUpsertCollegeFacultyMutation,
  useVerifyCollegeLogbookEntryMutation,
} from "../../store/apiSlice";
import { logout } from "../../store/authSlice";
import { extractErrorMessage } from "../../utils/error";

type Tab = "students" | "batches" | "logbooks" | "reports" | "faculty";

function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function CollegeDashboardPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const token = useSelector((state: any) => state?.auth?.token as string | undefined);
  const [exportingXlsx, setExportingXlsx] = useState(false);
  const [downloadingPdfId, setDownloadingPdfId] = useState<string | null>(null);

  const [tab, setTab] = useState<Tab>("students");
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [logStatus, setLogStatus] = useState<string>("");
  const [actionError, setActionError] = useState<string | null>(null);

  const collegeQueryArg = selectedCollegeId ? { collegeId: selectedCollegeId } : undefined;
  const { data: meData, isLoading: meLoading, error: meError } = useGetCollegeMeQuery(collegeQueryArg);
  const { data: collegesData } = useGetCollegeCollegesQuery(undefined, {
    skip: !meData?.scope.isAdminPreview,
  });
  const { data: studentsData, isLoading: studentsLoading } = useGetCollegeStudentsQuery({
    collegeId: selectedCollegeId || undefined,
    search: search.trim() || undefined,
  });
  const { data: batchesData } = useGetCollegeBatchesQuery(collegeQueryArg, {
    skip: tab !== "batches",
  });
  const { data: logbooksData } = useGetCollegeLogbooksQuery(
    { collegeId: selectedCollegeId || undefined, status: logStatus || undefined },
    { skip: tab !== "logbooks" }
  );
  const { data: reportsData } = useGetCollegeReportsQuery(collegeQueryArg, {
    skip: tab !== "reports",
  });
  const { data: facultyData, isLoading: facultyLoading } = useGetCollegeFacultyQuery(undefined, {
    skip: !meData?.scope.isAdminPreview,
  });
  const [verifyLogbook, { isLoading: verifying }] = useVerifyCollegeLogbookEntryMutation();
  const [upsertFaculty, { isLoading: savingFaculty }] = useUpsertCollegeFacultyMutation();
  const [removeFaculty, { isLoading: removingFaculty }] = useRemoveCollegeFacultyRoleMutation();

  const [facultyModalOpen, setFacultyModalOpen] = useState(false);
  const [facName, setFacName] = useState("");
  const [facPhone, setFacPhone] = useState("");
  const [facEmail, setFacEmail] = useState("");
  const [facPassword, setFacPassword] = useState("");
  const [facRole, setFacRole] = useState<"COLLEGE_COORDINATOR" | "FACULTY_SUPERVISOR">("COLLEGE_COORDINATOR");
  const [facCollegeId, setFacCollegeId] = useState("");
  const [facError, setFacError] = useState<string | null>(null);
  const [facSuccess, setFacSuccess] = useState<string | null>(null);

  const handleSaveFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    setFacError(null);
    setFacSuccess(null);
    try {
      const res = await upsertFaculty({
        name: facName.trim(),
        phone: facPhone.trim(),
        email: facEmail.trim() || null,
        password: facPassword,
        collegeRole: facRole,
        collegeId: facCollegeId,
      }).unwrap();
      setFacSuccess(
        `${res.created ? "Created" : "Updated"} ${res.faculty.name} (${res.faculty.collegeRole}). User ID: ${res.faculty.id}`
      );
      setFacName("");
      setFacPhone("");
      setFacEmail("");
      setFacPassword("");
      setFacultyModalOpen(false);
      setTab("faculty");
    } catch (err) {
      setFacError(extractErrorMessage(err, "Failed to save faculty account."));
    }
  };

  const handleRemoveFaculty = async (userId: string, name?: string | null) => {
    if (!window.confirm(`Remove college portal access for ${name || userId}?`)) return;
    setActionError(null);
    try {
      await removeFaculty(userId).unwrap();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Failed to remove faculty access."));
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate("/college/login");
  };

  const handleExportStudents = () => {
    const rows = (studentsData?.students || []).map((s) => [
      s.name,
      s.phone,
      s.email,
      s.universityRollNumber,
      s.collegeName,
      s.programName,
      s.pathwayTitle,
      s.paymentStatus,
      s.batchName,
      s.totalHours,
      s.verifiedHours,
      s.reportStatus,
      s.totalMarks,
      s.certificateNumber,
    ]);
    exportCsv(
      "college-internship-roster.csv",
      [
        "Name",
        "Phone",
        "Email",
        "Roll No",
        "College",
        "Program",
        "Pathway",
        "Payment",
        "Batch",
        "Total Hours",
        "Verified Hours",
        "Report Status",
        "Total Marks (/100)",
        "Certificate No",
      ],
      rows
    );
  };

  const handleVerify = async (entryId: string) => {
    setActionError(null);
    try {
      await verifyLogbook({
        id: entryId,
        collegeId: selectedCollegeId || undefined,
      }).unwrap();
    } catch (err) {
      setActionError(extractErrorMessage(err, "Could not verify logbook entry."));
    }
  };

  const summary = meData?.summary;
  const scope = meData?.scope;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070A11] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="bg-white dark:bg-[#0B1120] border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold leading-tight">
                {scope?.collegeName || "College Partner Portal"}
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {scope?.role === "FACULTY_SUPERVISOR"
                  ? "Faculty Supervisor · Assigned Batches (Read-Only + Verify)"
                  : scope?.role === "ADMIN"
                  ? "Admin Preview · Read-Only College View"
                  : "College Internship Coordinator · Read-Only Roster & Export"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {scope?.isAdminPreview && (
              <>
                <select
                  value={selectedCollegeId}
                  onChange={(e) => setSelectedCollegeId(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="">All Colleges (Preview)</option>
                  {(collegesData?.colleges || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || c.id}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    setFacError(null);
                    setFacCollegeId(selectedCollegeId || "");
                    setFacultyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Faculty</span>
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {(meError || actionError) && (
          <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {actionError || extractErrorMessage(meError, "Failed to load college portal data.")}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Total Students", value: summary?.totalStudents ?? "—" },
            { label: "Paid", value: summary?.paidStudents ?? "—" },
            { label: "Pending", value: summary?.pendingStudents ?? "—" },
            { label: "Batches", value: summary?.batchCount ?? "—" },
            { label: "Avg Verified Hrs", value: summary ? `${summary.avgVerifiedHours}/120` : "—" },
            { label: "Reports / Certs", value: summary ? `${summary.reportsSubmitted} / ${summary.certificatesIssued}` : "—" },
          ].map((k) => (
            <div
              key={k.label}
              className="p-4 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800"
            >
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {k.label}
              </p>
              <p className="text-xl font-bold mt-1">
                {meLoading ? <Loader2 className="w-4 h-4 animate-spin text-sky-500" /> : k.value}
              </p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          {(
            [
              { id: "students", label: "Students Roster", icon: Users },
              { id: "batches", label: "Batches", icon: Layers },
              { id: "logbooks", label: "Logbooks (120h)", icon: BookOpenCheck },
              { id: "reports", label: "Reports & Marks", icon: FileText },
              ...(scope?.isAdminPreview
                ? [{ id: "faculty" as const, label: "Faculty & Coordinators", icon: UserPlus }]
                : []),
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                  active
                    ? "bg-sky-600 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* STUDENTS TAB */}
        {tab === "students" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student name, phone, roll no..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportingXlsx}
                  onClick={async () => {
                    setExportingXlsx(true);
                    setActionError(null);
                    try {
                      const qs = selectedCollegeId ? `?collegeId=${encodeURIComponent(selectedCollegeId)}` : "";
                      const res = await fetch(`${API_BASE_URL}/api/college/reports/export-xlsx${qs}`, {
                        headers: token ? { Authorization: `Bearer ${token}` } : {},
                      });
                      if (!res.ok) throw new Error(`Excel export failed (${res.status})`);
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "college_batch_report.xlsx";
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      setActionError(extractErrorMessage(err));
                    } finally {
                      setExportingXlsx(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-60"
                >
                  {exportingXlsx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Export Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportStudents}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white dark:bg-sky-600 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Roll / Program</th>
                    <th className="py-3 px-4">Batch / Track</th>
                    <th className="py-3 px-4">Payment</th>
                    <th className="py-3 px-4">Hours (Verified/Total)</th>
                    <th className="py-3 px-4">Report / Marks</th>
                    <th className="py-3 px-4">Cert</th>
                    <th className="py-3 px-4 text-right">Logbook PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {studentsLoading ? (
                    <tr><td colSpan={8} className="p-6 text-slate-400">Loading students...</td></tr>
                  ) : (studentsData?.students || []).length === 0 ? (
                    <tr><td colSpan={8} className="p-6 text-slate-500 text-center">No students found in your scope.</td></tr>
                  ) : (
                    (studentsData?.students || []).map((s) => (
                      <tr key={s.userId}>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{s.name || "—"}</p>
                          <p className="text-slate-500">{s.phone || s.email}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p>{s.universityRollNumber || "—"}</p>
                          <p className="text-slate-500">{s.programName}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-medium">{s.batchName || "Unassigned"}</p>
                          <p className="text-slate-500 truncate max-w-[180px]">{s.pathwayTitle}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded-full font-semibold ${
                            s.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-amber-50 text-amber-800"
                          }`}>
                            {s.paymentStatus}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          {s.verifiedHours} / {s.totalHours}h
                        </td>
                        <td className="py-3 px-4">
                          {s.reportStatus || "—"} {s.totalMarks !== null ? `· ${s.totalMarks}/100` : ""}
                        </td>
                        <td className="py-3 px-4 font-mono">{s.certificateNumber || "—"}</td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={downloadingPdfId === s.userId}
                            onClick={async () => {
                              setDownloadingPdfId(s.userId);
                              setActionError(null);
                              try {
                                const params = new URLSearchParams({ studentId: s.userId });
                                if (selectedCollegeId) params.set("collegeId", selectedCollegeId);
                                const res = await fetch(`${API_BASE_URL}/api/college/logbooks/export-pdf?${params.toString()}`, {
                                  headers: token ? { Authorization: `Bearer ${token}` } : {},
                                });
                                if (!res.ok) throw new Error(`PDF download failed (${res.status})`);
                                const blob = await res.blob();
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = `${(s.universityRollNumber || s.name || "student").replace(/[^a-zA-Z0-9_-]+/g, "_")}_NEP_Logbook.pdf`;
                                a.click();
                                URL.revokeObjectURL(url);
                              } catch (err) {
                                setActionError(extractErrorMessage(err));
                              } finally {
                                setDownloadingPdfId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 cursor-pointer disabled:opacity-50"
                          >
                            {downloadingPdfId === s.userId ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3" />
                            )}
                            PDF
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* BATCHES TAB */}
        {tab === "batches" && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(batchesData?.batches || []).length === 0 ? (
              <p className="text-sm text-slate-500 col-span-full py-6">No batches assigned yet.</p>
            ) : (
              (batchesData?.batches || []).map((b) => (
                <div key={b.id} className="p-4 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm">{b.name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-semibold">{b.status}</span>
                  </div>
                  <p className="text-slate-500">{b.pathwayTitle || "—"}</p>
                  <p>Students: <strong>{b.studentCount} / {b.capacity}</strong></p>
                  <p>External Mentor: <strong>{b.mentorName || "Unassigned"}</strong></p>
                  {b.scheduleText && <p>Schedule: {b.scheduleText}</p>}
                  {b.meetingLink && (
                    <a href={b.meetingLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky-600 font-semibold hover:underline">
                      <ExternalLink className="w-3 h-3" /><span>Meeting Link</span>
                    </a>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* LOGBOOKS TAB */}
        {tab === "logbooks" && (
          <div className="space-y-3">
            <select
              value={logStatus}
              onChange={(e) => setLogStatus(e.target.value)}
              className="px-3 py-2 rounded-xl text-xs bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800"
            >
              <option value="">All statuses</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="VERIFIED">Verified</option>
              <option value="NEEDS_REVISION">Needs Revision</option>
              <option value="DRAFT">Draft</option>
            </select>

            <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Week / Date / Hrs</th>
                    <th className="py-3 px-4">Summary</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(logbooksData?.entries || []).length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-slate-500">No logbook entries found.</td></tr>
                  ) : (
                    (logbooksData?.entries || []).map((e) => (
                      <tr key={e.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{e.studentName || e.userId}</p>
                          <p className="text-slate-500">{e.pathwayTitle}</p>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          W{e.weekNumber} · {e.entryDate?.slice(0, 10)} · <strong>{e.hoursCompleted}h</strong>
                        </td>
                        <td className="py-3 px-4 max-w-sm">
                          <p className="whitespace-pre-wrap">{e.summary}</p>
                          {e.proofUrl && (
                            <a href={e.proofUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline inline-flex items-center gap-1 mt-1">
                              <ExternalLink className="w-3 h-3" /><span>Proof</span>
                            </a>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold">{e.status}</td>
                        <td className="py-3 px-4">
                          {e.status !== "VERIFIED" ? (
                            <button
                              type="button"
                              disabled={verifying}
                              onClick={() => handleVerify(e.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Verify</span>
                            </button>
                          ) : (
                            <span className="text-emerald-600 font-semibold">Verified</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* REPORTS TAB */}
        {tab === "reports" && (
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 uppercase">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Report</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Report /50</th>
                  <th className="py-3 px-4">Viva /50</th>
                  <th className="py-3 px-4">Total /100</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(reportsData?.reports || []).length === 0 ? (
                  <tr><td colSpan={6} className="p-6 text-center text-slate-500">No reports submitted yet.</td></tr>
                ) : (
                  (reportsData?.reports || []).map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-4 font-semibold">{r.studentName || r.userId}</td>
                      <td className="py-3 px-4">
                        <p>{r.reportTitle || "Untitled"}</p>
                        {r.draftFileUrl && (
                          <a href={r.draftFileUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:underline inline-flex items-center gap-1">
                            <ExternalLink className="w-3 h-3" /><span>Draft PDF</span>
                          </a>
                        )}
                      </td>
                      <td className="py-3 px-4 font-semibold">{r.status}</td>
                      <td className="py-3 px-4">{r.reportMarks ?? "—"}</td>
                      <td className="py-3 px-4">{r.vivaMarks ?? "—"}</td>
                      <td className="py-3 px-4 font-bold">{r.totalMarks ?? "—"}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* FACULTY TAB (Admin only) */}
        {tab === "faculty" && scope?.isAdminPreview && (
          <div className="space-y-3">
            {facSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                {facSuccess}
              </div>
            )}
            <div className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 dark:border-slate-800 text-slate-500 uppercase">
                  <tr>
                    <th className="py-3 px-4">Name &amp; User ID</th>
                    <th className="py-3 px-4">Phone / Email</th>
                    <th className="py-3 px-4">College</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {facultyLoading ? (
                    <tr><td colSpan={5} className="p-6 text-slate-400">Loading faculty...</td></tr>
                  ) : (facultyData?.faculty || []).length === 0 ? (
                    <tr><td colSpan={5} className="p-6 text-center text-slate-500">No college faculty added yet. Click &ldquo;Add Faculty&rdquo; above to create one.</td></tr>
                  ) : (
                    (facultyData?.faculty || []).map((f) => (
                      <tr key={f.id}>
                        <td className="py-3 px-4">
                          <p className="font-semibold">{f.name || "—"}</p>
                          <p className="text-[11px] font-mono text-slate-400">{f.id}</p>
                        </td>
                        <td className="py-3 px-4">
                          <p>{f.phone}</p>
                          <p className="text-slate-500">{f.email || "—"}</p>
                        </td>
                        <td className="py-3 px-4">{f.collegeName || f.collegeId || "—"}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-semibold">
                            {f.collegeRole}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            disabled={removingFaculty}
                            onClick={() => handleRemoveFaculty(f.id, f.name)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Remove</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Add Faculty / Coordinator Modal */}
      {facultyModalOpen && (
        <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold">Add College Faculty / Coordinator</h2>
              <button
                type="button"
                onClick={() => !savingFaculty && setFacultyModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveFaculty} className="p-5 space-y-3 text-xs">
              {facError && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {facError}
                </div>
              )}
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Full Name *</span>
                <input
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="Dr. Rajesh Sharma"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Mobile Number (10 digits) *</span>
                <input
                  type="tel"
                  required
                  value={facPhone}
                  onChange={(e) => setFacPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Email (optional)</span>
                <input
                  type="email"
                  value={facEmail}
                  onChange={(e) => setFacEmail(e.target.value)}
                  placeholder="faculty@college.edu.in"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Role *</span>
                <select
                  value={facRole}
                  onChange={(e) =>
                    setFacRole(e.target.value as "COLLEGE_COORDINATOR" | "FACULTY_SUPERVISOR")
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <option value="COLLEGE_COORDINATOR">College Internship Coordinator (whole college)</option>
                  <option value="FACULTY_SUPERVISOR">Faculty Supervisor (assigned batches + verify)</option>
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">College *</span>
                <select
                  required
                  value={facCollegeId}
                  onChange={(e) => setFacCollegeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <option value="">Select college...</option>
                  {(collegesData?.colleges || []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name || c.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Temporary Password (min 6 chars) *</span>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={facPassword}
                  onChange={(e) => setFacPassword(e.target.value)}
                  placeholder="e.g. College@2026"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => !savingFaculty && setFacultyModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingFaculty}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {savingFaculty && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Faculty</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
