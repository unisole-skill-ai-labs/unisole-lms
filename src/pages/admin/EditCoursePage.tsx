import React, { Suspense, lazy, useState, useEffect, useRef, useMemo } from "react";

const LessonVideoUploadPanel = lazy(() => import("../../components/admin/LessonVideoUploadPanel"));
const AssignmentAttachmentPanel = lazy(() => import("../../components/admin/AssignmentAttachmentPanel"));
const LectureResourcesPanel = lazy(() => import("../../components/admin/LectureResourcesPanel"));
const LessonAiToolsPanel = lazy(() => import("../../components/admin/LessonAiToolsPanel"));
import { useParams, Link, Navigate, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Check,
  Eye,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Bold,
  Italic,
  Code,
  Code2,
  Heading,
  List,
  Link as LinkIcon,
  Paperclip,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  FileCode,
  Loader2,
  PlayCircle,
  FileQuestion,
  Award,
  ClipboardList,
  BookOpen,
  Clock,
  Users,
  UserCheck,
  ShieldAlert,
  X,
  ArrowUp,
  ArrowDown,
  FolderInput,
  Folder,
  FolderPlus,
  FolderOpen,
  FileArchive,
  Download,
  Layers,
  GripVertical,
  MoveUpRight,
  CornerDownRight,
  Lock,
  Unlock,
  Edit3,
  Calendar,
} from "lucide-react";
import {
  useGetAdminCourseByIdQuery,
  useGetAdminAiStatusQuery,
  useGetAdminCourseModulesQuery,
  useAttachAdminCourseModuleMutation,
  useDetachAdminCourseModuleMutation,
  useReorderAdminCourseModulesMutation,
  useCreateAdminModuleMutation,
  useUpdateAdminModuleMutation,
  useGetAdminModuleLessonsQuery,
  useCreateAndAttachAdminModuleLessonMutation,
  useDetachAdminModuleLessonMutation,
  useReorderAdminModuleLessonsMutation,
  useMoveAdminModuleLessonMutation,
  useGetAdminLessonByIdQuery,
  useUpdateAdminLessonMutation,
  useSwitchLessonVideoToLinkMutation,
  useClearAdminCourseModulesMutation,
  useGetAdminStudentsQuery,
  useGetAdminMentorsQuery,
  useAssignMentorMutation,
  useUnassignMentorMutation,
} from "../../store/apiSlice";
import { LessonType, QuizQuestion } from "../../types";
import RichEditor from "../../components/ui/RichEditor";
import { renderMarkdownToHtml } from "../../utils/formatContent";
import {
  toIstDatetimeLocal,
  fromIstDatetimeLocal,
  formatIstDisplay,
  validateScheduleDates,
} from "../../utils/timezone";

export default function EditCoursePage() {
  const { courseId = "" } = useParams();
  const navigate = useNavigate();

  // Queries
  const { data: course, isLoading: isCourseLoading } = useGetAdminCourseByIdQuery(courseId, {
    skip: !courseId,
    refetchOnMountOrArgChange: true,
  });
  const { data: aiStatus } = useGetAdminAiStatusQuery();
  const { data: courseModules = [], isLoading: isModulesLoading, refetch: refetchModules } = useGetAdminCourseModulesQuery(
    courseId,
    { skip: !courseId, refetchOnMountOrArgChange: true }
  );

  // Render modules directly from database
  const displayModules = useMemo(() => {
    return (courseModules || []).filter(
      (m: any) => m && m.title && !m.title.toLowerCase().includes("intro to ai")
    );
  }, [courseModules]);

  // Mutations
  const [createModule] = useCreateAdminModuleMutation();
  const [updateModuleApi] = useUpdateAdminModuleMutation();
  const [attachModule] = useAttachAdminCourseModuleMutation();
  const [detachModule] = useDetachAdminCourseModuleMutation();
  const [reorderModulesApi] = useReorderAdminCourseModulesMutation();
  const [createAndAttachLesson] = useCreateAndAttachAdminModuleLessonMutation();
  const [detachLesson] = useDetachAdminModuleLessonMutation();
  const [reorderLessonsApi] = useReorderAdminModuleLessonsMutation();
  const [moveLessonApi] = useMoveAdminModuleLessonMutation();
  const [updateLessonMutation] = useUpdateAdminLessonMutation();
  const [clearCourseModulesMutation] = useClearAdminCourseModulesMutation();

  // Mentorship & Cohort Allocation State
  const { user } = useSelector((state: any) => state.auth);
  const userRoles = useMemo(() => {
    const primary = user?.role ? String(user.role).toUpperCase() : "";
    const secondary = Array.isArray(user?.roles)
      ? user.roles.map((r: any) => String(r).toUpperCase())
      : Array.isArray(user?.metadata?.roles)
      ? user.metadata.roles.map((r: any) => String(r).toUpperCase())
      : [];
    return [primary, ...secondary];
  }, [user]);

  const isAdmin = userRoles.includes("SUPER_ADMIN") || userRoles.includes("ADMIN");
  const isCourseManager =
    isAdmin ||
    userRoles.includes("COURSE_MANAGER") ||
    userRoles.includes("PROGRAM_MANAGER") ||
    userRoles.includes("COURSE_AUTHOR");
  const isMentor = !isCourseManager && userRoles.includes("MENTOR");
  const canManageCurriculum = isAdmin || isCourseManager;

  const [showMentorsModal, setShowMentorsModal] = useState(false);
  const [cohortMentorId, setCohortMentorId] = useState("");
  const [cohortFeedback, setCohortFeedback] = useState<string | null>(null);

  const { data: courseStudents = [], refetch: refetchCourseStudents } = useGetAdminStudentsQuery(
    { courseId, role: "STUDENT", enrolledOnly: true },
    { skip: !courseId }
  );
  const { data: mentorsList = [] } = useGetAdminMentorsQuery(undefined);
  const [assignMentorApi, { isLoading: isAssigningMentor }] = useAssignMentorMutation();
  const [unassignMentorApi, { isLoading: isUnassigningMentor }] = useUnassignMentorMutation();

  const handleAssignCourseMentor = async (studentId: string, mentorId: string) => {
    try {
      setCohortFeedback(null);
      await assignMentorApi({
        mentorId,
        menteeIds: [studentId],
        courseId,
      }).unwrap();
      refetchCourseStudents();
      setCohortFeedback("Mentor assigned successfully!");
      setTimeout(() => setCohortFeedback(null), 2500);
    } catch (err: any) {
      setCohortFeedback(err?.data?.error || "Failed to assign mentor. Admin access required.");
    }
  };

  const handleUnassignCourseMentor = async (studentId: string) => {
    try {
      setCohortFeedback(null);
      await unassignMentorApi({
        menteeId: studentId,
        courseId,
      }).unwrap();
      refetchCourseStudents();
      setCohortFeedback("Mentor unassigned successfully.");
      setTimeout(() => setCohortFeedback(null), 2500);
    } catch (err: any) {
      setCohortFeedback(err?.data?.error || "Failed to unassign mentor.");
    }
  };

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);
  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Submission Guard States
  const [isAddingModule, setIsAddingModule] = useState(false);
  const [isAddingLesson, setIsAddingLesson] = useState(false);

  // Selected State
  const [activeModuleId, setActiveModuleId] = useState<string | null>(null);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [newModuleTitle, setNewModuleTitle] = useState("");
  const [newModuleUnlockAt, setNewModuleUnlockAt] = useState("");
  const [newModuleLockAt, setNewModuleLockAt] = useState("");
  const [showAddModule, setShowAddModule] = useState(false);
  const [newLessonTitle, setNewLessonTitle] = useState("");
  const [addingLessonForModuleId, setAddingLessonForModuleId] = useState<string | null>(null);
  const [pendingNewLessons, setPendingNewLessons] = useState<any[]>([]);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [savedSnapshotJson, setSavedSnapshotJson] = useState<string>("");
  const [initialNewSnapshotJson, setInitialNewSnapshotJson] = useState<string>("");
  const needsBaselineSyncRef = useRef<string | null>(null);
  const needsNewBaselineSyncRef = useRef<string | null>(null);
  const lastPopulatedKeyRef = useRef<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [showLockControls, setShowLockControls] = useState(false);

  // Active Lesson Form State
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonUnlockAt, setLessonUnlockAt] = useState("");
  const [lessonLockAt, setLessonLockAt] = useState("");
  const [curriculumMode, setCurriculumMode] = useState<"LECTURE" | "PRACTICE" | "TEST" | "FOLDER">("LECTURE");
  const [practiceType, setPracticeType] = useState<"MCQ" | "PROJECT">("MCQ");
  const [testType, setTestType] = useState<"CODING_TEST" | "SUBJECTIVE_TEST" | "VIDEO_TEST" | "PROJECT">("CODING_TEST");
  const [lessonType, setLessonType] = useState<LessonType>("READING");
  const [contentMarkdown, setContentMarkdown] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [durationMinutes, setDurationMinutes] = useState<number | undefined>(undefined);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoMode, setVideoMode] = useState<"HLS" | "LINK">("HLS");
  const [savedVideoProvider, setSavedVideoProvider] = useState<string | null>(null);
  const [externalLinkLabel, setExternalLinkLabel] = useState("");
  const [externalLinkUrl, setExternalLinkUrl] = useState("");
  const [switchToLinkMutation] = useSwitchLessonVideoToLinkMutation();

  // Code Block State
  const [codeLanguage, setCodeLanguage] = useState("typescript");
  const [codeSnippet, setCodeSnippet] = useState("");

  // Quiz State (Practice MCQ)
  const [passingScore, setPassingScore] = useState(70);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);

  // Practice Project & Capstone Assignment State
  const [assignmentInstructions, setAssignmentInstructions] = useState("");
  const [allowedTypes, setAllowedTypes] = useState<("URL" | "GITHUB" | "FILE" | "TEXT")[]>([
    "URL",
    "GITHUB",
  ]);
  const [maxPoints, setMaxPoints] = useState(100);

  // Evaluated Coding Test State
  const [codingStarterCode, setCodingStarterCode] = useState("");
  const [codingLanguage, setCodingLanguage] = useState("python");
  const [codingTestCases, setCodingTestCases] = useState<
    Array<{ input: string; expected: string; isHidden: boolean }>
  >([]);

  // Evaluated Subjective Test State
  const [subjectivePrompt, setSubjectivePrompt] = useState("");
  const [subjectiveRubric, setSubjectiveRubric] = useState("");

  // Evaluated Video Viva Test State
  const [videoPrompt, setVideoPrompt] = useState("");
  const [videoDurationLimitSec, setVideoDurationLimitSec] = useState(180);

  // Attachments State
  const [attachments, setAttachments] = useState<
    Array<{ id: string; name: string; url: string; size?: string }>
  >([]);
  const [newAttachmentName, setNewAttachmentName] = useState("");
  const [newAttachmentUrl, setNewAttachmentUrl] = useState("");
  const [showAddAttachment, setShowAddAttachment] = useState(false);

  // Fetch full details of active lesson (skip for unsaved local items)
  const pendingLesson = useMemo(
    () => pendingNewLessons.find((l) => l.id === activeLessonId) || null,
    [pendingNewLessons, activeLessonId]
  );
  const { data: activeLessonData, refetch: refetchActiveLesson } = useGetAdminLessonByIdQuery(
    activeLessonId || "",
    { skip: !activeLessonId || activeLessonId.startsWith("unsaved_") }
  );

  // Populate editor when active lesson changes (from backend or pending local item)
  useEffect(() => {
    if (!activeLessonId) {
      lastPopulatedKeyRef.current = null;
      return;
    }
    const dataToUse = activeLessonId.startsWith("unsaved_") ? pendingLesson : activeLessonData;
    if (dataToUse && dataToUse.id === activeLessonId && lastPopulatedKeyRef.current !== activeLessonId) {
      lastPopulatedKeyRef.current = activeLessonId;
      setTitleError(null);
      setLinkError(null);
      if (activeLessonId.startsWith("unsaved_")) {
        needsBaselineSyncRef.current = null;
        needsNewBaselineSyncRef.current = activeLessonId;
        setSavedSnapshotJson("");
        setInitialNewSnapshotJson("");
        setSaveStatus("idle");
      } else {
        needsNewBaselineSyncRef.current = null;
        needsBaselineSyncRef.current = dataToUse.id;
      }
      setLessonTitle(dataToUse.title || "");
      setDurationMinutes(
        typeof dataToUse.durationMinutes === "number"
          ? dataToUse.durationMinutes
          : undefined
      );
      setVideoUrl(dataToUse.videoUrl || "");
      setVideoMode("HLS");
      setSavedVideoProvider((dataToUse as any).videoProvider || null);
      const nextUnlock = toIstDatetimeLocal(dataToUse.unlockAt);
      const nextLock = toIstDatetimeLocal(dataToUse.lockAt);
      setLessonUnlockAt(nextUnlock);
      setLessonLockAt(nextLock);
      setShowLockControls(Boolean(nextUnlock || nextLock));

      // Reset lesson-specific fields to defaults so stale state from a previous lesson never leaks
      setCurriculumMode("LECTURE");
      setPracticeType("MCQ");
      setTestType("CODING_TEST");
      setLessonType("READING");
      setContentMarkdown("");
      setContentHtml("");
      setCodeLanguage("typescript");
      setCodeSnippet("");
      setExternalLinkLabel("");
      setExternalLinkUrl("");
      setPassingScore(70);
      setQuestions([]);
      setAssignmentInstructions("");
      setAllowedTypes(["URL", "GITHUB"]);
      setMaxPoints(100);
      setCodingStarterCode("");
      setCodingLanguage("python");
      setCodingTestCases([]);
      setSubjectivePrompt("");
      setSubjectiveRubric("");
      setVideoPrompt("");
      setVideoDurationLimitSec(180);
      setAttachments([]);
      setShowAddAttachment(false);
      setNewAttachmentName("");
      setNewAttachmentUrl("");

      // Try to parse structured content from lesson
      if (dataToUse?.content && dataToUse.content.startsWith("{")) {
        try {
          const parsed = JSON.parse(dataToUse.content);
          if (parsed.curriculumMode) {
            setCurriculumMode(parsed.curriculumMode);
          } else if (parsed.type === "FOLDER" || parsed.category === "FOLDER") {
            setCurriculumMode("FOLDER");
          } else if (parsed.type === "QUIZ" || parsed.type === "quiz") {
            setCurriculumMode("PRACTICE");
            setPracticeType("MCQ");
          } else if (parsed.type === "CODING_TEST" || parsed.testType === "CODING_TEST") {
            setCurriculumMode("TEST");
            setTestType("CODING_TEST");
          } else if (parsed.type === "VIDEO_TEST" || parsed.testType === "VIDEO_TEST") {
            setCurriculumMode("TEST");
            setTestType("VIDEO_TEST");
          } else if (parsed.type === "SUBJECTIVE_TEST" || parsed.testType === "SUBJECTIVE_TEST") {
            setCurriculumMode("TEST");
            setTestType("SUBJECTIVE_TEST");
          } else if (parsed.category === "TEST") {
            setCurriculumMode("TEST");
          } else if (parsed.category === "PRACTICE") {
            setCurriculumMode("PRACTICE");
          } else {
            setCurriculumMode("LECTURE");
          }

          if (parsed.practiceType) setPracticeType(parsed.practiceType);
          if (parsed.testType) setTestType(parsed.testType);

          setLessonType(parsed.type || "READING");
          const rawMd = parsed.contentMarkdown || "";
          const rawHtml = parsed.contentHtml || renderMarkdownToHtml(rawMd);
          setContentMarkdown(rawMd || rawHtml);
          setContentHtml(rawHtml);
          setCodeLanguage(parsed.codeLanguage || "typescript");
          setCodeSnippet(parsed.codeSnippet || "");

          if (parsed.quiz || Array.isArray(parsed.questions)) {
            setPassingScore(parsed.quiz?.passingScorePercent || 70);
            setQuestions(parsed.quiz?.questions || parsed.questions || []);
          }
          if (parsed.assignment) {
            setAssignmentInstructions(parsed.assignment.instructions || "");
            setAllowedTypes(parsed.assignment.allowedTypes || ["URL", "GITHUB"]);
            setMaxPoints(parsed.assignment.maxPoints || 100);
          }
          if (parsed.codingTest) {
            setCodingStarterCode(parsed.codingTest.starterCode || "");
            setCodingLanguage(parsed.codingTest.language || "python");
            if (Array.isArray(parsed.codingTest.testCases)) {
              setCodingTestCases(parsed.codingTest.testCases);
            }
          }
          if (parsed.subjectiveTest) {
            setSubjectivePrompt(parsed.subjectiveTest.prompt || "");
            setSubjectiveRubric(parsed.subjectiveTest.rubrics || "");
          }
          if (parsed.videoTest) {
            setVideoPrompt(parsed.videoTest.prompt || "");
            setVideoDurationLimitSec(parsed.videoTest.maxDurationSec || 180);
          }
          if (parsed.attachments) {
            setAttachments(parsed.attachments);
          }
          if (parsed.externalLink) {
            setExternalLinkLabel(parsed.externalLink.label || "");
            setExternalLinkUrl(parsed.externalLink.url || "");
          }
        } catch {
          const raw = dataToUse.content || "";
          setContentMarkdown(raw);
          setContentHtml(renderMarkdownToHtml(raw));
          setCurriculumMode("LECTURE");
        }
      }
    }
  }, [activeLessonData, pendingLesson, activeLessonId]);

  // Aggregate formData for autosave
  const isLec = curriculumMode === "LECTURE";
  const isPrac = curriculumMode === "PRACTICE";
  const isTst = curriculumMode === "TEST";
  const isFolder = curriculumMode === "FOLDER";

  const resolvedType = isFolder
    ? "FOLDER"
    : isLec
    ? videoUrl ? "VIDEO" : "READING"
    : isPrac
    ? practiceType === "MCQ"
      ? "QUIZ"
      : "ASSIGNMENT"
    : testType === "CODING_TEST"
    ? "CODING_TEST"
    : testType === "VIDEO_TEST"
    ? "VIDEO_TEST"
    : testType === "SUBJECTIVE_TEST"
    ? "SUBJECTIVE_TEST"
    : "ASSIGNMENT";

  const resolvedCategory = isFolder ? "FOLDER" : isPrac ? "PRACTICE" : isTst ? "TEST" : "LECTURE";

  const formData = {
    title: lessonTitle,
    durationMinutes,
    videoUrl,
    unlockAt: lessonUnlockAt,
    lockAt: lessonLockAt,
    type: resolvedType,
    category: resolvedCategory,
    curriculumMode,
    practiceType: isPrac ? practiceType : undefined,
    testType: isTst ? testType : undefined,
    contentMarkdown,
    contentHtml,
    codeLanguage,
    codeSnippet,
    quiz: isPrac && practiceType === "MCQ" ? {
      passingScorePercent: passingScore,
      questions,
    } : undefined,
    assignment: ((isPrac && practiceType === "PROJECT") || (isTst && testType === "PROJECT")) ? {
      instructions: assignmentInstructions,
      allowedTypes,
      maxPoints,
    } : undefined,
    codingTest: isTst && testType === "CODING_TEST" ? {
      starterCode: codingStarterCode,
      language: codingLanguage,
      testCases: codingTestCases,
      maxScore: maxPoints,
    } : undefined,
    subjectiveTest: isTst && testType === "SUBJECTIVE_TEST" ? {
      prompt: subjectivePrompt,
      rubrics: subjectiveRubric,
      maxScore: maxPoints,
    } : undefined,
    videoTest: isTst && testType === "VIDEO_TEST" ? {
      prompt: videoPrompt,
      maxDurationSec: videoDurationLimitSec,
      maxScore: maxPoints,
    } : undefined,
    externalLink:
      externalLinkUrl.trim() || externalLinkLabel.trim()
        ? { label: externalLinkLabel.trim(), url: externalLinkUrl.trim() }
        : undefined,
    attachments,
  };

  const currentFormJson = JSON.stringify(formData);

  useEffect(() => {
    if (needsBaselineSyncRef.current && needsBaselineSyncRef.current === activeLessonId) {
      needsBaselineSyncRef.current = null;
      setSavedSnapshotJson(currentFormJson);
      setSaveStatus("idle");
    }
    if (needsNewBaselineSyncRef.current && needsNewBaselineSyncRef.current === activeLessonId) {
      needsNewBaselineSyncRef.current = null;
      setInitialNewSnapshotJson(currentFormJson);
      setSaveStatus("idle");
    }
  }, [currentFormJson, activeLessonId]);

  const isUntouchedNewLesson = Boolean(
    activeLessonId &&
      activeLessonId.startsWith("unsaved_") &&
      initialNewSnapshotJson !== "" &&
      currentFormJson === initialNewSnapshotJson
  );

  const hasUnsavedChanges = Boolean(
    activeLessonId &&
      (activeLessonId.startsWith("unsaved_")
        ? initialNewSnapshotJson !== "" && currentFormJson !== initialNewSnapshotJson
        : savedSnapshotJson !== "" && currentFormJson !== savedSnapshotJson)
  );

  const validateHttpUrl = (raw: string): boolean => {
    try {
      const parsed = new URL(raw);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  // Shared Save routine used by both Save button and auto-save on switch.
  // Returns true if saved (or nothing needed saving), false if validation/API failed.
  const saveCurrentLesson = async (): Promise<boolean> => {
    if (!activeLessonId) return true;
    if (saveStatus === "saving") return false;
    if (!hasUnsavedChanges) return true;

    setTitleError(null);
    setLinkError(null);

    const trimmedTitle = formData.title.trim().slice(0, 120);
    if (!trimmedTitle) {
      setTitleError("Activity title cannot be empty.");
      setSaveStatus("error");
      return false;
    }

    const trimmedLinkUrl = externalLinkUrl.trim();
    if (trimmedLinkUrl && !validateHttpUrl(trimmedLinkUrl)) {
      setLinkError("Link URL must start with http:// or https://");
      setSaveStatus("error");
      return false;
    }

    const dateError = validateScheduleDates(
      fromIstDatetimeLocal(formData.unlockAt),
      fromIstDatetimeLocal(formData.lockAt)
    );
    if (dateError) {
      setSaveStatus("error");
      showToast(dateError, "error");
      return false;
    }

    if (trimmedTitle !== lessonTitle) {
      setLessonTitle(trimmedTitle);
    }
    setSaveStatus("saving");

    const effectiveContentMarkdown =
      isTst && testType === "VIDEO_TEST" ? videoPrompt : formData.contentMarkdown;

    const payloadContent = JSON.stringify({
      type: formData.type,
      category: formData.category,
      curriculumMode: formData.curriculumMode,
      practiceType: formData.practiceType,
      testType: formData.testType,
      contentMarkdown: effectiveContentMarkdown,
      contentHtml: isTst && testType === "VIDEO_TEST" ? "" : formData.contentHtml,
      codeLanguage: formData.codeLanguage,
      codeSnippet: formData.codeSnippet,
      quiz: formData.quiz,
      assignment: formData.assignment,
      codingTest: formData.codingTest,
      subjectiveTest: formData.subjectiveTest,
      videoTest: formData.videoTest,
      externalLink: trimmedLinkUrl
        ? { label: externalLinkLabel.trim() || trimmedLinkUrl, url: trimmedLinkUrl }
        : undefined,
      attachments: formData.attachments,
    });

    const descriptionText = effectiveContentMarkdown
      ? effectiveContentMarkdown.replace(/<[^>]*>/g, "").slice(0, 200)
      : "";

    try {
      if (activeLessonId.startsWith("unsaved_")) {
        const pending = pendingNewLessons.find((l) => l.id === activeLessonId);
        if (!pending) return true;

        const created = await createAndAttachLesson({
          moduleId: pending.moduleId,
          title: trimmedTitle,
          slug: pending.slug,
          content: payloadContent,
          videoUrl: formData.videoUrl,
          durationMinutes: formData.durationMinutes,
          unlockAt: fromIstDatetimeLocal(formData.unlockAt),
          lockAt: fromIstDatetimeLocal(formData.lockAt),
        }).unwrap();

        const realId = (created as any)?.id || (created as any)?.lessonId || activeLessonId;
        setPendingNewLessons((prev) => prev.filter((l) => l.id !== activeLessonId));
        lastPopulatedKeyRef.current = realId;
        needsBaselineSyncRef.current = realId;
        setSavedSnapshotJson(currentFormJson);
        setInitialNewSnapshotJson("");
        setActiveLessonId(realId);
        setSaveStatus("saved");
        refetchModules();
        return true;
      } else {
        if (
          curriculumMode === "LECTURE" &&
          videoMode === "LINK" &&
          formData.videoUrl.trim() !== "" &&
          savedVideoProvider === "AZURE_HLS"
        ) {
          await switchToLinkMutation(activeLessonId).unwrap();
          setSavedVideoProvider("YOUTUBE");
        }

        await updateLessonMutation({
          id: activeLessonId,
          body: {
            title: trimmedTitle,
            durationMinutes: formData.durationMinutes,
            videoUrl: formData.videoUrl,
            unlockAt: fromIstDatetimeLocal(formData.unlockAt),
            lockAt: fromIstDatetimeLocal(formData.lockAt),
            content: payloadContent,
            description: descriptionText,
          },
        }).unwrap();

        setSavedSnapshotJson(currentFormJson);
        setSaveStatus("saved");
        refetchModules();
        return true;
      }
    } catch (err: any) {
      console.error("Save failed:", err);
      setSaveStatus("error");
      showToast(err?.data?.message || err?.data?.error || "Failed to save changes.", "error");
      return false;
    }
  };

  // Manual Save handler
  const handleManualSave = async () => {
    const ok = await saveCurrentLesson();
    if (ok && hasUnsavedChanges) {
      showToast("Changes saved.");
    }
  };

  const handleSelectLessonWithGuard = async (lessonId: string) => {
    if (lessonId === activeLessonId) return;
    if (activeLessonId?.startsWith("unsaved_") && isUntouchedNewLesson) {
      setPendingNewLessons((prev) => prev.filter((l) => l.id !== activeLessonId));
    } else if (hasUnsavedChanges) {
      const ok = await saveCurrentLesson();
      if (!ok) return;
    }
    setSaveStatus("idle");
    setActiveLessonId(lessonId);
  };

  // Test case management for Coding Test
  const addTestCase = () => {
    setCodingTestCases((prev) => [
      ...prev,
      { input: "", expected: "", isHidden: false },
    ]);
  };

  const updateTestCase = (
    idx: number,
    field: "input" | "expected" | "isHidden",
    value: any
  ) => {
    setCodingTestCases((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };
      return copy;
    });
  };

  const removeTestCase = (idx: number) => {
    setCodingTestCases((prev) => prev.filter((_, i) => i !== idx));
  };

  // Create & attach a new Module
  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAddingModule) return;
    const titleToUse = newModuleTitle.trim() || `Module ${(courseModules?.length || 0) + 1}`;

    const dateErr = validateScheduleDates(
      fromIstDatetimeLocal(newModuleUnlockAt),
      fromIstDatetimeLocal(newModuleLockAt)
    );
    if (dateErr) {
      showToast(dateErr, "error");
      return;
    }

    setIsAddingModule(true);
    try {
      const slug = `${course?.slug || "course"}-mod-${Date.now()}`;
      const createdMod = await createModule({
        title: titleToUse,
        slug,
        status: "PUBLISHED",
        unlockAt: fromIstDatetimeLocal(newModuleUnlockAt),
        lockAt: fromIstDatetimeLocal(newModuleLockAt),
      }).unwrap();

      const nextPosition = (courseModules?.length || 0) + 1;
      await attachModule({
        courseId,
        moduleId: createdMod.id,
        position: nextPosition,
      }).unwrap();

      setNewModuleTitle("");
      setNewModuleUnlockAt("");
      setNewModuleLockAt("");
      setShowAddModule(false);
      refetchModules();
      showToast(`Module "${titleToUse}" created successfully.`);
    } catch (err: any) {
      console.error("Failed to add module:", err);
      showToast(err?.data?.message || err?.data?.error || "Failed to add module.", "error");
    } finally {
      setIsAddingModule(false);
    }
  };

  const handleRenameModule = async (moduleId: string, title: string) => {
    if (!title.trim()) return;
    try {
      await updateModuleApi({ id: moduleId, body: { title: title.trim() } }).unwrap();
      refetchModules();
      showToast("Module renamed.");
    } catch (err) {
      console.error("Failed to rename module:", err);
      showToast("Failed to rename module.", "error");
    }
  };

  const handleSetModuleSchedule = async (moduleId: string, unlockAt: string | null, lockAt: string | null) => {
    try {
      await updateModuleApi({
        id: moduleId,
        body: {
          unlockAt: fromIstDatetimeLocal(unlockAt),
          lockAt: fromIstDatetimeLocal(lockAt),
        },
      }).unwrap();
      refetchModules();
      showToast("Module schedule saved.");
    } catch (err) {
      console.error("Failed to update module schedule:", err);
      showToast("Failed to update module schedule.", "error");
    }
  };

  // Clear all modules from this course
  const handleClearAllChapters = async () => {
    if (
      !window.confirm(
        "Are you sure you want to remove all modules and lessons from this course? You can manually add new ones."
      )
    ) {
      return;
    }
    try {
      await clearCourseModulesMutation(courseId).unwrap();
      setActiveLessonId(null);
      refetchModules();
      showToast("All modules removed from course.");
    } catch (err) {
      console.error("Failed to clear modules:", err);
      showToast("Failed to clear modules.", "error");
    }
  };

  // Reorder Chapters
  const handleMoveChapter = async (index: number, direction: "UP" | "DOWN") => {
    if (direction === "UP" && index === 0) return;
    if (direction === "DOWN" && index === courseModules.length - 1) return;

    const targetIndex = direction === "UP" ? index - 1 : index + 1;
    const newOrder = [...courseModules];
    const temp = newOrder[index];
    newOrder[index] = newOrder[targetIndex];
    newOrder[targetIndex] = temp;

    const moduleIds = newOrder.map((m: any) => m.moduleId || m.id);
    try {
      await reorderModulesApi({ courseId, moduleIds }).unwrap();
      refetchModules();
    } catch (err) {
      console.error("Failed to reorder chapters:", err);
    }
  };

  const handleReorderChapters = async (newModuleIds: string[]) => {
    try {
      await reorderModulesApi({ courseId, moduleIds: newModuleIds }).unwrap();
      refetchModules();
    } catch (err) {
      console.error("Failed to reorder chapters:", err);
    }
  };

  const [draggedChapterIdx, setDraggedChapterIdx] = useState<number | null>(null);
  const [dragOverChapterIdx, setDragOverChapterIdx] = useState<number | null>(null);

  const handleChapterDragStart = (e: React.DragEvent, idx: number) => {
    setDraggedChapterIdx(idx);
    e.dataTransfer.setData("text/plain", JSON.stringify({ type: "CHAPTER", index: idx }));
    e.dataTransfer.effectAllowed = "move";
  };

  const handleChapterDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedChapterIdx === null || draggedChapterIdx === idx) return;
    setDragOverChapterIdx(idx);
  };

  const handleChapterDrop = async (e: React.DragEvent, dropIdx: number) => {
    e.preventDefault();
    setDragOverChapterIdx(null);
    if (draggedChapterIdx === null || draggedChapterIdx === dropIdx) {
      setDraggedChapterIdx(null);
      return;
    }

    const newModules = [...courseModules];
    const [movedChapter] = newModules.splice(draggedChapterIdx, 1);
    newModules.splice(dropIdx, 0, movedChapter);
    setDraggedChapterIdx(null);

    const newModuleIds = newModules.map((m: any) => m.moduleId || m.id);
    await handleReorderChapters(newModuleIds);
  };

  // Delete Chapter with Archive offer on student activity
  const handleDeleteChapter = async (moduleId: string) => {
    const targetMod = courseModules.find((m: any) => (m.moduleId || m.id) === moduleId);
    const modTitle = targetMod?.title || "this chapter";
    if (!window.confirm(`Are you sure you want to delete chapter "${modTitle}"?`)) return;
    try {
      await detachModule({ courseId, moduleId }).unwrap();
      refetchModules();
      showToast(`Deleted chapter "${modTitle}".`);
    } catch (err: any) {
      console.error("Failed to remove chapter:", err);
      const errMsg = err?.data?.message || err?.data?.error || "";
      if (err?.status === 409 || errMsg.toLowerCase().includes("student activity")) {
        showToast(`Cannot delete "${modTitle}" because it has student activity.`, "error");
        return;
      }
      showToast(errMsg || "Failed to remove chapter.", "error");
    }
  };

  // Add a new unsaved activity in client state only (persists on Save or auto-save on switch)
  const handleAddLessonWithType = async (
    moduleId: string,
    lessonTypeKey:
      | "LECTURE_VIDEO"
      | "PRACTICE_MCQ"
      | "PRACTICE_PROJECT"
      | "TEST_CODING"
      | "TEST_VIVA"
      | "TEST_SUBJECTIVE"
      | "TEST_PROJECT"
      | "FOLDER"
      | "CUSTOM",
    customTitle?: string,
    targetFolderId?: string
  ) => {
    if (activeLessonId?.startsWith("unsaved_") && isUntouchedNewLesson) {
      setPendingNewLessons((prev) => prev.filter((l) => l.id !== activeLessonId));
    } else if (hasUnsavedChanges) {
      const ok = await saveCurrentLesson();
      if (!ok) return;
    }

    const nowTs = Date.now();
    const slug = `${course?.slug || "course"}-les-${nowTs}`;
    const title = customTitle || "";
    let payloadContent: any = {};
    const videoUrl = "";

    switch (lessonTypeKey) {
      case "FOLDER":
        payloadContent = {
          type: "FOLDER",
          category: "FOLDER",
          curriculumMode: "FOLDER",
          contentMarkdown: "",
          attachments: [],
        };
        break;

      case "LECTURE_VIDEO":
        payloadContent = {
          type: "VIDEO",
          category: "LECTURE",
          curriculumMode: "LECTURE",
          videoUrl: "",
          contentMarkdown: "",
          attachments: [],
        };
        break;

      case "PRACTICE_MCQ":
        payloadContent = {
          type: "QUIZ",
          category: "PRACTICE",
          curriculumMode: "PRACTICE",
          practiceType: "MCQ",
          contentMarkdown: "",
          quiz: {
            passingScorePercent: 70,
            questions: [],
          },
        };
        break;

      case "PRACTICE_PROJECT":
        payloadContent = {
          type: "ASSIGNMENT",
          category: "PRACTICE",
          curriculumMode: "PRACTICE",
          practiceType: "PROJECT",
          contentMarkdown: "",
          assignment: {
            instructions: "",
            allowedTypes: ["URL", "GITHUB"],
            maxPoints: 100,
          },
        };
        break;

      case "TEST_CODING":
        payloadContent = {
          type: "CODING_TEST",
          category: "TEST",
          curriculumMode: "TEST",
          testType: "CODING_TEST",
          contentMarkdown: "",
          codingTest: {
            starterCode: "",
            language: "python",
            testCases: [],
            maxScore: 100,
          },
        };
        break;

      case "TEST_VIVA":
        payloadContent = {
          type: "VIDEO_TEST",
          category: "TEST",
          curriculumMode: "TEST",
          testType: "VIDEO_TEST",
          contentMarkdown: "",
          videoTest: {
            prompt: "",
            maxDurationSec: 180,
            maxScore: 100,
          },
        };
        break;

      case "TEST_SUBJECTIVE":
        payloadContent = {
          type: "SUBJECTIVE_TEST",
          category: "TEST",
          curriculumMode: "TEST",
          testType: "SUBJECTIVE_TEST",
          contentMarkdown: "",
          subjectiveTest: {
            prompt: "",
            rubrics: "",
            maxScore: 100,
          },
        };
        break;

      case "TEST_PROJECT":
        payloadContent = {
          type: "ASSIGNMENT",
          category: "TEST",
          curriculumMode: "TEST",
          testType: "PROJECT",
          contentMarkdown: "",
          assignment: {
            instructions: "",
            allowedTypes: ["URL", "GITHUB"],
            maxPoints: 100,
          },
        };
        break;

      default:
        payloadContent = {
          type: "READING",
          category: "LECTURE",
          curriculumMode: "LECTURE",
          contentMarkdown: "",
        };
        break;
    }

    if (targetFolderId) {
      payloadContent.folderId = targetFolderId;
    }

    const tempId = `unsaved_${nowTs}`;
    const newPendingItem = {
      id: tempId,
      lessonId: tempId,
      moduleId,
      title,
      slug,
      content: JSON.stringify(payloadContent),
      videoUrl: videoUrl || "",
      durationMinutes: undefined,
      position: 9999,
      isUnsavedNew: true,
    };

    setPendingNewLessons((prev) => [...prev, newPendingItem]);
    setNewLessonTitle("");
    setAddingLessonForModuleId(null);
    setSaveStatus("idle");
    setActiveLessonId(tempId);
  };

  // Create & attach a new generic Lesson
  const handleAddLesson = async (moduleId: string) => {
    await handleAddLessonWithType(moduleId, "CUSTOM", newLessonTitle.trim() || undefined);
  };



  // Quiz question management
  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}`,
        question: "",
        options: ["", "", "", ""],
        correctOptionIndex: 0,
        explanation: "",
      },
    ]);
  };

  const removeQuestion = (idx: number) => {
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateQuestionText = (idx: number, text: string) => {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[idx].question = text;
      return copy;
    });
  };

  const updateQuestionOption = (qIdx: number, optIdx: number, text: string) => {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[qIdx].options[optIdx] = text;
      return copy;
    });
  };

  const setCorrectOption = (qIdx: number, optIdx: number) => {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[qIdx].correctOptionIndex = optIdx;
      return copy;
    });
  };

  const updateQuestionExplanation = (idx: number, text: string) => {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[idx].explanation = text;
      return copy;
    });
  };

  // Attachment management
  const handleAddAttachment = () => {
    if (!newAttachmentName.trim() || !newAttachmentUrl.trim()) return;
    setAttachments((prev) => [
      ...prev,
      {
        id: `att-${Date.now()}`,
        name: newAttachmentName.trim(),
        url: newAttachmentUrl.trim(),
      },
    ]);
    setNewAttachmentName("");
    setNewAttachmentUrl("");
    setShowAddAttachment(false);
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  if (isMentor && !isAdmin) {
    return <Navigate to="/admin/submissions" replace />;
  }

  if (isCourseLoading || isModulesLoading) {
    return (
      <div className="p-16 text-center text-xs text-slate-400">
        Loading course editor...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#070A11] text-slate-800 dark:text-slate-100 font-sans">
      {/* Top Bar */}
      <div className="min-h-14 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 sticky top-0 z-30">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            to="/admin/courses"
            onClick={async (e) => {
              if (activeLessonId?.startsWith("unsaved_") && isUntouchedNewLesson) {
                setPendingNewLessons((prev) => prev.filter((l) => l.id !== activeLessonId));
              } else if (hasUnsavedChanges) {
                e.preventDefault();
                const ok = await saveCurrentLesson();
                if (ok) {
                  navigate("/admin/courses");
                }
              }
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            aria-label="Back to courses"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-xs font-semibold text-slate-400 hidden sm:inline shrink-0">Courses /</span>
            <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {course?.title || "Untitled Course"}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Course mentors - Restricted to Super Admin / Admin */}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowMentorsModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-bold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/40 border border-purple-200/60 dark:border-purple-800/60 rounded-xl transition-all shadow-xs cursor-pointer"
              title="Manage mentors for enrolled students in this course"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Course mentors</span>
              <span className="sm:hidden">Mentors</span>
            </button>
          )}

          {/* Student View Link - Restricted to Super Admin / Admin */}
          {isAdmin && (
            <Link
              to="/enrolled"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
              <span className="hidden sm:inline">Student View</span>
              <span className="sm:hidden">Preview</span>
            </Link>
          )}
        </div>
      </div>

      {/* Main Split-Screen Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-w-0">
        {/* Left Column: Modules & Activities Outline */}
        <div
          className={`${
            activeLessonId ? "hidden lg:flex" : "flex"
          } w-full lg:w-[320px] xl:w-[350px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] flex-col lg:h-[calc(100vh-56px)] overflow-y-auto`}
        >
          {/* Header & Quick Actions Toolbar */}
          <div className="p-3.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/60 dark:bg-[#070A11]/40 space-y-2.5">
            {/* Top Row: Section Title + Count & Primary + Add Module button */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Modules & Activities
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {displayModules.length}
                </span>
              </div>

              {canManageCurriculum && (
                <button
                  type="button"
                  onClick={() => setShowAddModule(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-sky-500 hover:bg-sky-400 rounded-xl transition-all shadow-xs shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Add Module</span>
                </button>
              )}
            </div>

            {/* Secondary Utility Row: Clear All */}
            {canManageCurriculum && displayModules.length > 0 && (
              <div className="flex items-center justify-end gap-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-800/60">
                <button
                  type="button"
                  onClick={handleClearAllChapters}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  title="Remove all existing modules"
                >
                  <Trash2 className="w-3 h-3 stroke-[2]" />
                  <span>Clear All</span>
                </button>
              </div>
            )}
          </div>

          {/* Inline Add Module Form */}
          {showAddModule && (
            <form onSubmit={handleAddModule} className="p-3 bg-slate-50 dark:bg-[#070A11] border-b border-slate-200/80 dark:border-slate-800/80 space-y-2.5">
              <input
                type="text"
                autoFocus
                placeholder={`Module ${displayModules.length + 1} title (or custom name)...`}
                value={newModuleTitle}
                onChange={(e) => setNewModuleTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-sky-500/40 text-slate-900 dark:text-slate-100"
              />
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="block text-[10px] font-semibold text-slate-400">
                    Optional Unlock Date & Time (IST):
                  </label>
                  {newModuleUnlockAt && (
                    <span className="text-[10px] text-sky-500 font-medium">
                      {formatIstDisplay(fromIstDatetimeLocal(newModuleUnlockAt))}
                    </span>
                  )}
                </div>
                <input
                  type="datetime-local"
                  value={newModuleUnlockAt}
                  onChange={(e) => setNewModuleUnlockAt(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
              <div className="flex items-center justify-end gap-1.5 pt-1">
                <button
                  type="button"
                  disabled={isAddingModule}
                  onClick={() => {
                    setShowAddModule(false);
                    setNewModuleTitle("");
                    setNewModuleUnlockAt("");
                    setNewModuleLockAt("");
                  }}
                  className="px-2.5 py-1 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAddingModule}
                  className="px-3 py-1 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg shadow-xs cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isAddingModule && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>{isAddingModule ? "Creating..." : "Create Module"}</span>
                </button>
              </div>
            </form>
          )}

          {/* Modules & Activities Tree */}
          <div className="p-3 space-y-3 flex-1">
            {displayModules.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400 space-y-3">
                <p>No modules in this course yet.</p>
                {canManageCurriculum && (
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowAddModule(true)}
                      className="px-4 py-2 rounded-xl border border-sky-500/40 text-sky-600 dark:text-sky-400 font-bold hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer"
                    >
                      + Add First Module
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                {displayModules.map((cMod: any, idx: number, arr: any[]) => {
                  return (
                    <ChapterSection
                      key={cMod.moduleId}
                      moduleId={cMod.moduleId}
                      moduleTitle={cMod.title}
                      moduleUnlockAt={cMod.unlockAt}
                      moduleLockAt={cMod.lockAt}
                      position={idx + 1}
                      isFirst={idx === 0}
                      isLast={idx === arr.length - 1}
                      allModules={displayModules}
                      pendingLessons={pendingNewLessons.filter((l) => l.moduleId === cMod.moduleId)}
                      activeLessonId={activeLessonId}
                      canManageCurriculum={canManageCurriculum}
                      isDragging={draggedChapterIdx === idx}
                      isDragOver={dragOverChapterIdx === idx}
                      onDragStart={(e) => handleChapterDragStart(e, idx)}
                      onDragOver={(e) => handleChapterDragOver(e, idx)}
                      onDrop={(e) => handleChapterDrop(e, idx)}
                      onSelectLesson={handleSelectLessonWithGuard}
                      onActiveLessonRenamed={(id, newTitle) => {
                        if (activeLessonId === id) {
                          setLessonTitle(newTitle);
                          needsBaselineSyncRef.current = id;
                        }
                      }}
                      onDiscardPendingLesson={(tempId) => {
                        setPendingNewLessons((prev) => prev.filter((l) => l.id !== tempId));
                        if (activeLessonId === tempId) {
                          setActiveLessonId(null);
                          setSaveStatus("idle");
                        }
                      }}
                      onDeleteChapter={() => handleDeleteChapter(cMod.moduleId)}
                      onRenameModule={(newTitle) => handleRenameModule(cMod.moduleId, newTitle)}
                      onUpdateModuleSchedule={(unlockAt, lockAt) =>
                        handleSetModuleSchedule(cMod.moduleId, unlockAt, lockAt)
                      }
                      onAddLessonWithType={(typeKey, customTitle, targetFolderId) =>
                        handleAddLessonWithType(cMod.moduleId, typeKey, customTitle, targetFolderId)
                      }
                    />
                  );
                })}
              </>
            )}
          </div>
        </div>

        {/* Right Column: Activity Editor */}
        <div
          className={`${
            activeLessonId ? "flex" : "hidden lg:flex"
          } flex-1 min-w-0 flex-col bg-[#F8FAFC] dark:bg-[#070A11] lg:h-[calc(100vh-56px)] overflow-y-auto p-3 sm:p-5 lg:p-7`}
        >
          {!activeLessonId ? (
            <div className="m-auto text-center p-8 max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-500/10 text-sky-500 flex items-center justify-center mx-auto border border-sky-500/20">
                <FileCode className="w-6 h-6 stroke-[2]" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Select an activity to edit
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Choose any activity from the outline on the left, or add a new one to write notes, build quizzes, or set assignments.
              </p>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto w-full min-w-0 bg-white dark:bg-[#0B1120] rounded-2xl border border-slate-200/80 dark:border-slate-800/80 p-4 sm:p-6 lg:p-8 shadow-2xs space-y-5">
              {/* Lesson Details Header */}
              <div className="space-y-4 pb-5 border-b border-slate-100 dark:border-slate-800/60">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveLessonId(null)}
                      className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Modules</span>
                    </button>
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wider bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20">
                      {curriculumMode === "FOLDER"
                        ? "Folder"
                        : curriculumMode === "PRACTICE"
                        ? practiceType === "MCQ"
                          ? "Quiz"
                          : "Assignment"
                        : curriculumMode === "TEST"
                        ? testType.replace(/_/g, " ")
                        : "Lecture"}
                    </span>
                  </div>
                  {/* Save Action & Status */}
                  <div className="flex items-center gap-3">
                    {saveStatus === "saving" && (
                      <span className="text-slate-400 flex items-center gap-1.5 text-[11px] font-medium">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-500" />
                        <span>Saving...</span>
                      </span>
                    )}
                    {saveStatus === "saved" && !hasUnsavedChanges && (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 text-[11px] font-semibold">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>Saved</span>
                      </span>
                    )}
                    {saveStatus === "error" && (
                      <span className="text-rose-500 flex items-center gap-1 text-[11px] font-semibold">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Save failed</span>
                      </span>
                    )}
                    {canManageCurriculum && (
                      <button
                        type="button"
                        data-testid="lesson-save-btn"
                        onClick={handleManualSave}
                        disabled={!hasUnsavedChanges || saveStatus === "saving"}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer bg-sky-500 hover:bg-sky-400 text-white disabled:opacity-40 disabled:cursor-not-allowed"
                        title={hasUnsavedChanges ? "Save changes (instantly visible to students)" : "No unsaved changes"}
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>{saveStatus === "saving" ? "Saving..." : "Save"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Lesson Title Input */}
                <div>
                  <input
                    type="text"
                    maxLength={120}
                    value={lessonTitle}
                    onChange={(e) => {
                      setLessonTitle(e.target.value);
                      if (titleError) setTitleError(null);
                    }}
                    placeholder="Lesson Title..."
                    className="w-full text-xl sm:text-2xl font-black bg-transparent border-0 border-b border-transparent hover:border-slate-200 dark:hover:border-slate-800 focus:border-sky-500 dark:focus:border-sky-400 focus:outline-none px-0 py-1 transition-colors text-slate-900 dark:text-white"
                  />
                  {titleError && (
                    <p data-testid="lesson-title-error" className="text-xs text-rose-500 font-semibold mt-1">
                      {titleError}
                    </p>
                  )}
                </div>

                {/* Video Link / Local Encoder Upload */}
                {curriculumMode === "LECTURE" && (
                  (import.meta.env.VITE_ENABLE_VIDEO_UPLOAD === "true" ||
                    (typeof window !== "undefined" &&
                      (window.location.hostname.includes("stg") ||
                        window.location.hostname === "localhost" ||
                        window.location.hostname === "127.0.0.1"))) &&
                  activeLessonId ? (
                    <Suspense fallback={<div className="text-xs text-slate-400 pt-2">Loading video controls...</div>}>
                      <LessonVideoUploadPanel
                        key={activeLessonId}
                        lessonId={activeLessonId}
                        isLessonSaved={!activeLessonId.startsWith("unsaved_")}
                        videoUrl={videoUrl}
                        onVideoUrlChange={setVideoUrl}
                        durationMinutes={durationMinutes}
                        onDurationChange={setDurationMinutes}
                        onModeChange={setVideoMode}
                        onProviderStatusChange={(provider) => setSavedVideoProvider(provider)}
                      />
                    </Suspense>
                  ) : (
                    <div className="pt-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          Video URL (Optional: YouTube, Vimeo, or MP4 link)
                        </label>
                        <input
                          type="url"
                          value={videoUrl}
                          onChange={(e) => setVideoUrl(e.target.value)}
                          placeholder="https://youtu.be/..."
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 font-mono"
                        />
                        <p className="text-[10px] text-slate-400 mt-1">Paste a video link</p>
                      </div>
                    </div>
                  )
                )}

              {/* ──────────────── MODE: FOLDER (RESOURCES CONTAINER) ──────────────── */}
              {curriculumMode === "FOLDER" && (
                <div className="space-y-6">
                  <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/20 border border-teal-200/80 dark:border-teal-800/40 flex items-start gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
                      <FolderOpen className="w-5 h-5 stroke-[2]" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-teal-950 dark:text-teal-200">
                        Folder / Sub-Section Container
                      </h3>
                      <p className="text-[11px] text-teal-800/80 dark:text-teal-300/80 mt-0.5">
                        Use this folder to organize chapter resources, starter source code, lecture slides, downloadable cheat sheets, and supplementary notes.
                      </p>
                    </div>
                  </div>

                  {/* WYSIWYG Folder Notes / Instructions */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                      Folder Overview & Notes (Markdown)
                    </label>
                    <RichEditor
                      initialValue={contentHtml || contentMarkdown}
                      onChange={(html) => {
                        setContentHtml(html);
                        setContentMarkdown(html);
                      }}
                      placeholder="Write guidelines, description of files in this folder, and download instructions..."
                    />
                  </div>

                  {/* Folder Resource Files & Download Links */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                        <Paperclip className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        Downloadable Assets & Resource Links ({attachments.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddAttachment(!showAddAttachment)}
                        className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                      >
                        + Add File / Asset
                      </button>
                    </div>

                    {showAddAttachment && (
                      <div className="p-3.5 rounded-xl border border-teal-200 dark:border-teal-800/60 bg-teal-50/40 dark:bg-teal-950/20 space-y-2.5">
                        <input
                          type="text"
                          placeholder="Asset Name (e.g. Starter Repo, Slide Deck, Cheatsheet PDF)..."
                          value={newAttachmentName}
                          onChange={(e) => setNewAttachmentName(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                        />
                        <input
                          type="url"
                          placeholder="Resource URL (e.g. https://github.com/... or Google Drive link)..."
                          value={newAttachmentUrl}
                          onChange={(e) => setNewAttachmentUrl(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-teal-500/40 font-mono"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowAddAttachment(false)}
                            className="px-2.5 py-1 text-xs text-slate-500 font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleAddAttachment}
                            className="px-3 py-1 text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 rounded-lg shadow-xs cursor-pointer"
                          >
                            Add Asset
                          </button>
                        </div>
                      </div>
                    )}

                    {attachments.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2">
                        No files attached yet. Click "+ Add File / Asset" above to add starter code, slides or links.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {attachments.map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#070A11] group"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <FileArchive className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                                  {att.name}
                                </p>
                                <a
                                  href={att.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[10px] text-teal-600 dark:text-teal-400 truncate hover:underline font-mono block"
                                >
                                  {att.url}
                                </a>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {att.size && (
                                <span className="text-[10px] text-slate-400">{att.size}</span>
                              )}
                              <button
                                type="button"
                                onClick={() => removeAttachment(att.id)}
                                className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ──────────────── MODE: LECTURE ──────────────── */}
              {curriculumMode === "LECTURE" && (
                <div className="space-y-6">
                  {/* Optional External Link (Part 7) */}
                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/50 dark:bg-[#070A11]/60 space-y-3" data-testid="lecture-link-section">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                      <LinkIcon className="w-3.5 h-3.5 text-slate-400" />
                      Link (Optional)
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={externalLinkLabel}
                        onChange={(e) => setExternalLinkLabel(e.target.value)}
                        placeholder="Link label (e.g. Slides, GitHub Repo)"
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                      />
                      <input
                        type="url"
                        value={externalLinkUrl}
                        onChange={(e) => {
                          setExternalLinkUrl(e.target.value);
                          if (linkError) setLinkError(null);
                        }}
                        placeholder="https://..."
                        className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40 font-mono"
                      />
                    </div>
                    {linkError && (
                      <p className="text-xs text-rose-500 font-semibold">{linkError}</p>
                    )}
                  </div>

                  {/* Real Uploaded Lecture Resources (Part 6) */}
                  {activeLessonId && (
                    <Suspense fallback={<div className="text-xs text-slate-400">Loading resources...</div>}>
                      <LectureResourcesPanel
                        key={activeLessonId}
                        lessonId={activeLessonId}
                        isLessonSaved={!activeLessonId.startsWith("unsaved_")}
                        initialResources={(activeLessonData as any)?.lessonResources || []}
                        onResourcesChange={() => refetchActiveLesson()}
                      />
                    </Suspense>
                  )}

                  {/* AI Transcript & Quiz Tools (Phase 1-6, feature-flagged) */}
                  {aiStatus !== undefined && activeLessonId && (
                    <Suspense fallback={<div className="text-xs text-slate-400">Loading AI tools...</div>}>
                      <LessonAiToolsPanel
                        key={`ai-${activeLessonId}`}
                        lessonId={activeLessonId}
                        lessonTitle={lessonTitle || "Lecture"}
                        courseTitle={course?.title || "Course"}
                        isLessonSaved={!activeLessonId.startsWith("unsaved_")}
                        aiEnabled={Boolean(aiStatus?.enabled)}
                        quizLimits={aiStatus?.quizLimits}
                        usage={aiStatus?.usage}
                        modules={displayModules.map((m: any) => ({ id: m.id, title: m.title }))}
                        onPublishedLesson={(publishedLessonId) => {
                          refetchModules();
                          setActiveLessonId(publishedLessonId);
                        }}
                      />
                    </Suspense>
                  )}

                  {/* Legacy link attachments (kept only if existing) */}
                  {attachments.length > 0 && (
                    <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Legacy Resource Links ({attachments.length})
                      </span>
                      <div className="space-y-1.5">
                        {attachments.map((att) => (
                          <div
                            key={att.id}
                            className="flex items-center justify-between p-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-[#070A11]/40 text-xs"
                          >
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {att.name}
                            </span>
                            <div className="flex items-center gap-2">
                              <a
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-sky-600 dark:text-sky-400 font-mono hover:underline text-[11px]"
                              >
                                View
                              </a>
                              <button
                                onClick={() => removeAttachment(att.id)}
                                className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ──────────────── MODE: PRACTICE (MCQ) ──────────────── */}
              {curriculumMode === "PRACTICE" && practiceType === "MCQ" && (
                <div className="space-y-6">
                  {aiStatus?.enabled && questions.length > 0 && (
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        data-testid="published-quiz-pdf-questions-btn"
                        onClick={async () => {
                          const { exportPdfFromTemplate } = await import("../../utils/pdfExport");
                          exportPdfFromTemplate("quiz", {
                            courseTitle: course?.title || "Unisole Course",
                            lessonTitle: lessonTitle || "Practice Quiz",
                            passingScorePercent: passingScore,
                            variant: "questions_only",
                            questions,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                      >
                        Download PDF (Questions only)
                      </button>
                      <button
                        type="button"
                        data-testid="published-quiz-pdf-answers-btn"
                        onClick={async () => {
                          const { exportPdfFromTemplate } = await import("../../utils/pdfExport");
                          exportPdfFromTemplate("quiz", {
                            courseTitle: course?.title || "Unisole Course",
                            lessonTitle: lessonTitle || "Practice Quiz",
                            passingScorePercent: passingScore,
                            variant: "with_answers",
                            questions,
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                      >
                        Download PDF (With answers)
                      </button>
                    </div>
                  )}
                  {/* Questions List */}
                  <div className="space-y-4">
                    {questions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-4 shadow-2xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-400 font-mono">
                            Question {qIdx + 1}
                          </span>
                          {questions.length > 1 && (
                            <button
                              onClick={() => removeQuestion(qIdx)}
                              className="text-slate-400 hover:text-rose-500 p-1 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        {/* Question Prompt */}
                        <input
                          type="text"
                          value={q.question}
                          onChange={(e) => updateQuestionText(qIdx, e.target.value)}
                          placeholder="Type question prompt..."
                          className="w-full px-3.5 py-2.5 text-xs font-semibold rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                        />

                        {/* Choices with Explicit Correct Answer Selection */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] text-slate-400 font-bold uppercase tracking-wider">
                              Choices & Answer Key
                            </span>
                            <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                              Click "Correct Answer" button to set the key
                            </span>
                          </div>
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = q.correctOptionIndex === optIdx;
                            const optionLetter = String.fromCharCode(65 + optIdx); // A, B, C, D
                            return (
                              <div
                                key={optIdx}
                                className={`flex flex-col sm:flex-row sm:items-center gap-2 p-2.5 rounded-xl border transition-all ${
                                  isCorrect
                                    ? "border-emerald-500/80 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-2xs"
                                    : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-[#070A11]"
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1 min-w-0">
                                  <span
                                    className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 ${
                                      isCorrect
                                        ? "bg-emerald-500 text-white"
                                        : "bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                                    }`}
                                  >
                                    {optionLetter}
                                  </span>
                                  <input
                                    type="text"
                                    value={opt}
                                    onChange={(e) => updateQuestionOption(qIdx, optIdx, e.target.value)}
                                    placeholder={`Option ${optionLetter} text...`}
                                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                                  />
                                </div>

                                <button
                                  type="button"
                                  onClick={() => setCorrectOption(qIdx, optIdx)}
                                  className={`px-3 py-1 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 shrink-0 cursor-pointer ${
                                    isCorrect
                                      ? "bg-emerald-600 text-white shadow-xs"
                                      : "bg-white dark:bg-[#0B1120] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700"
                                  }`}
                                >
                                  {isCorrect ? (
                                    <>
                                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                                      <span>Correct Answer</span>
                                    </>
                                  ) : (
                                    <span>Set as Correct</span>
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    <button
                      onClick={addQuestion}
                      className="w-full py-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-amber-500 dark:hover:border-amber-400 hover:text-amber-600 transition-colors cursor-pointer"
                    >
                      + Add Another Question
                    </button>
                  </div>
                </div>
              )}

              {/* ──────────────── MODE: PRACTICE (PROJECT LAB) ──────────────── */}
              {curriculumMode === "PRACTICE" && practiceType === "PROJECT" && (
                <div className="space-y-6">
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
                    <span className="font-bold">Ungraded Practice Lab: </span>
                    Students can submit repository links or code outputs to test their understanding. No formal mentor grading required.
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Lab Instructions & Exercise Requirements
                    </label>
                    <textarea
                      rows={8}
                      value={assignmentInstructions}
                      onChange={(e) => setAssignmentInstructions(e.target.value)}
                      placeholder="Detail the hands-on lab steps, sample dataset, or repository setup instructions..."
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                    />
                  </div>

                  <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                      Permitted Submission Formats
                    </span>
                    <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowedTypes.includes("URL") || allowedTypes.includes("GITHUB")}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setAllowedTypes([...allowedTypes.filter((t) => t !== "GITHUB"), "URL"]);
                            } else {
                              setAllowedTypes(allowedTypes.filter((t) => t !== "URL" && t !== "GITHUB"));
                            }
                          }}
                          className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                        />
                        <span>GitHub Repository / Live Demo URL</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowedTypes.includes("FILE")}
                          onChange={(e) => {
                            if (e.target.checked) setAllowedTypes([...allowedTypes, "FILE"]);
                            else setAllowedTypes(allowedTypes.filter((t) => t !== "FILE"));
                          }}
                          className="rounded border-slate-300 text-amber-500 focus:ring-amber-500"
                        />
                        <span>ZIP Archive Upload</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* ──────────────── MODE: TEST (CODING TEST) ──────────────── */}
              {curriculumMode === "TEST" && testType === "CODING_TEST" && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-indigo-50/40 dark:bg-[#0B1120]">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Automated Coding Test
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Executed inside the student runner with automated test cases.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <select
                        value={codingLanguage}
                        onChange={(e) => setCodingLanguage(e.target.value)}
                        className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] font-mono font-bold text-slate-800 dark:text-slate-100"
                      >
                        <option value="python">Python</option>
                        <option value="typescript">TypeScript</option>
                        <option value="javascript">JavaScript</option>
                        <option value="cpp">C++</option>
                        <option value="java">Java</option>
                        <option value="rust">Rust</option>
                        <option value="go">Go</option>
                      </select>
                      <div className="flex items-center gap-1 font-mono">
                        <input
                          type="number"
                          min={10}
                          max={500}
                          value={maxPoints}
                          onChange={(e) => setMaxPoints(Number(e.target.value))}
                          className="w-16 px-2 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] text-center font-bold"
                        />
                        <span className="text-xs text-slate-400 font-sans">pts</span>
                      </div>
                    </div>
                  </div>

                  {/* Starter Code */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Starter Code / Boilerplate
                    </label>
                    <textarea
                      rows={8}
                      value={codingStarterCode}
                      onChange={(e) => setCodingStarterCode(e.target.value)}
                      placeholder="// Provide starting code signature..."
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-[#070A11] text-emerald-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  {/* Test Cases Manager */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Automated Test Cases ({codingTestCases.length})
                      </span>
                      <button
                        type="button"
                        onClick={addTestCase}
                        className="text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        + Add Test Case
                      </button>
                    </div>

                    <div className="space-y-3">
                      {codingTestCases.map((tc, tcIdx) => (
                        <div
                          key={tcIdx}
                          className="p-4 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-slate-400 font-bold">
                              Test Case #{tcIdx + 1}
                            </span>
                            <div className="flex items-center gap-3">
                              <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                <input
                                  type="checkbox"
                                  checked={tc.isHidden}
                                  onChange={(e) => updateTestCase(tcIdx, "isHidden", e.target.checked)}
                                  className="rounded border-slate-300 text-indigo-500 focus:ring-indigo-500"
                                />
                                <span>Hidden / Evaluated Only</span>
                              </label>
                              {codingTestCases.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeTestCase(tcIdx)}
                                  className="text-slate-400 hover:text-rose-500 p-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                Input Expression / Argument
                              </label>
                              <input
                                type="text"
                                value={tc.input}
                                onChange={(e) => updateTestCase(tcIdx, "input", e.target.value)}
                                placeholder="[1, 2, 3], target = 4"
                                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11]"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                                Expected Output
                              </label>
                              <input
                                type="text"
                                value={tc.expected}
                                onChange={(e) => updateTestCase(tcIdx, "expected", e.target.value)}
                                placeholder="true"
                                className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11]"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ──────────────── MODE: TEST (SUBJECTIVE TEST) ──────────────── */}
              {curriculumMode === "TEST" && testType === "SUBJECTIVE_TEST" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-indigo-50/40 dark:bg-[#0B1120]">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Subjective Evaluation Test
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Students write detailed architectural designs or code analyses for mentor review.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 font-mono">
                      <input
                        type="number"
                        min={10}
                        max={500}
                        value={maxPoints}
                        onChange={(e) => setMaxPoints(Number(e.target.value))}
                        className="w-16 px-2 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] text-center font-bold"
                      />
                      <span className="text-xs text-slate-400 font-sans">pts</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Subjective Prompt & Question Statement
                    </label>
                    <textarea
                      rows={6}
                      value={subjectivePrompt}
                      onChange={(e) => setSubjectivePrompt(e.target.value)}
                      placeholder="Outline the architectural scenario, constraints, and questions the student must answer..."
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Mentor Evaluation Rubric & Grading Breakdown
                    </label>
                    <textarea
                      rows={5}
                      value={subjectiveRubric}
                      onChange={(e) => setSubjectiveRubric(e.target.value)}
                      placeholder="Criteria 1 (10 pts): Architectural correctness&#10;Criteria 2 (10 pts): Edge-case resilience&#10;Criteria 3 (10 pts): Performance profiling"
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>
                </div>
              )}

              {/* ──────────────── MODE: TEST (ASSIGNMENTS) ──────────────── */}
              {curriculumMode === "TEST" && testType === "VIDEO_TEST" && (
                <div className="space-y-6">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Assignment Instructions
                    </label>
                    <textarea
                      rows={6}
                      value={videoPrompt}
                      onChange={(e) => setVideoPrompt(e.target.value)}
                      placeholder="Enter assignment instructions and deliverables..."
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                    />
                  </div>

                  {activeLessonId && (
                    <Suspense fallback={<div className="text-xs text-slate-400">Loading attachment controls...</div>}>
                      <AssignmentAttachmentPanel
                        key={activeLessonId}
                        lessonId={activeLessonId}
                        isLessonSaved={!activeLessonId.startsWith("unsaved_")}
                        initialAttachment={(activeLessonData as any)?.assignmentAttachment || null}
                        onAttachmentChange={() => refetchActiveLesson()}
                      />
                    </Suspense>
                  )}
                </div>
              )}

              {/* ──────────────── MODE: TEST (CAPSTONE PROJECT) ──────────────── */}
              {curriculumMode === "TEST" && testType === "PROJECT" && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-indigo-50/40 dark:bg-[#0B1120]">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        Evaluated Capstone Project
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Formal end-of-module capstone assessed by lead mentors.
                      </p>
                    </div>
                    <div className="flex items-center gap-1 font-mono">
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={maxPoints}
                        onChange={(e) => setMaxPoints(Number(e.target.value))}
                        className="w-20 px-2.5 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] text-center font-bold"
                      />
                      <span className="text-xs text-slate-400 font-sans">pts</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                      Capstone Project Specification & Deliverables
                    </label>
                    <textarea
                      rows={8}
                      value={assignmentInstructions}
                      onChange={(e) => setAssignmentInstructions(e.target.value)}
                      placeholder="Detail the complete fullstack/AI capstone deliverable, API requirements, and test suites..."
                      className="w-full p-4 text-xs font-mono rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                        Submission Requirements
                      </span>
                      <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 font-medium">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowedTypes.includes("URL") || allowedTypes.includes("GITHUB")}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAllowedTypes([...allowedTypes.filter((t) => t !== "GITHUB"), "URL"]);
                              } else {
                                setAllowedTypes(allowedTypes.filter((t) => t !== "URL" && t !== "GITHUB"));
                              }
                            }}
                            className="rounded border-slate-300 text-indigo-500 focus:ring-indigo-500"
                          />
                          <span>GitHub Repo & Live URL</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={allowedTypes.includes("FILE")}
                            onChange={(e) => {
                              if (e.target.checked) setAllowedTypes([...allowedTypes, "FILE"]);
                              else setAllowedTypes(allowedTypes.filter((t) => t !== "FILE"));
                            }}
                            className="rounded border-slate-300 text-indigo-500 focus:ring-indigo-500"
                          />
                          <span>ZIP Deliverable</span>
                        </label>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] space-y-2">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">
                        Evaluation Rubric
                      </span>
                      <textarea
                        rows={4}
                        value={subjectiveRubric}
                        onChange={(e) => setSubjectiveRubric(e.target.value)}
                        placeholder="Mentor grading rubrics..."
                        className="w-full p-2.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070A11]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Lock Control (collapsed by default unless a lock is set) */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/60" data-testid="availability-schedule-section">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    data-testid="lesson-lock-toggle"
                    disabled={!canManageCurriculum}
                    onClick={() => {
                      if (showLockControls) {
                        setShowLockControls(false);
                        setLessonUnlockAt("");
                        setLessonLockAt("");
                      } else {
                        setShowLockControls(true);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer disabled:opacity-50 ${
                      showLockControls || lessonUnlockAt || lessonLockAt
                        ? "bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300"
                        : "bg-slate-50 dark:bg-[#070A11] border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"
                    }`}
                  >
                    {showLockControls || lessonUnlockAt || lessonLockAt ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    <span>Lock</span>
                    {lessonUnlockAt && (
                      <span className="text-[10px] font-medium opacity-80">
                        · {formatIstDisplay(fromIstDatetimeLocal(lessonUnlockAt))}
                      </span>
                    )}
                  </button>
                </div>

                {showLockControls && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-50/80 dark:bg-[#070A11]/60 border border-slate-200/80 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Unlock Date & Time (IST)
                      </label>
                      <input
                        type="datetime-local"
                        disabled={!canManageCurriculum}
                        value={lessonUnlockAt}
                        onChange={(e) => setLessonUnlockAt(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        Auto-Lock Date & Time (IST, Optional)
                      </label>
                      <input
                        type="datetime-local"
                        disabled={!canManageCurriculum}
                        value={lessonLockAt}
                        onChange={(e) => setLessonLockAt(e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                      />
                    </div>
                    {(() => {
                      const dateError = validateScheduleDates(
                        fromIstDatetimeLocal(lessonUnlockAt),
                        fromIstDatetimeLocal(lessonLockAt)
                      );
                      if (dateError) {
                        return (
                          <div className="sm:col-span-2 text-[11px] font-semibold text-rose-500 flex items-center gap-1.5">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{dateError}</span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                  </div>
                )}
              </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Course Mentors & Cohort Modal */}
      {showMentorsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs ">
          <div className="bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold">
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                    Course Cohort Mentors
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {course?.title || "Course"} — Enrolled Learners & Guided Mentors
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowMentorsModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Notification / Feedback Banner */}
            {cohortFeedback && (
              <div className="mx-6 mt-4 p-3 rounded-xl text-xs font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{cohortFeedback}</span>
              </div>
            )}

            {!isAdmin && (
              <div className="mx-6 mt-4 p-3 rounded-xl text-xs font-medium bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Mentee-to-mentor allocation is managed by Platform Administrators.</span>
              </div>
            )}

            {/* Content Roster */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {courseStudents.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  No enrolled students currently registered for this course.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {courseStudents.map((st: any) => {
                    const assigned = st.assignedMentor;
                    return (
                      <div
                        key={st.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-xs text-slate-900 dark:text-white">
                              {st.name || "Student"}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono">
                              {st.phone || ""}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            {assigned ? (
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                                <UserCheck className="w-3 h-3" />
                                <span>Mentor: {assigned.mentorName} ({assigned.specialization || "Technical Mentor"})</span>
                              </span>
                            ) : (
                              <span className="text-amber-500 italic">No mentor assigned</span>
                            )}
                          </div>
                        </div>

                        {/* Admin Action */}
                        {isAdmin ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={assigned?.mentorId || ""}
                              onChange={(e) => {
                                if (e.target.value) {
                                  handleAssignCourseMentor(st.id, e.target.value);
                                }
                              }}
                              disabled={isAssigningMentor}
                              className="px-2.5 py-1.5 text-xs rounded-xl bg-slate-50 dark:bg-[#070A11] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                            >
                              <option value="" disabled>
                                Select Mentor...
                              </option>
                              {mentorsList.map((m: any) => (
                                <option key={m.id} value={m.id}>
                                  {m.name} ({m.activeMenteesCount} mentees)
                                </option>
                              ))}
                            </select>

                            {assigned && (
                              <button
                                type="button"
                                onClick={() => handleUnassignCourseMentor(st.id)}
                                disabled={isUnassigningMentor}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                                title="Remove mentor assignment"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Admin Managed</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between bg-slate-50/50 dark:bg-[#070A11]/40">
              <span className="text-[11px] text-slate-400">
                {courseStudents.length} total enrolled learner{courseStudents.length === 1 ? "" : "s"}
              </span>
              <button
                type="button"
                onClick={() => setShowMentorsModal(false)}
                className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Save & Action Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl shadow-2xl border text-xs font-semibold backdrop-blur-md transition-all animate-in fade-in duration-200 ${
            toastMessage.type === "error"
              ? "bg-rose-500/90 text-white border-rose-600 shadow-rose-500/20"
              : "bg-slate-900/95 dark:bg-slate-100/95 text-white dark:text-slate-900 border-slate-700/50 dark:border-slate-300/50 shadow-slate-900/30"
          }`}
        >
          {toastMessage.type === "error" ? (
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}
    </div>
  );
}

// ──────────────── SUBCOMPONENT: Module Section with Activities & Nested Folders ────────────────
interface ChapterSectionProps {
  moduleId: string;
  moduleTitle?: string;
  moduleUnlockAt?: string | null;
  moduleLockAt?: string | null;
  position: number;
  isFirst: boolean;
  isLast: boolean;
  allModules: any[];
  pendingLessons?: any[];
  fallbackItems?: any[];
  activeLessonId: string | null;
  canManageCurriculum?: boolean;
  onSelectLesson: (id: string) => void;
  onDiscardPendingLesson?: (id: string) => void;
  onDeleteChapter: () => void;
  onRenameModule?: (newTitle: string) => void;
  onUpdateModuleSchedule?: (unlockAt: string | null, lockAt: string | null) => void;
  onAddLessonWithType: (
    typeKey:
      | "LECTURE_VIDEO"
      | "PRACTICE_MCQ"
      | "PRACTICE_PROJECT"
      | "TEST_CODING"
      | "TEST_VIVA"
      | "TEST_SUBJECTIVE"
      | "TEST_PROJECT"
      | "FOLDER"
      | "CUSTOM",
    customTitle?: string,
    targetFolderId?: string
  ) => void;
  isDragging?: boolean;
  isDragOver?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onActiveLessonRenamed?: (lessonId: string, newTitle: string) => void;
}

function ChapterSection({
  moduleId,
  moduleTitle,
  moduleUnlockAt,
  moduleLockAt,
  position,
  allModules,
  pendingLessons = [],
  fallbackItems = [],
  activeLessonId,
  canManageCurriculum = true,
  onSelectLesson,
  onDiscardPendingLesson,
  onDeleteChapter,
  onRenameModule,
  onUpdateModuleSchedule,
  onAddLessonWithType,
  isDragging = false,
  isDragOver = false,
  onDragStart,
  onDragOver,
  onDrop,
  onActiveLessonRenamed,
}: ChapterSectionProps) {
  const { data: moduleLessons = [], refetch: refetchLessons } = useGetAdminModuleLessonsQuery(moduleId, {
    refetchOnMountOrArgChange: true,
  });
  const [reorderLessonsApi] = useReorderAdminModuleLessonsMutation();
  const [moveLessonApi] = useMoveAdminModuleLessonMutation();
  const [detachLessonApi] = useDetachAdminModuleLessonMutation();
  const [updateLessonApi] = useUpdateAdminLessonMutation();

  const [collapsed, setCollapsed] = useState(false);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [activeFolderAddMenuId, setActiveFolderAddMenuId] = useState<string | null>(null);
  const [showMoreTypes, setShowMoreTypes] = useState(false);
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customLessonTitle, setCustomLessonTitle] = useState("");
  const [customFolderTargetId, setCustomFolderTargetId] = useState<string | undefined>(undefined);
  const [movingLessonId, setMovingLessonId] = useState<string | null>(null);
  const [movingToFolderLessonId, setMovingToFolderLessonId] = useState<string | null>(null);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [tempLessonTitle, setTempLessonTitle] = useState("");
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({});

  // Module rename & scheduling state
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(moduleTitle || "");
  const [showSchedulePopover, setShowSchedulePopover] = useState(false);
  const [modUnlockInput, setModUnlockInput] = useState(
    toIstDatetimeLocal(moduleUnlockAt)
  );
  const [modLockInput, setModLockInput] = useState(
    toIstDatetimeLocal(moduleLockAt)
  );

  useEffect(() => {
    setTempTitle(moduleTitle || "");
  }, [moduleTitle]);

  const formattedTitle = useMemo(() => {
    if (!moduleTitle) return `Module ${position}`;
    const clean = moduleTitle.trim();
    if (/^(week|module)\s*\d+/i.test(clean)) {
      return clean;
    }
    return `Module ${position}: ${clean}`;
  }, [moduleTitle, position]);

  useEffect(() => {
    setModUnlockInput(toIstDatetimeLocal(moduleUnlockAt));
    setModLockInput(toIstDatetimeLocal(moduleLockAt));
  }, [moduleUnlockAt, moduleLockAt]);

  // Drag state for lessons & folders
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);

  const addMenuRef = useRef<HTMLDivElement>(null);

  // Close menu on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setShowAddMenu(false);
        setActiveFolderAddMenuId(null);
      }
    };
    if (showAddMenu || activeFolderAddMenuId) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showAddMenu, activeFolderAddMenuId]);

  // Effective lessons directly from database + unsaved local items
  const effectiveLessons = useMemo(() => {
    return [...(moduleLessons || []), ...(pendingLessons || [])];
  }, [moduleLessons, pendingLessons]);

  // Parse all lesson items and build folder hierarchy
  const { parsedLessons, foldersMap, rootLessons, folderChildrenMap } = useMemo(() => {
    const parsed = effectiveLessons.map((les: any) => {
      let parsedContent: any = {};
      try {
        if (les.content && typeof les.content === "string" && les.content.startsWith("{")) {
          parsedContent = JSON.parse(les.content);
        }
      } catch {}

      const text = `${les.title || ""} ${les.slug || ""} ${les.lessonId || ""}`.toLowerCase();
      const isFolder =
        les.type === "FOLDER" ||
        les.category === "FOLDER" ||
        parsedContent?.type === "FOLDER" ||
        parsedContent?.curriculumMode === "FOLDER" ||
        text.includes("folder") ||
        text.includes("📁");

      const folderId = parsedContent?.folderId || les.folderId || null;

      return {
        ...les,
        parsedContent,
        isFolder,
        folderId,
      };
    });

    const fMap: Record<string, any> = {};
    const fChildren: Record<string, any[]> = {};
    const roots: any[] = [];

    // Register folders first
    parsed.forEach((item) => {
      if (item.isFolder) {
        fMap[item.lessonId] = item;
        fChildren[item.lessonId] = [];
      }
    });

    // Partition items into root vs nested inside folder
    parsed.forEach((item) => {
      if (item.folderId && fMap[item.folderId]) {
        fChildren[item.folderId].push(item);
      } else {
        roots.push(item);
      }
    });

    return {
      parsedLessons: parsed,
      foldersMap: fMap,
      rootLessons: roots,
      folderChildrenMap: fChildren,
    };
  }, [effectiveLessons]);

  const toggleFolder = (folderId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenFolders((prev) => ({
      ...prev,
      [folderId]: prev[folderId] === undefined ? false : !prev[folderId],
    }));
  };

  const isFolderOpen = (folderId: string) => {
    return openFolders[folderId] !== false; // default open
  };

  // Drag & Drop Handlers for Lessons & Folders
  const handleItemDragStart = (e: React.DragEvent, lessonId: string, sourceFolderId?: string | null) => {
    e.stopPropagation();
    setDraggedItemId(lessonId);
    e.dataTransfer.setData(
      "text/plain",
      JSON.stringify({
        type: "LESSON_ITEM",
        lessonId,
        sourceModuleId: moduleId,
        sourceFolderId: sourceFolderId || null,
      })
    );
    e.dataTransfer.effectAllowed = "move";
  };

  const handleItemDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedItemId === targetId) return;
    setDragOverItemId(targetId);
  };

  const handleFolderDropTargetOver = (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (draggedItemId === targetFolderId) return;
    setDragOverFolderId(targetFolderId);
  };

  // Drop onto another item (reordering)
  const handleItemDrop = async (
    e: React.DragEvent,
    targetLessonId: string,
    targetFolderId?: string | null
  ) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverItemId(null);
    setDragOverFolderId(null);

    const rawData = e.dataTransfer.getData("text/plain");
    let dragData: any = null;
    try {
      dragData = JSON.parse(rawData);
    } catch {}

    const sourceLessonId = dragData?.lessonId || draggedItemId;
    setDraggedItemId(null);

    if (!sourceLessonId || sourceLessonId === targetLessonId) return;

    // Check if moving between different modules
    if (dragData?.sourceModuleId && dragData.sourceModuleId !== moduleId) {
      await moveLessonApi({
        sourceModuleId: dragData.sourceModuleId,
        targetModuleId: moduleId,
        lessonId: sourceLessonId,
      }).unwrap();
      refetchLessons();
      return;
    }

    // Check if folder assignment needs to change
    const draggedItem = parsedLessons.find((l) => l.lessonId === sourceLessonId);
    if (draggedItem && (draggedItem.folderId || null) !== (targetFolderId || null)) {
      const updatedContent = {
        ...(draggedItem.parsedContent || {}),
        folderId: targetFolderId || null,
      };
      await updateLessonApi({
        id: sourceLessonId,
        body: { content: JSON.stringify(updatedContent) },
      }).unwrap();
    }

    // Reorder array
    const currentOrder = effectiveLessons.map((l: any) => l.lessonId);
    const sourceIdx = currentOrder.indexOf(sourceLessonId);
    const targetIdx = currentOrder.indexOf(targetLessonId);

    if (sourceIdx !== -1 && targetIdx !== -1) {
      const newOrder = [...currentOrder];
      newOrder.splice(sourceIdx, 1);
      newOrder.splice(targetIdx, 0, sourceLessonId);

      try {
        await reorderLessonsApi({ moduleId, lessonIds: newOrder }).unwrap();
        refetchLessons();
      } catch (err) {
        console.error("Failed to reorder lessons:", err);
      }
    }
  };

  // Drop DIRECTLY INTO a folder card or its dropzone
  const handleDropIntoFolder = async (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    setDragOverItemId(null);

    const rawData = e.dataTransfer.getData("text/plain");
    let dragData: any = null;
    try {
      dragData = JSON.parse(rawData);
    } catch {}

    const sourceLessonId = dragData?.lessonId || draggedItemId;
    setDraggedItemId(null);

    if (!sourceLessonId || sourceLessonId === targetFolderId) return;

    const draggedItem = parsedLessons.find((l) => l.lessonId === sourceLessonId);
    if (!draggedItem || draggedItem.isFolder) return; // Prevent nesting folder inside another folder

    const updatedContent = {
      ...(draggedItem.parsedContent || {}),
      folderId: targetFolderId,
    };

    try {
      await updateLessonApi({
        id: sourceLessonId,
        body: { content: JSON.stringify(updatedContent) },
      }).unwrap();
      refetchLessons();
    } catch (err) {
      console.error("Failed to move content into lesson:", err);
    }
  };

  // Relocate an outside content item into a specific Lesson via dropdown
  const handleMoveToFolder = async (e: React.MouseEvent, item: any, targetFolderId: string) => {
    e.stopPropagation();
    const updatedContent = {
      ...(item.parsedContent || {}),
      folderId: targetFolderId,
    };
    try {
      await updateLessonApi({
        id: item.lessonId,
        body: { content: JSON.stringify(updatedContent) },
      }).unwrap();
      setMovingToFolderLessonId(null);
      setOpenFolders((prev) => ({ ...prev, [targetFolderId]: true }));
      refetchLessons();
    } catch (err) {
      console.error("Failed to relocate content into lesson:", err);
    }
  };

  // Extract a nested item out of a lesson back to module root
  const handleExtractFromFolder = async (e: React.MouseEvent, item: any) => {
    e.stopPropagation();
    const updatedContent = {
      ...(item.parsedContent || {}),
      folderId: null,
    };
    try {
      await updateLessonApi({
        id: item.lessonId,
        body: { content: JSON.stringify(updatedContent) },
      }).unwrap();
      refetchLessons();
    } catch (err) {
      console.error("Failed to extract content from lesson:", err);
    }
  };

  // Move lesson to another chapter
  const handleMoveToModule = async (e: React.MouseEvent, lessonId: string, targetModuleId: string) => {
    e.stopPropagation();
    try {
      await moveLessonApi({
        sourceModuleId: moduleId,
        targetModuleId,
        lessonId,
      }).unwrap();
      setMovingLessonId(null);
      refetchLessons();
    } catch (err) {
      console.error("Failed to move lesson:", err);
    }
  };

  // Delete lesson from chapter
  const handleDeleteLesson = async (e: React.MouseEvent, lessonId: string) => {
    e.stopPropagation();
    if (lessonId.startsWith("unsaved_")) {
      onDiscardPendingLesson?.(lessonId);
      return;
    }
    const targetItem = effectiveLessons.find((l: any) => (l.lessonId || l.id) === lessonId);
    const itemTitle = targetItem?.title || "this activity";
    if (!window.confirm(`Are you sure you want to delete "${itemTitle}"?`)) return;
    try {
      await detachLessonApi({ moduleId, lessonId }).unwrap();
      refetchLessons();
    } catch (err: any) {
      console.error("Failed to delete lesson:", err);
      const errMsg = err?.data?.message || err?.data?.error || "";
      alert(errMsg || "Failed to delete activity.");
    }
  };

  const handleInlineRenameLesson = async (lessonId: string) => {
    const trimmed = tempLessonTitle.trim().slice(0, 120);
    if (!trimmed) {
      alert("Activity title cannot be empty.");
      return;
    }
    try {
      await updateLessonApi({ id: lessonId, body: { title: trimmed } }).unwrap();
      if (activeLessonId === lessonId) {
        onActiveLessonRenamed?.(lessonId, trimmed);
      }
      setEditingLessonId(null);
      refetchLessons();
    } catch (err: any) {
      alert(err?.data?.message || err?.data?.error || "Failed to rename activity.");
    }
  };

  const otherModules = allModules.filter((m) => m.moduleId !== moduleId);

  // Render a sleek, compact modern + Add tray (No wordy clutter, gorgeous icons)
  const renderAddMenu = (targetFolderId?: string) => (
    <div
      ref={addMenuRef}
      className="p-3 bg-white dark:bg-[#070A11] border-b border-slate-200/90 dark:border-slate-800 rounded-xl my-1 shadow-sm space-y-2.5 "
    >
      <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800/80">
        <span className="text-[10px] font-black tracking-wider uppercase text-sky-600 dark:text-sky-400">
          {targetFolderId ? "Add Content to Lesson" : "Add Content to Module"}
        </span>
        <button
          type="button"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
          }}
          className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-2 gap-1.5" data-testid="activity-type-picker">
        <button
          type="button"
          data-testid="add-type-VIDEO"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
            onAddLessonWithType("LECTURE_VIDEO", undefined, targetFolderId);
          }}
          className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800 hover:border-sky-400 dark:hover:border-sky-500/50 hover:bg-sky-50/50 dark:hover:bg-sky-500/10 text-center transition-all group cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <PlayCircle className="w-4 h-4 stroke-[2.3]" />
          </div>
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate w-full">
            Video Lecture
          </span>
        </button>

        <button
          type="button"
          data-testid="add-type-ASSIGNMENTS"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
            onAddLessonWithType("TEST_VIVA", undefined, targetFolderId);
          }}
          className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800 hover:border-purple-400 dark:hover:border-purple-500/50 hover:bg-purple-50/50 dark:hover:bg-purple-500/10 text-center transition-all group cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <ClipboardList className="w-4 h-4 stroke-[2.3]" />
          </div>
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 group-hover:text-purple-600 dark:group-hover:text-purple-400 truncate w-full">
            Assignments
          </span>
        </button>

        <button
          type="button"
          data-testid="add-type-MCQ"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
            onAddLessonWithType("PRACTICE_MCQ", undefined, targetFolderId);
          }}
          className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800 hover:border-amber-400 dark:hover:border-amber-500/50 hover:bg-amber-50/50 dark:hover:bg-amber-500/10 text-center transition-all group cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <HelpCircle className="w-4 h-4 stroke-[2.3]" />
          </div>
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 group-hover:text-amber-600 dark:group-hover:text-amber-400 truncate w-full">
            MCQ Quiz
          </span>
        </button>

        <button
          type="button"
          data-testid="add-type-CODING"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
            onAddLessonWithType("TEST_CODING", undefined, targetFolderId);
          }}
          className="flex flex-col items-center justify-center p-2 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200/70 dark:border-slate-800 hover:border-indigo-400 dark:hover:border-indigo-500/50 hover:bg-indigo-50/50 dark:hover:bg-indigo-500/10 text-center transition-all group cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-1 group-hover:scale-110 transition-transform">
            <Code2 className="w-4 h-4 stroke-[2.3]" />
          </div>
          <span className="text-[11px] font-bold text-slate-800 dark:text-slate-200 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 truncate w-full">
            Coding
          </span>
        </button>
      </div>

      {/* FOLDER & CUSTOM OPTIONS */}
      <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5">
        {!targetFolderId && (
          <button
            type="button"
            data-testid="add-type-VIDEO"
            onClick={() => {
              setShowAddMenu(false);
              onAddLessonWithType("FOLDER");
            }}
            className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200/80 dark:border-teal-500/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-teal-700 dark:text-teal-300 text-xs font-bold transition-all cursor-pointer"
          >
            <FolderPlus className="w-3.5 h-3.5 stroke-[2.3]" />
            <span>New Lesson</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setShowAddMenu(false);
            setActiveFolderAddMenuId(null);
            setCustomFolderTargetId(targetFolderId);
            setShowCustomInput(true);
          }}
          className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold transition-all cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Custom Title</span>
        </button>
      </div>
    </div>
  );

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`rounded-2xl border transition-all ${
        isDragOver
          ? "border-sky-500 bg-sky-500/5 shadow-md"
          : isDragging
          ? "opacity-50 border-slate-300 dark:border-slate-700"
          : "border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] shadow-2xs"
      }`}
    >
      {/* Module Header (Drag handle, Title, Schedule lock popover, + Activity, Delete) */}
      <div className="p-2.5 flex items-center justify-between bg-slate-50/80 dark:bg-[#070A11]/70 border-b border-slate-100 dark:border-slate-800/60 gap-2">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <div
            title="Drag to reorder module"
            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 shrink-0"
          >
            <GripVertical className="w-4 h-4 stroke-[2.2]" />
          </div>

          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5 shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {isEditingTitle ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (tempTitle.trim() && onRenameModule) {
                  onRenameModule(tempTitle.trim());
                }
                setIsEditingTitle(false);
              }}
              className="flex items-center gap-1.5 flex-1 min-w-0"
            >
              <input
                type="text"
                value={tempTitle}
                autoFocus
                onChange={(e) => setTempTitle(e.target.value)}
                className="px-2 py-0.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 flex-1 min-w-0"
              />
              <button
                type="submit"
                className="p-1 rounded bg-sky-500 text-white hover:bg-sky-400 cursor-pointer shrink-0"
                title="Save title"
              >
                <Check className="w-3 h-3 stroke-[2.5]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setTempTitle(moduleTitle || "");
                  setIsEditingTitle(false);
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer shrink-0"
                title="Cancel"
              >
                <X className="w-3 h-3" />
              </button>
            </form>
          ) : (
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setCollapsed(!collapsed)}
                title={formattedTitle}
                className="text-left font-bold text-xs text-slate-800 dark:text-slate-200 truncate flex-1 min-w-0 cursor-pointer hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
              >
                {formattedTitle}
              </button>

              {canManageCurriculum && (
                <button
                  type="button"
                  onClick={() => setIsEditingTitle(true)}
                  title="Rename module"
                  className="p-1 rounded text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors cursor-pointer shrink-0"
                >
                  <Edit3 className="w-3 h-3 stroke-[2.2]" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Module Actions: Schedule Lock, + Activity & Delete */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Module Schedule Lock Badge & Popover */}
          <div className="relative">
            {canManageCurriculum ? (
              <button
                type="button"
                onClick={() => setShowSchedulePopover(!showSchedulePopover)}
                title={
                  moduleUnlockAt
                    ? `Locked until ${formatIstDisplay(moduleUnlockAt)}`
                    : "Set module release schedule"
                }
                className={`p-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer border ${
                  moduleUnlockAt
                    ? new Date(moduleUnlockAt).getTime() > Date.now()
                      ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/20"
                      : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 hover:text-sky-500 hover:border-sky-500/30"
                }`}
              >
                <Lock className="w-3 h-3" />
              </button>
            ) : moduleUnlockAt ? (
              <span className="p-1.5 rounded-lg text-[10px] font-bold bg-amber-500/10 text-amber-600 border border-amber-500/30">
                <Lock className="w-3 h-3" />
              </span>
            ) : null}

            {/* Schedule Popover */}
            {showSchedulePopover && (
              <div className="absolute right-0 top-full mt-1.5 w-64 p-3 bg-white dark:bg-[#0B1120] rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl z-50 space-y-2.5 ">
                <div className="flex items-center justify-between pb-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Module Schedule (IST)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSchedulePopover(false)}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Unlock Date & Time (IST):
                    </label>
                    {modUnlockInput && (
                      <span className="text-[9px] text-sky-500 font-medium">
                        {formatIstDisplay(fromIstDatetimeLocal(modUnlockInput))}
                      </span>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={modUnlockInput}
                    onChange={(e) => setModUnlockInput(e.target.value)}
                    className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-semibold text-slate-500">
                      Auto-Lock Date (Optional):
                    </label>
                    {modLockInput && (
                      <span className="text-[9px] text-sky-500 font-medium">
                        {formatIstDisplay(fromIstDatetimeLocal(modLockInput))}
                      </span>
                    )}
                  </div>
                  <input
                    type="datetime-local"
                    value={modLockInput}
                    onChange={(e) => setModLockInput(e.target.value)}
                    className="w-full px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#070A11] text-slate-900 dark:text-slate-100"
                  />
                </div>
                {(() => {
                  const dateError = validateScheduleDates(
                    fromIstDatetimeLocal(modUnlockInput),
                    fromIstDatetimeLocal(modLockInput)
                  );
                  if (dateError) {
                    return (
                      <div className="text-[10px] font-semibold text-rose-500 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3 shrink-0" />
                        <span>{dateError}</span>
                      </div>
                    );
                  }
                  return null;
                })()}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setModUnlockInput("");
                      setModLockInput("");
                      onUpdateModuleSchedule?.(null, null);
                      setShowSchedulePopover(false);
                    }}
                    className="text-[10px] font-semibold text-rose-500 hover:underline cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const dateError = validateScheduleDates(
                        fromIstDatetimeLocal(modUnlockInput),
                        fromIstDatetimeLocal(modLockInput)
                      );
                      if (dateError) return;
                      onUpdateModuleSchedule?.(
                        fromIstDatetimeLocal(modUnlockInput),
                        fromIstDatetimeLocal(modLockInput)
                      );
                      setShowSchedulePopover(false);
                    }}
                    className="px-2.5 py-1 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg shadow-xs cursor-pointer"
                  >
                    Save Schedule
                  </button>
                </div>
              </div>
            )}
          </div>

          {canManageCurriculum && (
            <button
              type="button"
              data-testid="add-lesson-btn"
              onClick={() => {
                if (collapsed) setCollapsed(false);
                setShowAddMenu(false);
                setActiveFolderAddMenuId(null);
                onAddLessonWithType("FOLDER");
              }}
              title="Add lesson to this module"
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer shadow-2xs whitespace-nowrap bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-500/25 border-teal-200/80 dark:border-teal-500/30"
            >
              <FolderPlus className="w-3 h-3 stroke-[2.5]" />
              <span>Lesson</span>
            </button>
          )}

          {canManageCurriculum && (
            <button
              type="button"
              data-testid="add-content-btn"
              onClick={() => {
                if (collapsed) setCollapsed(false);
                setActiveFolderAddMenuId(null);
                setShowAddMenu(!showAddMenu);
              }}
              title="Add content to this module"
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer shadow-2xs whitespace-nowrap ${
                showAddMenu
                  ? "bg-sky-500 text-white border-sky-500"
                  : "bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-500/25 border-sky-200/80 dark:border-sky-500/30"
              }`}
            >
              <Plus className="w-3 h-3 stroke-[3]" />
              <span>Content</span>
            </button>
          )}

          {canManageCurriculum && (
            <button
              type="button"
              onClick={onDeleteChapter}
              title="Delete this module"
              className="p-1 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Chapter Content Add Tray */}
      {!collapsed && showAddMenu && renderAddMenu()}

      {/* Chapter Lessons & Folders Tree */}
      {!collapsed && (
        <div className="p-2 space-y-1.5">
          {rootLessons.length === 0 ? (
            <div className="py-4 px-2 text-[11px] text-slate-400 text-center space-y-1">
              <p>No content in this chapter yet.</p>
              {!showAddMenu && (
                <button
                  type="button"
                  onClick={() => setShowAddMenu(true)}
                  className="text-[11px] text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer"
                >
                  + Add Lesson or Content
                </button>
              )}
            </div>
          ) : (
            rootLessons.map((item: any) => {
              const isFolder = item.isFolder;
              const isSelected = activeLessonId === item.lessonId;
              const displayTitle = item.title && item.title.trim().length > 0 ? item.title : item.lessonId;
              const childItems = isFolder ? (folderChildrenMap[item.lessonId] || []) : [];
              const folderExpanded = isFolder && isFolderOpen(item.lessonId);
              const isFolderDropTarget = dragOverFolderId === item.lessonId;
              const isItemDragOver = dragOverItemId === item.lessonId;

              if (isFolder) {
                return (
                  <div
                    key={item.lessonId}
                    draggable
                    onDragStart={(e) => handleItemDragStart(e, item.lessonId, null)}
                    onDragOver={(e) => {
                      handleItemDragOver(e, item.lessonId);
                      handleFolderDropTargetOver(e, item.lessonId);
                    }}
                    onDrop={(e) => handleItemDrop(e, item.lessonId, null)}
                    className={`rounded-xl border transition-all ${
                      isFolderDropTarget
                        ? "border-teal-500 bg-teal-500/10 shadow-sm"
                        : isItemDragOver
                        ? "border-sky-500 bg-sky-500/10"
                        : isSelected
                        ? "border-teal-500/40 bg-teal-500/5 shadow-2xs"
                        : "border-teal-200/70 dark:border-teal-900/40 bg-teal-50/30 dark:bg-teal-950/10"
                    }`}
                  >
                    {/* Folder Container Header */}
                    <div className="p-2 flex items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1">
                        <div
                          title="Drag to reorder folder"
                          className="cursor-grab active:cursor-grabbing text-teal-600/70 dark:text-teal-400/70 hover:text-teal-800 p-0.5"
                        >
                          <GripVertical className="w-3.5 h-3.5" />
                        </div>

                        <button
                          type="button"
                          onClick={(e) => toggleFolder(item.lessonId, e)}
                          className="text-teal-600 dark:text-teal-400 p-0.5 cursor-pointer hover:bg-teal-100/50 rounded"
                        >
                          {folderExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onSelectLesson(item.lessonId)}
                          className="flex items-center gap-1.5 text-left truncate flex-1 cursor-pointer"
                        >
                          {folderExpanded ? (
                            <FolderOpen className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                          ) : (
                            <Folder className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                          )}
                          <span className="text-xs font-bold text-teal-950 dark:text-teal-200 truncate">
                            {displayTitle}
                          </span>
                          <span className="text-[9px] font-semibold px-1.5 py-0.2 rounded-full bg-teal-200/60 dark:bg-teal-900/50 text-teal-800 dark:text-teal-300 shrink-0">
                            {childItems.length} item{childItems.length === 1 ? "" : "s"}
                          </span>
                        </button>
                      </div>

                      {/* Lesson Actions: + Add Content, Rename & Delete */}
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          data-testid={`add-content-to-lesson-${item.lessonId}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!folderExpanded) {
                              setOpenFolders((prev) => ({ ...prev, [item.lessonId]: true }));
                            }
                            setActiveFolderAddMenuId(
                              activeFolderAddMenuId === item.lessonId ? null : item.lessonId
                            );
                          }}
                          title="Add content into this lesson"
                          className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-bold rounded-md bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 hover:bg-teal-200 cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5 stroke-[3]" />
                          <span>Content</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteLesson(e, item.lessonId)}
                          title="Delete lesson"
                          className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Inline Add Menu for Lesson */}
                    {activeFolderAddMenuId === item.lessonId && renderAddMenu(item.lessonId)}

                    {/* Nested Content inside Lesson */}
                    {folderExpanded && (
                      <div
                        onDragOver={(e) => handleFolderDropTargetOver(e, item.lessonId)}
                        onDrop={(e) => handleDropIntoFolder(e, item.lessonId)}
                        className="pl-5 pr-2 pb-2 space-y-1 border-t border-teal-200/50 dark:border-teal-900/40 pt-1.5"
                      >
                        {childItems.length === 0 ? (
                          <div className="p-2 text-center text-[10px] text-teal-700/70 dark:text-teal-300/70 border border-dashed border-teal-300/60 dark:border-teal-800/60 rounded-lg">
                            Drag content here or click + Content to populate this lesson
                          </div>
                        ) : (
                          childItems.map((cLes: any) => {
                            const isChildSelected = activeLessonId === cLes.lessonId;
                            const cDisplayTitle =
                              cLes.title && cLes.title.trim().length > 0 ? cLes.title : cLes.lessonId;

                            return (
                              <div
                                key={cLes.lessonId}
                                draggable
                                onDragStart={(e) => handleItemDragStart(e, cLes.lessonId, item.lessonId)}
                                onDragOver={(e) => handleItemDragOver(e, cLes.lessonId)}
                                onDrop={(e) => handleItemDrop(e, cLes.lessonId, item.lessonId)}
                                className={`group/child w-full rounded-lg transition-all flex items-center justify-between gap-1.5 p-1.5 ${
                                  isChildSelected
                                    ? "bg-sky-500/15 text-sky-600 dark:text-sky-400 font-bold border border-sky-500/30"
                                    : "bg-white/80 dark:bg-[#0B1120]/80 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800/70 border border-slate-200/60 dark:border-slate-800/60"
                                }`}
                              >
                                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                                  <div
                                    title="Drag to reorder or move out"
                                    className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 p-0.5"
                                  >
                                    <GripVertical className="w-3 h-3" />
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => onSelectLesson(cLes.lessonId)}
                                    title={cDisplayTitle}
                                    className="flex-1 text-left min-w-0 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <span className="text-xs font-semibold truncate flex-1">
                                      {cDisplayTitle}
                                    </span>
                                    {cLes.unlockAt && (
                                      <span
                                        title={`Unlocks at ${formatIstDisplay(cLes.unlockAt)}`}
                                        className={`inline-flex items-center gap-0.5 px-1 py-0.2 rounded text-[8px] font-bold shrink-0 whitespace-nowrap ${
                                          new Date(cLes.unlockAt).getTime() > Date.now()
                                            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                            : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                        }`}
                                      >
                                        <Lock className="w-2 h-2" />
                                        <span>{formatIstDisplay(cLes.unlockAt)}</span>
                                      </span>
                                    )}
                                  </button>
                                </div>

                                {/* Child Actions: Extract out of Folder & Delete */}
                                <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover/child:opacity-100">
                                  <button
                                    type="button"
                                    onClick={(e) => handleExtractFromFolder(e, cLes)}
                                    title="Extract out of folder into chapter root"
                                    className="p-1 rounded text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40 cursor-pointer"
                                  >
                                    <MoveUpRight className="w-3 h-3 stroke-[2.2]" />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={(e) => handleDeleteLesson(e, cLes.lessonId)}
                                    title="Delete item"
                                    className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3 stroke-[2]" />
                                  </button>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              }

              // Normal root lesson
              return (
                <div
                  key={item.lessonId}
                  draggable
                  onDragStart={(e) => handleItemDragStart(e, item.lessonId, null)}
                  onDragOver={(e) => handleItemDragOver(e, item.lessonId)}
                  onDrop={(e) => handleItemDrop(e, item.lessonId, null)}
                  className={`group/item w-full rounded-xl transition-all flex items-center justify-between gap-1.5 p-2 ${
                    isItemDragOver
                      ? "border-sky-500 bg-sky-500/10 shadow-xs"
                      : isSelected
                      ? "bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold border border-sky-500/30 shadow-2xs"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/50 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    <div
                      title="Drag to reorder or drag into folder"
                      className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-0.5"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </div>

                    {editingLessonId === item.lessonId ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleInlineRenameLesson(item.lessonId);
                        }}
                        className="flex items-center gap-1 flex-1 min-w-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="text"
                          maxLength={120}
                          autoFocus
                          value={tempLessonTitle}
                          onChange={(e) => setTempLessonTitle(e.target.value)}
                          className="px-2 py-0.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex-1 min-w-0"
                        />
                        <button
                          type="submit"
                          title="Save title"
                          className="p-1 rounded bg-sky-500 text-white hover:bg-sky-400 cursor-pointer shrink-0"
                        >
                          <Check className="w-3 h-3 stroke-[2.5]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingLessonId(null)}
                          title="Cancel"
                          className="p-1 rounded text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </form>
                    ) : (
                    <button
                      type="button"
                      onClick={() => onSelectLesson(item.lessonId)}
                      title={displayTitle}
                      className="flex-1 text-left min-w-0 flex items-center gap-2 cursor-pointer"
                    >
                      <span className="text-xs font-semibold truncate flex-1">
                        {displayTitle}
                      </span>
                      {item.unlockAt && (
                        <span
                          title={`Unlocks at ${formatIstDisplay(item.unlockAt)}`}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[8px] font-bold shrink-0 whitespace-nowrap ${
                            new Date(item.unlockAt).getTime() > Date.now()
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                          }`}
                        >
                          <Lock className="w-2.5 h-2.5" />
                          <span>{formatIstDisplay(item.unlockAt)}</span>
                        </span>
                      )}
                    </button>
                    )}
                  </div>

                  {/* Actions: Rename, Move to Chapter Dropdown & Delete */}
                  <div className="flex items-center gap-0.5 shrink-0 opacity-80 group-hover/item:opacity-100 transition-opacity">
                    {canManageCurriculum && !item.lessonId.startsWith("unsaved_") && (
                      <button
                        type="button"
                        data-testid="rename-activity-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingLessonId(item.lessonId);
                          setTempLessonTitle(displayTitle);
                        }}
                        title="Rename activity"
                        className="p-1 rounded text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3 stroke-[2]" />
                      </button>
                    )}
                    {canManageCurriculum && !item.lessonId.startsWith("unsaved_") && Object.keys(foldersMap).length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          data-testid={`move-to-lesson-btn-${item.lessonId}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMovingLessonId(null);
                            setMovingToFolderLessonId(
                              movingToFolderLessonId === item.lessonId ? null : item.lessonId
                            );
                          }}
                          title="Move content into a Lesson"
                          className="p-1 rounded text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition-colors cursor-pointer"
                        >
                          <FolderPlus className="w-3 h-3 stroke-[2]" />
                        </button>

                        {movingToFolderLessonId === item.lessonId && (
                          <div className="absolute right-0 top-full mt-1 w-52 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-1.5 space-y-1">
                            <p className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                              Move to Lesson:
                            </p>
                            {Object.values(foldersMap).map((f: any) => (
                              <button
                                key={f.lessonId}
                                type="button"
                                onClick={(e) => handleMoveToFolder(e, item, f.lessonId)}
                                className="w-full text-left px-2 py-1 text-xs font-semibold rounded-lg hover:bg-teal-50 dark:hover:bg-teal-500/20 text-slate-700 dark:text-slate-200 truncate cursor-pointer"
                              >
                                {f.title || "Untitled Lesson"}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {otherModules.length > 0 && (
                      <div className="relative">
                        <button
                          type="button"
                          data-testid="move-activity-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            setMovingLessonId(movingLessonId === item.lessonId ? null : item.lessonId);
                          }}
                          title="Move to another chapter"
                          className="p-1 rounded text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                        >
                          <FolderInput className="w-3 h-3 stroke-[2]" />
                        </button>

                        {movingLessonId === item.lessonId && (
                          <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl z-50 p-1.5 space-y-1 ">
                            <p className="px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                              Move to chapter:
                            </p>
                            {otherModules.map((om: any, omIdx: number) => (
                              <button
                                key={om.moduleId}
                                type="button"
                                onClick={(e) => handleMoveToModule(e, item.lessonId, om.moduleId)}
                                className="w-full text-left px-2 py-1 text-xs font-semibold rounded-lg hover:bg-sky-50 dark:hover:bg-sky-500/20 text-slate-700 dark:text-slate-200 truncate cursor-pointer"
                              >
                                Chapter {omIdx + 1}: {om.title || "Module"}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleDeleteLesson(e, item.lessonId)}
                      title="Remove lesson"
                      className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3 stroke-[2]" />
                    </button>
                  </div>
                </div>
              );
            })
          )}

          {/* Inline Custom Lesson Title Input */}
          {showCustomInput && (
            <div className="p-2.5 bg-slate-50 dark:bg-[#070A11] rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 mt-1">
              <input
                type="text"
                autoFocus
                placeholder="Lesson title..."
                value={customLessonTitle}
                onChange={(e) => setCustomLessonTitle(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1120] focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowCustomInput(false)}
                  className="px-2.5 py-1 text-xs text-slate-500 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (customLessonTitle.trim()) {
                      onAddLessonWithType("CUSTOM", customLessonTitle.trim(), customFolderTargetId);
                      setCustomLessonTitle("");
                      setCustomFolderTargetId(undefined);
                      setShowCustomInput(false);
                    }
                  }}
                  className="px-3 py-1 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg shadow-xs cursor-pointer"
                >
                  Create
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

