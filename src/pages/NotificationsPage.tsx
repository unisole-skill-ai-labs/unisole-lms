import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Bell, Check, CheckCheck, CheckCircle2, Megaphone } from "lucide-react";
import {
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
  useGetLmsNoticesQuery,
  useMarkLmsNoticeReadMutation,
  useMarkAllLmsNoticesReadMutation,
} from "../store/apiSlice";
import { DeadlineTimer } from "../components/common/DeadlineTimer";

const SENDER_ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  PROGRAM_MANAGER: "Program Manager",
  COURSE_MANAGER: "Course Manager",
  MENTOR: "Mentor",
};

const PRIORITY_BADGE: Record<string, string> = {
  NORMAL: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  IMPORTANT: "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300",
  URGENT: "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300",
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useGetNotificationsQuery();
  const { data: noticesData, isLoading: noticesLoading } = useGetLmsNoticesQuery();
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: isMarkingAll }] = useMarkAllNotificationsReadMutation();
  const [markNoticeRead] = useMarkLmsNoticeReadMutation();
  const [markAllNoticesRead, { isLoading: isMarkingAllNotices }] = useMarkAllLmsNoticesReadMutation();

  const notifications = data?.notifications ?? [];
  const notices = noticesData?.notices ?? [];
  const unreadCount = (data?.unreadCount ?? 0) + (noticesData?.unreadCount ?? 0);
  const busyAll = isMarkingAll || isMarkingAllNotices;
  const loadingAny = isLoading || noticesLoading;

  const handleMarkAll = async () => {
    await Promise.all([
      (data?.unreadCount ?? 0) > 0 ? markAllRead() : Promise.resolve(),
      (noticesData?.unreadCount ?? 0) > 0 ? markAllNoticesRead() : Promise.resolve(),
    ]);
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70 dark:bg-[#0B0D13] py-4 sm:py-8 transition-colors">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/")}
              aria-label="Back to Dashboard"
              className="p-2 -ml-2 rounded-xl text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <ArrowLeft className="w-5 h-5 stroke-[2]" />
            </button>
            <div>
              <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                Notifications
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Stay updated on deadlines, live workshops &amp; milestones
              </p>
            </div>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              disabled={busyAll}
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer disabled:opacity-50"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark all read</span>
            </button>
          )}
        </div>

        {loadingAny ? (
          <div className="bg-white dark:bg-[#121622] rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-6 space-y-3">
            <div className="h-5 w-40 bg-zinc-200 dark:bg-zinc-800 rounded animate-pulse" />
            <div className="h-14 w-full bg-zinc-100 dark:bg-zinc-800/60 rounded-xl animate-pulse" />
          </div>
        ) : notifications.length === 0 && notices.length === 0 ? (
          <div className="bg-white dark:bg-[#121622] rounded-3xl border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-3 mt-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto shadow-2xs border border-blue-100 dark:border-blue-900/40">
              <CheckCircle2 className="w-6 h-6 stroke-[1.8]" />
            </div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              No notifications yet
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs mx-auto leading-relaxed">
              You are all caught up. Notices and deadline reminders will appear here.
            </p>
            <Link
              to="/"
              className="mt-2 inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {notices.length > 0 && (
              <div className="space-y-3" data-testid="notices-list">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1">
                  Notices &amp; Announcements
                </h2>
                {notices.map((ntc) => (
                  <div
                    key={ntc.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      ntc.isRead
                        ? "bg-white dark:bg-[#121622] border-zinc-200/80 dark:border-zinc-800"
                        : "bg-indigo-50/60 dark:bg-indigo-950/25 border-indigo-200 dark:border-indigo-800/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                          <Megaphone className="w-4 h-4" />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                                PRIORITY_BADGE[ntc.priority] || PRIORITY_BADGE.NORMAL
                              }`}
                            >
                              {ntc.priority}
                            </span>
                            <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                              {ntc.senderName} ({SENDER_ROLE_LABELS[ntc.senderRole] || ntc.senderRole})
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                            {ntc.title}
                          </h3>
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
                            {ntc.body}
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {new Date(ntc.createdAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      {!ntc.isRead && (
                        <button
                          type="button"
                          onClick={() => markNoticeRead(ntc.id)}
                          title="Mark as read"
                          className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 shrink-0 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {notifications.length > 0 && (
              <div className="space-y-3" data-testid="notifications-list">
                {notices.length > 0 && (
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 px-1 pt-1">
                    Deadline Reminders
                  </h2>
                )}
                {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-2xl border p-4 transition-colors ${
                  n.isRead
                    ? "bg-white dark:bg-[#121622] border-zinc-200/80 dark:border-zinc-800"
                    : "bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800/60"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                          {n.title}
                        </h3>
                        {n.deadlineAt && <DeadlineTimer deadlineAt={n.deadlineAt} />}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-300 leading-relaxed">
                        {n.message}
                      </p>
                      <p className="text-[11px] text-zinc-400">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      title="Mark as read"
                      className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 shrink-0 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
