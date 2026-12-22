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
  // Never expose stale pass, contact or action data during revalidation.
  const samePath = !!path && result?.path === path;
  if (samePath && result.revision === revision) return { ...result, previous: undefined };
  return { data: undefined, failed: false, previous: samePath ? result.data : undefined };
}
