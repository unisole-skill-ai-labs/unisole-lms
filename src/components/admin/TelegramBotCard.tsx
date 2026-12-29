import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Send, CheckCircle2, AlertCircle, Unlink, ExternalLink, Save } from "lucide-react";
import { API_BASE_URL } from "../../store/apiSlice";

interface TelegramMeResponse {
  id: string;
  name: string;
  phone: string;
  role: string;
  telegramLinked: boolean;
  telegramUsername: string | null;
  botUsername: string;
}

export default function TelegramBotCard() {
  const token = useSelector((state: any) => state.auth?.token);
  const [data, setData] = useState<TelegramMeResponse | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/telegram-bot/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const json = (await res.json()) as TelegramMeResponse;
        if (!active) return;
        setData(json);
        setPhoneInput(json.phone || "");
      } catch {
        // Silently skip if bot module is disabled
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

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
          ? "Phone updated! Old Telegram link was reset — open the bot and share your new number."
          : "Phone number saved.",
      });
    } catch {
      setFeedback({ kind: "err", text: "Network error while saving phone number." });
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
      setFeedback({ kind: "ok", text: "Telegram account unlinked." });
    } catch {
      setFeedback({ kind: "err", text: "Network error while unlinking Telegram." });
    } finally {
      setSaving(false);
    }
  }

  if (loading || !data) return null;

  return (
    <section className="bg-white dark:bg-[#111113] border border-zinc-200/90 dark:border-zinc-800 rounded-2xl p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400">
            <Send className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              Telegram Bot Phone &amp; Status
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              The bot verifies your role (<b>{data.role}</b>) using this registered phone number.
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
            data.telegramLinked
              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30"
              : "bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700"
          }`}
        >
          {data.telegramLinked ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              Linked{data.telegramUsername ? ` (@${data.telegramUsername})` : ""}
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5" />
              Not linked yet
            </>
          )}
        </span>
      </div>

      <form onSubmit={handleSavePhone} className="flex flex-wrap items-center gap-2">
        <input
          type="tel"
          value={phoneInput}
          onChange={(e) => setPhoneInput(e.target.value)}
          placeholder="10-digit mobile number"
          className="flex-1 min-w-[180px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 px-3.5 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          Save Phone
        </button>
        {data.telegramLinked && (
          <button
            type="button"
            disabled={saving}
            onClick={handleUnlink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 px-3 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Unlink className="w-3.5 h-3.5" />
            Unlink
          </button>
        )}
        <a
          href={`https://t.me/${data.botUsername}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-sky-500/30 bg-sky-50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 px-3 py-2 text-xs font-semibold hover:opacity-90"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          Open @{data.botUsername}
        </a>
      </form>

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
