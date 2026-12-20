import React, { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { ShieldAlert, LogOut } from "lucide-react";
import { logout } from "../../store/authSlice";

const API_BASE =
  (import.meta as any).env?.VITE_API_BASE_URL ||
  (typeof window !== "undefined" && window.location.hostname.includes("stg")
    ? "https://stg.engine.unisole.org"
    : typeof window !== "undefined" &&
      window.location.hostname !== "localhost" &&
      window.location.hostname !== "127.0.0.1"
    ? "https://api.unisole.org"
    : "http://localhost:3000");

export default function ImpersonationBanner() {
  const dispatch = useDispatch();
  const { user, token } = useSelector((state: any) => state.auth || {});
  const [exiting, setExiting] = useState(false);

  const isImpersonation = Boolean(user?.isImpersonation || user?.act);
  if (!isImpersonation) return null;

  const targetLabel = user?.name || user?.phone || user?.id || "Learner";
  const actorLabel = user?.act?.name || user?.act?.role || "Admin";

  const handleExit = async () => {
    setExiting(true);
    try {
      if (token) {
        await fetch(`${API_BASE}/api/auth/impersonate/stop`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        }).catch(() => {});
      }
    } finally {
      dispatch(logout());
      window.close();
      // Fallback if browser prevents closing a non-script-opened tab
      setTimeout(() => {
        window.location.href = "/login";
      }, 150);
    }
  };

  return (
    <div
      role="status"
      className="sticky top-0 z-[100] w-full bg-amber-500 text-slate-950 border-b border-amber-600/40 shadow-sm"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-medium">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            Viewing as <strong>{targetLabel}</strong>{" "}
            <span className="opacity-80">
              (Impersonated by {actorLabel} · Sensitive actions disabled)
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={handleExit}
          disabled={exiting}
          className="inline-flex items-center gap-1.5 rounded-md bg-slate-950 text-amber-100 hover:bg-slate-800 px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-60 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          {exiting ? "Exiting..." : "Exit Masquerade"}
        </button>
      </div>
    </div>
  );
}
