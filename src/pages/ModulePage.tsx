import React, { useMemo } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  BookOpen,
  PlayCircle,
  FileQuestion,
  Code2,
  ClipboardList,
  Video as VideoIcon,
  CheckCircle2,
  Clock,
  Lock,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Play,
  Calendar,
  AlertCircle,
} from "lucide-react";
import {
  useGetPathwayContentQuery,
  useGetStudentProgressQuery,
  useGetStudentSubmissionsQuery,
  useMarkLessonProgressMutation,
  useRecordModuleVisitMutation,
} from "../store/apiSlice";
import { getCurriculum } from "../constants/curriculumData";
import { cleanLessonTitle } from "../utils/formatContent";
import { formatWeekTitle } from "../utils/courseFlow";
import { formatIstDisplay } from "../utils/timezone";
import {
  allowDevCurriculumFallback,
  filterVisibleModules,
  isStudentVisible,
} from "../utils/curriculumVisibility";
import Spinner from "../components/ui/Spinner";
import NotFoundPage from "./NotFoundPage";
import BackButton from "../components/common/BackButton";

export default function ModulePage() {
  const { pathwayId, moduleId } = useParams<{ pathwayId: string; moduleId: string }>();
  const navigate = useNavigate();

  // 1. Fetch pathway and curriculum data
  const {
    data: pathwayData,
    isLoading: isPathwayLoading,
    error: pathwayError,
  } = useGetPathwayContentQuery(pathwayId || "", {
    skip: !pathwayId,
    refetchOnMountOrArgChange: true,
  });

  const { data: progressData } = useGetStudentProgressQuery(pathwayId || "", {
    skip: !pathwayId,
  });

  const { data: submissionsData } = useGetStudentSubmissionsQuery(pathwayId || "", {
    skip: !pathwayId,
  });
  const [recordModuleVisit] = useRecordModuleVisitMutation();
  const [markLessonProgress] = useMarkLessonProgressMutation();
  const [toggleHints, setToggleHints] = React.useState<Record<string, string>>({});
  const [expandedLectures, setExpandedLectures] = React.useState<Record<string, boolean>>({});
  const recordedVisitRef = React.useRef<string>("");

  const allowCurriculumFallback = allowDevCurriculumFallback();

  const canonical = useMemo(
    () => getCurriculum(pathwayId || ""),
    [pathwayId]
  );

  const completedLessonIds: string[] = useMemo(() => {
    return progressData?.completedLessonIds || [];
  }, [progressData]);

  // 2. Build modules list strictly scoped to this pathway
  const courses = pathwayData?.courses || [];
  const modules = useMemo(() => {
    const normalizedPathway = (pathwayId || "").toLowerCase();
    const validCourseModules = filterVisibleModules(courses, pathwayId);

    if (validCourseModules.length > 0) {
      return validCourseModules.map((m: any, idx: number) => {
        const backendLessons = (m.lessons || []).filter(isStudentVisible);

        const isModLocked = !!(
          m.isLocked ||
          (m.unlockAt && new Date(m.unlockAt).getTime() > Date.now())
        );

        return {
          id: String(m.id || `mod-${idx}`),
          slug: m.slug || `mod-${idx}`,
          title: m.title || `Module ${idx + 1}`,
          description: m.description || "",
          position: m.position || idx + 1,
          unlockAt: m.unlockAt || null,
          lockAt: m.lockAt || null,
          isLocked: isModLocked,
          isScheduleLocked: !!(m.unlockAt && new Date(m.unlockAt).getTime() > Date.now()),
          items: backendLessons.map((l: any, lIdx: number) => {
            let parsedContent: any = null;
            if (l.content && typeof l.content === "string" && l.content.startsWith("{")) {
              try {
                parsedContent = JSON.parse(l.content);
              } catch {
                parsedContent = null;
              }
            }

            const curMode = (
              l.curriculumMode ||
              parsedContent?.curriculumMode ||
              parsedContent?.category ||
              l.category ||
              ""
            ).toUpperCase();
            const cType = (l.contentType || parsedContent?.type || "").toUpperCase();
            const testType = (l.testType || parsedContent?.testType || "").toUpperCase();
            const pracType = (l.practiceType || parsedContent?.practiceType || "").toUpperCase();

            const isLive =
              curMode === "LIVE" ||
              cType === "LIVE" ||
              l.type === "live" ||
              l.category === "LIVE" ||
              l.id?.includes("_live");

            const isExplicitTest = curMode === "TEST" || parsedContent?.category === "TEST";
            const isExplicitPractice = curMode === "PRACTICE" || parsedContent?.category === "PRACTICE";

            const hasRealVideo = !!(l.videoUrl?.trim() || parsedContent?.videoUrl?.trim());
            const isVideo =
              !isLive &&
              hasRealVideo &&
              (cType === "VIDEO" || curMode === "LECTURE" || parsedContent?.category === "LECTURE");

            const isQuiz =
              !isLive &&
              !isVideo &&
              (cType === "QUIZ" || pracType === "MCQ" || l.id?.includes("_quiz"));

            const isCoding =
              !isLive &&
              !isVideo &&
              !isQuiz &&
              (testType === "CODING_TEST" || cType === "CODING_TEST" || l.id?.includes("_code") || l.id?.includes("_lab"));

            const isAssignment =
              !isLive &&
              !isVideo &&
              !isQuiz &&
              !isCoding &&
              (cType === "ASSIGNMENT" ||
                cType === "VIDEO_TEST" ||
                cType === "SUBJECTIVE_TEST" ||
                testType === "VIDEO_TEST" ||
                testType === "SUBJECTIVE_TEST" ||
                l.id?.includes("_assign"));

            const isLessonLocked = !!(
              isModLocked ||
              l.isLocked ||
              (l.unlockAt && new Date(l.unlockAt).getTime() > Date.now())
            );

            const isFolder =
              cType === "FOLDER" ||
              curMode === "FOLDER" ||
              l.category === "FOLDER" ||
              l.type === "folder";

            const resolvedType = isFolder
              ? ("folder" as const)
              : isLive
              ? ("live" as const)
              : isVideo
              ? ("video" as const)
              : isQuiz
              ? ("quiz" as const)
              : isCoding
              ? ("coding_test" as const)
              : isAssignment
              ? ("assignment" as const)
              : ("reading" as const);

            return {
              id: String(l.id || `les-${lIdx}`),
              title: l.title || `Content ${lIdx + 1}`,
              duration: "",
              type: resolvedType as any,
              category: isFolder ? "FOLDER" : curMode || (isVideo ? "LECTURE" : isQuiz || isCoding ? "PRACTICE" : "READING"),
              folderId: parsedContent?.folderId || l.folderId || null,
              unlockAt: l.unlockAt || null,
              lockAt: l.lockAt || null,
              isLocked: isLessonLocked,
              videoUrl: l.videoUrl || parsedContent?.videoUrl || "",
              description: l.description || l.content || "",
            };
          }),
        };
      });
    }

    // Fallback to canonical curriculum if enabled and DB empty
    if (allowCurriculumFallback && canonical.modules && canonical.modules.length > 0) {
      return canonical.modules.map((m, idx) => ({
        ...m,
        id: String(m.id?.startsWith(normalizedPathway) ? m.id : `${normalizedPathway}-${m.id || `week-${idx + 1}`}`),
        slug: `${normalizedPathway}-week-${idx + 1}`,
        position: idx + 1,
        items: (m.items || []).map((it, iIdx) => ({
          ...it,
          id: String(it.id?.startsWith(normalizedPathway) ? it.id : `${normalizedPathway}-${it.id || `les-${idx + 1}-${iIdx + 1}`}`),
          type: it.type || "reading",
          videoUrl: it.videoUrl && !it.videoUrl.includes("dQw4w9WgXcQ") ? it.videoUrl : "",
        })),
      }));
    }

    return [];
  }, [courses, pathwayId, allowCurriculumFallback, canonical]);

  // Loading state
  // 3. Find current module strictly by ID or slug within this pathway
  const targetModId = moduleId?.trim().toLowerCase();
  const currentModule = modules.find((m) => {
    const mId = m.id.toLowerCase();
    const mSlug = (m.slug || "").toLowerCase();
    return (
      mId === targetModId ||
      mSlug === targetModId ||
      mId === `mod_${targetModId}` ||
      mId === `${pathwayId}-${targetModId}`
    );
  });

  // Record last-opened module on server when an unlocked module is viewed
  React.useEffect(() => {
    if (!pathwayId || !currentModule?.id || currentModule.isLocked) return;
    const visitKey = `${pathwayId}:${currentModule.id}`;
    if (recordedVisitRef.current === visitKey) return;
    recordedVisitRef.current = visitKey;
    recordModuleVisit({ pathwayId, moduleId: currentModule.id });
  }, [pathwayId, currentModule?.id, currentModule?.isLocked, recordModuleVisit]);

  if (isPathwayLoading && modules.length === 0) {
    return (
      <div className="min-h-[calc(100vh-4rem)] max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <BackButton to={`/learn/${pathwayId}`} label="Back to course" />
        <div className="py-16 flex flex-col items-center justify-center space-y-4">
          <Spinner size="lg" />
          <p className="text-sm font-semibold text-zinc-500">Loading module curriculum...</p>
        </div>
      </div>
    );
  }

  // Error / Access Denied
  if (pathwayError) {
    const is403 = (pathwayError as any)?.status === 403;
    return (
      <div className="min-h-[calc(100vh-4rem)] max-w-md mx-auto px-4 py-20 text-center space-y-4">
        <div className="flex justify-start">
          <BackButton to="/enrolled" label="Back to my courses" />
        </div>
        <div className="w-12 h-12 mx-auto rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          {is403 ? "Course Access Required" : "Unable to Load Module"}
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
          {is403
            ? "You do not have an active enrollment in this course. Please contact academic support or enroll to access this module."
            : "An unexpected error occurred while loading this curriculum module."}
        </p>
        <BackButton to="/enrolled" label="Back to My Courses" variant="pill" />
      </div>
    );
  }

  // Module not found in this course -> 404
  if (!currentModule) {
    return (
      <div className="min-h-[calc(100vh-4rem)] max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <BackButton to={`/learn/${pathwayId}`} label="Back to course" />
        <NotFoundPage />
      </div>
    );
  }

  const courseTitle = pathwayData?.pathway?.title || canonical.title || "Course Curriculum";
  const cleanModuleTitle = formatWeekTitle(
    currentModule.title,
    Math.max(0, modules.findIndex((m) => m.id === currentModule.id))
  );
  const moduleLessons = currentModule.items || [];
  const trackableLessons = moduleLessons.filter((l: any) => l.type !== "folder" && l.category !== "FOLDER");
  const totalLessons = trackableLessons.length;
  const completedCount = trackableLessons.filter((l) => completedLessonIds.includes(l.id)).length;
  const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="min-h-[calc(100dvh-4rem)] bg-zinc-50/50 dark:bg-[#070A11] text-zinc-900 dark:text-zinc-100 pb-20 scroll-pt-20">
      {/* 1. Compact Sticky Top Bar: at most 56px high on mobile */}
      <div className="bg-white/95 dark:bg-[#0B1120]/95 border-b border-zinc-200/80 dark:border-zinc-800/80 sticky top-[var(--nav-h,4rem)] z-20 backdrop-blur-md h-14 flex items-center">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 w-full flex items-center justify-between gap-3">
          {/* Left: BackButton and Breadcrumbs */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
            <BackButton
              to={`/learn/${pathwayId}`}
              label="Back to course"
              compactOnMobile={true}
              className="text-xs"
            />
            <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 shrink-0 hidden sm:block" />

            {/* Mobile Breadcrumb: Clean parent title */}
            <div className="sm:hidden min-w-0 flex-1 flex items-center gap-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="truncate font-semibold text-zinc-700 dark:text-zinc-300">
                {courseTitle}
              </span>
            </div>

            {/* Desktop Full Breadcrumbs Navigation */}
            <nav aria-label="Breadcrumb" className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 min-w-0">
              <Link to="/enrolled" className="hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors shrink-0">
                Courses
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <Link
                to={`/learn/${pathwayId}`}
                className="hover:text-blue-600 dark:hover:text-blue-400 font-medium truncate max-w-xs transition-colors"
              >
                {courseTitle}
              </Link>
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="font-bold text-zinc-900 dark:text-zinc-100 truncate">{cleanModuleTitle}</span>
            </nav>
          </div>

          {/* Right: Quick Progress Indicator (Compact on Mobile) */}
          {!currentModule.isLocked && totalLessons > 0 && (
            <div className="shrink-0 flex items-center gap-2 bg-zinc-50 dark:bg-zinc-900/60 px-2.5 py-1 rounded-xl border border-zinc-200/80 dark:border-zinc-800">
              <span className="text-xs font-bold font-mono text-zinc-700 dark:text-zinc-300">
                {completedCount}/{totalLessons}
              </span>
              <div className="w-12 sm:w-16 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-300"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Scrollable Module Hero Header (Scrolls away with content) */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-2">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-2xl font-black tracking-tight text-zinc-900 dark:text-white">
              {cleanModuleTitle}
            </h1>
            {currentModule.isLocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Locked</span>
              </span>
            )}
          </div>
          {(currentModule as any).description && (
            <p className="text-sm text-zinc-500 dark:text-zinc-400 leading-relaxed max-w-2xl">
              {(currentModule as any).description}
            </p>
          )}
        </div>
      </div>

      {/* 3. Main Module Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-2 space-y-6">
        {/* Module Lock Notice */}
        {currentModule.isLocked ? (
          <div className="p-8 text-center bg-white dark:bg-[#0B1120] rounded-3xl border border-amber-300/60 dark:border-amber-900/40 shadow-xs space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">This module is currently locked</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {currentModule.unlockAt
                ? `Content will become available on ${formatIstDisplay(currentModule.unlockAt)}.`
                : "This module has not yet been unlocked by the instructor."}
            </p>
            <div className="pt-2">
              <BackButton
                to={`/learn/${pathwayId}`}
                label="Return to Course Overview"
                variant="pill"
              />
            </div>
          </div>
        ) : totalLessons === 0 ? (
          /* Empty State: Content Coming Soon */
          <div className="p-12 text-center bg-white dark:bg-[#0B1120] rounded-3xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Clock className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">Content coming soon</h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Lectures and interactive activities for this module are being prepared by the course instructor.
            </p>
            <div className="pt-2">
              <BackButton
                to={`/learn/${pathwayId}`}
                label="Return to Course Overview"
                variant="pill"
              />
            </div>
          </div>
        ) : (
          /* Ordered List of Module Lessons & Content */
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-500 uppercase tracking-wider px-1">
              <span>Lessons & Content</span>
              <span>{totalLessons} items</span>
            </div>

            <div className="space-y-3">
              {(() => {
                const isChildType = (t?: string) =>
                  t === "quiz" || t === "assignment" || t === "coding_test";
                const isFolderItem = (l: any) => l?.type === "folder" || l?.category === "FOLDER";
                type Group = { parent: (typeof moduleLessons)[number] | null; items: typeof moduleLessons };

                const folderChildrenMap: Record<string, typeof moduleLessons> = {};
                const folderIds = new Set<string>();
                for (const l of moduleLessons) {
                  if (isFolderItem(l)) {
                    folderIds.add(l.id);
                    folderChildrenMap[l.id] = [];
                  }
                }
                for (const l of moduleLessons as any[]) {
                  if (!isFolderItem(l) && l.folderId && folderIds.has(l.folderId)) {
                    folderChildrenMap[l.folderId].push(l);
                  }
                }

                const groups: Group[] = [];
                for (const l of moduleLessons as any[]) {
                  if (isFolderItem(l)) {
                    groups.push({ parent: l, items: folderChildrenMap[l.id] || [] });
                  } else if (l.folderId && folderIds.has(l.folderId)) {
                    continue;
                  } else if (!isChildType(l.type)) {
                    groups.push({ parent: l, items: [] });
                  } else if (
                    groups.length > 0 &&
                    groups[groups.length - 1].parent &&
                    !isFolderItem(groups[groups.length - 1].parent)
                  ) {
                    groups[groups.length - 1].items.push(l);
                  } else {
                    groups.push({ parent: null, items: [l] });
                  }
                }

                const renderActivityCard = (
                  lesson: (typeof moduleLessons)[number],
                  isChild = false,
                  childCount = 0,
                  isExpanded = false,
                  onToggleExpand?: () => void,
                  derivedCompleted?: boolean
                ) => {
                  const isFolder = isFolderItem(lesson);
                  const isCompleted =
                    derivedCompleted !== undefined
                      ? derivedCompleted
                      : completedLessonIds.includes(lesson.id);
                  const isLocked = lesson.isLocked || currentModule.isLocked;
                  const playerUrl = `/learn/${pathwayId}?module=${currentModule.id}&lesson=${lesson.id}`;

                  let IconComponent = BookOpen;
                  let iconColor = "text-blue-500";
                  if (isFolder) {
                    IconComponent = BookOpen;
                    iconColor = "text-teal-500";
                  } else if (lesson.type === "video") {
                    IconComponent = PlayCircle;
                    iconColor = "text-sky-500";
                  } else if (lesson.type === "quiz") {
                    IconComponent = FileQuestion;
                    iconColor = "text-purple-500";
                  } else if (lesson.type === "coding_test") {
                    IconComponent = Code2;
                    iconColor = "text-amber-500";
                  } else if (lesson.type === "assignment") {
                    IconComponent = ClipboardList;
                    iconColor = "text-amber-500";
                  } else if (lesson.type === "live") {
                    IconComponent = VideoIcon;
                    iconColor = "text-rose-500";
                  }

                  let actionLabel = "Start";
                  if (isCompleted) {
                    actionLabel = "Review";
                  } else if (lesson.type === "video") {
                    actionLabel = "Watch";
                  } else if (lesson.type === "quiz") {
                    actionLabel = "Take Quiz";
                  } else if (lesson.type === "coding_test" || lesson.type === "assignment") {
                    actionLabel = "Start Lab";
                  } else if (lesson.type === "live") {
                    actionLabel = "Join";
                  }

                  return (
                    <div
                      key={lesson.id}
                      data-testid={isFolder ? `lesson-accordion-${lesson.id}` : "activity-card"}
                      onClick={() => {
                        if (isLocked) return;
                        if (isFolder && onToggleExpand) {
                          onToggleExpand();
                          return;
                        }
                        navigate(playerUrl);
                      }}
                      className={`group flex items-center justify-between gap-3 ${
                        isChild ? "p-2.5 sm:p-3 rounded-xl" : "p-3 sm:p-4 rounded-2xl"
                      } border transition-all duration-150 ${
                        isLocked
                          ? "bg-zinc-100/50 dark:bg-zinc-900/30 border-zinc-200/60 dark:border-zinc-800/40 opacity-70 cursor-not-allowed"
                          : isCompleted
                          ? "bg-zinc-50/80 dark:bg-[#070D18]/60 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-2xs cursor-pointer"
                          : "bg-white dark:bg-[#0B1120] border-zinc-200/80 dark:border-zinc-800 hover:border-blue-500/50 dark:hover:border-blue-500/50 shadow-2xs cursor-pointer active:scale-[0.99]"
                      }`}
                    >
                      {/* Left: Status Icon + Title + Meta */}
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="shrink-0 flex items-center justify-center">
                          {isLocked ? (
                            <div className="w-10 h-10 flex items-center justify-center">
                              <Lock className="w-4 h-4 text-zinc-400" />
                            </div>
                          ) : (
                            <button
                              type="button"
                              data-testid={`toggle-complete-${lesson.id}`}
                              aria-pressed={isCompleted}
                              aria-label={
                                isCompleted
                                  ? `Mark ${cleanLessonTitle(lesson.title)} incomplete`
                                  : `Mark ${cleanLessonTitle(lesson.title)} complete`
                              }
                              onClick={async (e) => {
                                e.stopPropagation();
                                if (isFolder) {
                                  onToggleExpand?.();
                                  return;
                                }
                                try {
                                  await markLessonProgress({
                                    lessonId: lesson.id,
                                    pathwayId,
                                    isCompleted: !isCompleted,
                                  }).unwrap();
                                } catch (err: any) {
                                  const msg = err?.data?.error || err?.data?.message || "Submit to complete";
                                  setToggleHints((prev) => ({ ...prev, [lesson.id]: msg }));
                                  setTimeout(() => {
                                    setToggleHints((prev) => {
                                      const copy = { ...prev };
                                      delete copy[lesson.id];
                                      return copy;
                                    });
                                  }, 3000);
                                }
                              }}
                              className="w-10 h-10 -ml-1 rounded-full flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition-colors cursor-pointer"
                              title={
                                isFolder
                                  ? isCompleted
                                    ? "All content completed"
                                    : "Expand lesson"
                                  : isCompleted
                                  ? "Completed (click to untick)"
                                  : "Mark complete"
                              }
                            >
                              {isCompleted ? (
                                <CheckCircle2 className="w-5 h-5 text-emerald-500 fill-emerald-500/10" />
                              ) : (
                                <div className="w-5 h-5 rounded-full border-2 border-zinc-300 dark:border-zinc-700" />
                              )}
                            </button>
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <IconComponent className={`w-4 h-4 shrink-0 ${iconColor}`} />
                            <h3
                              className={`${
                                isChild ? "text-xs sm:text-sm font-semibold" : "text-sm sm:text-base font-bold"
                              } truncate ${
                                isCompleted
                                  ? "text-zinc-600 dark:text-zinc-400"
                                  : "text-zinc-900 dark:text-zinc-100"
                              }`}
                            >
                              {cleanLessonTitle(lesson.title)}
                            </h3>
                            {toggleHints[lesson.id] && (
                              <span
                                data-testid={`complete-hint-${lesson.id}`}
                                className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md shrink-0"
                              >
                                {toggleHints[lesson.id]}
                              </span>
                            )}
                          </div>
                          {lesson.unlockAt && isLocked && (
                            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 font-medium">
                              <span className="text-amber-600 dark:text-amber-400 font-bold">
                                Unlocks on {formatIstDisplay(lesson.unlockAt)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Right: Dropdown Toggle / Action Button */}
                      <div className="shrink-0 flex items-center justify-end gap-2">
                        {isFolder ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleExpand?.();
                            }}
                            aria-expanded={isExpanded}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <span>{childCount} {childCount === 1 ? "item" : "items"}</span>
                            <ChevronDown
                              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                isExpanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                        ) : (
                          <>
                            {!isChild && childCount > 0 && onToggleExpand && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onToggleExpand();
                                }}
                                aria-expanded={isExpanded}
                                aria-label={isExpanded ? "Collapse lesson content" : "Expand lesson content"}
                                className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-semibold text-xs flex items-center gap-1 transition-colors cursor-pointer"
                              >
                                <span>{childCount}</span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                    isExpanded ? "rotate-180" : ""
                                  }`}
                                />
                              </button>
                            )}
                            {isLocked ? (
                              <div
                                className="min-h-[44px] px-3 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 font-bold text-xs flex items-center justify-center gap-1.5 select-none"
                              >
                                <Lock className="w-3.5 h-3.5" />
                                <span className="hidden xs:inline">Locked</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(playerUrl);
                                }}
                                aria-label={`${actionLabel} ${cleanLessonTitle(lesson.title)}`}
                                className={`${
                                  isChild ? "min-h-[38px] px-3 py-1.5" : "min-h-[44px] px-3.5 sm:px-4 py-2"
                                } rounded-xl bg-blue-600 group-hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer`}
                              >
                                <span>{actionLabel}</span>
                                <Play className="w-3 h-3 fill-current" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  );
                };

                return groups.map((grp, gIdx) => {
                  if (!grp.parent) {
                    return grp.items.map((item) => renderActivityCard(item, false));
                  }
                  const parentId = grp.parent.id || String(gIdx);
                  const isExpanded = Boolean(expandedLectures[parentId]);
                  const isFolder = isFolderItem(grp.parent);
                  const derivedCompleted = isFolder
                    ? grp.items.length > 0
                      ? grp.items.every((c) => completedLessonIds.includes(c.id))
                      : completedLessonIds.includes(grp.parent.id)
                    : undefined;

                  return (
                    <div
                      key={parentId}
                      className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white/60 dark:bg-[#0B1120]/60 p-2 sm:p-2.5 space-y-1"
                    >
                      {renderActivityCard(
                        grp.parent,
                        false,
                        grp.items.length,
                        isExpanded,
                        () => setExpandedLectures((prev) => ({ ...prev, [parentId]: !prev[parentId] })),
                        derivedCompleted
                      )}
                      {grp.items.length > 0 && (
                        <div
                          className={`grid transition-all duration-200 ease-out ${
                            isExpanded ? "grid-rows-[1fr] opacity-100 pt-1.5" : "grid-rows-[0fr] opacity-0"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <div className="ml-4 sm:ml-6 pl-3 border-l-2 border-blue-200 dark:border-blue-800/70 space-y-1.5 pb-1">
                              {grp.items.map((child) => renderActivityCard(child, true))}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
