import React, { useEffect, Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { setCredentials } from "./store/authSlice";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./components/guards/ProtectedRoute";
import InternshipOnlyRoute from "./components/guards/InternshipOnlyRoute";
import ChunkErrorBoundary from "./components/common/ChunkErrorBoundary";
import PageSkeletonFallback from "./components/common/PageSkeletonFallback";
import { routeLoaders, prefetchCoreRoutesOnIdle } from "./utils/routePrefetch";

// Lazy-loaded student routes (A1: Code Splitting + Part 2: Shared Prefetch Cache)
const DashboardPage = lazy(routeLoaders.dashboard);
const PathwayDetailPage = lazy(routeLoaders.pathwayDetail);
const EnrolledCoursesPage = lazy(routeLoaders.enrolled);
const ActivitiesPage = lazy(routeLoaders.activities);
const LogbookPage = lazy(routeLoaders.logbook);
const LmsPlayerPage = lazy(routeLoaders.player);
const ModulePage = lazy(routeLoaders.module);
const LoginPage = lazy(routeLoaders.login);
const RegisterPage = lazy(routeLoaders.register);
const ProfilePage = lazy(routeLoaders.profile);
const NotFoundPage = lazy(routeLoaders.notFound);
const CalendarPage = lazy(routeLoaders.calendar);
const ArticlesPage = lazy(routeLoaders.articles);
const NotificationsPage = lazy(routeLoaders.notifications);
const SupportPage = lazy(routeLoaders.support);
const SsoExchangePage = lazy(routeLoaders.sso);
const SmartBoardPage = lazy(routeLoaders.smartboard);

// Lazy-loaded Admin & Mentor Portal (Isolated from student bundle)
const AdminLayout = lazy(routeLoaders.adminLayout);
const AdminDashboardPage = lazy(routeLoaders.adminDashboard);
const AdminCoursesPage = lazy(routeLoaders.adminCourses);
const EditCoursePage = lazy(routeLoaders.adminEditCourse);
const SubmissionsPage = lazy(routeLoaders.adminSubmissions);
const FilesPage = lazy(routeLoaders.adminFiles);
const StudentsPage = lazy(routeLoaders.adminStudents);
const AdminAttendancePage = lazy(() => import("./pages/admin/AdminAttendancePage"));
const AdminCertificatesPage = lazy(() => import("./pages/admin/AdminCertificatesPage"));
const AdminDoubtsPage = lazy(() => import("./pages/admin/AdminDoubtsPage"));
const AdminLogbookPage = lazy(routeLoaders.adminLogbook);
const AdminBatchesPage = lazy(() => import("./pages/admin/AdminBatchesPage"));
const AdminReportsPage = lazy(() => import("./pages/admin/AdminReportsPage"));
const AdminNoticesPage = lazy(() => import("./pages/admin/AdminNoticesPage"));
const ReportPage = lazy(() => import("./pages/ReportPage"));
const CollegeLoginPage = lazy(() => import("./pages/college/CollegeLoginPage"));
const CollegeDashboardPage = lazy(() => import("./pages/college/CollegeDashboardPage"));
const AdminLoginPage = lazy(routeLoaders.adminLogin);

function RedirectToPathwayOverview() {
  const { pathwayId = "" } = useParams();
  return <Navigate to={pathwayId ? `/learn/${pathwayId}` : "/enrolled"} replace />;
}

export default function App() {
  const dispatch = useDispatch();
  const location = useLocation();

  // Prefetch core routes in the background during idle time
  useEffect(() => {
    prefetchCoreRoutesOnIdle();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const token = params.get("token") || params.get("auth_token");
    if (token) {
      dispatch(setCredentials({ token }));
      params.delete("token");
      params.delete("auth_token");
      const newSearch = params.toString() ? `?${params.toString()}` : "";
      window.history.replaceState({}, "", `${location.pathname}${newSearch}`);
    }
  }, [location, dispatch]);

  return (
    <Routes>
      {/* Dedicated Admin & Mentor Login */}
      <Route
        path="/admin/login"
        element={
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <AdminLoginPage />
            </Suspense>
          </ChunkErrorBoundary>
        }
      />

      {/* Dedicated College Partner Portal (Read-Only) */}
      <Route
        path="/college/login"
        element={
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <CollegeLoginPage />
            </Suspense>
          </ChunkErrorBoundary>
        }
      />
      <Route
        path="/college"
        element={
          <ProtectedRoute
            allowedRoles={[
              "COLLEGE_COORDINATOR",
              "FACULTY_SUPERVISOR",
              "ADMIN",
              "SUPER_ADMIN",
            ]}
            redirectTo="/dashboard"
            loginPath="/college/login"
          >
            <ChunkErrorBoundary>
              <Suspense fallback={<PageSkeletonFallback />}>
                <CollegeDashboardPage />
              </Suspense>
            </ChunkErrorBoundary>
          </ProtectedRoute>
        }
      />

      {/* SSO Cross-Portal Code Exchange (outside auth guard, without heavy layout) */}
      <Route
        path="/sso"
        element={
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <SsoExchangePage />
            </Suspense>
          </ChunkErrorBoundary>
        }
      />

      {/* Admin & Mentor Portal */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute
            allowedRoles={["ADMIN", "SUPER_ADMIN", "MENTOR", "MEMBER", "COURSE_MANAGER", "PROGRAM_MANAGER"]}
            redirectTo="/dashboard"
            loginPath="/admin/login"
          >
            <ChunkErrorBoundary>
              <Suspense fallback={<PageSkeletonFallback />}>
                <AdminLayout />
              </Suspense>
            </ChunkErrorBoundary>
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboardPage />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="courses" element={<AdminCoursesPage />} />
        <Route path="courses/:courseId" element={<EditCoursePage />} />
        <Route path="submissions" element={<SubmissionsPage />} />
        <Route path="submissions/:assignmentId" element={<SubmissionsPage />} />
        <Route path="mentor-view" element={<Navigate to="/admin/students" replace />} />
        <Route path="calendar" element={<CalendarPage />} />
        <Route path="files" element={<FilesPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="attendance" element={<AdminAttendancePage />} />
        <Route path="certificates" element={<AdminCertificatesPage />} />
        <Route path="doubts" element={<AdminDoubtsPage />} />
        <Route path="logbook" element={<AdminLogbookPage />} />
        <Route path="batches" element={<AdminBatchesPage />} />
        <Route path="reports" element={<AdminReportsPage />} />
        <Route path="notices" element={<AdminNoticesPage />} />
      </Route>

      {/* Dedicated Full-Bleed Split-Screen Auth Pages */}
      <Route
        path="/login"
        element={
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <LoginPage />
            </Suspense>
          </ChunkErrorBoundary>
        }
      />
      <Route
        path="/register"
        element={
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <RegisterPage />
            </Suspense>
          </ChunkErrorBoundary>
        }
      />
      <Route path="/signup" element={<Navigate to="/register" replace />} />

      {/* Main Student LMS Shell */}
      <Route path="/" element={<Layout />}>

        {/* Protected LMS Routes - Full LMS Wall behind Login / Register */}
        <Route
          index
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="dashboard"
          element={
            <ProtectedRoute>
              <DashboardPage />
            </ProtectedRoute>
          }
        />
        <Route path="catalog" element={<Navigate to="/" replace />} />
        <Route
          path="articles"
          element={
            <ProtectedRoute>
              <ArticlesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="pathways/:slug"
          element={
            <ProtectedRoute>
              <PathwayDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="enrolled"
          element={
            <ProtectedRoute>
              <EnrolledCoursesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="courses"
          element={
            <ProtectedRoute>
              <EnrolledCoursesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="smartboard"
          element={
            <ProtectedRoute>
              <SmartBoardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="activities"
          element={
            <ProtectedRoute>
              <ActivitiesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="logbook"
          element={
            <ProtectedRoute>
              <InternshipOnlyRoute featureName="The 120-hour Digital Logbook">
                <LogbookPage />
              </InternshipOnlyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="report"
          element={
            <ProtectedRoute>
              <InternshipOnlyRoute featureName="The HPU NEP Internship Report">
                <ReportPage />
              </InternshipOnlyRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="learn/:pathwayId"
          element={
            <ProtectedRoute>
              <LmsPlayerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="learn/:pathwayId/module"
          element={
            <ProtectedRoute>
              <RedirectToPathwayOverview />
            </ProtectedRoute>
          }
        />
        <Route
          path="learn/:pathwayId/module/:moduleId"
          element={
            <ProtectedRoute>
              <ModulePage />
            </ProtectedRoute>
          }
        />
        <Route
          path="player/:pathwayId"
          element={
            <ProtectedRoute>
              <LmsPlayerPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="calendar"
          element={
            <ProtectedRoute>
              <NotFoundPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="calendar/*"
          element={
            <ProtectedRoute>
              <NotFoundPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="notifications"
          element={
            <ProtectedRoute>
              <NotificationsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="support"
          element={
            <ProtectedRoute>
              <SupportPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="profile"
          element={
            <ProtectedRoute>
              <ProfilePage />
            </ProtectedRoute>
          }
        />

        {/* 404 Fallback */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
