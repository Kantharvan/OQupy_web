"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./AuthContext";
import { apiRequest } from "@/lib/api/client";
const Context = createContext({ community: false, refresh: () => {} });
export function FeatureProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const identity = isLoading ? "loading" : (user?.id ?? "guest");
  const [snapshot, setSnapshot] = useState<{
    identity: string;
    enabled: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
  const refresh = useCallback(() => setAttempt((value) => value + 1), []);
  useEffect(() => {
    if (isLoading) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      if (!controller.signal.aborted) {
        setSnapshot({ identity, enabled: false });
        controller.abort();
      }
    }, 8_000);
    apiRequest<{ community: { enabled: boolean; revision: number } }>(
      "/features",
      { signal: controller.signal },
    )
      .then((result) => {
        if (!controller.signal.aborted)
          setSnapshot({
            identity,
            enabled:
              result?.community?.enabled === true &&
              Number.isSafeInteger(result.community.revision) &&
              result.community.revision >= 0,
          });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setSnapshot({ identity, enabled: false });
      })
      .finally(() => clearTimeout(timeout));
    const visible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = window.setInterval(visible, 30_000);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearInterval(timer);
      window.removeEventListener("focus", visible);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [identity, isLoading, attempt, refresh]);
  return (
    <Context.Provider
      value={{
        community: snapshot?.identity === identity && snapshot.enabled,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useFeatures = () => useContext(Context);
