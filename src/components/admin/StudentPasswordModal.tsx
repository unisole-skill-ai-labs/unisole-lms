import React, { useState, useEffect } from "react";
import {
  KeyRound,
  Copy,
  Check,
  X,
  AlertTriangle,
  Download,
  LockOpen,
  Trash2,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import {
  useSetStudentTempPasswordMutation,
  useBulkSetStudentTempPasswordsMutation,
  useClearStudentPasswordMutation,
  useUnlockStudentAccountMutation,
} from "../../store/apiSlice";

interface SinglePasswordModalProps {
  student: any | null;
  onClose: () => void;
}

export function SingleStudentPasswordModal({ student, onClose }: SinglePasswordModalProps) {
  const [setTempPassword, { isLoading: isSetting }] = useSetStudentTempPasswordMutation();
  const [clearPassword, { isLoading: isClearing }] = useClearStudentPasswordMutation();
  const [unlockAccount, { isLoading: isUnlocking }] = useUnlockStudentAccountMutation();

  const [generated, setGenerated] = useState<{
    temporaryPassword: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setGenerated(null);
    setCopied(false);
    setStatusNotice(null);
    setErrorMsg(null);
  }, [student?.id]);

  if (!student) return null;

  const handleClose = () => {
    setGenerated(null);
    setCopied(false);
    setStatusNotice(null);
    setErrorMsg(null);
    onClose();
  };

  const handleGenerate = async () => {
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res: any = await setTempPassword(student.id).unwrap();
      setGenerated({
        temporaryPassword: res.temporaryPassword,
        expiresAt: res.expiresAt,
      });
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Failed to generate temporary password.");
    }
  };

  const handleClear = async () => {
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await clearPassword(student.id).unwrap();
      setGenerated(null);
      setStatusNotice("Password cleared. Student can no longer log in with a password.");
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Failed to clear password.");
    }
  };

  const handleUnlock = async () => {
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await unlockAccount(student.id).unwrap();
      setStatusNotice("Account unlocked.");
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Failed to unlock account.");
    }
  };

  const handleCopy = async () => {
    if (!generated?.temporaryPassword) return;
    await navigator.clipboard.writeText(generated.temporaryPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="single-pwd-modal-title"
    >
      <div
        className="bg-white dark:bg-[#0B1120] max-w-md w-full rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 id="single-pwd-modal-title" className="text-base font-extrabold text-slate-900 dark:text-white">
                Set / Reset Student Password
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {student.name || "Student"} ({student.phone})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {statusNotice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300">
            {statusNotice}
          </div>
        )}

        {generated ? (
          <div className="space-y-3">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                One-Time Temporary Password
              </div>
              <div className="flex items-center justify-between gap-2">
                <code
                  data-testid="generated-temp-password"
                  className="text-xl font-mono font-black tracking-wider text-indigo-600 dark:text-indigo-400 select-all"
                >
                  {generated.temporaryPassword}
                </code>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Expires: {new Date(generated.expiresAt).toLocaleString()}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Share by phone or in person. Never in a group chat.</span>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Generate a 10-character temporary password for this student. They will be required to change it on first login.
            </p>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isSetting}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{student.hasPassword ? "Reset Temporary Password" : "Generate Temporary Password"}</span>
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            {student.isLocked && (
              <button
                type="button"
                onClick={handleUnlock}
                disabled={isUnlocking}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/40 cursor-pointer"
              >
                <LockOpen className="w-3.5 h-3.5" />
                <span>Unlock</span>
              </button>
            )}
            {student.hasPassword && (
              <button
                type="button"
                onClick={handleClear}
                disabled={isClearing}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Password</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer ml-auto"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface BulkPasswordModalProps {
  open: boolean;
  selectedStudentIds: string[];
  onClose: () => void;
}

export function BulkStudentPasswordModal({ open, selectedStudentIds, onClose }: BulkPasswordModalProps) {
  const [bulkSetPasswords, { isLoading }] = useBulkSetStudentTempPasswordsMutation();
  const [activeEnrolledOnly, setActiveEnrolledOnly] = useState(false);
  const [results, setResults] = useState<
    Array<{ studentId: string; name: string | null; phone: string; temporaryPassword: string; expiresAt: string }>
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setResults([]);
    setErrorMsg(null);
    setActiveEnrolledOnly(false);
    onClose();
  };

  const handleConfirm = async () => {
    setErrorMsg(null);
    try {
      const res: any = await bulkSetPasswords({
        studentIds: selectedStudentIds,
        activeEnrolledOnly,
      }).unwrap();
      setResults(res.items || []);
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Bulk password generation failed.");
    }
  };

  const handleDownloadCsv = () => {
    if (results.length === 0) return;
    const header = ["studentId", "name", "phone", "temporaryPassword", "expiresAt"];
    const escapeCsv = (val: string) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const lines = [
      header.join(","),
      ...results.map((r) =>
        [r.studentId, r.name || "", r.phone, r.temporaryPassword, r.expiresAt].map(escapeCsv).join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `student-temp-passwords-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bulk-pwd-modal-title"
    >
      <div
        className="bg-white dark:bg-[#0B1120] max-w-xl w-full rounded-3xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 id="bulk-pwd-modal-title" className="text-base font-extrabold text-slate-900 dark:text-white">
                Set Passwords for Selected Students
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {results.length > 0
                  ? `${results.length} temporary password(s) generated`
                  : `${selectedStudentIds.length} student(s) selected`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {results.length === 0 ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>
                You are about to generate or reset temporary passwords for{" "}
                <strong>{selectedStudentIds.length}</strong> selected student(s). Existing passwords for these students will be replaced.
              </span>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={activeEnrolledOnly}
                onChange={(e) => setActiveEnrolledOnly(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Only students with an ACTIVE enrollment</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isLoading || selectedStudentIds.length === 0}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                <span>Generate {selectedStudentIds.length} Password(s)</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3 overflow-hidden flex flex-col">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Share by phone or in person. Never in a group chat. This list is cleared when you close this window.</span>
            </div>

            <div className="overflow-y-auto max-h-64 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((item) => (
                <div key={item.studentId} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">{item.name || "Student"}</div>
                    <div className="font-mono text-[11px] text-slate-500">{item.phone}</div>
                  </div>
                  <code className="font-mono font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40 px-2.5 py-1 rounded-lg shrink-0 select-all">
                    {item.temporaryPassword}
                  </code>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleDownloadCsv}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
