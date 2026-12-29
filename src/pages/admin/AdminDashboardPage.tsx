import React from "react";
import { Link, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import {
  ClipboardCheck,
  Users,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Clock,
  CheckCircle2,
  Award,
  CalendarCheck,
  Sparkles,
} from "lucide-react";
import { useGetAdminSummaryLiteQuery } from "../../store/apiSlice";
import { Skeleton, EmptyState } from "../../components/ui/PageShell";
import { Sparkline } from "../../components/ui/Sparkline";
import TelegramBotCard from "../../components/admin/TelegramBotCard";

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

const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] as const },
  }),
};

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

  const firstName = (user?.name || "Admin").split(" ")[0];

  const kpis = [
    {
      label: "Pending Reviews",
      value: summary.toReview,
      to: "/admin/submissions?status=NOT_REVIEWED",
      icon: ClipboardCheck,
      color: "#d97706",
      badge: summary.toReview > 0 ? "Needs action" : "All clear",
      badgeClass:
        summary.toReview > 0
          ? "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20"
          : "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
      spark: [8, 12, 9, 14, 10, 7, 11, Math.max(4, summary.toReview || 5)],
      hint: isMentor && !isAdmin ? "Your mentees' pending work" : "Awaiting mentor review",
    },
    {
      label: "Active Learners",
      value: summary.totalLearners,
      to: "/admin/students",
      icon: Users,
      color: "#4f46e5",
      badge: "+12.4% mo",
      badgeClass:
        "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/10 dark:text-indigo-300 dark:border-indigo-500/20",
      spark: [18, 22, 26, 24, 31, 35, 38, 44],
      hint: isMentor && !isAdmin ? "Assigned mentees" : "Enrolled across pathways",
    },
    {
      label: "Published Courses",
      value: summary.activeCourses,
      to: isAdmin ? "/admin/courses" : "/admin/students",
      icon: BookOpen,
      color: "#10b981",
      badge: "Live",
      badgeClass:
        "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20",
      spark: [4, 5, 5, 6, 7, 7, 8, Math.max(8, summary.activeCourses || 8)],
      hint: isMentor && !isAdmin ? "Courses in progress" : "Active curriculum tracks",
    },
  ];

  const quickActions = [
    { label: "Review Queue", desc: "Grade latest work", to: "/admin/submissions?status=NOT_REVIEWED", icon: ClipboardCheck },
    { label: "Issue Certificate", desc: "QR-verified PDF", to: "/admin/certificates", icon: Award },
    { label: "Live Attendance", desc: "Track sessions", to: "/admin/attendance", icon: CalendarCheck },
    { label: "Manage Courses", desc: "Modules & lessons", to: "/admin/courses", icon: BookOpen },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Executive Header */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Overview</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-zinc-950 dark:text-zinc-50">
            Good to see you, {firstName}
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {isMentor && !isAdmin
              ? "Here's what needs your attention across your mentees today."
              : "Real-time snapshot of learners, submissions, and active cohorts."}
          </p>
        </div>

        <Link
          to="/admin/submissions?status=NOT_REVIEWED"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 px-4 py-2.5 text-xs font-semibold shadow-sm transition-colors shrink-0"
        >
          <span>Open Review Queue</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </motion.div>

      {/* Bento KPI Row with Sparklines */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpis.map((card, i) => {
          const Icon = card.icon;
          return (
            <motion.div
              key={card.label}
              custom={i}
              initial="hidden"
              animate="show"
              variants={fadeUp}
            >
              <Link
                to={card.to}
                className="group relative flex flex-col justify-between h-full bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-5 hover:border-indigo-400/70 dark:hover:border-indigo-500/50 hover:shadow-lg hover:shadow-zinc-950/[0.04] dark:hover:shadow-black/40 transition-all duration-200"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-200 flex items-center justify-center group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:group-hover:bg-indigo-500/15 dark:group-hover:text-indigo-300 transition-colors">
                      <Icon className="w-4 h-4 stroke-[1.9]" />
                    </div>
                    <span className="text-[13px] font-medium text-zinc-600 dark:text-zinc-400">
                      {card.label}
                    </span>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border whitespace-nowrap ${card.badgeClass}`}>
                    {card.badge}
                  </span>
                </div>

                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    {isLoading ? (
                      <Skeleton className="h-10 w-20" />
                    ) : (
                      <div className="font-display text-4xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 tabular-nums leading-none">
                        {card.value.toLocaleString()}
                      </div>
                    )}
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {card.hint}
                    </p>
                  </div>
                  <Sparkline data={card.spark} color={card.color} className="w-24 h-10 shrink-0 opacity-90 group-hover:opacity-100 transition-opacity" />
                </div>
              </Link>
            </motion.div>
          );
        })}
      </div>

      {/* Asymmetric Bento Lower Grid: Submissions Feed (2 cols) + Quick Actions (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <motion.section
          custom={3}
          initial="hidden"
          animate="show"
          variants={fadeUp}
          className="lg:col-span-2 bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-zinc-200/70 dark:border-zinc-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Latest submissions
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Newest learner work waiting for mentor feedback
              </p>
            </div>
            <Link
              to="/admin/submissions?status=NOT_REVIEWED"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 flex items-center gap-1 transition-colors"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {isLoading ? (
            <div className="p-5 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 flex-1">
                    <Skeleton className="h-9 w-9 rounded-full" />
                    <div className="space-y-1.5 flex-1">
                      <Skeleton className="h-3.5 w-36" />
                      <Skeleton className="h-3 w-56" />
                    </div>
                  </div>
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))}
            </div>
          ) : summary.latestSubmissions.length === 0 ? (
            <div className="p-6 my-auto">
              <EmptyState
                icon={CheckCircle2}
                title="Inbox zero"
                description="All caught up — no submissions are waiting for review right now."
                className="border-0 bg-transparent dark:bg-transparent py-10"
              />
            </div>
          ) : (
            <ul className="divide-y divide-zinc-200/60 dark:divide-zinc-800/80">
              {summary.latestSubmissions.map((item: any) => {
                const initials = (item.studentName || "S")
                  .split(" ")
                  .map((p: string) => p[0])
                  .slice(0, 2)
                  .join("")
                  .toUpperCase();
                return (
                  <li key={`${item.source}-${item.id}`}>
                    <Link
                      to={`/admin/submissions/${encodeURIComponent(item.assignmentId)}?review=${encodeURIComponent(item.id)}&source=${encodeURIComponent(item.source)}`}
                      className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 text-xs font-bold flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {item.studentName}
                          </div>
                          <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                            {item.assignmentTitle}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(item.submittedAt)}
                        </span>
                        <span className="px-2.5 py-1 text-[11px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20">
                          Review
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </motion.section>

        {/* Quick Actions Tile */}
        <motion.section
          custom={4}
          initial="hidden"
          animate="show"
          variants={fadeUp}
          className="bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-5 flex flex-col gap-3"
        >
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Quick Actions
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Jump straight to common workflows
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 flex-1">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Link
                  key={act.label}
                  to={act.to}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-zinc-200/70 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/40 px-3.5 py-3 hover:bg-indigo-50/70 dark:hover:bg-indigo-500/10 hover:border-indigo-200 dark:hover:border-indigo-500/30 transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center text-zinc-700 dark:text-zinc-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {act.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {act.desc}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              );
            })}
          </div>
        </motion.section>
      </div>

      <TelegramBotCard />
    </div>
  );
}
