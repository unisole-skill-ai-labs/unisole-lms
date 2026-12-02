import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

export default function NotificationsPage() {
  const navigate = useNavigate();
  const isLoading = false;
  const notifications: any[] = [];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70 dark:bg-[#0B0D13] py-4 sm:py-8 transition-colors">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-4">
        {/* Top Header */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate("/")}
            aria-label="Back to Dashboard"
            className="p-2 -ml-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2]" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
              Notifications
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Stay updated on deadlines, live workshops & milestones
            </p>
          </div>
        </div>

        {/* Empty State */}
        <div className="bg-white dark:bg-[#121622] rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-3 mt-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-2xs border border-blue-100 dark:border-blue-900/40">
            <CheckCircle2 className="w-6 h-6 stroke-[1.8]" />
          </div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            No notifications yet
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
            No new notifications right now.
          </p>
          <Link
            to="/"
            className="mt-2 inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
