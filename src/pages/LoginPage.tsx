import React from "react";
import { useLocation, Navigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import MobileOtpForm from "../features/auth/MobileOtpForm";
import AuthShowcase from "../components/auth/AuthShowcase";
import { getWebsiteUrl } from "../utils/env";

export default function LoginPage() {
  const location = useLocation();
  const redirectParam = new URLSearchParams(location.search).get("redirect");

  if (redirectParam && redirectParam.startsWith("/admin")) {
    return <Navigate to={`/admin/login?redirect=${encodeURIComponent(redirectParam)}`} replace />;
  }

  return (
    <div className="min-h-screen w-full flex bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      {/* Left: Editorial Dark Hero Showcase */}
      <AuthShowcase variant="student" />

      {/* Right: Clean Auth Panel */}
      <div className="relative flex-1 flex flex-col justify-between p-6 sm:p-10 lg:p-12 overflow-y-auto">
        {/* Top Minimal Utility Bar */}
        <div className="flex items-center justify-between">
          <div className="flex lg:hidden items-center gap-2.5">
            <img
              src="https://res.cloudinary.com/hehmsemf/image/upload/f_auto,q_auto,w_64/v1785299421/Unisole_logo_new_mhqbma.png"
              alt="Unisole"
              className="h-7 w-7 rounded-lg object-contain"
            />
            <span className="font-display font-bold text-sm tracking-tight text-zinc-950 dark:text-white">
              Unisole <span className="text-indigo-600 dark:text-indigo-400">LMS</span>
            </span>
          </div>
          <a
            href={getWebsiteUrl()}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to unisole.org</span>
          </a>
        </div>

        {/* Centered OTP Auth Form */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="my-auto py-8 flex flex-col items-center justify-center w-full"
        >
          <div className="w-full max-w-[420px]">
            <MobileOtpForm />
          </div>
        </motion.div>

        {/* Subtle Bottom Switcher */}
        <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/70 dark:border-zinc-800/70 pt-4">
          <span>Are you a mentor or admin?</span>
          <Link
            to="/admin/login"
            className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Open Studio Login →
          </Link>
        </div>
      </div>
    </div>
  );
}
