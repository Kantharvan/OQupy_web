import { studioReturnPath } from "@/lib/booking/return-path";

import { apiEndpoint } from "./endpoint";

const BASE_URL = process.env.NEXT_PUBLIC_WORKERS_READ_ONLY === "true" ? "/api/v1" : apiEndpoint();
class RateLimitError extends Error {
  constructor(response: Response) {
    const seconds = Number(response.headers.get("Retry-After"));
    super(Number.isSafeInteger(seconds) && seconds > 0 && seconds <= 3600
      ? `Too many attempts. Try again in ${seconds} seconds.`
      : "Too many attempts. Please try again later.");
  }
}

const REFRESH_KEY = "oqupy_refresh";

type TokenStore = {
  accessToken: string | null;
  refreshToken: string | null;
};

const tokens: TokenStore = { accessToken: null, refreshToken: null };

export function setTokens(access: string, refresh: string) {
  tokens.accessToken = access;
  tokens.refreshToken = refresh;
  if (typeof window !== "undefined") localStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens() {
  tokens.accessToken = null;
  tokens.refreshToken = null;
  if (typeof window !== "undefined") localStorage.removeItem(REFRESH_KEY);
}

export function getAccessToken() {
  return tokens.accessToken;
}

export function getRefreshToken() {
  return tokens.refreshToken;
}

export function loadPersistedRefreshToken() {
  if (typeof window === "undefined") return;
  const stored = localStorage.getItem(REFRESH_KEY);
  if (stored) tokens.refreshToken = stored;
}

async function refreshTokens(): Promise<boolean> {
  if (!tokens.refreshToken) return false;
  try {
    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: tokens.refreshToken }),
    });
    if (res.status === 429) throw new RateLimitError(res);
    if (!res.ok) return false;
    const data = await res.json();
    // /auth/refresh only rotates the access token — the refresh token is long-lived and reused.
    setTokens(data.accessToken, tokens.refreshToken);
    return true;
  } catch (error) {
    if (error instanceof RateLimitError) throw error;
    return false;
  }
}

type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown };

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
  retry = true,
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (tokens.accessToken) {
    headers["Authorization"] = `Bearer ${tokens.accessToken}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (
    res.status === 401 &&
    !["/auth/verify-otp", "/auth/send-otp", "/auth/google"].includes(path)
  ) {
    const refreshed = retry && (await refreshTokens());
    if (refreshed) return apiRequest<T>(path, options, false);
    clearTokens();
    if (typeof window !== "undefined") {
      const next = studioReturnPath(
        window.location.pathname + window.location.search,
      );
      // Reset in-memory auth state with a full navigation from this non-React API module.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/login${next ? `?next=${encodeURIComponent(next)}` : ""}`;
    }
    throw new Error("Session expired");
  }

  if (res.status === 429) throw new RateLimitError(res);
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: "Request failed" }));
    throw new Error(error.message ?? "Request failed");
  }

  const body = await res.text();
  return body.trim() ? (JSON.parse(body) as T) : (undefined as T);
}
