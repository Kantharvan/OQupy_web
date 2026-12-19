"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useRef, useState } from "react";
import { SiteHeader } from "@/components/ui/site-header";
import type { Session } from "@/components/studios/session-list";
import { useAuth } from "@/context/AuthContext";
import { useFeatures } from "@/context/FeatureContext";
import { apiRequest } from "@/lib/api/client";
import { enroll } from "@/lib/api/enrollments";
import { durationLabel, formatSessionDate } from "@/lib/booking/availability";
import { useRead } from "@/lib/api/use-read";

export default function SessionPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const { community } = useFeatures();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl p-5 space-y-5 break-words">
        <Link href="/studios?view=sessions" className="text-brand-soft">
          ← Sessions
        </Link>
        {community ? (
          <SessionDetail
            key={id + ":" + user?.id}
            id={encodeURIComponent(id)}
          />
        ) : (
          <p>Session details are unavailable.</p>
        )}
      </main>
    </>
  );
}

function SessionDetail({ id }: { id: string }) {
  const { user } = useAuth();
  const { refresh } = useFeatures();
  const [retry, setRetry] = useState(0);
  const [state, setState] = useState<"ready" | "pending" | "joined" | "failed">(
    "ready",
  );
  const lock = useRef(false);
  const { data, failed } = useRead<Session>(
    apiRequest,
    "/community/sessions/" + id,
    retry,
  );
  const mine = useRead<{ enrolled: boolean }>(
    apiRequest,
    user?.role ? "/enrollments/booking/" + id + "/mine" : "",
    retry,
  );
  async function confirm() {
    if (lock.current || !user?.role || mine.data?.enrolled !== false) return;
    lock.current = true;
    setState("pending");
    try {
      await enroll(id);
      setState("joined");
    } catch {
      refresh();
      setState("failed");
      setRetry((n) => n + 1);
      lock.current = false;
    }
  }
  if (failed || mine.failed)
    return (
      <p role="alert">
        We couldn’t check this session.{" "}
        <button
          className="text-brand-soft underline"
          onClick={() => setRetry((n) => n + 1)}
        >
          Retry
        </button>
      </p>
    );
  if (!data || (user?.role && !mine.data))
    return <p role="status">Checking session…</p>;
  return (
    <article className="surface-card p-6 space-y-5">
      <p className="eyebrow">Hosted by {data.creator.name}</p>
      <h1 className="detail-title">{data.eventName}</h1>
      <p>
        {formatSessionDate(data.dateTime)} IST ·{" "}
        {durationLabel(data.durationHours)}
      </p>
      <Link
        className="text-brand-soft underline"
        href={"/studios/" + encodeURIComponent(data.studio.name)}
      >
        {data.studio.name} · {data.studio.location}
      </Link>
      <p>{data.eventDescription}</p>
      {!user?.role ? (
        <Link
          className="button-primary w-full"
          href={
            (user ? "/onboarding" : "/login") +
            "?next=" +
            encodeURIComponent("/sessions/" + id)
          }
        >
          Sign in to join
        </Link>
      ) : state === "joined" || mine.data?.enrolled ? (
        <Link className="button-secondary w-full" href="/dashboard/classes">
          Joined · View my classes
        </Link>
      ) : (
        <>
          {state === "failed" && (
            <p role="alert">Couldn’t confirm your place. Please try again.</p>
          )}
          <button
            className="button-primary w-full"
            disabled={state === "pending" || mine.data?.enrolled !== false}
            onClick={confirm}
          >
            {state === "pending" ? "Joining…" : "Confirm and join"}
          </button>
        </>
      )}
    </article>
  );
}
