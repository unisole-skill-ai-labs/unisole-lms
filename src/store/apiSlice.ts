import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { setCredentials, logout } from "./authSlice";

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  (typeof window !== "undefined"
    ? window.location.hostname.includes("stg")
      ? "https://stg.engine.unisole.org"
      : window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1"
      ? "https://api.unisole.org"
      : "http://localhost:3000"
    : "http://localhost:3000")
).replace(/\/+$/, "");

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as any)?.auth?.token;
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
    return headers;
  },
});

const baseQueryWithReauth = async (args: any, api: any, extraOptions: any) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  if (result.error && result.error.status === 401) {
    const refreshToken = (api.getState() as any)?.auth?.refreshToken;
    if (refreshToken) {
      // Try to get a new access token
      const refreshResult = await rawBaseQuery(
        {
          url: "/api/auth/refresh",
          method: "POST",
          body: { refreshToken },
        },
        api,
        extraOptions
      );

      if (refreshResult.data) {
        // Store the new tokens
        api.dispatch(setCredentials(refreshResult.data));
        // Retry the original query with new token
        result = await rawBaseQuery(args, api, extraOptions);
      } else {
        api.dispatch(logout());
      }
    } else {
      api.dispatch(logout());
    }
  }

  return result;
};

export const apiSlice = createApi({
  reducerPath: "api",
  baseQuery: baseQueryWithReauth,
  keepUnusedDataFor: 300,
  tagTypes: [
    "Pathway",
    "Category",
    "College",
    "Branch",
    "Enrollment",
    "Lesson",
    "User",
    "AdminCourses",
    "AdminModules",
    "AdminLessons",
    "AdminStudents",
    "Progress",
    "Submissions",
    "Activities",
    "Notes",
    "Cohort",
    "Certificates",
    "CalendarEvents",
    "DashboardSummary",
    "LessonTranscript",
    "LessonAiGeneration",
    "Attendance",
    "Notifications",
    "Notices",
    "Doubts",
    "Logbook",
    "Batches",
    "Reports",
    "CollegePortal",
  ],
  endpoints: (builder) => ({
    // ─── Auth Endpoints ──────────────────────────────────────────────────────────
    checkUser: builder.mutation({
      query: (body) => ({
        url: "/api/auth/check-user",
        method: "POST",
        body,
      }),
    }),
    login: builder.mutation({
      query: (body) => ({
        url: "/api/auth/login",
        method: "POST",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled in component
        }
      },
      invalidatesTags: ["User", "Enrollment", "Pathway"],
    }),
    adminLogin: builder.mutation({
      query: (body) => ({
        url: "/api/auth/admin-login",
        method: "POST",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled in component
        }
      },
      invalidatesTags: ["User", "AdminCourses"],
    }),
    sendOtp: builder.mutation({
      query: (body) => ({
        url: "/api/auth/send-otp",
        method: "POST",
        body,
      }),
    }),
    verifyOtp: builder.mutation({
      query: (body) => ({
        url: "/api/auth/verify-otp",
        method: "POST",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled in component
        }
      },
      invalidatesTags: ["User", "Enrollment", "Pathway"],
    }),
    exchangeSsoCode: builder.mutation({
      query: (body: { code: string }) => ({
        url: "/api/auth/sso/exchange",
        method: "POST",
        body,
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setCredentials(data));
        } catch {
          // Handled in component
        }
      },
      invalidatesTags: ["User", "Enrollment", "Pathway", "DashboardSummary"],
    }),
    getMe: builder.query({
      query: () => "/api/auth/me",
      providesTags: ["User"],
    }),

    // ─── Public Catalog Endpoints ────────────────────────────────────────────────
    getPublicPathways: builder.query({
      query: () => "/api/public/pathways",
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }: { id: string }) => ({ type: "Pathway" as const, id })),
              { type: "Pathway", id: "LIST" },
            ]
          : [{ type: "Pathway", id: "LIST" }],
    }),
    getPublicPathwayBySlug: builder.query({
      query: (slug) => `/api/public/pathways/${slug}`,
      providesTags: (_result, _error, slug) => [{ type: "Pathway", id: slug }],
    }),
    getCategories: builder.query({
      query: () => "/api/public/categories",
      providesTags: [{ type: "Category", id: "LIST" }],
    }),
    getColleges: builder.query({
      query: () => "/api/public/colleges",
      providesTags: [{ type: "College", id: "LIST" }],
    }),
    getBranches: builder.query({
      query: (collegeId) =>
        collegeId ? `/api/public/branches?collegeId=${collegeId}` : "/api/public/branches",
      providesTags: [{ type: "Branch", id: "LIST" }],
    }),

    // ─── Student LMS Endpoints (Authenticated) ───────────────────────────────────
    getDashboardSummary: builder.query({
      query: (params) => {
        const pId = typeof params === "string" ? params : params?.pathwayId;
        return pId
          ? `/api/lms/dashboard/summary?pathwayId=${encodeURIComponent(pId)}`
          : "/api/lms/dashboard/summary";
      },
      providesTags: ["DashboardSummary", "Progress", "Submissions", "Activities", "CalendarEvents"],
    }),
    getMyPathways: builder.query({
      query: () => "/api/lms/pathways",
      providesTags: [{ type: "Pathway", id: "MY_LIST" }, { type: "Enrollment", id: "LIST" }],
    }),
    getPathwayContent: builder.query({
      query: (arg) => {
        if (typeof arg === "object" && arg !== null) {
          const qs = arg.summary ? "?summary=true" : "";
          return `/api/lms/pathways/${arg.pathwayId || arg.id}${qs}`;
        }
        return `/api/lms/pathways/${arg}`;
      },
      providesTags: (_result, _error, arg) => {
        const id = typeof arg === "object" && arg !== null ? (arg.pathwayId || arg.id) : arg;
        return ["Pathway", { type: "Pathway", id: `${id}-CONTENT` }];
      },
    }),
    getLessonContent: builder.query({
      query: (lessonId) => `/api/lms/lessons/${lessonId}`,
      providesTags: (_result, _error, id) => [{ type: "Lesson", id }],
    }),
    getMyEnrollments: builder.query({
      query: () => "/api/lms/enrollments",
      providesTags: [{ type: "Enrollment", id: "LIST" }],
    }),
    recordModuleVisit: builder.mutation({
      query: (body) => ({
        url: "/api/lms/module-visit",
        method: "POST",
        body,
      }),
      invalidatesTags: ["DashboardSummary"],
    }),

    // ─── Student Progress, Submissions & Activities ──────────────────────────────
    getStudentProgress: builder.query({
      query: (pathwayId) => (pathwayId ? `/api/lms/progress/${pathwayId}` : "/api/lms/progress"),
      providesTags: ["Progress"],
    }),
    markLessonProgress: builder.mutation({
      query: (body) => ({
        url: "/api/lms/progress",
        method: "POST",
        body,
      }),
      invalidatesTags: ["DashboardSummary", "Progress", "Activities"],
    }),
    getStudentSubmissions: builder.query({
      query: (pathwayId) => (pathwayId ? `/api/lms/submissions/${pathwayId}` : "/api/lms/submissions"),
      providesTags: ["Submissions"],
    }),
    submitAssignment: builder.mutation({
      query: (body) => ({
        url: "/api/lms/submissions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["DashboardSummary", "Submissions", "Progress", "Activities"],
    }),
    getStudentActivities: builder.query({
      query: () => "/api/lms/activities",
      providesTags: ["Activities"],
    }),
    updateProfile: builder.mutation({
      query: (body) => ({
        url: "/api/lms/me",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["User"],
    }),
    getNotes: builder.query({
      query: (pathwayId) => (pathwayId ? `/api/lms/notes/${pathwayId}` : "/api/lms/notes"),
      providesTags: ["Notes"],
    }),
    saveNote: builder.mutation({
      query: (body) => ({
        url: "/api/lms/notes",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Notes"],
    }),
    getCohortData: builder.query({
      query: (pathwayId) => (pathwayId ? `/api/lms/cohort/${pathwayId}` : "/api/lms/cohort"),
      providesTags: ["Cohort"],
    }),

    // ─── Admin & Mentor CMS Studio Endpoints ─────────────────────────────────────
    getAdminSummaryLite: builder.query({
      query: () => "/api/admin/dashboard/summary-lite",
      providesTags: ["AdminCourses", "AdminStudents", "Submissions", "Enrollment"],
    }),
    getAdminDashboardStats: builder.query({
      query: (arg = "Monthly") => {
        if (typeof arg === "string") {
          return `/api/admin/dashboard/stats?period=${arg}`;
        }
        const { period = "Monthly", courseId } = (arg as any) || {};
        const params: any = { period };
        if (courseId && courseId !== "ALL") params.courseId = courseId;
        return {
          url: "/api/admin/dashboard/stats",
          params,
        };
      },
      providesTags: ["AdminCourses", "AdminLessons", "AdminStudents", "Submissions", "Enrollment"],
    }),
    getAdminCourses: builder.query({
      query: () => "/api/admin/courses",
      providesTags: ["AdminCourses"],
    }),
    getAdminCourseById: builder.query({
      query: (id) => `/api/admin/courses/${id}`,
      providesTags: (_res, _err, id) => [{ type: "AdminCourses", id }],
    }),
    createAdminCourse: builder.mutation({
      query: (body) => ({
        url: "/api/admin/courses",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCourses"],
    }),
    updateAdminCourse: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/admin/courses/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => ["AdminCourses", { type: "AdminCourses", id }],
    }),
    duplicateAdminCourse: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/admin/courses/${id}/duplicate`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCourses"],
    }),
    importAdminCourse: builder.mutation({
      query: (body) => ({
        url: "/api/admin/courses/import",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCourses", "AdminModules", "AdminLessons"],
    }),
    deleteAdminCourse: builder.mutation({
      query: (id: string) => ({
        url: `/api/admin/courses/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["AdminCourses"],
    }),
    getAdminCourseModules: builder.query({
      query: (id) => `/api/admin/courses/${id}/modules`,
      providesTags: (result, _err, id) =>
        result && Array.isArray(result)
          ? [
              ...result.map((m: any) => ({ type: "AdminModules" as const, id: m.moduleId || m.id })),
              { type: "AdminModules" as const, id: `${id}-modules` },
              { type: "AdminModules" as const, id: "LIST" },
            ]
          : [
              { type: "AdminModules" as const, id: `${id}-modules` },
              { type: "AdminModules" as const, id: "LIST" },
            ],
    }),
    attachAdminCourseModule: builder.mutation({
      query: ({ courseId, moduleId, position }) => ({
        url: `/api/admin/courses/${courseId}/modules`,
        method: "POST",
        body: { moduleId, position },
      }),
      invalidatesTags: (_res, _err, { courseId }) => [
        "AdminCourses",
        "AdminModules",
        { type: "AdminModules", id: `${courseId}-modules` },
        { type: "AdminModules", id: "LIST" },
        "Pathway",
        "DashboardSummary",
      ],
      async onQueryStarted({ courseId, moduleId, position }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminCourseModules", courseId, (draft) => {
            if (Array.isArray(draft) && !draft.some((m: any) => (m.moduleId || m.id) === moduleId)) {
              draft.push({ moduleId, position, title: "New Module", status: "PUBLISHED" });
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    detachAdminCourseModule: builder.mutation({
      query: ({ courseId, moduleId }) => ({
        url: `/api/admin/courses/${courseId}/modules/${moduleId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { courseId, moduleId }) => [
        "AdminCourses",
        "AdminModules",
        { type: "AdminModules", id: moduleId },
        { type: "AdminModules", id: `${courseId}-modules` },
        { type: "AdminModules", id: "LIST" },
        "Pathway",
        "DashboardSummary",
      ],
      async onQueryStarted({ courseId, moduleId }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminCourseModules", courseId, (draft) => {
            if (Array.isArray(draft)) {
              const idx = draft.findIndex((m: any) => (m.moduleId || m.id) === moduleId);
              if (idx !== -1) draft.splice(idx, 1);
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    clearAdminCourseModules: builder.mutation({
      query: (courseId) => ({
        url: `/api/admin/courses/${courseId}/modules`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, courseId) => [
        "AdminCourses",
        "AdminModules",
        "AdminLessons",
        { type: "AdminModules", id: `${courseId}-modules` },
        { type: "AdminModules", id: "LIST" },
        "Pathway",
        "DashboardSummary",
      ],
    }),
    reorderAdminCourseModules: builder.mutation({
      query: ({ courseId, moduleIds }) => ({
        url: `/api/admin/courses/${courseId}/reorder-modules`,
        method: "POST",
        body: { moduleIds },
      }),
      invalidatesTags: (_res, _err, { courseId }) => [
        "AdminCourses",
        "AdminModules",
        { type: "AdminModules", id: `${courseId}-modules` },
        "Pathway",
        "DashboardSummary",
      ],
      async onQueryStarted({ courseId, moduleIds }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminCourseModules", courseId, (draft) => {
            if (Array.isArray(draft)) {
              const map = new Map(draft.map((m: any) => [m.moduleId || m.id, m]));
              const reordered: any[] = [];
              moduleIds.forEach((id: string, idx: number) => {
                const item = map.get(id);
                if (item) {
                  item.position = idx + 1;
                  reordered.push(item);
                }
              });
              draft.splice(0, draft.length, ...reordered);
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),

    // Modules
    getAdminModules: builder.query({
      query: () => "/api/admin/modules",
      providesTags: ["AdminModules", { type: "AdminModules", id: "LIST" }],
    }),
    createAdminModule: builder.mutation({
      query: (body) => ({
        url: "/api/admin/modules",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminModules", { type: "AdminModules", id: "LIST" }, "Pathway"],
    }),
    updateAdminModule: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/admin/modules/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        "AdminModules",
        { type: "AdminModules", id },
        { type: "AdminModules", id: "LIST" },
        "Pathway",
        "DashboardSummary",
      ],
    }),
    getAdminModuleLessons: builder.query({
      query: (id) => `/api/admin/modules/${id}/lessons`,
      providesTags: (result, _err, id) =>
        result && Array.isArray(result)
          ? [
              ...result.map((l: any) => ({ type: "AdminLessons" as const, id: l.lessonId || l.id })),
              { type: "AdminLessons" as const, id: `${id}-lessons` },
              { type: "AdminLessons" as const, id: "LIST" },
            ]
          : [
              { type: "AdminLessons" as const, id: `${id}-lessons` },
              { type: "AdminLessons" as const, id: "LIST" },
            ],
    }),
    createAndAttachAdminModuleLesson: builder.mutation({
      query: ({ moduleId, ...body }) => ({
        url: `/api/admin/modules/${moduleId}/create-lesson`,
        method: "POST",
        body,
      }),
      invalidatesTags: (res, _err, { moduleId }) => [
        "AdminModules",
        "AdminLessons",
        { type: "AdminLessons", id: `${moduleId}-lessons` },
        ...(res?.id ? [{ type: "AdminLessons" as const, id: res.id }] : []),
        { type: "AdminLessons", id: "LIST" },
        "Pathway",
        "Lesson",
        "DashboardSummary",
        "Activities",
      ],
      async onQueryStarted({ moduleId, title, slug, content, videoUrl, durationMinutes }, { dispatch, queryFulfilled }) {
        const tempId = `temp_${Date.now()}`;
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminModuleLessons", moduleId, (draft) => {
            if (Array.isArray(draft)) {
              const maxPos = draft.reduce((m: number, l: any) => Math.max(m, Number(l?.position) || 0), 0);
              draft.push({
                id: tempId,
                lessonId: tempId,
                position: maxPos + 1,
                title,
                slug,
                status: "PUBLISHED",
                content,
                videoUrl,
                durationMinutes,
              });
            }
          })
        );
        try {
          const { data } = await queryFulfilled;
          if (data) {
            dispatch(
              apiSlice.util.updateQueryData("getAdminModuleLessons", moduleId, (draft) => {
                if (Array.isArray(draft)) {
                  const idx = draft.findIndex((l: any) => l.lessonId === tempId || l.id === tempId);
                  if (idx !== -1) {
                    draft[idx] = { ...data, lessonId: data.id || data.lessonId };
                  }
                }
              })
            );
          }
        } catch {
          patchResult.undo();
        }
      },
    }),
    attachAdminModuleLesson: builder.mutation({
      query: ({ moduleId, lessonId, position }) => ({
        url: `/api/admin/modules/${moduleId}/lessons`,
        method: "POST",
        body: { lessonId, position },
      }),
      invalidatesTags: (_res, _err, { moduleId, lessonId }) => [
        "AdminModules",
        "AdminLessons",
        { type: "AdminLessons", id: `${moduleId}-lessons` },
        { type: "AdminLessons", id: lessonId },
        { type: "AdminLessons", id: "LIST" },
        "Pathway",
        "Lesson",
        "DashboardSummary",
      ],
      async onQueryStarted({ moduleId, lessonId, position }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminModuleLessons", moduleId, (draft) => {
            if (Array.isArray(draft) && !draft.some((l: any) => (l.lessonId || l.id) === lessonId)) {
              draft.push({ lessonId, position, title: "New Lesson", status: "PUBLISHED" });
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    detachAdminModuleLesson: builder.mutation({
      query: ({ moduleId, lessonId, force }: { moduleId: string; lessonId: string; force?: boolean }) => ({
        url: `/api/admin/modules/${moduleId}/lessons/${lessonId}${force ? "?force=true" : ""}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { moduleId, lessonId }) => [
        "AdminModules",
        "AdminLessons",
        { type: "AdminLessons", id: `${moduleId}-lessons` },
        { type: "AdminLessons", id: lessonId },
        { type: "AdminLessons", id: "LIST" },
        "Pathway",
        "Lesson",
        "DashboardSummary",
      ],
      async onQueryStarted({ moduleId, lessonId }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminModuleLessons", moduleId, (draft) => {
            if (Array.isArray(draft)) {
              const idx = draft.findIndex((l: any) => (l.lessonId || l.id) === lessonId);
              if (idx !== -1) draft.splice(idx, 1);
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    reorderAdminModuleLessons: builder.mutation({
      query: ({ moduleId, lessonIds }) => ({
        url: `/api/admin/modules/${moduleId}/reorder-lessons`,
        method: "POST",
        body: { lessonIds },
      }),
      invalidatesTags: (_res, _err, { moduleId }) => [
        "AdminModules",
        "AdminLessons",
        { type: "AdminLessons", id: `${moduleId}-lessons` },
        "Pathway",
        "DashboardSummary",
      ],
      async onQueryStarted({ moduleId, lessonIds }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          apiSlice.util.updateQueryData("getAdminModuleLessons", moduleId, (draft) => {
            if (Array.isArray(draft)) {
              const map = new Map(draft.map((l: any) => [l.lessonId || l.id, l]));
              const reordered: any[] = [];
              lessonIds.forEach((id: string, idx: number) => {
                const item = map.get(id);
                if (item) {
                  item.position = idx + 1;
                  reordered.push(item);
                }
              });
              draft.splice(0, draft.length, ...reordered);
            }
          })
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
    moveAdminModuleLesson: builder.mutation({
      query: ({ sourceModuleId, targetModuleId, lessonId, targetPosition }) => ({
        url: `/api/admin/modules/${sourceModuleId}/move-lesson`,
        method: "POST",
        body: { targetModuleId, lessonId, targetPosition },
      }),
      invalidatesTags: (_res, _err, { sourceModuleId, targetModuleId, lessonId }) => [
        "AdminModules",
        "AdminLessons",
        { type: "AdminLessons", id: `${sourceModuleId}-lessons` },
        { type: "AdminLessons", id: `${targetModuleId}-lessons` },
        { type: "AdminLessons", id: lessonId },
        "Pathway",
        "Lesson",
        "DashboardSummary",
      ],
    }),

    // Lessons
    getAdminLessons: builder.query({
      query: () => "/api/admin/lessons",
      providesTags: ["AdminLessons", { type: "AdminLessons", id: "LIST" }],
    }),
    getAdminLessonById: builder.query({
      query: (id) => `/api/admin/lessons/${id}`,
      providesTags: (_res, _err, id) => [{ type: "AdminLessons", id }],
    }),
    createAdminLesson: builder.mutation({
      query: (body) => ({
        url: "/api/admin/lessons",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminLessons", { type: "AdminLessons", id: "LIST" }, "Pathway"],
    }),
    updateAdminLesson: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/admin/lessons/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        "AdminLessons",
        { type: "AdminLessons", id },
        { type: "Lesson", id },
        "Pathway",
        "DashboardSummary",
        "Activities",
      ],
    }),

    // Students & Roster
    getAdminStudents: builder.query({
      query: (params) => ({
        url: "/api/admin/students",
        params,
      }),
      providesTags: ["AdminStudents"],
    }),
    getAdminEnrollments: builder.query({
      query: () => "/api/admin/enrollments",
      providesTags: ["AdminStudents"],
    }),

    // Mentorship & Cockpit
    getStudentMentor: builder.query({
      query: () => "/api/lms/mentor/me",
      providesTags: ["Cohort"],
    }),
    getMentorCockpit: builder.query({
      query: (params) => ({
        url: "/api/lms/mentor/cockpit",
        params,
      }),
      providesTags: ["Cohort", "Submissions"],
    }),
    getSubmissionsAudit: builder.query({
      query: (params) => ({
        url: "/api/lms/submissions/audit",
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminSubmissions: builder.query({
      query: (params) => ({
        url: "/api/admin/submissions",
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminUnifiedSubmissions: builder.query({
      query: (params) => ({
        url: "/api/admin/submissions/unified",
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminUnifiedNotSubmitted: builder.query({
      query: ({ assignmentId, ...params }: { assignmentId: string; [key: string]: any }) => ({
        url: `/api/admin/submissions/unified/${encodeURIComponent(assignmentId)}/not-submitted`,
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminUnifiedSubmissionDetail: builder.query({
      query: ({ assignmentId, ...params }: { assignmentId: string; [key: string]: any }) => ({
        url: `/api/admin/submissions/unified/${encodeURIComponent(assignmentId)}`,
        params,
      }),
      providesTags: ["Submissions"],
    }),
    reviewAssignmentUpload: builder.mutation({
      query: ({ submissionId, reviewStatus, adminComment }) => ({
        url: `/api/admin/submissions/assignment-uploads/${encodeURIComponent(submissionId)}/review`,
        method: "PATCH",
        body: { reviewStatus, adminComment },
      }),
      invalidatesTags: ["Submissions"],
    }),
    getAdminSubmissionActivities: builder.query({
      query: (params) => ({
        url: "/api/admin/submissions/activities",
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminActivityDetail: builder.query({
      query: ({ activityId, ...params }: { activityId: string; [key: string]: any }) => ({
        url: `/api/admin/submissions/activities/${encodeURIComponent(activityId)}`,
        params,
      }),
      providesTags: ["Submissions"],
    }),
    getAdminActivityNotSubmitted: builder.query({
      query: ({ activityId, ...params }: { activityId: string; [key: string]: any }) => ({
        url: `/api/admin/submissions/activities/${encodeURIComponent(activityId)}/not-submitted`,
        params,
      }),
      providesTags: ["Submissions"],
    }),

    // Notifications
    getNotifications: builder.query<{
      notifications: Array<{
        id: string;
        lessonId: string | null;
        courseId: string | null;
        type: string;
        milestone: string;
        title: string;
        message: string;
        isRead: boolean;
        readAt: string | null;
        createdAt: string;
        deadlineAt: string | null;
      }>;
      unreadCount: number;
    }, void>({
      query: () => "/api/lms/notifications",
      providesTags: ["Notifications"],
    }),
    markNotificationRead: builder.mutation({
      query: (id: string) => ({
        url: `/api/lms/notifications/${encodeURIComponent(id)}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notifications"],
    }),
    markAllNotificationsRead: builder.mutation<any, void>({
      query: () => ({
        url: "/api/lms/notifications/read-all",
        method: "POST",
      }),
      invalidatesTags: ["Notifications"],
    }),

    // Notices (Role-based Broadcasts: Admin/PM -> CM/Mentor/Student, CM -> Mentor/Student, Mentor -> Student)
    getAdminNoticesMeta: builder.query<{
      allowedTargetRoles: Array<"COURSE_MANAGER" | "MENTOR" | "STUDENT">;
      canSend: boolean;
      senderRole: string;
    }, void>({
      query: () => "/api/admin/notices/meta",
      providesTags: ["Notices"],
    }),
    getAdminNoticesInbox: builder.query<{
      notices: NoticeItem[];
      unreadCount: number;
    }, void>({
      query: () => "/api/admin/notices/inbox",
      providesTags: ["Notices"],
    }),
    getAdminNoticesSent: builder.query<{
      notices: SentNoticeItem[];
      canViewAll: boolean;
    }, { scope?: "mine" | "all" } | void>({
      query: (arg) =>
        arg && arg.scope === "all"
          ? "/api/admin/notices/sent?scope=all"
          : "/api/admin/notices/sent",
      providesTags: ["Notices"],
    }),
    createAdminNotice: builder.mutation<
      { success: boolean; data: SentNoticeItem },
      {
        title: string;
        body: string;
        priority: "NORMAL" | "IMPORTANT" | "URGENT";
        targetRoles: Array<"COURSE_MANAGER" | "MENTOR" | "STUDENT">;
      }
    >({
      query: (body) => ({
        url: "/api/admin/notices",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Notices"],
    }),
    markAdminNoticeRead: builder.mutation<any, string>({
      query: (id) => ({
        url: `/api/admin/notices/${encodeURIComponent(id)}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notices"],
    }),
    markAllAdminNoticesRead: builder.mutation<{ updated: number }, void>({
      query: () => ({
        url: "/api/admin/notices/read-all",
        method: "POST",
      }),
      invalidatesTags: ["Notices"],
    }),
    deleteAdminNotice: builder.mutation<{ deleted: boolean; id: string }, string>({
      query: (id) => ({
        url: `/api/admin/notices/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Notices"],
    }),
    getLmsNotices: builder.query<{
      notices: NoticeItem[];
      unreadCount: number;
    }, void>({
      query: () => "/api/lms/notices",
      providesTags: ["Notices"],
    }),
    markLmsNoticeRead: builder.mutation<any, string>({
      query: (id) => ({
        url: `/api/lms/notices/${encodeURIComponent(id)}/read`,
        method: "PATCH",
      }),
      invalidatesTags: ["Notices"],
    }),
    markAllLmsNoticesRead: builder.mutation<{ updated: number }, void>({
      query: () => ({
        url: "/api/lms/notices/read-all",
        method: "POST",
      }),
      invalidatesTags: ["Notices"],
    }),
    getMyDoubts: builder.query<
      {
        doubts: Array<{
          id: string;
          lessonId: string;
          lessonTitle: string | null;
          courseId: string | null;
          questionNumbers: number[];
          doubtText: string;
          status: string;
          adminReply: string | null;
          resolvedAt: string | null;
          createdAt: string;
        }>;
      },
      void
    >({
      query: () => "/api/lms/doubts",
      providesTags: ["Doubts"],
    }),
    createMyDoubt: builder.mutation<
      { doubt: any },
      { topic?: string; doubtText: string; courseId?: string | null }
    >({
      query: (body) => ({
        url: "/api/lms/doubts",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Doubts"],
    }),
    getLogbookChecklist: builder.query<
      {
        items: Array<{
          itemNumber: number;
          key: string;
          title: string;
          reviewedBy: string;
          status: "APPROVED" | "IN_PROGRESS" | "NOT_STARTED";
        }>;
        approvedCount: number;
        totalCount: number;
      },
      string | void
    >({
      query: (pathwayId) =>
        pathwayId
          ? `/api/lms/logbook/checklist?pathwayId=${encodeURIComponent(pathwayId)}`
          : "/api/lms/logbook/checklist",
      providesTags: ["Logbook", "Reports", "Certificates"],
    }),

    // Mentorship Allocation Endpoints
    getAdminMentors: builder.query({
      query: () => "/api/lms/mentors",
      providesTags: ["Cohort"],
    }),
    assignMentor: builder.mutation({
      query: (body) => ({
        url: "/api/admin/mentorship/assign",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminStudents", "Cohort", "Submissions"],
    }),
    unassignMentor: builder.mutation({
      query: (body) => ({
        url: "/api/admin/mentorship/unassign",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminStudents", "Cohort", "Submissions"],
    }),
    unenrollStudent: builder.mutation({
      query: ({ studentId, courseId }: { studentId: string; courseId?: string }) => ({
        url: `/api/admin/students/${studentId}/unenroll`,
        method: "POST",
        body: { courseId },
      }),
      invalidatesTags: ["AdminStudents", "Cohort", "AdminCourses"],
    }),
    getAuthMethods: builder.query<{ otpEnabled: boolean; passwordLoginEnabled: boolean }, void>({
      query: () => "/api/auth/methods",
    }),
    passwordLogin: builder.mutation({
      query: (body: { phone: string; password: string }) => ({
        url: "/api/auth/password-login",
        method: "POST",
        body,
      }),
    }),
    changePassword: builder.mutation({
      query: ({ token, ...body }: { currentPassword?: string; newPassword: string; token?: string }) => ({
        url: "/api/auth/change-password",
        method: "POST",
        body,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      }),
    }),
    setStudentTempPassword: builder.mutation({
      query: (
        arg:
          | string
          | {
              studentId: string;
              mode?: "generate" | "custom";
              password?: string;
              mustChangeOnFirstLogin?: boolean;
              expiry?: "never" | "24h" | "7d";
            }
      ) => {
        const studentId = typeof arg === "string" ? arg : arg.studentId;
        const body = typeof arg === "string" ? {} : { ...arg, studentId: undefined };
        return {
          url: `/api/admin/students/${studentId}/password`,
          method: "POST",
          body,
        };
      },
      invalidatesTags: ["AdminStudents"],
    }),
    bulkSetStudentTempPasswords: builder.mutation({
      query: (body: {
        studentIds: string[];
        activeEnrolledOnly?: boolean;
        mustChangeOnFirstLogin?: boolean;
        expiry?: "never" | "24h" | "7d";
      }) => ({
        url: `/api/admin/students/bulk-password`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminStudents"],
    }),
    clearStudentPassword: builder.mutation({
      query: (studentId: string) => ({
        url: `/api/admin/students/${studentId}/password`,
        method: "DELETE",
      }),
      invalidatesTags: ["AdminStudents"],
    }),
    unlockStudentAccount: builder.mutation({
      query: (studentId: string) => ({
        url: `/api/admin/students/${studentId}/unlock`,
        method: "POST",
      }),
      invalidatesTags: ["AdminStudents"],
    }),

    // Course Assignments Studio (Practice vs Test)
    getCourseAssignments: builder.query({
      query: (params) => ({
        url: "/api/lms/assignments",
        params,
      }),
      providesTags: ["Lesson"],
    }),
    createCourseAssignment: builder.mutation({
      query: (body) => ({
        url: "/api/lms/assignments",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Lesson"],
    }),
    submitAssessmentTask: builder.mutation({
      query: (body) => ({
        url: "/api/lms/assignments/submit",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Submissions", "Progress", "Activities"],
    }),
    gradeSubmission: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/lms/submissions/${id}/grade`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Submissions", "Cohort", "Activities"],
    }),

    // Calendar & Scheduling
    getCalendarEvents: builder.query({
      query: (params) => ({
        url: "/api/lms/calendar/events",
        params,
      }),
      providesTags: ["CalendarEvents"],
    }),
    createCalendarEvent: builder.mutation({
      query: (body) => ({
        url: "/api/lms/calendar/events",
        method: "POST",
        body,
      }),
      invalidatesTags: ["CalendarEvents"],
    }),
    updateCalendarEvent: builder.mutation({
      query: ({ id, body }) => ({
        url: `/api/lms/calendar/events/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["CalendarEvents"],
    }),
    deleteCalendarEvent: builder.mutation({
      query: (id) => ({
        url: `/api/lms/calendar/events/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["CalendarEvents"],
    }),

    // ─── AI Transcript & Quiz Generation (Phase 1 & 2) ──────────────────────────
    getAdminAiStatus: builder.query<
      {
        enabled: boolean;
        provider: string | null;
        quizLimits: { minCount: number; maxCount: number; defaultCount: number; maxTranscriptBytes: number };
        usage?: { usedToday: number; dailyLimit: number; hourlyUsed: number; hourlyLimit: number } | null;
      },
      void
    >({
      query: () => "/api/admin/ai/status",
    }),
    getLessonTranscript: builder.query({
      query: (lessonId: string) => `/api/admin/lessons/${lessonId}/transcript`,
      providesTags: (_res, _err, lessonId) => [{ type: "LessonTranscript", id: lessonId }],
    }),
    getLessonTranscriptVersions: builder.query({
      query: (lessonId: string) => `/api/admin/lessons/${lessonId}/transcript/versions`,
      providesTags: (_res, _err, lessonId) => [{ type: "LessonTranscript", id: lessonId }],
    }),
    uploadLessonTranscriptFile: builder.mutation({
      query: ({ lessonId, formData }: { lessonId: string; formData: FormData }) => ({
        url: `/api/admin/lessons/${lessonId}/transcript`,
        method: "POST",
        body: formData,
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonTranscript", id: lessonId }],
    }),
    uploadLessonTranscriptText: builder.mutation({
      query: ({
        lessonId,
        text,
        language,
        sourceFormat,
      }: {
        lessonId: string;
        text: string;
        language?: string;
        sourceFormat?: string;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/transcript`,
        method: "POST",
        body: { text, language, sourceFormat },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonTranscript", id: lessonId }],
    }),
    generateLessonAiQuiz: builder.mutation({
      query: ({
        lessonId,
        count,
        difficulty,
        language,
      }: {
        lessonId: string;
        count: number;
        difficulty: string;
        language?: string;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generate`,
        method: "POST",
        body: { generationType: "QUIZ", count, difficulty, language },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    getLessonAiGenerations: builder.query({
      query: (lessonId: string) => `/api/admin/lessons/${lessonId}/ai/generations`,
      providesTags: (_res, _err, lessonId) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    getLessonAiGenerationById: builder.query({
      query: ({ lessonId, genId }: { lessonId: string; genId: string }) =>
        `/api/admin/lessons/${lessonId}/ai/generations/${genId}`,
      providesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    patchLessonAiGeneration: builder.mutation({
      query: ({
        lessonId,
        genId,
        questions,
      }: {
        lessonId: string;
        genId: string;
        questions: unknown[];
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}`,
        method: "PATCH",
        body: { questions },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    publishLessonAiQuiz: builder.mutation({
      query: ({
        lessonId,
        genId,
        questionIds,
        title,
        passingScorePercent,
      }: {
        lessonId: string;
        genId: string;
        questionIds: string[];
        title?: string;
        passingScorePercent?: number;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}/publish`,
        method: "POST",
        body: { questionIds, title, passingScorePercent },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [
        { type: "LessonAiGeneration", id: lessonId },
        "AdminLessons",
        "AdminModules",
      ],
    }),
    generateLessonAiStudyTool: builder.mutation({
      query: ({
        lessonId,
        generationType,
        count,
        difficulty,
        length,
        language,
      }: {
        lessonId: string;
        generationType: "QUIZ" | "SHORT_NOTES" | "ASSIGNMENT" | "STUDY_BOARD";
        count?: number;
        difficulty?: string;
        length?: "brief" | "detailed";
        language?: string;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generate`,
        method: "POST",
        body: { generationType, count, difficulty, length, language },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    patchLessonAiStudyDraft: builder.mutation({
      query: ({
        lessonId,
        genId,
        data,
      }: {
        lessonId: string;
        genId: string;
        data: unknown;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    publishLessonAiStudyTool: builder.mutation({
      query: ({
        lessonId,
        genId,
        payload,
      }: {
        lessonId: string;
        genId: string;
        payload?: Record<string, unknown>;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}/publish`,
        method: "POST",
        body: payload || {},
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [
        { type: "LessonAiGeneration", id: lessonId },
        "AdminLessons",
        "AdminModules",
      ],
    }),
    unpublishLessonAiStudyTool: builder.mutation({
      query: ({ lessonId, genId }: { lessonId: string; genId: string }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}/unpublish`,
        method: "POST",
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    deleteLessonAiStudyTool: builder.mutation({
      query: ({ lessonId, genId }: { lessonId: string; genId: string }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    getStudentLessonStudyAids: builder.query<
      { shortNotes: any | null; studyBoard: any | null },
      string
    >({
      query: (lessonId: string) => `/api/lms/lessons/${lessonId}/study-aids`,
    }),
    getLessonAskAiStatus: builder.query<
      {
        available: boolean;
        hasTranscript: boolean;
        lessonTitle: string;
        wordCount: number;
        hasTimestamps: boolean;
        processingStatus: string | null;
      },
      string
    >({
      query: (lessonId: string) => `/api/lms/lessons/${lessonId}/ask-ai/status`,
    }),
    askLessonAi: builder.mutation<
      {
        answer: string;
        references: Array<{ chunkLabel: string; quote: string; startSec: number | null }>;
        suggestedFollowUps: string[];
        lessonTitle: string;
        hasTranscript: boolean;
        provider: string;
        model: string;
      },
      {
        lessonId: string;
        question: string;
        history?: Array<{ role: "user" | "assistant"; content: string }>;
      }
    >({
      query: ({ lessonId, question, history }) => ({
        url: `/api/lms/lessons/${lessonId}/ask-ai`,
        method: "POST",
        body: { question, history },
      }),
    }),
    refineLessonAiStudyDraft: builder.mutation({
      query: ({
        lessonId,
        genId,
        instruction,
      }: {
        lessonId: string;
        genId: string;
        instruction: string;
      }) => ({
        url: `/api/admin/lessons/${lessonId}/ai/generations/${genId}/refine`,
        method: "POST",
        body: { instruction },
      }),
      invalidatesTags: (_res, _err, { lessonId }) => [{ type: "LessonAiGeneration", id: lessonId }],
    }),
    getStudentSmartBoardLectures: builder.query<
      {
        lectures: Array<{
          lessonId: string;
          lessonTitle: string;
          courseId: string;
          courseTitle: string;
          moduleId: string;
          moduleTitle: string;
          language: string;
          wordCount: number;
          hasCachedBoard: boolean;
        }>;
      },
      void
    >({
      query: () => "/api/lms/smartboard/lectures",
    }),
    getStudentSmartBoardLesson: builder.query<
      {
        lessonId: string;
        lessonTitle: string;
        studyBoard: any;
        shortNotes?: any;
        processedChunks?: Array<{
          index: number;
          totalChunks: number;
          title: string;
          summary: string;
          detailedExplanation: string;
          keyPoints: string[];
          keyTerms: string[];
          formulaOrCode?: string;
          workedExample?: string;
          smartboardSteps: Array<{
            title: string;
            formula: string;
            detail: string;
            highlightLabel: string;
          }>;
          diagramNodes: string[];
          contextCarryover: string;
          wordCount: number;
        }>;
        cached: boolean;
      },
      { lessonId: string; language?: string }
    >({
      query: ({ lessonId, language }) =>
        `/api/lms/smartboard/lessons/${lessonId}${language ? `?language=${encodeURIComponent(language)}` : ""}`,
    }),
    generateSmartboardPlan: builder.mutation({
      query: (body: { questionId?: string; questionText: string; subject?: string; grade?: string }) => ({
        url: "/api/lms/smartboard/plan",
        method: "POST",
        body,
      }),
    }),
    getSmartboardNotes: builder.query({
      query: () => "/api/lms/smartboard/notes",
      providesTags: ["Notes"],
    }),
    saveSmartboardNote: builder.mutation({
      query: (body: any) => ({
        url: "/api/lms/smartboard/notes",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Notes"],
    }),
    deleteSmartboardNote: builder.mutation({
      query: (id: string) => ({
        url: `/api/lms/smartboard/notes/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Notes"],
    }),
    getMyAttendance: builder.query({
      query: (pathwayId?: string) =>
        pathwayId
          ? `/api/lms/attendance?pathway=${encodeURIComponent(pathwayId)}`
          : `/api/lms/attendance`,
      providesTags: ["Attendance"],
    }),
    getAdminAttendanceEnrolled: builder.query({
      query: (pathway = "cs-agentic") =>
        `/api/admin/attendance/enrolled?pathway=${encodeURIComponent(pathway)}`,
      providesTags: ["Attendance"],
    }),
    getAdminAttendanceSessions: builder.query({
      query: (pathway = "cs-agentic") =>
        `/api/admin/attendance/sessions?pathway=${encodeURIComponent(pathway)}`,
      providesTags: ["Attendance"],
    }),
    getAdminAttendanceSessionDetail: builder.query({
      query: (id: string) => `/api/admin/attendance/sessions/${id}`,
      providesTags: (_res, _err, id) => [{ type: "Attendance", id }],
    }),
    saveAdminAttendanceSession: builder.mutation({
      query: (body: any) => ({
        url: "/api/admin/attendance/sessions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Attendance"],
    }),
    deleteAdminAttendanceSession: builder.mutation({
      query: (id: string) => ({
        url: `/api/admin/attendance/sessions/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Attendance"],
    }),
    getAdminCertificates: builder.query({
      query: (q?: string) =>
        q && q.trim()
          ? `/api/admin/certificates?q=${encodeURIComponent(q.trim())}`
          : `/api/admin/certificates`,
      providesTags: ["Certificates"],
    }),
    createAdminCertificate: builder.mutation({
      query: (body: any) => ({
        url: "/api/admin/certificates",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Certificates"],
    }),
    updateAdminCertificate: builder.mutation({
      query: ({ id, ...body }: { id: string; [key: string]: any }) => ({
        url: `/api/admin/certificates/${id}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Certificates"],
    }),
    deleteAdminCertificate: builder.mutation({
      query: (id: string) => ({
        url: `/api/admin/certificates/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Certificates"],
    }),
    getAdminCertificateQr: builder.query({
      query: (id: string) => `/api/admin/certificates/${id}/qr`,
    }),
    getMyDues: builder.query<
      {
        success: boolean;
        dues: Array<{
          orderId: string;
          orderNumber: string;
          totalPaise: number;
          currency: string;
          dueDate: string | null;
          createdAt: string;
          itemType: string;
          itemId: string;
          itemTitle: string;
        }>;
      },
      void
    >({
      query: () => "/api/orders/dues",
      providesTags: ["User"],
    }),

    // ─── NEP Digital Logbook (120 Hours) ──────────────────────────────────────
    getLogbookEntries: builder.query<LogbookListResponse, { pathwayId?: string } | void>({
      query: (params) => {
        const pathwayId = params && params.pathwayId ? `?pathwayId=${encodeURIComponent(params.pathwayId)}` : "";
        return `/api/lms/logbook${pathwayId}`;
      },
      providesTags: ["Logbook"],
    }),
    createLogbookEntry: builder.mutation<
      { entry: LogbookEntry; summary: LogbookSummary },
      {
        pathwayId: string;
        batchId?: string | null;
        weekNumber: number;
        entryDate: string;
        hoursCompleted: number;
        activityType?: LogbookActivityType;
        title?: string | null;
        learningOutcome?: string | null;
        location?: string | null;
        startTime?: string | null;
        endTime?: string | null;
        lessonId?: string | null;
        summary: string;
        proofUrl?: string | null;
        status?: "DRAFT" | "SUBMITTED";
      }
    >({
      query: (body) => ({
        url: "/api/lms/logbook",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Logbook"],
    }),
    updateLogbookEntry: builder.mutation<
      { entry: LogbookEntry; summary: LogbookSummary },
      {
        id: string;
        pathwayId?: string;
        batchId?: string | null;
        weekNumber?: number;
        entryDate?: string;
        hoursCompleted?: number;
        activityType?: LogbookActivityType;
        title?: string | null;
        learningOutcome?: string | null;
        location?: string | null;
        startTime?: string | null;
        endTime?: string | null;
        lessonId?: string | null;
        summary?: string;
        proofUrl?: string | null;
        status?: "DRAFT" | "SUBMITTED";
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/lms/logbook/${encodeURIComponent(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Logbook"],
    }),
    deleteLogbookEntry: builder.mutation<
      { deleted: boolean; id: string; summary: LogbookSummary },
      string
    >({
      query: (id) => ({
        url: `/api/lms/logbook/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Logbook"],
    }),
    getLogbookReviewEntries: builder.query<
      { entries: LogbookEntry[] },
      { status?: string; pathwayId?: string; batchId?: string; userId?: string; limit?: number } | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.status) qs.set("status", params.status);
          if (params.pathwayId) qs.set("pathwayId", params.pathwayId);
          if (params.batchId) qs.set("batchId", params.batchId);
          if (params.userId) qs.set("userId", params.userId);
          if (params.limit) qs.set("limit", String(params.limit));
        }
        const queryStr = qs.toString();
        return `/api/lms/logbook/review${queryStr ? `?${queryStr}` : ""}`;
      },
      providesTags: ["Logbook"],
    }),
    verifyLogbookEntry: builder.mutation<
      { entry: LogbookEntry; summary: LogbookSummary },
      { id: string; status: "VERIFIED" | "NEEDS_REVISION"; reviewerNote?: string | null }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/lms/logbook/${encodeURIComponent(id)}/verify`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Logbook"],
    }),
    adminUpdateLogbookEntry: builder.mutation<
      { entry: LogbookEntry; summary: LogbookSummary },
      {
        id: string;
        pathwayId?: string;
        batchId?: string | null;
        weekNumber?: number;
        entryDate?: string;
        hoursCompleted?: number;
        activityType?: LogbookActivityType;
        title?: string | null;
        learningOutcome?: string | null;
        location?: string | null;
        startTime?: string | null;
        endTime?: string | null;
        lessonId?: string | null;
        summary?: string;
        proofUrl?: string | null;
        status?: LogbookStatus;
        reviewerNote?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/lms/logbook/${encodeURIComponent(id)}/admin`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Logbook"],
    }),

    // ─── Internship Batches & Roster (40–50 students / batch) ────────────────
    getMyBatches: builder.query<{ batches: InternshipBatch[] }, void>({
      query: () => "/api/lms/batches/my-batch",
      providesTags: ["Batches"],
    }),
    getAdminBatches: builder.query<
      { batches: InternshipBatch[] },
      { status?: string; pathwayId?: string; collegeId?: string; mentorId?: string } | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.status) qs.set("status", params.status);
          if (params.pathwayId) qs.set("pathwayId", params.pathwayId);
          if (params.collegeId) qs.set("collegeId", params.collegeId);
          if (params.mentorId) qs.set("mentorId", params.mentorId);
        }
        const queryStr = qs.toString();
        return `/api/lms/batches${queryStr ? `?${queryStr}` : ""}`;
      },
      providesTags: ["Batches"],
    }),
    createAdminBatch: builder.mutation<
      { batch: InternshipBatch },
      {
        name: string;
        groupingLevel?: InternshipBatchGrouping;
        pathwayId?: string | null;
        collegeId?: string | null;
        mentorId?: string | null;
        supervisorId?: string | null;
        capacity?: number;
        meetingLink?: string | null;
        scheduleText?: string | null;
        status?: InternshipBatchStatus;
      }
    >({
      query: (body) => ({
        url: "/api/lms/batches",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Batches"],
    }),
    updateAdminBatch: builder.mutation<
      { batch: InternshipBatch },
      {
        id: string;
        name?: string;
        groupingLevel?: InternshipBatchGrouping;
        pathwayId?: string | null;
        collegeId?: string | null;
        mentorId?: string | null;
        supervisorId?: string | null;
        capacity?: number;
        meetingLink?: string | null;
        scheduleText?: string | null;
        status?: InternshipBatchStatus;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/lms/batches/${encodeURIComponent(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Batches"],
    }),
    deleteAdminBatch: builder.mutation<{ deleted: boolean; id: string }, string>({
      query: (id) => ({
        url: `/api/lms/batches/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Batches"],
    }),
    getBatchRoster: builder.query<
      { batch: InternshipBatch; members: BatchRosterMember[] },
      string
    >({
      query: (id) => `/api/lms/batches/${encodeURIComponent(id)}/roster`,
      providesTags: ["Batches"],
    }),
    assignStudentsToBatch: builder.mutation<
      { added: number; skipped: number; batch: InternshipBatch },
      { batchId: string; userIds: string[] }
    >({
      query: ({ batchId, userIds }) => ({
        url: `/api/lms/batches/${encodeURIComponent(batchId)}/roster`,
        method: "POST",
        body: { userIds },
      }),
      invalidatesTags: ["Batches"],
    }),
    removeStudentFromBatch: builder.mutation<
      { removed: boolean; batch: InternshipBatch },
      { batchId: string; userId: string }
    >({
      query: ({ batchId, userId }) => ({
        url: `/api/lms/batches/${encodeURIComponent(batchId)}/roster/${encodeURIComponent(userId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Batches"],
    }),
    getUnassignedBatchStudents: builder.query<
      { students: UnassignedStudentCandidate[] },
      | {
          batchId?: string;
          search?: string;
          pathwayId?: string;
          college?: string;
          program?: string;
          limit?: number;
        }
      | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.batchId) qs.set("batchId", params.batchId);
          if (params.search) qs.set("search", params.search);
          if (params.pathwayId) qs.set("pathwayId", params.pathwayId);
          if (params.college) qs.set("college", params.college);
          if (params.program) qs.set("program", params.program);
          if (params.limit) qs.set("limit", String(params.limit));
        }
        const queryStr = qs.toString();
        return `/api/lms/batches/unassigned-students${queryStr ? `?${queryStr}` : ""}`;
      },
      providesTags: ["Batches"],
    }),

    // ─── HPU NEP 2025 Internship Reports & Marks (50 + 50) ────────────────────
    getReportTemplate: builder.query<HpuReportTemplate, void>({
      query: () => "/api/lms/reports/template",
    }),
    getMyReports: builder.query<
      { reports: InternshipReport[] },
      { pathwayId?: string } | void
    >({
      query: (params) => {
        const pathwayId =
          params && params.pathwayId
            ? `?pathwayId=${encodeURIComponent(params.pathwayId)}`
            : "";
        return `/api/lms/reports/me${pathwayId}`;
      },
      providesTags: ["Reports"],
    }),
    saveMyReport: builder.mutation<
      { report: InternshipReport },
      {
        pathwayId: string;
        batchId?: string | null;
        reportTitle?: string | null;
        workProfile?: string | null;
        learningSummary?: string | null;
        challengesFaced?: string | null;
        draftFileUrl?: string | null;
        status?: "DRAFT" | "SUBMITTED";
      }
    >({
      query: (body) => ({
        url: "/api/lms/reports/me",
        method: "PUT",
        body,
      }),
      invalidatesTags: ["Reports"],
    }),
    getReportReviewList: builder.query<
      { reports: InternshipReport[] },
      { status?: string; pathwayId?: string; batchId?: string; userId?: string; limit?: number } | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.status) qs.set("status", params.status);
          if (params.pathwayId) qs.set("pathwayId", params.pathwayId);
          if (params.batchId) qs.set("batchId", params.batchId);
          if (params.userId) qs.set("userId", params.userId);
          if (params.limit) qs.set("limit", String(params.limit));
        }
        const queryStr = qs.toString();
        return `/api/lms/reports/review${queryStr ? `?${queryStr}` : ""}`;
      },
      providesTags: ["Reports"],
    }),
    evaluateReport: builder.mutation<
      { report: InternshipReport },
      {
        id: string;
        status?: "NEEDS_REVISION" | "APPROVED";
        reportMarks?: number | null;
        vivaMarks?: number | null;
        externalMentorMarks?: number | null;
        reviewerNote?: string | null;
      }
    >({
      query: ({ id, ...body }) => ({
        url: `/api/lms/reports/${encodeURIComponent(id)}/evaluate`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Reports"],
    }),

    // ─── Read-Only College Partner Portal ─────────────────────────────────────
    getCollegeMe: builder.query<CollegeMeResponse, { collegeId?: string } | void>({
      query: (params) => {
        const qs = params && params.collegeId ? `?collegeId=${encodeURIComponent(params.collegeId)}` : "";
        return `/api/college/me${qs}`;
      },
      providesTags: ["CollegePortal"],
    }),
    getCollegeColleges: builder.query<{ colleges: Array<{ id: string; name: string | null }> }, void>({
      query: () => "/api/college/colleges",
      providesTags: ["CollegePortal"],
    }),
    getCollegeStudents: builder.query<
      { students: CollegeStudentRow[] },
      { collegeId?: string; search?: string } | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.collegeId) qs.set("collegeId", params.collegeId);
          if (params.search) qs.set("search", params.search);
        }
        const s = qs.toString();
        return `/api/college/students${s ? `?${s}` : ""}`;
      },
      providesTags: ["CollegePortal"],
    }),
    getCollegeBatches: builder.query<
      { batches: CollegeBatchRow[] },
      { collegeId?: string } | void
    >({
      query: (params) => {
        const qs = params && params.collegeId ? `?collegeId=${encodeURIComponent(params.collegeId)}` : "";
        return `/api/college/batches${qs}`;
      },
      providesTags: ["CollegePortal"],
    }),
    getCollegeLogbooks: builder.query<
      { entries: CollegeLogbookRow[] },
      { collegeId?: string; status?: string } | void
    >({
      query: (params) => {
        const qs = new URLSearchParams();
        if (params) {
          if (params.collegeId) qs.set("collegeId", params.collegeId);
          if (params.status) qs.set("status", params.status);
        }
        const s = qs.toString();
        return `/api/college/logbooks${s ? `?${s}` : ""}`;
      },
      providesTags: ["CollegePortal"],
    }),
    verifyCollegeLogbookEntry: builder.mutation<
      { entry: { id: string; status: string; verifiedAt: string | null; reviewerNote: string | null } },
      { id: string; collegeId?: string; reviewerNote?: string | null }
    >({
      query: ({ id, collegeId, reviewerNote }) => {
        const qs = collegeId ? `?collegeId=${encodeURIComponent(collegeId)}` : "";
        return {
          url: `/api/college/logbooks/${encodeURIComponent(id)}/verify${qs}`,
          method: "PATCH",
          body: { reviewerNote },
        };
      },
      invalidatesTags: ["CollegePortal"],
    }),
    getCollegeReports: builder.query<
      { reports: CollegeReportRow[] },
      { collegeId?: string } | void
    >({
      query: (params) => {
        const qs = params && params.collegeId ? `?collegeId=${encodeURIComponent(params.collegeId)}` : "";
        return `/api/college/reports${qs}`;
      },
      providesTags: ["CollegePortal"],
    }),
    getCollegeFaculty: builder.query<{ faculty: CollegeFacultyUser[] }, void>({
      query: () => "/api/college/faculty",
      providesTags: ["CollegePortal"],
    }),
    upsertCollegeFaculty: builder.mutation<
      { faculty: CollegeFacultyUser; created: boolean },
      {
        name: string;
        phone: string;
        email?: string | null;
        password: string;
        collegeRole: "COLLEGE_COORDINATOR" | "FACULTY_SUPERVISOR";
        collegeId: string;
      }
    >({
      query: (body) => ({
        url: "/api/college/faculty",
        method: "POST",
        body,
      }),
      invalidatesTags: ["CollegePortal"],
    }),
    removeCollegeFacultyRole: builder.mutation<{ removed: boolean; id: string }, string>({
      query: (userId) => ({
        url: `/api/college/faculty/${encodeURIComponent(userId)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["CollegePortal"],
    }),

    // ─── One-Click Batch NEP 2025 Certificates ────────────────────────────────
    getCertificateNepBatches: builder.query<
      {
        batches: Array<{
          id: string;
          name: string;
          status: string;
          pathwayTitle: string | null;
          mentorName: string | null;
          studentCount: number;
        }>;
      },
      void
    >({
      query: () => "/api/admin/certificates/nep-batches",
      providesTags: ["Certificates"],
    }),
    getInternshipEligibility: builder.query<
      {
        isInternshipEligible: boolean;
        eligiblePathways: Array<{ id: string; title: string; slug: string }>;
      },
      void
    >({
      query: () => "/api/lms/internship-eligibility",
      providesTags: ["Enrollment"],
    }),
    batchGenerateNepCertificates: builder.mutation<
      {
        batchName: string;
        generated: number;
        skipped: number;
        certificates: any[];
      },
      {
        batchId: string;
        programName?: string | null;
        mentorName?: string | null;
        credits?: number;
        durationHours?: number;
        issuedAt?: string | null;
      }
    >({
      query: (body) => ({
        url: "/api/admin/certificates/batch-generate",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Certificates"],
    }),
  }),
});

export interface CollegeMeResponse {
  scope: {
    userId: string;
    role: "COLLEGE_COORDINATOR" | "FACULTY_SUPERVISOR" | "ADMIN";
    collegeId: string | null;
    collegeName: string | null;
    isAdminPreview: boolean;
  };
  features: { hasBatches: boolean; hasLogbook: boolean; hasReports: boolean };
  summary: {
    totalStudents: number;
    paidStudents: number;
    pendingStudents: number;
    batchCount: number;
    avgVerifiedHours: number;
    reportsSubmitted: number;
    certificatesIssued: number;
  };
}

export interface CollegeStudentRow {
  userId: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  collegeName: string | null;
  programName: string | null;
  universityRollNumber: string | null;
  pathwayTitle: string | null;
  paymentStatus: "PAID" | "PENDING";
  batchName: string | null;
  totalHours: number;
  verifiedHours: number;
  reportStatus: string | null;
  totalMarks: number | null;
  certificateNumber: string | null;
}

export interface CollegeBatchRow {
  id: string;
  name: string;
  groupingLevel: string;
  pathwayTitle: string | null;
  collegeName: string | null;
  mentorName: string | null;
  supervisorName: string | null;
  capacity: number;
  scheduleText: string | null;
  meetingLink: string | null;
  status: string;
  studentCount: number;
}

export interface CollegeLogbookRow {
  id: string;
  userId: string;
  studentName: string | null;
  studentPhone: string | null;
  pathwayTitle: string | null;
  weekNumber: number;
  entryDate: string;
  hoursCompleted: number;
  summary: string;
  proofUrl: string | null;
  status: string;
  reviewerNote: string | null;
  verifiedAt: string | null;
}

export interface CollegeReportRow {
  id: string;
  userId: string;
  studentName: string | null;
  studentPhone: string | null;
  pathwayTitle: string | null;
  reportTitle: string | null;
  draftFileUrl: string | null;
  status: string;
  reportMarks: number | null;
  vivaMarks: number | null;
  totalMarks: number | null;
  reviewerNote: string | null;
  updatedAt: string;
}

export interface CollegeFacultyUser {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  collegeId: string | null;
  collegeName?: string | null;
  collegeRole: "COLLEGE_COORDINATOR" | "FACULTY_SUPERVISOR";
}

export type InternshipReportStatus = "DRAFT" | "SUBMITTED" | "NEEDS_REVISION" | "APPROVED";

export interface NoticeItem {
  id: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  senderDesignation: string | null;
  title: string;
  body: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  targetRoles: string[];
  createdAt: string;
  isRead: boolean;
  readAt: string | null;
}

export interface SentNoticeItem {
  id: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  senderDesignation: string | null;
  title: string;
  body: string;
  priority: "NORMAL" | "IMPORTANT" | "URGENT";
  targetRoles: string[];
  createdAt: string;
  readCount: number;
}

export interface HpuReportTemplate {
  notificationRef: string;
  credits: number;
  durationHours: number;
  totalMarks: number;
  evaluationBreakdown: {
    reportMarksMax: number;
    vivaMarksMax: number;
  };
  organizationProfile: {
    name: string;
    mode: string;
    summary: string;
    deliverables: string[];
  };
  sections: Array<{
    number: number;
    title: string;
    source: string;
  }>;
}

export interface InternshipReport {
  id: string;
  userId: string;
  pathwayId: string;
  batchId: string | null;
  reportTitle: string | null;
  workProfile: string | null;
  learningSummary: string | null;
  challengesFaced: string | null;
  draftFileUrl: string | null;
  status: InternshipReportStatus;
  reportMarks: number | null;
  vivaMarks: number | null;
  externalMentorMarks: number | null;
  totalMarks: number | null;
  reviewerNote: string | null;
  evaluatedBy: string | null;
  evaluatedAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  updatedAt: string;
  studentName?: string | null;
  studentPhone?: string | null;
  studentEmail?: string | null;
  collegeName?: string | null;
  universityRollNumber?: string | null;
  pathwayTitle?: string | null;
  evaluatorName?: string | null;
}

export type LogbookStatus = "DRAFT" | "SUBMITTED" | "VERIFIED" | "NEEDS_REVISION";

export type LogbookActivityType = "THEORY" | "PRACTICAL" | "FIELD_WORK";

export interface LogbookEntry {
  id: string;
  userId: string;
  pathwayId: string;
  batchId: string | null;
  weekNumber: number;
  entryDate: string;
  hoursCompleted: number;
  activityType?: LogbookActivityType;
  title?: string | null;
  learningOutcome?: string | null;
  location?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  lessonId?: string | null;
  summary: string;
  proofUrl: string | null;
  status: LogbookStatus;
  verifiedBy: string | null;
  verifiedAt: string | null;
  reviewerNote: string | null;
  createdAt: string;
  updatedAt: string;
  studentName?: string | null;
  studentPhone?: string | null;
  studentEmail?: string | null;
  pathwayTitle?: string | null;
  verifierName?: string | null;
}

export interface LogbookActivityBreakdown {
  totalHours: number;
  verifiedHours: number;
  targetHours: number;
}

export interface LogbookSummary {
  totalHours: number;
  verifiedHours: number;
  targetHours: number;
  progressPct: number;
  byActivityType?: Record<LogbookActivityType, LogbookActivityBreakdown>;
}

export interface LogbookListResponse {
  entries: LogbookEntry[];
  summary: LogbookSummary;
}

export type InternshipBatchGrouping = "PROJECT" | "DOMAIN";
export type InternshipBatchStatus = "DRAFT" | "ACTIVE" | "COMPLETED" | "ARCHIVED";

export interface InternshipBatch {
  id: string;
  name: string;
  groupingLevel: InternshipBatchGrouping;
  pathwayId: string | null;
  collegeId: string | null;
  mentorId: string | null;
  supervisorId: string | null;
  capacity: number;
  meetingLink: string | null;
  scheduleText: string | null;
  status: InternshipBatchStatus;
  createdAt: string;
  updatedAt: string;
  studentCount?: number;
  pathwayTitle?: string | null;
  collegeName?: string | null;
  mentorName?: string | null;
  supervisorName?: string | null;
}

export interface BatchRosterMember {
  id: string;
  batchId: string;
  userId: string;
  assignedBy: string | null;
  assignedAt: string;
  studentName: string | null;
  studentPhone: string | null;
  studentEmail: string | null;
  collegeName: string | null;
  programName: string | null;
  universityRollNumber: string | null;
  selectedPathwayTitle: string | null;
}

export interface UnassignedStudentCandidate {
  userId: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  collegeId: string | null;
  collegeName: string | null;
  programName: string | null;
  universityRollNumber: string | null;
  selectedPathwayId: string | null;
  selectedPathwayTitle: string | null;
}

export const {
  useCheckUserMutation,
  useLoginMutation,
  useAdminLoginMutation,
  useSendOtpMutation,
  useVerifyOtpMutation,
  useExchangeSsoCodeMutation,
  useGetMeQuery,
  useGetPublicPathwaysQuery,
  useGetPublicPathwayBySlugQuery,
  useGetCategoriesQuery,
  useGetCollegesQuery,
  useGetBranchesQuery,
  useGetMyPathwaysQuery,
  useGetPathwayContentQuery,
  useGetLessonContentQuery,
  useGetMyEnrollmentsQuery,

  // Admin & Mentor hooks
  useGetAdminSummaryLiteQuery,
  useGetAdminDashboardStatsQuery,
  useGetAdminCoursesQuery,
  useGetAdminCourseByIdQuery,
  useCreateAdminCourseMutation,
  useUpdateAdminCourseMutation,
  useDuplicateAdminCourseMutation,
  useImportAdminCourseMutation,
  useDeleteAdminCourseMutation,
  useGetAdminCourseModulesQuery,
  useAttachAdminCourseModuleMutation,
  useDetachAdminCourseModuleMutation,
  useClearAdminCourseModulesMutation,
  useReorderAdminCourseModulesMutation,
  useGetAdminModulesQuery,
  useCreateAdminModuleMutation,
  useUpdateAdminModuleMutation,
  useGetAdminModuleLessonsQuery,
  useCreateAndAttachAdminModuleLessonMutation,
  useAttachAdminModuleLessonMutation,
  useDetachAdminModuleLessonMutation,
  useReorderAdminModuleLessonsMutation,
  useMoveAdminModuleLessonMutation,
  useGetAdminLessonsQuery,
  useGetAdminLessonByIdQuery,
  useCreateAdminLessonMutation,
  useUpdateAdminLessonMutation,
  useGetAdminStudentsQuery,
  useGetAdminEnrollmentsQuery,

  // Student LMS Progress & Submissions hooks
  useGetDashboardSummaryQuery,
  useRecordModuleVisitMutation,
  useGetStudentProgressQuery,
  useMarkLessonProgressMutation,
  useGetStudentSubmissionsQuery,
  useSubmitAssignmentMutation,
  useGetStudentActivitiesQuery,
  useUpdateProfileMutation,
  useGetNotesQuery,
  useSaveNoteMutation,
  useGetCohortDataQuery,

  // Mentorship & Assessment Studio hooks
  useGetStudentMentorQuery,
  useGetMentorCockpitQuery,
  useGetSubmissionsAuditQuery,
  useGetAdminSubmissionsQuery,
  useGetAdminUnifiedSubmissionsQuery,
  useGetAdminUnifiedSubmissionDetailQuery,
  useReviewAssignmentUploadMutation,
  useGetAdminSubmissionActivitiesQuery,
  useGetAdminActivityDetailQuery,
  useGetAdminActivityNotSubmittedQuery,
  useGetAdminMentorsQuery,
  useAssignMentorMutation,
  useUnassignMentorMutation,
  useUnenrollStudentMutation,
  useGetCourseAssignmentsQuery,
  useCreateCourseAssignmentMutation,
  useSubmitAssessmentTaskMutation,
  useGradeSubmissionMutation,

  // Calendar hooks
  useGetCalendarEventsQuery,
  useCreateCalendarEventMutation,
  useUpdateCalendarEventMutation,
  useDeleteCalendarEventMutation,
  useGetAdminAiStatusQuery,
  useGetLessonTranscriptQuery,
  useGetLessonTranscriptVersionsQuery,
  useUploadLessonTranscriptFileMutation,
  useUploadLessonTranscriptTextMutation,
  useGenerateLessonAiQuizMutation,
  useGetLessonAiGenerationsQuery,
  useGetLessonAiGenerationByIdQuery,
  usePatchLessonAiGenerationMutation,
  usePublishLessonAiQuizMutation,
  useGenerateLessonAiStudyToolMutation,
  usePatchLessonAiStudyDraftMutation,
  usePublishLessonAiStudyToolMutation,
  useUnpublishLessonAiStudyToolMutation,
  useDeleteLessonAiStudyToolMutation,
  useGetStudentLessonStudyAidsQuery,
  useGetLessonAskAiStatusQuery,
  useAskLessonAiMutation,
  useRefineLessonAiStudyDraftMutation,
  useGetStudentSmartBoardLecturesQuery,
  useGetStudentSmartBoardLessonQuery,
  useGenerateSmartboardPlanMutation,
  useGetSmartboardNotesQuery,
  useSaveSmartboardNoteMutation,
  useDeleteSmartboardNoteMutation,
  useGetMyAttendanceQuery,
  useGetAdminAttendanceEnrolledQuery,
  useGetAdminAttendanceSessionsQuery,
  useGetAdminAttendanceSessionDetailQuery,
  useSaveAdminAttendanceSessionMutation,
  useDeleteAdminAttendanceSessionMutation,
  useGetAuthMethodsQuery,
  usePasswordLoginMutation,
  useChangePasswordMutation,
  useSetStudentTempPasswordMutation,
  useBulkSetStudentTempPasswordsMutation,
  useClearStudentPasswordMutation,
  useUnlockStudentAccountMutation,
  useGetNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useGetAdminUnifiedNotSubmittedQuery,
  useGetAdminCertificatesQuery,
  useCreateAdminCertificateMutation,
  useUpdateAdminCertificateMutation,
  useDeleteAdminCertificateMutation,
  useLazyGetAdminCertificateQrQuery,
  useGetMyDuesQuery,
  useGetLogbookEntriesQuery,
  useCreateLogbookEntryMutation,
  useUpdateLogbookEntryMutation,
  useDeleteLogbookEntryMutation,
  useGetLogbookReviewEntriesQuery,
  useVerifyLogbookEntryMutation,
  useAdminUpdateLogbookEntryMutation,
  useGetMyBatchesQuery,
  useGetAdminBatchesQuery,
  useCreateAdminBatchMutation,
  useUpdateAdminBatchMutation,
  useDeleteAdminBatchMutation,
  useGetBatchRosterQuery,
  useAssignStudentsToBatchMutation,
  useRemoveStudentFromBatchMutation,
  useGetUnassignedBatchStudentsQuery,
  useGetReportTemplateQuery,
  useGetMyReportsQuery,
  useSaveMyReportMutation,
  useGetReportReviewListQuery,
  useEvaluateReportMutation,
  useGetCollegeMeQuery,
  useGetCollegeCollegesQuery,
  useGetCollegeStudentsQuery,
  useGetCollegeBatchesQuery,
  useGetCollegeLogbooksQuery,
  useVerifyCollegeLogbookEntryMutation,
  useGetCollegeReportsQuery,
  useGetCollegeFacultyQuery,
  useUpsertCollegeFacultyMutation,
  useRemoveCollegeFacultyRoleMutation,
  useGetCertificateNepBatchesQuery,
  useBatchGenerateNepCertificatesMutation,
  useGetInternshipEligibilityQuery,
  useGetAdminNoticesMetaQuery,
  useGetAdminNoticesInboxQuery,
  useGetAdminNoticesSentQuery,
  useCreateAdminNoticeMutation,
  useMarkAdminNoticeReadMutation,
  useMarkAllAdminNoticesReadMutation,
  useDeleteAdminNoticeMutation,
  useGetLmsNoticesQuery,
  useMarkLmsNoticeReadMutation,
  useMarkAllLmsNoticesReadMutation,
  useGetLogbookChecklistQuery,
  useGetMyDoubtsQuery,
  useCreateMyDoubtMutation,
} = apiSlice;
