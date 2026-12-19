import { useEffect, useState } from "react";

export type Transport = <T>(
  path: string,
  options?: { method?: "POST" | "PATCH"; body?: unknown; signal?: AbortSignal },
) => Promise<T>;

export function useRead<T>(request: Transport, path: string, revision = 0) {
  const [result, set] = useState<{
    path: string;
    revision: number;
    data?: T;
    failed?: boolean;
  }>();
  useEffect(() => {
    if (!path) return;
    const c = new AbortController();
    request<T>(path, { signal: c.signal })
      .then((data) => {
        if (!c.signal.aborted) set({ path, revision, data });
      })
      .catch(() => {
        if (!c.signal.aborted) set({ path, revision, failed: true });
      });
    return () => c.abort();
  }, [request, path, revision]);
  return result?.path === path && result.revision === revision
    ? result
    : { data: undefined, failed: false };
}
