import React, { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { BookOpen, CheckCircle2, Play, ArrowRight, Sparkles, Layers } from "lucide-react";
import {
  useGetMyPathwaysQuery,
  useGetPathwayContentQuery,
  useGetStudentProgressQuery,
  useGetStudentSubmissionsQuery,
} from "../store/apiSlice";
import Button from "../components/ui/Button";
import { getPrefetchHandlers } from "../utils/routePrefetch";
import {
  formatEnrollmentDate,
  formatExpiryDate,
  getCourseFlowStats,
  formatWeekDurationLabel,
} from "../utils/courseFlow";
import { filterVisibleModules, isStudentVisible } from "../utils/curriculumVisibility";

const COVER_GRADIENTS = [
  "from-[#09090B] via-indigo-950 to-violet-900",
  "from-[#09090B] via-zinc-900 to-indigo-950",
  "from-zinc-950 via-slate-900 to-emerald-950",
  "from-[#09090B] via-violet-950 to-fuchsia-950",
];

interface CourseCardProps {
  item: any;
  submissionsData: any[];
  index: number;
}

function CourseCard({ item, submissionsData, index }: CourseCardProps) {
  const pathway = item.pathway || item;
  const pathwayId = pathway?.id || "";

  const { data: pathwayContent } = useGetPathwayContentQuery(
    { pathwayId, summary: true },
    {
      skip: !pathwayId,
      refetchOnMountOrArgChange: true,
    }
  );
  const { data: progressData } = useGetStudentProgressQuery(pathwayId, {
    skip: !pathwayId,
  });

  const modules = useMemo(() => {
    return filterVisibleModules(pathwayContent?.courses || [], pathwayId).map((m: any) => ({
      ...m,
      lessons: (m.lessons || []).filter(isStudentVisible),
    }));
  }, [pathwayContent, pathwayId]);

  const completedIdsArray: string[] = useMemo(() => {
    return Array.from(new Set((progressData?.completedLessonIds || []) as string[]));
  }, [progressData]);

  const courseFlow = useMemo(() => {
    return getCourseFlowStats(modules, completedIdsArray, submissionsData || []);
  }, [modules, completedIdsArray, submissionsData]);

  const progressPercent = courseFlow.progressPercent || 0;
  const currentWeekNum = (courseFlow.currentWeekIndex || 0) + 1;
  const nextHref = `/learn/${pathwayId}`;
  const buttonLabel = progressPercent > 0 ? "Continue Learning" : "Start Course";

  const enrolledDateStr = formatEnrollmentDate(item.enrolledAt);
  const expiryDateStr = formatExpiryDate(item.expiresAt);
  const coverClass = COVER_GRADIENTS[index % COVER_GRADIENTS.length];
  const moduleCount = courseFlow.weekStats.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: index * 0.06, ease: [0.16, 1, 0.3, 1] as const }}
      className="h-full"
    >
      <Link
        to={nextHref}
        {...getPrefetchHandlers(nextHref)}
        className="group flex flex-col h-full rounded-2xl overflow-hidden border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-[#111113] hover:border-indigo-400/70 dark:hover:border-indigo-500/50 hover:shadow-xl hover:shadow-zinc-950/[0.06] dark:hover:shadow-black/50 transition-all duration-200"
      >
        {/* Editorial Cover Banner */}
        <div className={`relative h-32 p-5 flex flex-col justify-between overflow-hidden bg-gradient-to-br ${coverClass}`}>
          <div
            className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-40 blur-2xl"
            style={{ background: "radial-gradient(circle, #6366f1 0%, transparent 70%)" }}
          />
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-semibold ring-1 backdrop-blur-sm ${
              courseFlow.isCourseCompleted
                ? "bg-emerald-500/20 text-emerald-200 ring-emerald-400/30"
                : "bg-white/10 text-white/90 ring-white/15"
            }`}>
              <CheckCircle2 className="w-3 h-3" />
              {courseFlow.isCourseCompleted ? "Completed" : "Active"}
            </span>
            {expiryDateStr && (
              <span className="text-[10px] font-medium text-amber-200 bg-amber-500/20 ring-1 ring-amber-400/30 px-2 py-0.5 rounded-full">
                {expiryDateStr}
              </span>
            )}
          </div>

          <div className="relative z-10 flex items-end justify-between gap-3">
            <div className="flex items-center gap-2 text-[11px] text-white/75 font-medium">
              <Layers className="w-3.5 h-3.5 text-indigo-300" />
              <span>
                {moduleCount > 0 ? `${moduleCount} ${moduleCount === 1 ? "Module" : "Modules"}` : formatWeekDurationLabel(currentWeekNum, pathwayContent?.courses?.[0] || pathway)}
              </span>
              {courseFlow.totalActivities > 0 && (
                <>
                  <span className="text-white/30">·</span>
                  <span className="tabular-nums">{courseFlow.completedActivities}/{courseFlow.totalActivities} done</span>
                </>
              )}
            </div>
            <span className="font-display text-lg font-bold text-white tabular-nums leading-none">
              {progressPercent}%
            </span>
          </div>
        </div>

        {/* Body */}
        <div className="flex flex-col flex-1 justify-between p-5 gap-5">
          <div className="space-y-2">
            <div className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500">
              {enrolledDateStr}
            </div>
            <h3 className="font-display font-bold text-lg text-zinc-950 dark:text-zinc-50 line-clamp-2 leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
              {pathway.title}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
              {pathway.shortDescription || pathway.description || "Structured modular learning pathway."}
            </p>
          </div>

          <div className="space-y-3">
            {/* Clean Progress Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-600 to-violet-500 rounded-full transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {formatWeekDurationLabel(currentWeekNum, pathwayContent?.courses?.[0] || pathway)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{buttonLabel}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function EnrolledCoursesPage() {
  useSearchParams();
  const { isAuthenticated } = useSelector((state: any) => state.auth);

  const { data: myPathways = [], isLoading } = useGetMyPathwaysQuery(undefined, {
    skip: !isAuthenticated,
    refetchOnMountOrArgChange: true,
  });

  const { data: submissionsData = [] } = useGetStudentSubmissionsQuery(undefined, {
    skip: !isAuthenticated,
  });

  const displayCourses = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const item of myPathways) {
      const p = item.pathway || item;
      if (!p) continue;
      const rawId = p.id || p.slug || "";
      const canonId = rawId === "course1" || p.slug === "course1" ? "cs-agentic" : rawId;
      if (canonId && seen.has(canonId)) continue;
      if (canonId) seen.add(canonId);
      list.push({
        ...item,
        pathway: item.pathway
          ? {
              ...item.pathway,
              id: canonId,
              slug: item.pathway.slug === "course1" ? "cs-agentic" : item.pathway.slug,
            }
          : item.pathway,
      });
    }
    return list;
  }, [myPathways]);

  const totalEnrolled = displayCourses.length;

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] dark:bg-[#09090B]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>My Learning</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tracking-[-0.025em]">
              Courses
            </h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Structured pathways and modules you are actively enrolled in.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-[#111113] text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 self-start sm:self-auto tabular-nums">
            <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              {totalEnrolled} {totalEnrolled === 1 ? "Enrolled" : "Enrolled"}
            </span>
          </span>
        </div>

        {/* Courses Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] overflow-hidden animate-pulse"
              >
                <div className="h-32 bg-zinc-200 dark:bg-zinc-800" />
                <div className="p-5 space-y-3">
                  <div className="h-3 w-24 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-5 w-3/4 bg-zinc-200 dark:bg-zinc-800 rounded" />
                  <div className="h-3 w-full bg-zinc-100 dark:bg-zinc-800/60 rounded" />
                  <div className="h-1.5 w-full bg-zinc-100 dark:bg-zinc-800 rounded-full mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : totalEnrolled === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-white dark:bg-[#111113] p-12 text-center space-y-3 max-w-md mx-auto">
            <div className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              No enrolled courses yet
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Once you are enrolled in a pathway, it will appear here.
            </p>
            <Link to="/" className="inline-block pt-1">
              <Button variant="primary" size="sm">
                Back to Dashboard
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {displayCourses.map((item, idx) => (
              <CourseCard
                key={item.pathway?.id || item.id || idx}
                item={item}
                submissionsData={submissionsData}
                index={idx}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
