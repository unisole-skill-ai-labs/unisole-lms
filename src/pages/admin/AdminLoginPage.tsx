import React, { useState } from "react";
import { useNavigate, useLocation, Link, Navigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { motion } from "framer-motion";
import { Lock, User, ArrowRight, LayoutGrid, AlertCircle, ArrowLeft, ShieldCheck } from "lucide-react";
import { useAdminLoginMutation } from "../../store/apiSlice";
import { setCredentials } from "../../store/authSlice";
import Button from "../../components/ui/Button";
import AuthShowcase from "../../components/auth/AuthShowcase";

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { isAuthenticated, user } = useSelector((state: any) => state.auth);

  const searchParams = new URLSearchParams(location.search);
  const redirectTarget = searchParams.get("redirect") || (location.state as any)?.from?.pathname || "/admin";
  const safeTarget = redirectTarget.startsWith("/admin") ? redirectTarget : "/admin";

  const userRole = (user?.role || "").toUpperCase();
  const metaRoles: string[] = Array.isArray(user?.metadata?.roles)
    ? user.metadata.roles.map((r: string) => String(r).toUpperCase())
    : [];
  const allRoles = [userRole, ...metaRoles];
  const isStaff = allRoles.some((r) =>
    ["ADMIN", "SUPER_ADMIN", "MENTOR", "MEMBER", "COURSE_MANAGER", "PROGRAM_MANAGER"].includes(r)
  );

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [adminLoginMutation, { isLoading }] = useAdminLoginMutation();

  if (isAuthenticated && isStaff) {
    return <Navigate to={safeTarget} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!username.trim() || !password) {
      setError("Username or mobile number and password are required.");
      return;
    }

    try {
      const response = await adminLoginMutation({
        username: username.trim(),
        password,
      }).unwrap();

      dispatch(setCredentials(response));
      navigate(safeTarget, { replace: true });
    } catch (err: any) {
      setError(
        err?.data?.error ||
          err?.data?.message ||
          "Invalid staff credentials or unauthorized account."
      );
    }
  };

  return (
    <div className="min-h-screen w-full flex bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Left: Editorial Dark Hero Showcase */}
      <AuthShowcase variant="admin" />

      {/* Right: Crisp Staff Sign-In Panel */}
      <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-y-auto">
        {/* Top Utility Bar */}
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-sm tracking-tight text-zinc-950 dark:text-white">
              Unisole Studio
            </span>
          </div>
          <Link
            to="/login"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Student Portal</span>
          </Link>
        </div>

        {/* Centered Auth Card */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto py-8 w-full max-w-[380px] mx-auto space-y-6"
        >
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200/70 dark:ring-indigo-500/20">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Authorized Staff Portal</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-zinc-950 dark:text-zinc-50">
              Sign in to Studio
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Manage curriculum, review submissions, and issue verified credentials.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 text-xs font-medium border border-red-200 dark:border-red-900/60 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Username or Phone Number
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Enter your username or phone"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 transition-colors"
                />
              </div>
            </div>

            <Button
              type="submit"
              loading={isLoading}
              size="lg"
              className="w-full mt-2 rounded-xl shadow-md shadow-indigo-500/20"
            >
              <span>{isLoading ? "Signing in..." : "Enter Course Studio"}</span>
              {!isLoading && <ArrowRight className="w-4 h-4" />}
            </Button>
          </form>
        </motion.div>

        {/* Bottom Footnote */}
        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70 pt-4">
          <span>Unisole Skill AI Labs</span>
          <span className="font-mono text-[10px]">SSO & RBAC Protected</span>
        </div>
      </div>
    </div>
  );
}
