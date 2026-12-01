import React from "react";
import { Link, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { ClipboardCheck, Users, BookOpen, ArrowRight, Clock } from "lucide-react";
import { useGetAdminSummaryLiteQuery } from "../../store/apiSlice";

function formatRelativeTime(iso?: string) {
  if (!iso) return "Just now";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "";
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function AdminDashboardPage() {
  const { user } = useSelector((state: any) => state.auth);
  const allRoles: string[] = Array.from(
    new Set(
      [
        user?.role,
        ...(Array.isArray(user?.roles) ? user.roles : []),
        ...(Array.isArray(user?.metadata?.roles) ? user.metadata.roles : []),
      ]
        .filter(Boolean)
        .map((r: string) => String(r).toUpperCase())
    )
  );

  const isAdmin = allRoles.includes("SUPER_ADMIN") || allRoles.includes("ADMIN");
  const isMentor = allRoles.includes("MENTOR");
  const isCourseOrProgramManager =
    allRoles.includes("COURSE_MANAGER") ||
    allRoles.includes("PROGRAM_MANAGER") ||
    allRoles.includes("COURSE_AUTHOR");

  // Program Manager / Course Manager without Admin or Mentor role keep their /admin/courses landing
  if (!isAdmin && !isMentor && isCourseOrProgramManager) {
    return <Navigate to="/admin/courses" replace />;
  }

  const { data: res, isLoading } = useGetAdminSummaryLiteQuery(undefined, {
    skip: !isAdmin && !isMentor,
  });
  const summary = res?.data || {
    toReview: 0,
    totalLearners: 0,
    activeCourses: 0,
    latestSubmissions: [],
  };

  const statCards = [
    {
      label: "To review",
      value: summary.toReview,
      to: "/admin/submissions?status=NOT_REVIEWED",
      icon: ClipboardCheck,
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10",
      hint: isMentor && !isAdmin ? "Your mentees' pending work" : "Submissions awaiting review",
    },
    {
      label: "Total learners",
      value: summary.totalLearners,
      to: "/admin/students",
      icon: Users,
      accent: "text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/10",
      hint: isMentor && !isAdmin ? "Active assigned mentees" : "Enrolled learners",
    },
    {
      label: "Active courses",
      value: summary.activeCourses,
      to: isAdmin ? "/admin/courses" : "/admin/students",
      icon: BookOpen,
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10",
      hint: isMentor && !isAdmin ? "Courses your mentees are taking" : "Published courses",
    },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
          Dashboard
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          {isMentor && !isAdmin
            ? "Overview of your mentees and pending reviews."
            : "Overview of learner activity and pending reviews."}
        </p>
      </div>

      {/* Three clickable stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="group bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl p-5 hover:border-sky-400/70 dark:hover:border-sky-500/50 transition-all shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  {card.label}
                </span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {isLoading ? "—" : card.value.toLocaleString()}
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>{card.hint}</span>
                <ArrowRight className="w-3.5 h-3.5 opacity-60 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Latest submissions needing review */}
      <section className="bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Latest submissions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Newest work waiting for review
            </p>
          </div>
          <Link
            to="/admin/submissions?status=NOT_REVIEWED"
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {isLoading ? (
          <div className="p-6 text-sm text-slate-400">Loading latest submissions...</div>
        ) : summary.latestSubmissions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            All caught up — no submissions waiting for review.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {summary.latestSubmissions.map((item: any) => (
              <li key={`${item.source}-${item.id}`}>
                <Link
                  to={`/admin/submissions/${encodeURIComponent(item.assignmentId)}?review=${encodeURIComponent(item.id)}&source=${encodeURIComponent(item.source)}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {item.studentName}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {item.assignmentTitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(item.submittedAt)}
                    </span>
                    <span className="px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300">
                      To review
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
