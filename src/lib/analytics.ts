import mixpanel from "mixpanel-browser";

const MIXPANEL_TOKEN = (import.meta as any).env?.VITE_MIXPANEL_TOKEN || "";

let initialized = false;

function detectEnvironment(): "local" | "staging" | "production" {
  if (typeof window === "undefined") return "local";
  const host = window.location.hostname;
  if (host === "localhost" || host === "127.0.0.1") return "local";
  if (host.includes("stg")) return "staging";
  return "production";
}

export function initAnalytics(): void {
  if (initialized || !MIXPANEL_TOKEN || typeof window === "undefined") return;
  try {
    const environment = detectEnvironment();
    mixpanel.init(MIXPANEL_TOKEN, {
      debug: environment === "local",
      track_pageview: "full-url",
      persistence: "localStorage",
      autocapture: false,
      record_sessions_percent: 20,
      record_mask_text_selector: 'input[type="password"], input[type="tel"], [data-private]',
    });
    mixpanel.register({
      app: "lms",
      environment,
    });
    initialized = true;
  } catch (err) {
    if (detectEnvironment() === "local") {
      console.warn("[analytics] Mixpanel init failed:", err);
    }
  }
}

export function identifyUser(
  userId: string | undefined | null,
  traits: Record<string, any> = {}
): void {
  if (!initialized || !userId) return;
  try {
    mixpanel.identify(String(userId));
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(traits)) {
      if (v !== undefined && v !== null && v !== "") clean[k] = v;
    }
    if (Object.keys(clean).length > 0) {
      mixpanel.people.set(clean);
    }
  } catch {
    // Non-blocking analytics
  }
}

export function trackEvent(
  eventName: string,
  properties: Record<string, any> = {}
): void {
  if (!initialized) return;
  try {
    mixpanel.track(eventName, properties);
  } catch {
    // Non-blocking analytics
  }
}

export function resetUser(): void {
  if (!initialized) return;
  try {
    mixpanel.reset();
  } catch {
    // Non-blocking analytics
  }
}
