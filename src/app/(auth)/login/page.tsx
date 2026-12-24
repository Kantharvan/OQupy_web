"use client";

import { InfoLinks } from "@/components/ui/info-links";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { studioReturnPath } from "@/lib/booking/return-path";
import { GoogleLogin } from "@react-oauth/google";
import { useFeatures } from "@/context/FeatureContext";
import { AuthShell } from "@/components/auth/auth-shell";
import { t } from "@/styles/tokens";
import { sendOTP, googleAuth } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";

function LoginContent() {
  const next = studioReturnPath(useSearchParams().get("next"));
  const [phone, setPhone] = useState("");
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const router = useRouter();
  const { setUser } = useAuth();
  const { otpLogin, resolved } = useFeatures();
  const isReady = otpLogin && /^[6-9]\d{9}$/.test(phone);
  // Google Sign-In is origin-restricted; Vercel preview URLs aren't whitelisted in Google Cloud Console.
  const showGoogle =
    !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
    process.env.NEXT_PUBLIC_VERCEL_ENV !== "preview";

  async function handleSendOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!isReady || isSending) return;
    setIsSending(true);
    setOtpError(null);
    try {
      await sendOTP(phone);
      sessionStorage.setItem("openbee.pendingPhone", phone);
      router.push(
        `/verify-otp${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      );
    } catch (err) {
      setOtpError(
        err instanceof Error
          ? err.message
          : "Failed to send OTP. Please try again.",
      );
      setIsSending(false);
    }
  }

  async function handleGoogleSuccess(credentialResponse: {
    credential?: string;
  }) {
    if (!credentialResponse.credential) {
      setGoogleError("Google sign-in failed. Please try again.");
      return;
    }
    setGoogleError(null);
    try {
      const { user, isNewUser } = await googleAuth(
        credentialResponse.credential,
      );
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
      setGoogleError(
        err instanceof Error ? err.message : "Google sign-in failed.",
      );
    }
  }

  if (process.env.NEXT_PUBLIC_WORKERS_READ_ONLY === "true") {
    return (
      <AuthShell title="Read-only preview" description="Explore the development catalog. Sign-in and registration are disabled here.">
        <Link href="/studios">Back to discovery</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={next?.startsWith("/workshops/") ? "Join the workshop" : "A space is waiting for you"}
      description={
        next?.startsWith("/workshops/") ? "Sign in to return to your workshop and review registration." : next?.startsWith("/studios/")
          ? "Sign in to continue your booking. Your selected time will be checked again."
          : "Sign in to book spaces and manage your sessions."
      }
    >
      {otpLogin && (
      <form onSubmit={handleSendOTP} className="flex flex-col gap-4">
        <div
          className={`flex items-center gap-2 ${t.input} border ${t.borderInput} rounded-xl px-4 h-12 focus-within:border-brand transition-colors`}
        >
          <span className={`${t.textSecondary} text-sm font-medium shrink-0`}>
            +91
          </span>
          <div className="w-px h-5 bg-border-input" />
          <input
            aria-label="Phone number"
            autoComplete="tel-national"
            inputMode="numeric"
            disabled={isSending}
            type="tel"
            placeholder="Enter your phone number"
            value={phone}
            onChange={(e) =>
              setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            className={`min-w-0 flex-1 bg-transparent ${t.textPrimary} placeholder:text-text-muted text-sm outline-none`}
          />
        </div>
        <p className={`${t.textSecondary} text-sm`}>
          {phone.length === 10 && !isReady ? "Enter a valid Indian mobile number." : "We’ll text you a sign-in code. Already use Google? Continue with Google to keep your account."}
        </p>
        {otpError && (
          <p className="text-red-400 text-sm text-center">{otpError}</p>
        )}
        <button
          type="submit"
          disabled={!isReady || isSending}
          className={`w-full h-12 ${t.btnPrimary}`}
        >
          {isSending ? "Sending…" : "Send OTP"}
        </button>
      </form>
      )}
      {!showGoogle && resolved && !otpLogin && (
        <p role="status">Sign-in is unavailable here. Please try again on the main OpenBee site.</p>
      )}

      {/* Divider + Google — hidden on Vercel preview (unregistered origin) */}
      {showGoogle && (
        <>
          {otpLogin && <div className="flex items-center gap-3 my-5">
            <div className={t.dividerLine} />
            <span className={`${t.textMuted} text-xs`}>OR</span>
            <div className={t.dividerLine} />
          </div>}
          {googleError && (
            <p className="text-red-400 text-sm text-center mb-3">
              {googleError}
            </p>
          )}
          <div className="google-signin">
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() =>
                setGoogleError("Google sign-in was cancelled or failed.")
              }
              // The GIS API supports outline_dark; this wrapper’s theme union predates it.
              theme={"outline_dark" as "filled_black"}
              shape="pill"
              size="large"
              text="continue_with"
              width="280"
            />
          </div>
        </>
      )}
      <Link href={next && !next.startsWith("/dashboard") ? next : "/studios"} className="back-link mt-6">
        ← {next?.startsWith("/studios/") ? "Back to your studio" : next ? "Go back" : "Explore studios first"}
      </Link>
      <InfoLinks />
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
