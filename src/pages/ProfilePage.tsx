import React, { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import {
  Mail,
  Phone,
  Globe,
  X,
  CheckCircle2,
  BookOpen,
  Play,
  GraduationCap,
  KeyRound,
  AlertCircle,
  CreditCard,
  Loader2,
  Calendar,
} from "lucide-react";
import { updateUser, logout, setCredentials } from "../store/authSlice";
import {
  API_BASE_URL,
  useUpdateProfileMutation,
  useGetMyPathwaysQuery,
  useGetStudentProgressQuery,
  useChangePasswordMutation,
  useGetMyDuesQuery,
} from "../store/apiSlice";
import Button from "../components/ui/Button";
import AttendanceChartsCard from "../components/lms/AttendanceChartsCard";
import ChangePasswordForm from "../components/auth/ChangePasswordForm";
import { TelegramAlertsCard } from "../components/TelegramAlertsCard";

function EnrolledCourseRow({ item }: { item: any }) {
  const pathway = item.pathway || item;
  const pathwayId = pathway.id || pathway.slug || "cs-agentic";
  const title = pathway.title || pathway.name || "Curriculum Track";
  const { data: progressData } = useGetStudentProgressQuery(pathwayId, { skip: !pathwayId });
  const completedCount = progressData?.completedLessonIds?.length || 0;
  const progressPercent =
    progressData?.overallProgress != null
      ? Math.round(progressData.overallProgress)
      : completedCount > 0
      ? 10
      : 0;

  return (
    <div className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all hover:border-blue-500/30">
      <div className="space-y-1.5 flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
            {title}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <div className="w-28 bg-zinc-200 dark:bg-zinc-700 rounded-full h-1.5 overflow-hidden">
            <div
              className="bg-blue-600 dark:bg-blue-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, progressPercent)}%` }}
            />
          </div>
          <span className="font-mono text-[11px] font-semibold">{progressPercent}% completed</span>
        </div>
      </div>
      <Link to={`/learn/${pathwayId}`} className="shrink-0">
        <Button variant="primary" size="sm" icon={Play} className="w-full sm:w-auto font-bold text-xs">
          Continue
        </Button>
      </Link>
    </div>
  );
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function ProfilePage() {
  const { user, token } = useSelector((state: any) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [updateProfileApi, { isLoading: isUpdating }] = useUpdateProfileMutation();
  const [changePasswordApi, { isLoading: isChangingPassword }] = useChangePasswordMutation();
  const { data: myPathways = [], isLoading: isPathwaysLoading } = useGetMyPathwaysQuery(undefined, {
    skip: !user,
  });
  const { data: duesData, refetch: refetchDues } = useGetMyDuesQuery(undefined, {
    skip: !user,
  });
  const dues = duesData?.dues || [];
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [duePayError, setDuePayError] = useState<string | null>(null);
  const [duePaySuccess, setDuePaySuccess] = useState<string | null>(null);

  const handlePayDue = async (due: {
    orderId: string;
    orderNumber: string;
    totalPaise: number;
    itemTitle: string;
  }) => {
    setDuePayError(null);
    setDuePaySuccess(null);
    setPayingOrderId(due.orderId);

    try {
      const authToken = token || localStorage.getItem("unisole-app:token") || "";
      const res = await fetch(`${API_BASE_URL}/api/orders/${due.orderId}/pay-due`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || !data?.checkout) {
        throw new Error(data?.message || data?.error || "Unable to start payment.");
      }

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error("Could not load Razorpay checkout. Please check your internet connection.");
      }

      const { checkout } = data;
      const keyId =
        checkout.keyId || (import.meta as any).env?.VITE_RAZORPAY_KEY_ID || "";

      const rzp = new (window as any).Razorpay({
        key: keyId,
        amount: checkout.amountPaise,
        currency: checkout.currency || "INR",
        name: "Unisole",
        description: due.itemTitle || "Course Fee Payment",
        order_id: checkout.razorpayOrderId,
        prefill: {
          name: checkout.customerName || user?.fullName || "",
          email: checkout.customerEmail || user?.email || "",
          contact: checkout.customerPhone || user?.phone || "",
        },
        theme: { color: "#2563eb" },
        modal: {
          ondismiss: () => setPayingOrderId(null),
        },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verifyRes = await fetch(`${API_BASE_URL}/api/payments/verify`, {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
              },
              body: JSON.stringify({
                providerOrderId: response.razorpay_order_id,
                providerPaymentId: response.razorpay_payment_id,
                providerSignature: response.razorpay_signature,
                orderId: checkout.orderId,
                phone: checkout.customerPhone || user?.phone,
              }),
            });
            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData?.message || "Payment verification failed.");
            }
            setDuePaySuccess(`Payment completed for ${due.itemTitle}.`);
            await refetchDues();
          } catch (err: any) {
            setDuePayError(err?.message || "Payment verification failed.");
          } finally {
            setPayingOrderId(null);
          }
        },
      });
      rzp.open();
    } catch (err: any) {
      setDuePayError(err?.message || "Unable to initiate payment.");
      setPayingOrderId(null);
    }
  };

  const enrolledPathways = useMemo(() => {
    const seen = new Set<string>();
    const list: any[] = [];
    for (const item of myPathways || []) {
      const p = item.pathway || item;
      if (!p || (!p.id && !p.slug && !p.title)) continue;
      const rawId = p.id || p.slug || "";
      const canonId = (rawId === "course1" || p.slug === "course1") ? "cs-agentic" : rawId;
      if (canonId && seen.has(canonId)) continue;
      if (canonId) seen.add(canonId);
      list.push(item);
    }
    return list;
  }, [myPathways]);

  // Edit Modal State
  const [activeModal, setActiveModal] = useState<
    "name" | "email" | "phone" | "timezone" | "linkedin" | "resetPassword" | null
  >(null);

  const [editValue, setEditValue] = useState("");
  const [resetSuccess, setResetSuccess] = useState(false);

  if (!user) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
        <div className="text-center space-y-3">
          <p className="text-sm text-zinc-500">Please login to view account settings.</p>
          <Link to="/login">
            <Button variant="primary" size="sm">
              Login to Unisole
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const name = user.name || "Unisole Learner";
  const rawEmail = user.email || "";
  const cleanPhone = user.phone ? user.phone.replace(/[^0-9]/g, "") : "";
  const isSyntheticEmail = !rawEmail || rawEmail === `${cleanPhone}@unisole.org` || rawEmail === "learner@unisole.org";
  const hasRealEmail = Boolean(rawEmail && !isSyntheticEmail);
  const emailDisplay = hasRealEmail ? rawEmail : "Enter your email address";
  const email = hasRealEmail ? rawEmail : (cleanPhone ? `${cleanPhone}@unisole.org` : "learner@unisole.org");

  const formatFullPhone = (rawPhone?: string) => {
    if (!rawPhone) return "Not Provided";
    const digits = rawPhone.replace(/\D/g, "");
    if (digits.length === 10) {
      return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
    }
    if (digits.length === 12 && digits.startsWith("91")) {
      const main = digits.slice(2);
      return `+91 ${main.slice(0, 5)} ${main.slice(5)}`;
    }
    return rawPhone.startsWith("+") ? rawPhone : `+91 ${rawPhone}`;
  };

  const phone = formatFullPhone(user.phone);
  const timezone = user.timezone || (user.metadata as any)?.timezone || "Asia/Kolkata";
  const linkedin = user.linkedin || (user.metadata as any)?.linkedin || "";

  const openEdit = (field: "name" | "email" | "phone" | "timezone" | "linkedin") => {
    if (field === "name") setEditValue(user.name || "");
    if (field === "email") setEditValue(hasRealEmail ? rawEmail : "");
    if (field === "phone") setEditValue(user.phone || "");
    if (field === "timezone") setEditValue(timezone);
    if (field === "linkedin") setEditValue(linkedin);
    setActiveModal(field);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModal) return;

    const updates: Record<string, string> = {};
    if (activeModal === "name") updates.name = editValue.trim();
    if (activeModal === "email") updates.email = editValue.trim();
    if (activeModal === "phone") updates.phone = editValue.trim();
    if (activeModal === "timezone") updates.timezone = editValue.trim();
    if (activeModal === "linkedin") updates.linkedin = editValue.trim();

    dispatch(updateUser(updates));
    try {
      await updateProfileApi(updates).unwrap();
    } catch {
      // Non-critical local sync
    }
    setActiveModal(null);
  };

  const handleTriggerReset = () => {
    setResetSuccess(true);
    setTimeout(() => {
      setResetSuccess(false);
      setActiveModal(null);
    }, 2500);
  };

  return (
    <div className="flex-1 flex flex-col bg-white dark:bg-[#0B0D13] py-6 sm:py-10 transition-colors">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-6 flex-1 w-full">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
            Account Settings
          </h1>
        </div>

        {/* Fees Due Section */}
        {(dues.length > 0 || duePaySuccess) && (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Fees Due
                  </h2>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Complete your pending fee payment below.
                  </p>
                </div>
              </div>
            </div>

            {duePayError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-600 dark:text-red-400 font-medium">
                {duePayError}
              </div>
            )}
            {duePaySuccess && (
              <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{duePaySuccess}</span>
              </div>
            )}

            <div className="space-y-3">
              {dues.map((due) => {
                const isPaying = payingOrderId === due.orderId;
                const amountInr = Math.round((Number(due.totalPaise) || 0) / 100);
                return (
                  <div
                    key={due.orderId}
                    className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                        {due.itemTitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200">
                          ₹{amountInr.toLocaleString("en-IN")}
                        </span>
                        {due.dueDate && (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            Due by{" "}
                            {new Date(due.dueDate).toLocaleDateString("en-IN", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={isPaying}
                      onClick={() => handlePayDue(due)}
                      className="shrink-0 font-bold text-xs"
                    >
                      {isPaying ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                          Processing...
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-3.5 h-3.5 mr-1.5" />
                          Pay Now
                        </>
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Profile Card / Identity */}
        <div className="space-y-4 pt-1">
          {/* Avatar circle */}
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden border border-zinc-200/90 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shadow-xs">
            {user.avatar ? (
              <img
                src={user.avatar}
                alt={name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-tr from-slate-200 via-zinc-300 to-slate-400 dark:from-zinc-800 dark:to-zinc-700 flex items-center justify-center text-zinc-700 dark:text-zinc-200 text-2xl font-bold">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          {/* User Name with Edit */}
          <div className="flex items-center gap-3">
            <span className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100">
              {name}
            </span>
            <button
              onClick={() => openEdit("name")}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline cursor-pointer"
            >
              Edit
            </button>
          </div>

          {/* Details List (Email, Phone, Timezone) */}
          <div className="space-y-2.5 pt-1 text-sm">
            {/* Email Row */}
            <div className="flex items-center justify-between py-0.5">
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Mail className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0 stroke-[1.8]" />
                <span
                  className={`truncate ${
                    hasRealEmail
                      ? "text-zinc-800 dark:text-zinc-200 font-normal"
                      : "text-zinc-400 dark:text-zinc-500 italic"
                  }`}
                >
                  {emailDisplay}
                </span>
              </div>
              <button
                onClick={() => openEdit("email")}
                className="min-h-[44px] min-w-[44px] flex items-center justify-end text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline shrink-0 cursor-pointer"
              >
                {hasRealEmail ? "Edit" : "Add"}
              </button>
            </div>

            {/* Phone Row */}
            <div className="flex items-center justify-between py-0.5">
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <Phone className="w-4 h-4 text-zinc-700 dark:text-zinc-300 shrink-0 stroke-[1.8]" />
                <span className="text-zinc-800 dark:text-zinc-200 truncate font-normal">
                  {phone}
                </span>
              </div>
              <button
                onClick={() => openEdit("phone")}
                className="min-h-[44px] min-w-[44px] flex items-center justify-end text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-700 hover:underline shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>
          </div>
        </div>

        {/* Enrolled Courses Section */}
        <hr className="border-zinc-200/80 dark:border-zinc-800/80 my-4" />
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Enrolled Courses</span>
            </h2>
            <Link to="/enrolled" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              View All
            </Link>
          </div>

          {isPathwaysLoading ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div key={i} className="p-4 rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800 animate-pulse h-20" />
              ))}
            </div>
          ) : enrolledPathways.length > 0 ? (
            <div className="space-y-3">
              {enrolledPathways.map((item: any, idx: number) => (
                <EnrolledCourseRow key={item.pathway?.id || item.id || idx} item={item} />
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-zinc-50 dark:bg-zinc-900/40 border border-dashed border-zinc-200 dark:border-zinc-800 text-center space-y-2">
              <BookOpen className="w-6 h-6 text-zinc-400 mx-auto" />
              <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">No enrolled courses yet</p>
              <p className="text-xs text-zinc-500">Explore our career pathways to get enrolled in verified curriculum tracks.</p>
            </div>
          )}
        </div>
      </div>

      {/* Security & Password (only shown if admin has enabled password login for this student) */}
      {Boolean(user?.hasPassword) && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm sm:text-base font-extrabold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Security & Password</span>
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Update your password for phone + password login.
            </p>
            {resetSuccess && (
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 pt-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Password updated successfully.</span>
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="sm"
            icon={KeyRound}
            onClick={() => {
              setResetSuccess(false);
              setActiveModal("resetPassword");
            }}
          >
            Change password
          </Button>
        </div>
      )}

      {/* Telegram Alerts Connect / Status Card */}
      <TelegramAlertsCard allowEditPhone={false} />

      {/* Live Class Attendance Analytics */}
      <AttendanceChartsCard />

      {activeModal === "resetPassword" && Boolean(user?.hasPassword) && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-[#121622] w-full max-w-md rounded-3xl shadow-2xl border border-zinc-200/90 dark:border-zinc-800 p-6">
            <ChangePasswordForm
              requireCurrentPassword={true}
              isLoading={isChangingPassword}
              title="Change Password"
              subtitle="Update your password. Other active sessions will be signed out."
              onCancel={() => setActiveModal(null)}
              onSubmit={async ({ currentPassword, newPassword }) => {
                const res: any = await changePasswordApi({
                  currentPassword,
                  newPassword,
                }).unwrap();
                dispatch(setCredentials(res));
                setResetSuccess(true);
                setActiveModal(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Edit Field Modal */}
      {activeModal && activeModal !== "resetPassword" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs "
          onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}
        >
          <div className="bg-white dark:bg-[#121622] w-full max-w-sm rounded-3xl shadow-2xl border border-zinc-200/90 dark:border-zinc-800 p-6 space-y-4 ">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-100 dark:border-zinc-800">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 capitalize">
                Edit {activeModal}
              </h3>
              <button
                onClick={() => setActiveModal(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1.5 capitalize">
                  {activeModal}
                </label>
                <input
                  type={activeModal === "email" ? "email" : "text"}
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  placeholder={
                    activeModal === "email" ? "Enter your email address" : `Enter your ${activeModal}`
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="ghost" size="sm" type="button" onClick={() => setActiveModal(null)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" type="submit">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
