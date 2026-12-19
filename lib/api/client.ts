import createClient, { type Middleware } from "openapi-fetch";
import type { components, paths } from "./schema";

const DEFAULT_INTERNAL_API_URL = "http://localhost:8000";

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Browser requests go to the Next.js same-origin proxy (`/api/v1`) unless
 * NEXT_PUBLIC_API_URL is set to an absolute FastAPI origin.
 * Server-side fetches talk to FastAPI directly via API_INTERNAL_URL.
 */
export function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    const internal = process.env.API_INTERNAL_URL?.trim();
    const publicUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
    return trimTrailingSlashes(internal || publicUrl || DEFAULT_INTERNAL_API_URL);
  }

  return trimTrailingSlashes(process.env.NEXT_PUBLIC_API_URL?.trim() ?? "");
}

export const API_BASE_URL = getApiBaseUrl();

const ACCESS_TOKEN_KEY = "cyns_hub_admin_access_token";
const REFRESH_TOKEN_KEY = "cyns_hub_admin_refresh_token";

type AuthFailureListener = () => void;
const authFailureListeners = new Set<AuthFailureListener>();

export function subscribeToAuthFailure(listener: AuthFailureListener): () => void {
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

function notifyAuthFailure(): void {
  authFailureListeners.forEach((listener) => listener());
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthTokens(accessToken: string, refreshToken?: string | null): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) {
      localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function clearAuthTokens(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

export class ApiError extends Error {
  status: number;
  detail: unknown;
  retryAfter?: number;

  constructor(message: string, status: number, detail?: unknown, retryAfter?: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
    this.retryAfter = retryAfter;
  }
}

interface ValidationErrorItem {
  loc?: (string | number)[];
  msg?: string;
}

export function getApiErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  if (!error) return fallback;
  if (typeof error === "string") return error;
  if (error instanceof ApiError) return error.message;

  if (typeof error === "object" && "detail" in error) {
    const detail = (error as { detail?: unknown }).detail;
    if (typeof detail === "string" && detail.trim()) {
      return detail;
    }
    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => {
          if (typeof item === "string") return item;
          if (item && typeof item === "object") {
            const errItem = item as ValidationErrorItem;
            const field = errItem.loc?.slice(1).join(".");
            return field && errItem.msg ? `${field}: ${errItem.msg}` : errItem.msg;
          }
          return null;
        })
        .filter((msg): msg is string => Boolean(msg));
      if (messages.length > 0) {
        return messages.join("; ");
      }
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function toApiError(error: unknown, response?: Response, fallback?: string): ApiError {
  const status = response?.status ?? 500;
  const retryAfterHeader = response?.headers.get("Retry-After");
  const retryAfter = retryAfterHeader ? Number.parseInt(retryAfterHeader, 10) : undefined;
  const message =
    status === 429 && retryAfter
      ? `Too many requests. Please wait ${retryAfter} seconds and try again.`
      : getApiErrorMessage(error, fallback);

  return new ApiError(message, status, error, Number.isNaN(retryAfter) ? undefined : retryAfter);
}

/**
 * Public API client for storefront endpoints (no Authorization header).
 */
export const publicApi = createClient<paths>({
  baseUrl: API_BASE_URL,
});

// Single-flight refresh promise to prevent concurrent 401 refresh storms
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  refreshPromise = (async () => {
    try {
      const { data, response } = await publicApi.POST("/api/v1/auth/refresh", {
        body: { refresh_token: refreshToken },
      });

      if (!response.ok || !data?.access_token) {
        clearAuthTokens();
        notifyAuthFailure();
        return null;
      }

      setAuthTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      clearAuthTokens();
      notifyAuthFailure();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

const RETRIED_HEADER = "X-Cyns-Auth-Retried";

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const token = getAccessToken();
    if (token && !request.headers.has("Authorization")) {
      request.headers.set("Authorization", `Bearer ${token}`);
    }
    return request;
  },

  async onResponse({ request, response }) {
    if (response.status !== 401) {
      return response;
    }

    const url = new URL(request.url);
    const isAuthEndpoint =
      url.pathname.endsWith("/auth/login") ||
      url.pathname.endsWith("/auth/refresh") ||
      url.pathname.endsWith("/auth/token");

    if (isAuthEndpoint || request.headers.get(RETRIED_HEADER) === "1") {
      return response;
    }

    const newAccessToken = await refreshAccessToken();
    if (!newAccessToken) {
      return response;
    }

    const retryHeaders = new Headers(request.headers);
    retryHeaders.set("Authorization", `Bearer ${newAccessToken}`);
    retryHeaders.set(RETRIED_HEADER, "1");

    const retryRequest = new Request(request, { headers: retryHeaders });
    return fetch(retryRequest);
  },
};

/**
 * Authenticated API client for admin endpoints (injects Bearer JWT and refreshes on 401).
 */
export const adminApi = createClient<paths>({
  baseUrl: API_BASE_URL,
});

adminApi.use(authMiddleware);

export type ApiSchemas = components["schemas"];
export type { paths as ApiPaths };
