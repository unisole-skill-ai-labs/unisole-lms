import React, { useState, useEffect, useRef, Suspense } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import ChunkErrorBoundary from "../common/ChunkErrorBoundary";
import PageSkeletonFallback from "../common/PageSkeletonFallback";
import { useSelector, useDispatch } from "react-redux";
import {
  LayoutGrid,
  LayoutDashboard,
  BookOpen,
  BookOpenCheck,
  Calendar,
  CalendarCheck,
  Users,
  ClipboardCheck,
  ExternalLink,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  Award,
  MessageSquare,
  Layers,
  FileText,
  GraduationCap,
} from "lucide-react";
import { logout } from "../../store/authSlice";
import { useTheme } from "../../context/ThemeContext";
import { useGetAdminSummaryLiteQuery } from "../../store/apiSlice";

export default function AdminLayout() {
  const { user } = useSelector((state: any) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const handleLogout = () => {
    dispatch(logout());
    navigate("/admin/login");
  };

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

  const isSuperAdmin = allRoles.includes("SUPER_ADMIN");
  const isAdmin = isSuperAdmin || allRoles.includes("ADMIN");
  const isMentor = allRoles.includes("MENTOR");
  const isProgramManager = allRoles.includes("PROGRAM_MANAGER");
  const isCourseManager =
    allRoles.includes("COURSE_MANAGER") || allRoles.includes("COURSE_AUTHOR");

  const canReviewSubmissions = isAdmin || isMentor;
  const canViewCourses = isAdmin || isProgramManager || isCourseManager;
  const canViewStudents = isAdmin || isMentor;
  const canViewAttendance = isAdmin || isProgramManager || isCourseManager;

  const { data: summaryLiteRes } = useGetAdminSummaryLiteQuery(undefined, {
    skip: !canReviewSubmissions,
  });
  const toReviewCount = Number(summaryLiteRes?.data?.toReview || 0);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Escape key & focus trap for mobile drawer (< 768px)
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const drawer = drawerRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = drawer
      ? Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector))
      : [];
    if (focusables.length > 0) {
      focusables[0].focus();
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const primaryItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
    ...(canViewCourses
      ? [{ name: "Courses", path: "/admin/courses", icon: BookOpen, end: false }]
      : []),
    ...(canViewStudents
      ? [{ name: "Students", path: "/admin/students", icon: Users, end: false }]
      : []),
    ...(canReviewSubmissions
      ? [
          {
            name: "Submissions",
            path: "/admin/submissions",
            icon: ClipboardCheck,
            end: false,
            badge: toReviewCount > 0 ? toReviewCount : undefined,
          },
          {
            name: "Doubts",
            path: "/admin/doubts",
            icon: MessageSquare,
            end: false,
          },
        ]
      : []),
  ];

  const nepItems = [
    ...(canViewStudents
      ? [{ name: "Batches", path: "/admin/batches", icon: Layers, end: false }]
      : []),
    ...(canReviewSubmissions
      ? [
          { name: "Logbook", path: "/admin/logbook", icon: BookOpenCheck, end: false },
          { name: "Reports & Marks", path: "/admin/reports", icon: FileText, end: false },
        ]
      : []),
    ...(isAdmin
      ? [{ name: "College Portal", path: "/college", icon: GraduationCap, end: false }]
      : []),
  ];

  const scheduleItems = [
    { name: "Calendar", path: "/admin/calendar", icon: Calendar, end: false },
    ...(canViewAttendance
      ? [
          {
            name: "Live Attendance",
            path: "/admin/attendance",
            icon: CalendarCheck,
            end: false,
          },
          {
            name: "Certificates",
            path: "/admin/certificates",
            icon: Award,
            end: false,
          },
        ]
      : []),
  ];

  const roleLabel = isSuperAdmin
    ? "Super Admin"
    : isAdmin
    ? "Admin"
    : isMentor
    ? "Mentor"
    : isProgramManager
    ? "Program Manager"
    : isCourseManager
    ? "Course Manager"
    : "Staff";

  const userInitial = (user?.name || user?.email || "U").charAt(0).toUpperCase();

  const renderNavLink = (item: {
    name: string;
    path: string;
    icon: any;
    end?: boolean;
    badge?: number;
  }) => {
    const Icon = item.icon;
    return (
      <NavLink
        key={item.path}
        to={item.path}
        end={item.end}
        onClick={() => setMobileMenuOpen(false)}
        className={({ isActive }) =>
          `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm transition-colors ${
            isActive
              ? "bg-slate-100 text-slate-900 dark:bg-sky-500/15 dark:text-sky-400 font-semibold"
              : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 font-medium"
          }`
        }
      >
        <span className="flex items-center gap-2.5 truncate">
          <Icon className="w-4 h-4 stroke-[2] shrink-0" />
          <span className="truncate">{item.name}</span>
        </span>
        {typeof item.badge === "number" && item.badge > 0 && (
          <span
            data-testid="submissions-pending-badge"
            className="ml-2 px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 shrink-0"
          >
            {item.badge}
          </span>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#070A11] text-slate-800 dark:text-slate-100 flex flex-col md:flex-row antialiased">
      {/* Mobile Topbar (< 768px) */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] sticky top-0 z-30">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-sky-500 flex items-center justify-center text-white dark:text-slate-950 font-bold text-sm shadow-sm">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <span className="font-bold text-sm text-slate-900 dark:text-white tracking-tight">
            Unisole Admin
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 md:hidden"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Sidebar on Desktop (w-60 = 240px), Drawer on Mobile (< 768px) */}
      <aside
        ref={drawerRef}
        role={mobileMenuOpen ? "dialog" : undefined}
        aria-modal={mobileMenuOpen ? "true" : undefined}
        aria-label="Admin navigation"
        className={`${
          mobileMenuOpen
            ? "fixed inset-y-0 left-0 z-50 flex w-64 shadow-2xl"
            : "hidden"
        } md:flex md:static md:w-60 flex-col shrink-0 border-r border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0B1120] md:sticky md:top-0 md:h-screen select-none overflow-y-auto`}
      >
        {/* Brand Header */}
        <div className="px-4 py-4 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
          <Link
            to="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 group overflow-hidden"
          >
            <div className="w-8 h-8 rounded-xl bg-slate-900 dark:bg-sky-500 flex items-center justify-center text-white dark:text-slate-950 font-bold text-sm shadow-sm shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <span className="font-bold text-sm text-slate-900 dark:text-white tracking-tight truncate">
              Unisole Admin
            </span>
          </Link>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="hidden md:inline-flex p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav className="px-3 py-3 space-y-1" aria-label="Main navigation">
          {primaryItems.map(renderNavLink)}

          {nepItems.length > 0 && (
            <>
              <div className="pt-4 pb-1 px-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  NEP Internship
                </span>
              </div>
              {nepItems.map(renderNavLink)}
            </>
          )}

          <div className="pt-4 pb-1 px-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Schedule
            </span>
          </div>
          {scheduleItems.map(renderNavLink)}
        </nav>

        <div className="flex-1" />

        {/* Footer: User info, Open student app, Log out */}
        <div className="p-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 font-bold text-xs flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {user?.name || "Admin User"}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {roleLabel}
              </div>
            </div>
          </div>

          <Link
            to="/enrolled"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center justify-between px-3 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 rounded-xl transition-colors"
          >
            <span>Open student app</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col">
        <main className="flex-1">
          <ChunkErrorBoundary>
            <Suspense fallback={<PageSkeletonFallback />}>
              <Outlet />
            </Suspense>
          </ChunkErrorBoundary>
        </main>
      </div>
    </div>
  );
}
