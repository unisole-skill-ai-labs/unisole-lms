import React from "react";
import { Link } from "react-router-dom";
import { Loader2, Lock } from "lucide-react";
import { useGetInternshipEligibilityQuery } from "../../store/apiSlice";

interface Props {
  children: React.ReactNode;
  featureName?: string;
}

export default function InternshipOnlyRoute({
  children,
  featureName = "This section",
}: Props) {
  const { data, isLoading } = useGetInternshipEligibilityQuery();

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-sm text-slate-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-sky-500" />
        <span>Checking internship enrollment...</span>
      </div>
    );
  }

  if (!data?.isInternshipEligible) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          NEP Internship Only
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {featureName} is only available for students enrolled in a paid HPU NEP 2025 internship track (₹988).
        </p>
        <Link
          to="/enrolled"
          className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white"
        >
          Back to My Courses
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
