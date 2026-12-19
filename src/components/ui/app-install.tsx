"use client";
import {
  createContext,
  useContext,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const InstallContext = createContext<(() => void) | null>(null);

export function AppInstall({ children }: { children: ReactNode }) {
  const [installed, setInstalled] = useState(false);
  const [offline, setOffline] = useState(false);
  const prompt = useRef<InstallEvent | null>(null);
  const instructions = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { updateViaCache: "none" })
        .catch(() => console.warn("OpenBee offline support unavailable"));
    }
    const standalone = matchMedia("(display-mode: standalone)");
    const checkMode = () =>
      setInstalled(
        standalone.matches ||
          (navigator as Navigator & { standalone?: boolean }).standalone ===
            true,
      );
    const connectivity = () => setOffline(!navigator.onLine);
    const capture = (event: Event) => {
      event.preventDefault();
      prompt.current = event as InstallEvent;
    };
    const finish = () => {
      prompt.current = null;
      setInstalled(true);
    };
    checkMode();
    connectivity();
    standalone.addEventListener("change", checkMode);
    window.addEventListener("online", connectivity);
    window.addEventListener("offline", connectivity);
    window.addEventListener("beforeinstallprompt", capture);
    window.addEventListener("appinstalled", finish);
    return () => {
      standalone.removeEventListener("change", checkMode);
      window.removeEventListener("online", connectivity);
      window.removeEventListener("offline", connectivity);
      window.removeEventListener("beforeinstallprompt", capture);
      window.removeEventListener("appinstalled", finish);
    };
  }, []);

  async function install() {
    const event = prompt.current;
    prompt.current = null;
    if (event) {
      try {
        await event.prompt();
        return;
      } catch {
        // The browser can withdraw install eligibility between visits.
      }
    }
    instructions.current?.showModal();
  }

  return (
    <>
      {offline && (
        <p role="status" className="offline-banner">
          Offline · Reconnect to check availability and send requests.
        </p>
      )}
      <InstallContext.Provider value={installed ? null : install}>
        {children}
      </InstallContext.Provider>
      <dialog
        ref={instructions}
        aria-labelledby="install-title"
        className="install-help"
      >
        <h2 id="install-title">Add OpenBee to your home screen</h2>
        <p>
          <strong>iPhone or iPad</strong> · Open in Safari, tap Share, then Add
          to Home Screen.
        </p>
        <p>
          <strong>Android or desktop</strong> · Look for Install app or Add to
          Home screen in your browser menu. If unavailable, bookmark this page.
        </p>
        <form method="dialog">
          <button className="button-primary w-full">Got it</button>
        </form>
      </dialog>
    </>
  );
}

export function InstallButton() {
  const install = useContext(InstallContext);
  return install ? (
    <button
      className="install-trigger"
      aria-label="Install OpenBee"
      title="Install OpenBee"
      onClick={install}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />
      </svg>
    </button>
  ) : null;
}
