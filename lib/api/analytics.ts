import { getApiBaseUrl, publicApi, type ApiSchemas } from "./client";

const SESSION_STORAGE_KEY = "cyns_hub_session_id";
const ATTRIBUTION_STORAGE_KEY = "cyns_hub_attribution";

export interface StoredAttribution {
  source_channel: ApiSchemas["SourceChannel"];
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
  utm_content?: string;
  utm_term?: string;
  referrer?: string;
}

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getAnalyticsSessionId(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    let id = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!id) {
      id = generateSessionId();
      sessionStorage.setItem(SESSION_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return undefined;
  }
}

function inferSourceChannel(
  utmSource: string | null,
  referrer: string
): ApiSchemas["SourceChannel"] {
  const combined = `${utmSource ?? ""} ${referrer}`.toLowerCase();
  if (combined.includes("instagram") || combined.includes("ig")) return "instagram";
  if (combined.includes("tiktok")) return "tiktok";
  if (combined.includes("whatsapp") || combined.includes("wa.me")) return "whatsapp";
  return "direct";
}

export function getStoredAttribution(): StoredAttribution {
  if (typeof window === "undefined") {
    return { source_channel: "direct" };
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get("utm_source");
    const utmMedium = params.get("utm_medium");
    const utmCampaign = params.get("utm_campaign");
    const utmContent = params.get("utm_content");
    const utmTerm = params.get("utm_term");

    const hasUtm = Boolean(utmSource || utmMedium || utmCampaign);
    const existingRaw = sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY);

    if (existingRaw && !hasUtm) {
      return JSON.parse(existingRaw) as StoredAttribution;
    }

    const referrer = document.referrer || undefined;
    const attribution: StoredAttribution = {
      source_channel: inferSourceChannel(utmSource, referrer ?? ""),
      utm_source: utmSource || undefined,
      utm_medium: utmMedium || undefined,
      utm_campaign: utmCampaign || undefined,
      utm_content: utmContent || undefined,
      utm_term: utmTerm || undefined,
      referrer: referrer?.slice(0, 500),
    };

    sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(attribution));
    return attribution;
  } catch {
    return { source_channel: "direct" };
  }
}

const eventQueue: ApiSchemas["EventCreate"][] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersBound = false;

function flushWithKeepalive() {
  if (eventQueue.length === 0 || typeof window === "undefined") return;
  const batch = eventQueue.splice(0, 100);
  try {
    void fetch(`${getApiBaseUrl()}/api/v1/analytics/events/batch`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events: batch }),
      keepalive: true,
    });
  } catch {
    // Ignore unload errors
  }
}

function bindUnloadListeners() {
  if (listenersBound || typeof window === "undefined") return;
  listenersBound = true;

  window.addEventListener("pagehide", flushWithKeepalive);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushWithKeepalive();
    }
  });
}

export async function flushAnalyticsQueue(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (eventQueue.length === 0) return;

  const batch = eventQueue.splice(0, 100);
  try {
    await publicApi.POST("/api/v1/analytics/events/batch", {
      body: { events: batch },
    });
  } catch {
    // Analytics must never block or throw into storefront UX
  }
}

export interface TrackEventDetails {
  product_id?: string | null;
  product_slug?: string | null;
  category_id?: string | null;
  event_metadata?: Record<string, unknown> | null;
}

export function trackEvent(
  eventType: ApiSchemas["EventType"],
  details: TrackEventDetails = {},
  options: { immediate?: boolean } = {}
): void {
  if (typeof window === "undefined") return;

  bindUnloadListeners();
  const attribution = getStoredAttribution();
  const sessionId = getAnalyticsSessionId();

  const payload: ApiSchemas["EventCreate"] = {
    event_type: eventType,
    session_id: sessionId ?? null,
    product_id: details.product_id ?? null,
    product_slug: details.product_slug ?? null,
    category_id: details.category_id ?? null,
    source_channel: attribution.source_channel,
    utm_source: attribution.utm_source ?? null,
    utm_medium: attribution.utm_medium ?? null,
    utm_campaign: attribution.utm_campaign ?? null,
    utm_content: attribution.utm_content ?? null,
    utm_term: attribution.utm_term ?? null,
    referrer: attribution.referrer ?? null,
    event_metadata: details.event_metadata ?? null,
  };

  if (options.immediate) {
    void publicApi
      .POST("/api/v1/analytics/events", { body: payload })
      .catch(() => {
        // Ignore analytics network errors
      });
    return;
  }

  eventQueue.push(payload);
  if (eventQueue.length >= 10) {
    void flushAnalyticsQueue();
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      void flushAnalyticsQueue();
    }, 2000);
  }
}
