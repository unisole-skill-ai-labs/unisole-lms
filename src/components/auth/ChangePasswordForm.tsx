import React, { useState } from "react";
import { Eye, EyeOff, KeyRound, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

interface ChangePasswordFormProps {
  requireCurrentPassword: boolean;
  isLoading?: boolean;
  title?: string;
  subtitle?: string;
  onSubmit: (values: { currentPassword?: string; newPassword: string }) => Promise<void>;
  onCancel?: () => void;
}

export default function ChangePasswordForm({
  requireCurrentPassword,
  isLoading = false,
  title = "Set a New Password",
  subtitle = "Choose a strong password for your Unisole account.",
  onSubmit,
  onCancel,
}: ChangePasswordFormProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const hasLength = newPassword.length >= 8 && newPassword.length <= 72;
  const hasLetter = /[a-zA-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const matches = newPassword.length > 0 && newPassword === confirmPassword;
  const isValid = hasLength && hasLetter && hasNumber && matches && (!requireCurrentPassword || currentPassword.length > 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (!hasLength || !hasLetter || !hasNumber) {
      setErrorMsg("Password must be 8-72 characters and include at least one letter and one number.");
      return;
    }
    if (!matches) {
      setErrorMsg("New passwords do not match.");
      return;
    }
    try {
      await onSubmit({
        currentPassword: requireCurrentPassword ? currentPassword : undefined,
        newPassword,
      });
    } catch (err: any) {
      setErrorMsg(
        err?.data?.error ||
          err?.data?.message ||
          err?.message ||
          "Could not update password. Please try again."
      );
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-base font-extrabold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span>{title}</span>
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {requireCurrentPassword && (
        <div>
          <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
            Current Password
          </label>
          <div className="relative">
            <input
              type={showCurrent ? "text" : "password"}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="w-full px-3.5 pr-11 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              placeholder="Enter current password"
            />
            <button
              type="button"
              onClick={() => setShowCurrent((v) => !v)}
              aria-label={showCurrent ? "Hide current password" : "Show current password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
            >
              {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
          New Password
        </label>
        <div className="relative">
          <input
            type={showNew ? "text" : "password"}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            className="w-full px-3.5 pr-11 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            placeholder="At least 8 characters"
          />
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            aria-label={showNew ? "Hide new password" : "Show new password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
          >
            {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-zinc-700 dark:text-zinc-300 mb-1">
          Confirm New Password
        </label>
        <input
          type={showNew ? "text" : "password"}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
          className="w-full px-3.5 py-2.5 min-h-[44px] bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-xl text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          placeholder="Re-enter new password"
        />
      </div>

      <ul className="space-y-1 text-[11px] bg-zinc-50 dark:bg-zinc-900/60 p-3 rounded-xl border border-zinc-200/70 dark:border-zinc-800">
        {[
          { ok: hasLength, label: "8 to 72 characters" },
          { ok: hasLetter, label: "At least one letter (A-Z or a-z)" },
          { ok: hasNumber, label: "At least one number (0-9)" },
          { ok: matches, label: "Passwords match (not your phone, name, or common password)" },
        ].map((rule) => (
          <li
            key={rule.label}
            className={`flex items-center gap-1.5 ${
              rule.ok ? "text-emerald-600 dark:text-emerald-400 font-semibold" : "text-zinc-500 dark:text-zinc-400"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{rule.label}</span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-end gap-2 pt-1">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading || !isValid}
          className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
          <span>Save Password</span>
        </button>
      </div>
    </form>
  );
}
