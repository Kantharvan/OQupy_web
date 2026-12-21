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
const Context = createContext({
  otpLogin: false,
  resolved: false,
  community: false,
  payments: false,
  hosting: false,
  paidHosting: false,
  personalWorkshops: false,
  workshops: false,
  refresh: () => {},
});
export function FeatureProvider({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const identity = isLoading ? "loading" : (user?.id ?? "guest");
  const [snapshot, setSnapshot] = useState<{
    identity: string;
    otpLogin?: boolean;
    payments?: boolean;
    hosting?: boolean;
    paidHosting?: boolean;
    personalWorkshops?: boolean;
    workshops?: boolean;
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
    apiRequest<{
      otpLogin?: { enabled: boolean; revision: number };
      workshops?: {
        enabled: boolean;
        personal?: boolean;
        payments?: boolean;
        hosting?: boolean;
    paidHosting?: boolean;
        revision: number;
      };
      community: {
        enabled: boolean;
        personal?: boolean;
        payments?: boolean;
        hosting?: boolean;
    paidHosting?: boolean;
        revision: number;
      };
    }>("/features", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted)
          setSnapshot({
            identity,
            otpLogin: result?.otpLogin?.enabled === true &&
              Number.isSafeInteger(result.otpLogin.revision) && result.otpLogin.revision >= 0,
            payments: result?.workshops?.payments === true,
            hosting: result?.workshops?.hosting === true,
            paidHosting:
              result?.workshops?.paidHosting === true &&
              result?.workshops?.payments === true,
            personalWorkshops: result?.workshops?.personal === true,
            workshops:
              result?.workshops?.enabled === true &&
              Number.isSafeInteger(result.workshops.revision) &&
              result.workshops.revision >= 0,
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
        resolved: snapshot?.identity === identity,
        otpLogin: snapshot?.identity === identity && snapshot.otpLogin === true,
        hosting: snapshot?.identity === identity && snapshot.workshops === true && snapshot.hosting === true,
        payments:
          snapshot?.identity === identity &&
          snapshot.workshops === true &&
          snapshot.payments === true,
        paidHosting:
          snapshot?.identity === identity &&
          snapshot.workshops === true &&
          snapshot.paidHosting === true,
        personalWorkshops:
          snapshot?.identity === identity &&
          snapshot.personalWorkshops === true,
        workshops:
          snapshot?.identity === identity && snapshot.workshops === true,
        community: snapshot?.identity === identity && snapshot.enabled,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useFeatures = () => useContext(Context);
