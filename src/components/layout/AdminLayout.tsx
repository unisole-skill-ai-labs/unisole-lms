import React, { useState, useEffect, useRef, Suspense } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import ChunkErrorBoundary from "../common/ChunkErrorBoundary";
import PageSkeletonFallback from "../common/PageSkeletonFallback";
import CommandPalette from "../ui/CommandPalette";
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
  Search,
  Megaphone,
} from "lucide-react";
import { logout } from "../../store/authSlice";
import { useTheme } from "../../context/ThemeContext";
import { useGetAdminSummaryLiteQuery, useGetAdminNoticesInboxQuery } from "../../store/apiSlice";

export default function AdminLayout() {
  const { user } = useSelector((state: any) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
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
  const canViewAttendance = isAdmin || isProgramManager || isCourseManager || isMentor;
  const canViewCertificates = isAdmin || isProgramManager || isCourseManager;

  const { data: summaryLiteRes } = useGetAdminSummaryLiteQuery(undefined, {
    skip: !canReviewSubmissions,
  });
  const toReviewCount = Number(summaryLiteRes?.data?.toReview || 0);

  const { data: noticesInboxRes } = useGetAdminNoticesInboxQuery(undefined, {
    pollingInterval: 60000,
  });
  const unreadNoticesCount = Number(noticesInboxRes?.unreadCount || 0);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const drawer = drawerRef.current;
    const focusableSelector =
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusables = drawer
      ? Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector))
      : [];
    if (focusables.length > 0) focusables[0].focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const primaryItems = [
    { name: "Dashboard", path: "/admin", icon: LayoutDashboard, end: true },
    {
      name: "Notices",
      path: "/admin/notices",
      icon: Megaphone,
      end: false,
      badge: unreadNoticesCount > 0 ? unreadNoticesCount : undefined,
    },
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
    ...(canViewStudents || isProgramManager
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
        ]
      : []),
    ...(canViewCertificates
      ? [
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
          `relative flex items-center justify-between px-3 py-2 rounded-lg text-[13px] transition-colors ${
            isActive
              ? "text-indigo-700 dark:text-indigo-300 font-semibold"
              : "text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 font-medium"
          }`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="admin-active-nav"
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                className="absolute inset-0 rounded-lg bg-indigo-50/90 dark:bg-indigo-500/15 ring-1 ring-indigo-200/70 dark:ring-indigo-500/25"
              />
            )}
            <span className="relative z-10 flex items-center gap-2.5 truncate">
              <Icon className="w-4 h-4 stroke-[1.85] shrink-0" />
              <span className="truncate">{item.name}</span>
            </span>
            {typeof item.badge === "number" && item.badge > 0 && (
              <span
                data-testid="submissions-pending-badge"
                className="relative z-10 ml-2 px-1.5 py-0.5 text-[10px] font-bold tabular-nums rounded-md bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 shrink-0"
              >
                {item.badge}
              </span>
            )}
          </>
        )}
      </NavLink>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 flex flex-col md:flex-row antialiased">
      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />

      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/55 backdrop-blur-[2px] md:hidden"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Fixed Sidebar on Desktop (w-64), Drawer on Mobile */}
      <aside
        ref={drawerRef}
        role={mobileMenuOpen ? "dialog" : undefined}
        aria-modal={mobileMenuOpen ? "true" : undefined}
        aria-label="Admin navigation"
        className={`${
          mobileMenuOpen
            ? "fixed inset-y-0 left-0 z-50 flex w-64 shadow-2xl"
            : "hidden"
        } md:flex md:static md:w-64 flex-col shrink-0 border-r border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-[#0E0E11] md:sticky md:top-0 md:h-screen select-none overflow-y-auto`}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 border-b border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between">
          <Link
            to="/admin"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 flex items-center justify-center text-white shadow-sm shadow-indigo-500/25 shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display font-bold text-sm text-zinc-950 dark:text-zinc-50 tracking-tight truncate">
                Unisole
              </span>
              <span className="rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Studio
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Command Search Button inside Sidebar */}
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60 hover:bg-zinc-100 dark:hover:bg-zinc-800/80 text-xs text-zinc-500 dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span>Quick jump...</span>
            </span>
            <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
              Ctrl K
            </kbd>
          </button>
        </div>

        {/* Primary Navigation */}
        <nav className="px-3 py-4 space-y-0.5" aria-label="Main navigation">
          <div className="pb-1.5 px-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Workspace
            </span>
          </div>
          {primaryItems.map(renderNavLink)}

          {nepItems.length > 0 && (
            <>
              <div className="pt-5 pb-1.5 px-3">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  NEP Internship
                </span>
              </div>
              {nepItems.map(renderNavLink)}
            </>
          )}

          <div className="pt-5 pb-1.5 px-3">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
              Operations
            </span>
          </div>
          {scheduleItems.map(renderNavLink)}
        </nav>

        <div className="flex-1" />

        {/* Footer */}
        <div className="p-3 border-t border-zinc-200/70 dark:border-zinc-800/80 space-y-1.5">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200/60 dark:border-zinc-800/70">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-semibold text-zinc-950 dark:text-zinc-50 truncate leading-tight">
                {user?.name || "Admin User"}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                {roleLabel}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <Link
              to="/enrolled"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 rounded-lg transition-colors"
            >
              <span>Student</span>
              <ExternalLink className="w-3 h-3 text-zinc-400" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/35 rounded-lg transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Log out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Column with Sticky Glass Topbar */}
      <div className="flex-1 min-w-0 min-h-screen flex flex-col">
        <header className="sticky top-0 z-20 h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 border-b border-zinc-200/70 dark:border-zinc-800/80 bg-[#FAFAFA]/80 dark:bg-[#09090B]/80 backdrop-blur-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 -ml-2 rounded-lg text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]" />
              <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">
                Unisole Command Center
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] px-3 py-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Search commands</span>
              <kbd className="rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-mono text-zinc-500">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] text-zinc-500 hover:text-zinc-950 dark:hover:text-zinc-50 transition-colors cursor-pointer"
              title="Toggle theme"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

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
