"use client";

import { useRef, useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useFeatures } from "@/context/FeatureContext";
import { AuthShell } from "@/components/auth/auth-shell";
import { t } from "@/styles/tokens";
import { studioReturnPath } from "@/lib/booking/return-path";
import { sendOTP, verifyOTP } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";

const RESEND_SECONDS = 30;
const IS_DEV = process.env.NODE_ENV === "development";

function VerifyOTPContent({ phone }: { phone: string }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { setUser } = useAuth();
  const next = studioReturnPath(searchParams.get("next"));
  const [isResending, setIsResending] = useState(false);
  const masked = phone.length >= 4 ? `+91 ••••••${phone.slice(-4)}` : "+91";

  const [digits, setDigits] = useState(() =>
    sessionStorage.getItem("openbee.otpLength") === "4" ? 4 : 6,
  );
  const [otp, setOtp] = useState<string[]>(Array(digits).fill(""));
  const [countdown, setCountdown] = useState(RESEND_SECONDS);
  const [resendCycle, setResendCycle] = useState(0);
  const canResend = countdown === 0;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const deadline = Date.now() + RESEND_SECONDS * 1000;
    const timer = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCycle]);

  // Dev only: auto-fetch OTP from Redis via local API route
  useEffect(() => {
    if (!IS_DEV || !phone) return;
    const fetchDevOtp = async () => {
      try {
        const res = await fetch(
          `/api/dev/otp?phone=${encodeURIComponent(phone)}`,
        );
        const data = await res.json();
        if (data.otp) setDevOtp(data.otp);
      } catch {
        // silently ignore in dev
      }
    };
    // Poll briefly after page loads to catch the OTP
    fetchDevOtp();
    const interval = setInterval(fetchDevOtp, 3000);
    return () => clearInterval(interval);
  }, [phone]);

  const handleChange = useCallback((index: number, value: string) => {
    if (value.length === digits && /^\d+$/.test(value)) {
      setOtp(value.split(""));
      inputRefs.current[digits - 1]?.focus();
      return;
    }
    const digit = value.replace(/\D/g, "").slice(-1);
    setOtp((prev) => {
      const next = [...prev];
      next[index] = digit;
      return next;
    });
    if (digit && index < digits - 1) inputRefs.current[index + 1]?.focus();
  }, [digits]);

  const handleKeyDown = useCallback(
    (index: number, e: React.KeyboardEvent) => {
      if (e.key === "Backspace" && !otp[index] && index > 0)
        inputRefs.current[index - 1]?.focus();
    },
    [otp],
  );

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted || pasted.length > digits) return;
    setOtp(Array.from({length: digits}, (_, index) => pasted[index] ?? ""));
    inputRefs.current[Math.min(pasted.length, digits - 1)]?.focus();
  }, [digits]);

  async function handleResend() {
    if (!canResend || isResending || isSubmitting) return;
    setIsResending(true);
    setError(null);
    try {
      const length = await sendOTP(phone);
      setDigits(length);
      setOtp(Array(length).fill(""));
      setCountdown(RESEND_SECONDS);
      setResendCycle((cycle) => cycle + 1);
      setDevOtp(null);
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not resend the code. Try again.",
      );
    } finally {
      setIsResending(false);
    }
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    const code = otp.join("");
    if (code.length < digits || isSubmitting || isResending) return;

    setIsSubmitting(true);
    setError(null);

    try {
      const { user, isNewUser } = await verifyOTP(phone, code);
      sessionStorage.removeItem("openbee.pendingPhone");
      setUser(user);

      if (isNewUser || !user.role) {
        router.push(
          `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}`,
        );
      } else if (next && (user.role !== "studio_owner" || next.startsWith("/workshops/"))) {
        router.push(next);
      } else if (user.role === "student") {
        router.push("/studios");
      } else if (user.role === "admin") {
        router.push("/dashboard/admin");
      } else {
        router.push("/dashboard");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Invalid OTP. Please try again.",
      );
      setIsSubmitting(false);
    }
  }

  const filled = otp.join("").length === digits;

  return (
    <AuthShell
      title="Verify OTP"
      description={`Enter the code sent to ${masked}.`}
    >
      {/* Dev OTP toast */}
      {IS_DEV && devOtp && (
        <div className="fixed top-4 right-4 z-50 bg-yellow-400 text-black text-sm font-mono font-bold px-4 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide opacity-70">
            DEV
          </span>
          <span>OTP: {devOtp}</span>
          <button
            onClick={() => {
              const devDigits = devOtp.split("");
              setOtp((prev) => {
                const next = [...prev];
                devDigits.forEach((d, i) => {
                  next[i] = d;
                });
                return next;
              });
              inputRefs.current[digits - 1]?.focus();
            }}
            className="ml-1 underline text-xs opacity-80 hover:opacity-100"
          >
            autofill
          </button>
          <button
            onClick={() => setDevOtp(null)}
            className="ml-1 opacity-60 hover:opacity-100"
          >
            ✕
          </button>
        </div>
      )}

      <form onSubmit={handleVerify} className="flex flex-col gap-5">
        <div className="flex gap-2 justify-between" onPaste={handlePaste}>
          {otp.map((digit, i) => (
            <input
              key={i}
              ref={(el) => {
                inputRefs.current[i] = el;
              }}
              aria-label={`Code digit ${i + 1}`}
              type="text"
              inputMode="numeric"
              autoComplete={i === 0 ? "one-time-code" : "off"}
              maxLength={i === 0 ? digits : 1}
              disabled={isSubmitting || isResending}
              value={digit}
              onChange={(e) => handleChange(i, e.target.value)}
              onKeyDown={(e) => handleKeyDown(i, e)}
              className={`min-w-0 w-full h-13 ${t.input} border ${t.borderInput} rounded-xl text-text-primary text-xl font-bold text-center outline-none focus:border-brand transition-colors`}
            />
          ))}
        </div>

        {error && <p role="alert" className="text-red-400 text-sm text-center">{error}</p>}

        <p className={`${t.textMuted} text-sm text-center`}>
          Use the latest {digits}-digit SMS code within 10 minutes.
        </p>

        <button
          type="submit"
          disabled={!filled || isSubmitting || isResending}
          className={`w-full h-13 ${t.btnPrimary}`}
        >
          {isSubmitting ? "Verifying…" : "Verify OTP"}
        </button>
      </form>

      <div className="mt-5 text-center">
        <p className={`${t.textSecondary} text-sm`}>
          Didn&apos;t receive the code?
        </p>
        <button
          onClick={handleResend}
          disabled={!canResend || isResending || isSubmitting}
          className={`mt-1 text-sm font-medium transition-colors ${
            canResend
              ? `${t.brandText} hover:text-brand-soft`
              : `${t.textMuted} cursor-not-allowed`
          }`}
        >
          {isResending
            ? "Sending…"
            : canResend
              ? "Resend OTP"
              : `Resend OTP (${countdown}s)`}
        </button>
      </div>

      <Link
        onClick={() => sessionStorage.removeItem("openbee.pendingPhone")}
        href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}
        className={`mt-6 flex items-center gap-1 ${t.link} text-sm font-medium`}
      >
        ← Back to Login
      </Link>
    </AuthShell>
  );
}

function VerificationGate() {
  const { otpLogin, resolved } = useFeatures();
  const params = useSearchParams();
  const [phone] = useState(() => {
    if (typeof window === "undefined") return "";
    const value = sessionStorage.getItem("openbee.pendingPhone") ?? "";
    return /^[6-9]\d{9}$/.test(value) ? value : "";
  });
  const next = studioReturnPath(params.get("next"));
  const router = useRouter();
  useEffect(() => {
    if (resolved && (!otpLogin || !phone)) {
      sessionStorage.removeItem("openbee.pendingPhone");
      router.replace(next ? "/login?next=" + encodeURIComponent(next) : "/login");
    }
  }, [next, otpLogin, resolved, router, phone]);
  return otpLogin && phone ? <VerifyOTPContent phone={phone} /> : <p role="status">Checking sign-in options…</p>;
}

export default function VerifyOTPPage() {
  return (
    <Suspense>
      <VerificationGate />
    </Suspense>
  );
}
