import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { GraduationCap, Loader2, Lock } from "lucide-react";
import {
  useAdminLoginMutation,
  usePasswordLoginMutation,
} from "../../store/apiSlice";
import { setCredentials } from "../../store/authSlice";
import { extractErrorMessage } from "../../utils/error";

export default function CollegeLoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state: any) => state.auth);
  const [passwordLogin, { isLoading: isPhoneLoading }] = usePasswordLoginMutation();
  const [adminLogin, { isLoading: isAdminLoading }] = useAdminLoginMutation();
  const isLoading = isPhoneLoading || isAdminLoading;

  const userRoles = Array.from(
    new Set(
      [
        user?.role,
        ...(Array.isArray(user?.roles) ? user.roles : []),
        ...(Array.isArray(user?.metadata?.roles) ? user.metadata.roles : []),
      ]
        .filter(Boolean)
        .map((r: any) => String(r).toUpperCase())
    )
  );
  const canAccessCollegePortal = userRoles.some((r) =>
    ["COLLEGE_COORDINATOR", "FACULTY_SUPERVISOR", "ADMIN", "SUPER_ADMIN"].includes(r)
  );

  if (isAuthenticated && canAccessCollegePortal) {
    return <Navigate to="/college" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = identifier.trim();
    const digitsOnly = trimmed.replace(/\D/g, "");
    const looksLikePhone =
      /^[+\d\s\-()]+$/.test(trimmed) && digitsOnly.length >= 10 && digitsOnly.length <= 13;

    try {
      let res: any;
      if (looksLikePhone) {
        try {
          res = await passwordLogin({ phone: trimmed, password }).unwrap();
        } catch {
          // Fallback to admin username/phone login if staff account
          res = await adminLogin({ username: trimmed, password }).unwrap();
        }
      } else {
        // Admin username login directly
        res = await adminLogin({ username: trimmed, password }).unwrap();
      }
      const token = res?.token || res?.accessToken;
      const user = res?.user;
      if (!token) throw new Error("Login failed: missing session token.");
      dispatch(setCredentials({ token, user }));
      navigate("/college", { replace: true });
    } catch (err) {
      setError(
        extractErrorMessage(
          err,
          "Invalid credentials. Contact Unisole support if you need coordinator access."
        )
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070A11] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 shadow-lg p-7 space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center mx-auto shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            College Partner Portal
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Read-only portal for College Internship Coordinators &amp; Faculty Supervisors (HPU NEP 2025).
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Mobile Number or Admin Username
            </span>
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="10-digit mobile or admin username"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Password
            </span>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-sky-500"
            />
          </label>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
            <span>Sign In to College Portal</span>
          </button>
        </form>

        <p className="text-[11px] text-center text-slate-400">
          Student or Unisole staff? Use the regular portal login.
        </p>
      </div>
    </div>
  );
}
