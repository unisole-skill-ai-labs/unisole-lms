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
  Eye,
  EyeOff,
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
  const [setStudentPassword, { isLoading: isSetting }] = useSetStudentTempPasswordMutation();
  const [clearPassword, { isLoading: isClearing }] = useClearStudentPasswordMutation();
  const [unlockAccount, { isLoading: isUnlocking }] = useUnlockStudentAccountMutation();

  const [mode, setMode] = useState<"generate" | "custom">("generate");
  const [customPassword, setCustomPassword] = useState("");
  const [showCustom, setShowCustom] = useState(false);
  const [mustChangeOnFirstLogin, setMustChangeOnFirstLogin] = useState(false);
  const [expiry, setExpiry] = useState<"never" | "24h" | "7d">("never");

  const [savedResult, setSavedResult] = useState<{
    mode: "generate" | "custom";
    password?: string;
    expiresAt: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMode("generate");
    setCustomPassword("");
    setShowCustom(false);
    setMustChangeOnFirstLogin(false);
    setExpiry("never");
    setSavedResult(null);
    setCopied(false);
    setStatusNotice(null);
    setErrorMsg(null);
  }, [student?.id]);

  if (!student) return null;

  const handleClose = () => {
    setCustomPassword("");
    setSavedResult(null);
    setCopied(false);
    setStatusNotice(null);
    setErrorMsg(null);
    onClose();
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      const res: any = await setStudentPassword({
        studentId: student.id,
        mode,
        password: mode === "custom" ? customPassword : undefined,
        mustChangeOnFirstLogin,
        expiry,
      }).unwrap();
      setCustomPassword("");
      setSavedResult({
        mode: res.mode || mode,
        password: mode === "generate" ? res.password || res.temporaryPassword : undefined,
        expiresAt: res.expiresAt ?? null,
      });
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Failed to set password.");
    }
  };

  const handleClear = async () => {
    setErrorMsg(null);
    setStatusNotice(null);
    try {
      await clearPassword(student.id).unwrap();
      setSavedResult(null);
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
    if (!savedResult?.password) return;
    await navigator.clipboard.writeText(savedResult.password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 !mt-0 z-[60] flex items-center justify-center p-4 bg-black/60"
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

        {savedResult ? (
          <div className="space-y-3">
            {savedResult.mode === "generate" && savedResult.password ? (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Student Password (Shown Once)
                </div>
                <div className="flex items-center justify-between gap-2">
                  <code
                    data-testid="generated-password"
                    className="text-xl font-mono font-black tracking-wider text-indigo-600 dark:text-indigo-400 select-all"
                  >
                    {savedResult.password}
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
                  Expires: {savedResult.expiresAt ? new Date(savedResult.expiresAt).toLocaleString() : "Never"}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-1 text-xs text-emerald-800 dark:text-emerald-200">
                <div className="font-bold">Password saved.</div>
                <div>
                  Expires: {savedResult.expiresAt ? new Date(savedResult.expiresAt).toLocaleString() : "Never"}
                </div>
              </div>
            )}

            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Share by phone or in person. Never in a group chat.</span>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode("generate");
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === "generate"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Generate random password
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("custom");
                  setErrorMsg(null);
                }}
                className={`min-h-[40px] px-2 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mode === "custom"
                    ? "bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400"
                }`}
              >
                Type a password
              </button>
            </div>

            {mode === "custom" ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1" htmlFor="admin-typed-password">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="admin-typed-password"
                    type={showCustom ? "text" : "password"}
                    value={customPassword}
                    onChange={(e) => setCustomPassword(e.target.value)}
                    required
                    placeholder="At least 8 chars, 1 letter, 1 digit"
                    className="w-full px-3.5 pr-11 py-2.5 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCustom((v) => !v)}
                    aria-label={showCustom ? "Hide password" : "Show password"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCustom ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Generate a 10-character password for this student. They can log in directly with their phone number and this password.
              </p>
            )}

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={mustChangeOnFirstLogin}
                  onChange={(e) => setMustChangeOnFirstLogin(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Ask the student to change it at first login</span>
              </label>

              <div className="flex items-center justify-between gap-3">
                <label htmlFor="single-pwd-expiry" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Expires
                </label>
                <select
                  id="single-pwd-expiry"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value as any)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200"
                >
                  <option value="never">Never</option>
                  <option value="24h">24 hours</option>
                  <option value="7d">7 days</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSetting || (mode === "custom" && !customPassword)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isSetting ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
              <span>{student.hasPassword ? "Reset Password" : "Set Password"}</span>
            </button>
          </form>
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
  const [mustChangeOnFirstLogin, setMustChangeOnFirstLogin] = useState(false);
  const [expiry, setExpiry] = useState<"never" | "24h" | "7d">("never");
  const [results, setResults] = useState<
    Array<{ studentId: string; name: string | null; phone: string; password: string; expiresAt: string | null }>
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setResults([]);
    setErrorMsg(null);
    setActiveEnrolledOnly(false);
    setMustChangeOnFirstLogin(false);
    setExpiry("never");
    onClose();
  };

  const handleConfirm = async () => {
    setErrorMsg(null);
    try {
      const res: any = await bulkSetPasswords({
        studentIds: selectedStudentIds,
        activeEnrolledOnly,
        mustChangeOnFirstLogin,
        expiry,
      }).unwrap();
      setResults(
        (res.items || []).map((item: any) => ({
          ...item,
          password: item.password || item.temporaryPassword,
        }))
      );
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Bulk password generation failed.");
    }
  };

  const handleDownloadCsv = () => {
    if (results.length === 0) return;
    const header = ["studentId", "name", "phone", "password", "expiresAt"];
    const escapeCsv = (val: string) => `"${String(val ?? "").replace(/"/g, '""')}"`;
    const lines = [
      header.join(","),
      ...results.map((r) =>
        [r.studentId, r.name || "", r.phone, r.password, r.expiresAt || "Never"].map(escapeCsv).join(",")
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `student-passwords-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 !mt-0 z-[60] flex items-center justify-center p-4 bg-black/60"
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
                  ? `${results.length} password(s) generated`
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
          <div className="space-y-3">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>
                You are about to generate passwords for{" "}
                <strong>{selectedStudentIds.length}</strong> selected student(s). Existing passwords for these students will be replaced.
              </span>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={activeEnrolledOnly}
                onChange={(e) => setActiveEnrolledOnly(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Only students with an ACTIVE enrollment</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                checked={mustChangeOnFirstLogin}
                onChange={(e) => setMustChangeOnFirstLogin(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Ask the student to change it at first login</span>
            </label>

            <div className="flex items-center justify-between gap-3">
              <label htmlFor="bulk-pwd-expiry" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Expires
              </label>
              <select
                id="bulk-pwd-expiry"
                value={expiry}
                onChange={(e) => setExpiry(e.target.value as any)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-200"
              >
                <option value="never">Never</option>
                <option value="24h">24 hours</option>
                <option value="7d">7 days</option>
              </select>
            </div>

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
                    {item.password}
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
