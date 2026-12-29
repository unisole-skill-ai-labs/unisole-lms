import React, { useState, useMemo, useEffect, useRef, startTransition } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import { motion } from "framer-motion";
import { prefetchByPath } from "../utils/routePrefetch";
import { ProgressRing } from "../components/ui/Sparkline";
import {
  Play,
  ArrowRight,
  Calendar as CalendarIcon,
  Clock,
  FileQuestion,
  FileText,
  Video,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  ChevronDown,
  RefreshCw,
  BookOpen,
  Radio,
  AlertCircle,
  Lock,
} from "lucide-react";
import { formatIstDisplay } from "../utils/timezone";
import AttendanceChartsCard from "../components/lms/AttendanceChartsCard";
import { TelegramConnectBanner } from "../components/TelegramAlertsCard";
import {
  allowDevCurriculumFallback,
  filterVisibleModules,
  isStudentVisible,
} from "../utils/curriculumVisibility";
import { getCurriculum } from "../constants/curriculumData";
import {
  useGetMyPathwaysQuery,
  useGetDashboardSummaryQuery,
  useGetMeQuery,
} from "../store/apiSlice";
import { cleanLessonTitle } from "../utils/formatContent";
import { formatWeekDurationLabel } from "../utils/courseFlow";
import {
  getCourseFlowStats,
  formatWeekTitle,
  getCountdownText,
  getLiveJoinStatus,
  getStudentFirstName,
  formatDateStandard,
} from "../utils/courseFlow";

// Isolated Minute-by-minute countdown badge (A3: prevents entire dashboard from re-rendering every minute)
const LiveCountdownBadge = React.memo(function LiveCountdownBadge({
  targetDate,
  isLive,
}: {
  targetDate?: string | null;
  isLive?: boolean;
}) {
  const [countdown, setCountdown] = useState<string | null>(targetDate ? getCountdownText(targetDate) : null);

  useEffect(() => {
    if (!targetDate) return;
    setCountdown(getCountdownText(targetDate));
    const timer = setInterval(() => {
      setCountdown(getCountdownText(targetDate));
    }, 60000);
    return () => clearInterval(timer);
  }, [targetDate]);

  if (!countdown) return null;

  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
        isLive
          ? "bg-rose-500 text-white animate-pulse"
          : "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
      }`}
    >
      {countdown}
    </span>
  );
});

export default function DashboardPage() {
  const { isAuthenticated, user } = useSelector((state: any) => state.auth);
  const navigate = useNavigate();

  // 1. Enrolled Programs
  const {
    data: myPathways = [],
    isLoading: isPathwaysLoading,
    isError: isPathwaysError,
    refetch: refetchPathways,
  } = useGetMyPathwaysQuery(undefined, { skip: !isAuthenticated });

  const enrolledCourses = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const item of myPathways) {
      const p = item.pathway || item;
      if (!p || (!p.title && !p.name)) continue;
      const rawId = p.id || p.slug || "";
      const canonId = (rawId === "course1" || p.slug === "course1") ? "cs-agentic" : rawId;
      if (canonId && seen.has(canonId)) continue;
      if (canonId) seen.add(canonId);
      list.push({
        ...p,
        id: canonId,
        slug: p.slug === "course1" ? "cs-agentic" : p.slug,
      });
    }
    return list;
  }, [myPathways]);

  // Selected active program (defaults to first enrolled program or "cs-agentic")
  const [selectedProgramId, setSelectedProgramId] = useState<string>("");
  const [programDropdownOpen, setProgramDropdownOpen] = useState(false);

  const activeProgram = useMemo(() => {
    if (selectedProgramId) {
      const match = enrolledCourses.find((c: any) => (c.id || c.slug) === selectedProgramId);
      if (match) return match;
    }
    return (
      enrolledCourses[0] || {
        id: "cs-agentic",
        slug: "cs-agentic",
        title: "AI Agent Engineering",
      }
    );
  }, [enrolledCourses, selectedProgramId]);

  const currentProgramId = activeProgram.id || activeProgram.slug || "cs-agentic";
  const programTitle = activeProgram.title || activeProgram.name || "AI Agent Engineering";

  // 2. Aggregated Single Endpoint (B2) - Reduces mobile dashboard requests from 5 to 1
  const {
    data: summaryData,
    isLoading: isSummaryLoading,
    isError: isContentError,
    refetch: refetchSummary,
  } = useGetDashboardSummaryQuery(currentProgramId, { skip: !currentProgramId || !isAuthenticated });

  const pathwayContent = summaryData?.pathwayContent;
  const progressData = summaryData?.progress;
  const submissionsData = summaryData?.submissions;
  const activitiesData = summaryData?.activities;
  const calendarEvents = summaryData?.calendarEvents || [];

  const isContentLoading = isSummaryLoading && !pathwayContent;
  const isProgressLoading = isSummaryLoading && !progressData;
  const isActivitiesLoading = isSummaryLoading && !activitiesData;

  const refetchContent = refetchSummary;
  const refetchProgress = refetchSummary;
  const refetchSubmissions = refetchSummary;
  const refetchActivities = refetchSummary;
  const refetchCalendar = refetchSummary;

  const allowCurriculumFallback = allowDevCurriculumFallback();

  const canonical = useMemo(
    () => getCurriculum(currentProgramId),
    [currentProgramId]
  );

  // Shared Course Flow computation (Single source of truth)
  const modules = useMemo(() => {
    const rawModules = filterVisibleModules(pathwayContent?.courses || [], currentProgramId).map((m: any) => ({
      ...m,
      lessons: (m.lessons || []).filter(isStudentVisible),
    }));
    if (rawModules.length > 0) return rawModules;
    if (allowCurriculumFallback && canonical.modules && canonical.modules.length > 0) {
      return canonical.modules;
    }
    return [];
  }, [pathwayContent, currentProgramId, allowCurriculumFallback, canonical]);

  const completedIdsArray: string[] = useMemo(() => {
    return Array.from(new Set((progressData?.completedLessonIds || []) as string[]));
  }, [progressData]);

  const courseFlow = useMemo(() => {
    return getCourseFlowStats(modules, completedIdsArray, submissionsData || []);
  }, [modules, completedIdsArray, submissionsData]);

  // Target module: prefer server-resolved last-opened module (if active & unlocked),
  // then first incomplete unlocked module, then first module.
  const firstIncompleteWeek = useMemo(() => {
    return courseFlow.weekStats.find((ws) => !ws.isCompleted && !ws.isLocked)
      || courseFlow.weekStats.find((ws) => !ws.isCompleted);
  }, [courseFlow.weekStats]);

  const targetWeek = useMemo(() => {
    const serverModId = summaryData?.targetModuleId;
    if (serverModId) {
      const fromServer = courseFlow.weekStats.find(
        (ws) => ws.module?.id === serverModId && !ws.isLocked
      );
      if (fromServer) return fromServer;
    }
    return firstIncompleteWeek || courseFlow.weekStats[0] || null;
  }, [summaryData?.targetModuleId, courseFlow.weekStats, firstIncompleteWeek]);

  const hasModuleHistory = Boolean(summaryData?.hasModuleHistory);
  const isTargetWeekLocked = targetWeek ? targetWeek.isLocked : false;
  const targetWeekNum = targetWeek ? targetWeek.weekNumber : 1;
  const targetWeekTitle = targetWeek ? targetWeek.formattedTitle : "Course Overview";
  const targetWeekProgressPercent = targetWeek ? targetWeek.progressPercent : 0;
  const targetModuleId = targetWeek?.module?.id ? String(targetWeek.module.id) : "";
  const targetModuleUrl = targetModuleId
    ? `/learn/${currentProgramId}/module/${targetModuleId}`
    : `/learn/${currentProgramId}`;
  const hasAnyModules = courseFlow.weekStats.length > 0;

  // Most recent real student activity for the module card
  const recentActivityLabel = useMemo(() => {
    const allItems = modules.flatMap((m: any) => m.items || m.lessons || []);
    const itemById = new Map<string, any>();
    for (const it of allItems) {
      if (it?.id) itemById.set(it.id, it);
    }

    const candidates: Array<{ lessonId: string; ts: number; source: "submission" | "progress" }> = [];
    const progList = Array.isArray(progressData?.completedLessons)
      ? progressData.completedLessons
      : Array.isArray(progressData?.completedLessonIds)
        ? progressData.completedLessonIds
        : Array.isArray(progressData)
          ? progressData
          : [];
    for (const p of progList) {
      if (typeof p === "string") {
        candidates.push({ lessonId: p, ts: 0, source: "progress" });
      } else if (p?.lessonId) {
        const ts = new Date(p.completedAt || p.updatedAt || p.createdAt || 0).getTime() || 0;
        candidates.push({ lessonId: p.lessonId, ts, source: "progress" });
      }
    }
    const subList = Array.isArray(submissionsData) ? submissionsData : [];
    for (const s of subList) {
      const lid = s?.lessonId || s?.assignmentId;
      if (lid) {
        const ts = new Date(s.submittedAt || s.updatedAt || s.createdAt || 0).getTime() || 0;
        candidates.push({ lessonId: lid, ts, source: "submission" });
      }
    }

    candidates.sort((a, b) => b.ts - a.ts);
    const latest = candidates.find((c) => itemById.has(c.lessonId));
    if (!latest) return "";
    const item = itemById.get(latest.lessonId);
    const title = cleanLessonTitle(item.title || "");
    if (item.type === "quiz") return `Attempted quiz: ${title}`;
    if (item.type === "video" || item.category === "LECTURE") return `Watched lecture: ${title}`;
    if (item.type === "assignment" || item.category === "TEST") return `Submitted assignment: ${title}`;
    return `Completed: ${title}`;
  }, [modules, progressData, submissionsData]);

  // Candidate for "Resume last lesson"
  const resumeCandidate = courseFlow.nextIncompleteItem;
  const resumeWeek = courseFlow.nextIncompleteWeek;

  const canResumeLesson = useMemo(() => {
    if (!resumeCandidate || !resumeWeek) return false;
    if (courseFlow.completedActivities === 0 && targetWeekProgressPercent === 0) return false;
    const belongsToCourse = modules.some((m: any) =>
      (m.lessons || m.items || []).some((l: any) => l.id === resumeCandidate.id)
    );
    if (!belongsToCourse) return false;
    if (resumeCandidate.isLocked || resumeWeek.isLocked) return false;
    if (!isStudentVisible(resumeCandidate)) return false;
    return true;
  }, [resumeCandidate, resumeWeek, courseFlow.completedActivities, targetWeekProgressPercent, modules]);

  // Next upcoming live class or deadline with minute-level countdown (B3)
  const upcomingLive = useMemo(() => {
    // Check if courseFlow has an active or upcoming live session
    if (courseFlow.upcomingLiveSession) {
      const { item, details } = courseFlow.upcomingLiveSession;
      const status = getLiveJoinStatus(item, item.unlockAt);
      const countdown = getCountdownText(item.unlockAt);
      return {
        id: item.id,
        title: cleanLessonTitle(item.title),
        dateFormatted: details.dateFormatted,
        timeFormatted: details.timeFormatted,
        userTimeZone: details.userTimeZone,
        meetUrl: details.meetUrl,
        countdown,
        rawTargetDate: item.unlockAt,
        status,
        type: "live",
        lessonId: item.id,
      };
    }

    // Fallback to activitiesData or calendarEvents
    const upcomingList = activitiesData?.upcoming || [];
    const liveActivity = upcomingList.find(
      (a: any) => a.type === "live" || a.category === "LIVE"
    );

    if (liveActivity) {
      const status = getLiveJoinStatus(liveActivity, liveActivity.unlockAt);
      const countdown = getCountdownText(liveActivity.unlockAt);
      return {
        id: liveActivity.id,
        title: cleanLessonTitle(liveActivity.title),
        dateFormatted: formatDateStandard(liveActivity.unlockAt || Date.now(), false),
        timeFormatted: liveActivity.dateText || "6:00 PM",
        userTimeZone: status.userTimeZone,
        meetUrl: liveActivity.meetUrl || status.meetUrl,
        countdown,
        rawTargetDate: liveActivity.unlockAt,
        status,
        type: "live",
        lessonId: liveActivity.lessonId || liveActivity.id,
      };
    }

    const futureCal = calendarEvents.find(
      (ev: any) =>
        ev.event_type === "LIVE_CLASS" &&
        new Date(ev.start_time).getTime() >= Date.now() - 2.5 * 60 * 60 * 1000
    );

    if (futureCal) {
      const status = getLiveJoinStatus(futureCal, futureCal.start_time);
      const countdown = getCountdownText(futureCal.start_time);
      return {
        id: futureCal.id,
        title: cleanLessonTitle(futureCal.title),
        dateFormatted: formatDateStandard(futureCal.start_time, false),
        timeFormatted: new Date(futureCal.start_time).toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),
        userTimeZone: status.userTimeZone,
        meetUrl: futureCal.meet_url || status.meetUrl,
        countdown,
        rawTargetDate: futureCal.start_time,
        status,
        type: "live",
        lessonId: futureCal.lesson_id,
      };
    }

    return null;
  }, [courseFlow.upcomingLiveSession, activitiesData, calendarEvents]);

  // Grouped Pending Activities (B4: Overdue first, max 3 items)
  const { overdueActivities, upcomingActivities, totalPendingCount } = useMemo(() => {
    const missed = activitiesData?.missed || [];
    const upcoming = activitiesData?.upcoming || [];

    const isActivity = (item: any) => {
      const t = (item.type || "").toLowerCase();
      const cat = (item.category || "").toLowerCase();
      return (
        t === "quiz" ||
        t === "assignment" ||
        t === "lab" ||
        cat.includes("quiz") ||
        cat.includes("lab") ||
        cat.includes("assignment") ||
        cat.includes("project")
      );
    };

    const overdueList = missed.filter(isActivity);
    const upcomingList = upcoming.filter(isActivity);

    const overdueSlice = overdueList.slice(0, 3);
    const remainingSlots = Math.max(0, 3 - overdueSlice.length);
    const upcomingSlice = upcomingList.slice(0, remainingSlots);

    return {
      overdueActivities: overdueSlice,
      upcomingActivities: upcomingSlice,
      totalPendingCount: overdueList.length + upcomingList.length,
    };
  }, [activitiesData]);

  // Fetch user profile if name is not yet in redux auth state
  const { data: profileUser, isLoading: isProfileLoading } = useGetMeQuery(undefined, {
    skip: !isAuthenticated || Boolean(user?.name),
  });

  const effectiveUser = user?.name ? user : (profileUser || user);
  const firstName = getStudentFirstName(effectiveUser);
  const isUserLoading = isAuthenticated && !firstName && isProfileLoading;

  // Refresh handler
  const handleRefresh = () => {
    refetchPathways();
    refetchContent();
    refetchProgress();
    refetchSubmissions();
    refetchActivities();
    refetchCalendar();
  };

  // Mobile pull-to-refresh (B5)
  const touchStartY = useRef(0);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY === 0) {
      touchStartY.current = e.touches[0].clientY;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartY.current > 0 && window.scrollY === 0) {
      const distance = e.touches[0].clientY - touchStartY.current;
      if (distance > 70) {
        setIsPullRefreshing(true);
      }
    }
  };

  const handleTouchEnd = () => {
    if (isPullRefreshing) {
      handleRefresh();
      setTimeout(() => setIsPullRefreshing(false), 800);
    }
    touchStartY.current = 0;
  };

  const isInitialLoading = isPathwaysLoading || isContentLoading || isProgressLoading;
  const totalWeeks = courseFlow.weekStats.length;
  const completedWeeks = courseFlow.weekStats.filter((ws) => ws.isCompleted).length;

  return (
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="min-h-[calc(100vh-4rem)] bg-[#FAFAFA] dark:bg-[#09090B] py-6 sm:py-8 transition-colors pb-24 sm:pb-14"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Mobile Pull-to-Refresh Feedback Indicator */}
        {isPullRefreshing && (
          <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-950/40 rounded-xl animate-pulse">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Refreshing curriculum...</span>
          </div>
        )}

        {/* ─── Executive Greeting Header ─── */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
          className="flex flex-col sm:flex-row sm:items-end justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-500 animate-pulse" />
              {programTitle}
            </span>
            {isUserLoading ? (
              <div className="h-9 w-52 bg-zinc-200 dark:bg-zinc-800 rounded-xl animate-pulse" />
            ) : (
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tracking-[-0.025em]">
                {firstName ? `Welcome back, ${firstName}` : "Welcome back"}
              </h1>
            )}
          </div>

          {/* Program Switcher (Rendered only if student has > 1 enrolled program) */}
          {enrolledCourses.length > 1 && (
            <div className="relative sm:w-72">
              <button
                type="button"
                onClick={() => setProgramDropdownOpen((prev) => !prev)}
                className="w-full flex items-center justify-between min-h-[44px] px-3.5 py-2 rounded-xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <div className="min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block leading-tight">
                      Program
                    </span>
                    <span className="text-xs font-semibold text-zinc-950 dark:text-zinc-50 truncate block">
                      {programTitle}
                    </span>
                  </div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform ${
                    programDropdownOpen ? "rotate-180 text-indigo-600" : ""
                  }`}
                />
              </button>

              {programDropdownOpen && (
                <div className="absolute top-full left-0 right-0 mt-1.5 p-1.5 bg-white dark:bg-[#111113] rounded-xl shadow-xl border border-zinc-200 dark:border-zinc-800 z-30 space-y-0.5">
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Switch Program
                  </div>
                  {enrolledCourses.map((c: any) => {
                    const id = c.id || c.slug;
                    const title = c.title || c.name;
                    const isSelected = id === currentProgramId;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setSelectedProgramId(id);
                          setProgramDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-left transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold"
                            : "text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        }`}
                      >
                        <span className="truncate">{title}</span>
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </motion.div>

        {/* ─── Telegram Class Alerts Banner (only shown if not connected yet) ─── */}
        <TelegramConnectBanner />

        {/* ─── Bento Row 1: Dark Hero Spotlight (2 cols) + Quick Stats Stack (1 col) ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {isInitialLoading ? (
            <div className="lg:col-span-2 bg-zinc-900 rounded-2xl p-6 sm:p-8 border border-zinc-800 animate-pulse space-y-4 min-h-[220px]">
              <div className="h-3.5 bg-zinc-800 rounded w-1/4" />
              <div className="h-7 bg-zinc-800 rounded w-2/3" />
              <div className="h-4 bg-zinc-800/60 rounded w-1/2" />
              <div className="h-11 bg-zinc-800 rounded-xl w-44 mt-4" />
            </div>
          ) : isContentError && enrolledCourses.length === 0 ? (
            <div className="lg:col-span-2 bg-white dark:bg-[#111113] rounded-2xl p-8 border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Unable to load course content.
              </p>
              <button
                type="button"
                onClick={handleRefresh}
                className="min-h-[40px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-2 relative overflow-hidden rounded-2xl bg-[#09090B] text-white border border-zinc-800 p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-xl shadow-zinc-950/10"
            >
              {/* Ambient Mesh Glow */}
              <div
                className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full opacity-35 blur-[80px]"
                style={{ background: "radial-gradient(circle, #6366f1 0%, transparent 70%)" }}
              />
              <div
                className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full opacity-25 blur-[80px]"
                style={{ background: "radial-gradient(circle, #8b5cf6 0%, transparent 70%)" }}
              />

              <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                <div className="space-y-2.5 min-w-0">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-indigo-200 ring-1 ring-white/15 backdrop-blur-sm">
                    <span>
                      {isTargetWeekLocked && targetWeek?.module?.unlockAt
                        ? `Unlocks ${formatIstDisplay(targetWeek.module.unlockAt)}`
                        : formatWeekDurationLabel(
                            targetWeekNum,
                            pathwayContent?.courses?.[0] || pathwayContent?.pathway
                          )}
                    </span>
                  </div>

                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-white leading-tight">
                    {targetWeekTitle}
                  </h2>

                  {isTargetWeekLocked ? (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
                      <Lock className="w-3.5 h-3.5" />
                      <span>Unlocks on {formatIstDisplay(targetWeek?.module?.unlockAt)}</span>
                    </div>
                  ) : recentActivityLabel ? (
                    <p className="text-xs sm:text-sm text-zinc-400 truncate max-w-md">
                      {recentActivityLabel}
                    </p>
                  ) : (
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Pick up right where you left off and keep your momentum going.
                    </p>
                  )}
                </div>

                <div className="hidden sm:block shrink-0">
                  <ProgressRing value={targetWeekProgressPercent} size={108} strokeWidth={8} label="done" />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="relative z-10 flex flex-wrap items-center gap-3">
                {!hasAnyModules ? (
                  <button
                    type="button"
                    onClick={() => startTransition(() => navigate(`/learn/${currentProgramId}`))}
                    className="min-h-[42px] px-5 rounded-xl bg-white text-zinc-950 hover:bg-zinc-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <span>Content coming soon</span>
                  </button>
                ) : isTargetWeekLocked ? (
                  <button
                    type="button"
                    disabled
                    className="min-h-[42px] px-5 rounded-xl bg-white/10 text-zinc-400 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-not-allowed border border-white/10"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Locked until {formatIstDisplay(targetWeek?.module?.unlockAt)}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onMouseEnter={() => prefetchByPath(targetModuleUrl)}
                    onTouchStart={() => prefetchByPath(targetModuleUrl)}
                    onFocus={() => prefetchByPath(targetModuleUrl)}
                    onClick={() => startTransition(() => navigate(targetModuleUrl))}
                    className="min-h-[42px] px-5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-indigo-500/30 transition-all cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {!hasModuleHistory && targetWeekNum === 1 && targetWeekProgressPercent === 0
                        ? "Start Learning"
                        : "Continue Learning"}
                    </span>
                  </button>
                )}

                {canResumeLesson && (
                  <button
                    type="button"
                    onClick={() =>
                      startTransition(() =>
                        navigate(`/learn/${currentProgramId}?module=${resumeWeek?.id || ""}&lesson=${resumeCandidate.id}`)
                      )
                    }
                    className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 ring-1 ring-white/15 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer max-w-full"
                  >
                    <span className="truncate">Resume: {cleanLessonTitle(resumeCandidate.title)}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                )}
              </div>
            </motion.div>
          )}

          {/* Right Bento Metric Stack */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
            className="grid grid-cols-2 lg:grid-cols-1 gap-4"
          >
            <div className="bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Modules Completed
                </p>
                <p className="font-display text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-1">
                  {completedWeeks}
                  <span className="text-base font-medium text-zinc-400"> / {totalWeeks || "—"}</span>
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <Link
              to="/activities"
              className="group bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 hover:border-indigo-400/70 dark:hover:border-indigo-500/50 rounded-2xl p-5 flex items-center justify-between gap-3 transition-colors"
            >
              <div>
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Pending Activities
                </p>
                <p className="font-display text-3xl font-bold text-zinc-950 dark:text-zinc-50 tabular-nums mt-1">
                  {totalPendingCount}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Clock className="w-5 h-5" />
              </div>
            </Link>
          </motion.div>
        </div>

        {/* ─── Bento Row 2: Attendance Analytics + Pending Activities ─── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <section className="rounded-2xl overflow-hidden">
            <AttendanceChartsCard compact />
          </section>

          <section className="bg-white dark:bg-[#111113] rounded-2xl p-5 border border-zinc-200/90 dark:border-zinc-800 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Pending Activities
                </h2>
                {totalPendingCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold tabular-nums bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                    {totalPendingCount}
                  </span>
                )}
              </div>
              <Link
                to="/activities"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
              >
                <span>View all</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {isActivitiesLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-16 bg-zinc-100 dark:bg-zinc-800/60 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : overdueActivities.length === 0 && upcomingActivities.length === 0 ? (
              <div className="p-8 rounded-xl bg-zinc-50 dark:bg-zinc-900/50 border border-dashed border-zinc-200 dark:border-zinc-800 text-center space-y-1">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  All caught up!
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  No pending quizzes or assignments right now.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {[...overdueActivities, ...upcomingActivities].slice(0, 5).map((act: any) => {
                  const targetLink = `/learn/${act.pathwayId || currentProgramId}?lesson=${act.lessonId}`;
                  return (
                    <div
                      key={act.id}
                      onClick={() => navigate(targetLink)}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-800/80 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-center gap-3 min-w-0 pr-2">
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                            act.type === "quiz"
                              ? "bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400"
                              : "bg-indigo-100 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
                          }`}
                        >
                          {act.type === "quiz" ? (
                            <FileQuestion className="w-4 h-4 stroke-[1.8]" />
                          ) : (
                            <FileText className="w-4 h-4 stroke-[1.8]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400 truncate">
                            {act.category || (act.type === "quiz" ? "Quiz" : "Assignment")} · {act.moduleTitle || "Course"}
                          </div>
                          <h3 className="text-xs sm:text-sm font-semibold text-zinc-950 dark:text-zinc-50 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                            {cleanLessonTitle(act.title)}
                          </h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(targetLink);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-zinc-950 hover:bg-zinc-800 dark:bg-zinc-50 dark:hover:bg-zinc-200 text-white dark:text-zinc-950 transition-colors shrink-0 cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
