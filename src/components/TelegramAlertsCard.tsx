import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Unlink,
  AlertCircle,
  Save,
  Send,
} from "lucide-react";
import { API_BASE_URL } from "../store/apiSlice";

export interface TelegramMeStatus {
  id: string;
  name: string;
  phone: string;
  role: string;
  telegramLinked: boolean;
  telegramUsername: string | null;
  botUsername: string;
}

function useTelegramMe() {
  const token = useSelector((state: any) => state.auth?.token);
  const [data, setData] = useState<TelegramMeStatus | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/telegram-bot/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const json = (await res.json()) as TelegramMeStatus;
        if (active) setData(json);
      } catch {
        // Module disabled or offline
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  return { token, data, setData, loading };
}

function maskPhone(phone: string): string {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length < 10) return phone || "—";
  const tail = d.slice(-10);
  return `+91 ${tail.slice(0, 2)}XXXXXX${tail.slice(-2)}`;
}

/**
 * Official Telegram Login Widget with `request-access="write"`.
 * Once authorized, the bot can DM the student immediately without them ever tapping /start.
 * Automatically renders on HTTPS domains (staging/prod after /setdomain in @BotFather).
 */
function TelegramLoginWidget({
  botUsername,
  token,
  onLinked,
  onError,
}: {
  botUsername: string;
  token: string;
  onLinked: (username: string | null) => void;
  onError: (msg: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isLocalhost =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  useEffect(() => {
    if (isLocalhost || !containerRef.current || !botUsername) return;
    const cbName = "__unisoleTgWidgetAuth";
    (window as any)[cbName] = async (tgUser: Record<string, unknown>) => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/telegram-bot/me/widget-link`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(tgUser),
        });
        const json = await res.json();
        if (!res.ok) {
          onError(json?.error || "Could not connect Telegram.");
          return;
        }
        onLinked(json.telegramUsername || null);
      } catch {
        onError("Network error while connecting Telegram.");
      }
    };

    const el = containerRef.current;
    el.innerHTML = "";
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.setAttribute("data-telegram-login", botUsername);
    script.setAttribute("data-size", "medium");
    script.setAttribute("data-radius", "10");
    script.setAttribute("data-request-access", "write");
    script.setAttribute("data-onauth", `${cbName}(user)`);
    el.appendChild(script);

    return () => {
      if (el) el.innerHTML = "";
      delete (window as any)[cbName];
    };
  }, [botUsername, token, isLocalhost, onLinked, onError]);

  if (isLocalhost) return null;
  return <div ref={containerRef} className="inline-flex items-center" />;
}

/**
 * Page 2A — Student Dashboard Banner (shown only when NOT linked yet)
 */
export function TelegramConnectBanner() {
  const { token, data, setData, loading } = useTelegramMe();
  const [err, setErr] = useState<string | null>(null);
  if (loading || !data || data.telegramLinked) return null;

  return (
    <div className="rounded-2xl bg-gradient-to-r from-[#0F172A] via-[#1E1B4B] to-[#0F172A] border border-indigo-500/20 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
      <div className="space-y-0.5 min-w-0">
        <p className="text-sm font-semibold text-white">
          Get free instant class alerts on Telegram
        </p>
        <p className="text-xs text-slate-300">
          No groups — only personal DMs for live class links, delays, and important updates.
        </p>
        {err && <p className="text-[11px] text-rose-300">{err}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {token && (
          <TelegramLoginWidget
            botUsername={data.botUsername}
            token={token}
            onLinked={(u) =>
              setData((prev) =>
                prev ? { ...prev, telegramLinked: true, telegramUsername: u } : prev
              )
            }
            onError={setErr}
          />
        )}
        <a
          href={`https://t.me/${data.botUsername}?start=connect`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 shrink-0 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-semibold px-4 py-2.5 transition-colors"
        >
          Connect Telegram
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}

/**
 * Page 2A — Profile / Dashboard Telegram Alerts Card
 */
export function TelegramAlertsCard({ allowEditPhone = false }: { allowEditPhone?: boolean }) {
  const { token, data, setData, loading } = useTelegramMe();
  const [phoneInput, setPhoneInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (data?.phone) setPhoneInput(data.phone);
  }, [data?.phone]);

  async function handleSavePhone(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/telegram-bot/me/phone`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ phone: phoneInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json?.error || "Could not update phone number." });
        return;
      }
      setData(json);
      setPhoneInput(json.phone || "");
      setFeedback({
        kind: "ok",
        text: json.unlinkedDueToChange
          ? "Phone updated! Tap Connect Telegram to link your new number."
          : "Phone number saved.",
      });
    } catch {
      setFeedback({ kind: "err", text: "Network error while saving phone." });
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlink() {
    if (!token) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(`${API_BASE_URL}/api/telegram-bot/me/unlink`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ kind: "err", text: json?.error || "Could not unlink Telegram." });
        return;
      }
      setData((prev) =>
        prev ? { ...prev, telegramLinked: false, telegramUsername: null } : prev
      );
      setFeedback({ kind: "ok", text: "Telegram disconnected." });
    } catch {
      setFeedback({ kind: "err", text: "Network error while unlinking." });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !data) return null;

  return (
    <section className="rounded-2xl bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200/70 dark:border-indigo-500/30 flex items-center justify-center text-indigo-600 dark:text-indigo-400 shrink-0">
            <Send className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                Telegram Alerts
              </h3>
              <span
                className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  data.telegramLinked
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30"
                    : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700"
                }`}
              >
                {data.telegramLinked ? (
                  <>
                    <CheckCircle2 className="w-3 h-3" />
                    Connected
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-3 h-3" />
                    Not Linked
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">
              {data.telegramLinked
                ? `Linked${data.telegramUsername ? ` as @${data.telegramUsername}` : ""} · Registered Phone: ${maskPhone(data.phone)}`
                : `No groups — only personal DMs for live class links, delays, and updates.`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {data.telegramLinked ? (
            <>
              <a
                href={`https://t.me/${data.botUsername}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Bot
              </a>
              <button
                type="button"
                disabled={saving}
                onClick={handleUnlink}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 px-3 py-1.5 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
              >
                <Unlink className="w-3.5 h-3.5" />
                Unlink
              </button>
            </>
          ) : (
            <>
              {token && (
                <TelegramLoginWidget
                  botUsername={data.botUsername}
                  token={token}
                  onLinked={(u) => {
                    setData((prev) =>
                      prev ? { ...prev, telegramLinked: true, telegramUsername: u } : prev
                    );
                    setFeedback({
                      kind: "ok",
                      text: "Connected via Telegram! You'll receive alerts directly.",
                    });
                  }}
                  onError={(msg) => setFeedback({ kind: "err", text: msg })}
                />
              )}
              <a
                href={`https://t.me/${data.botUsername}?start=connect`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 text-xs font-semibold transition-colors"
              >
                Connect Telegram
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </>
          )}
        </div>
      </div>

      {allowEditPhone && (
        <form onSubmit={handleSavePhone} className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="10-digit registered mobile"
            className="flex-1 min-w-[180px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3.5 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            Save Phone
          </button>
        </form>
      )}

      {feedback && (
        <p
          className={`text-xs font-medium ${
            feedback.kind === "ok"
              ? "text-emerald-600 dark:text-emerald-400"
              : "text-rose-600 dark:text-rose-400"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}

export default TelegramAlertsCard;
