"use client";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { STUDIO_TIME_ZONE } from "@/lib/booking/availability";
import { apiRequest } from "@/lib/api/client";
import { useRead } from "@/lib/api/use-read";

export type Session = {
  id: string;
  eventName: string;
  eventDescription?: string | null;
  dateTime: string;
  durationHours: number;
  creator: { name: string };
  studio: { name: string; location: string; cover?: string | null };
};

const date = new Intl.DateTimeFormat("en-IN", {
  timeZone: STUDIO_TIME_ZONE,
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function SessionArt({ session }: { session: Session }) {
  const [failed, setFailed] = useState(false);
  const cover = session.studio.cover;
  if (cover && /^https?:\/\//i.test(cover) && !failed)
    return (
      <span className="session-art">
        <Image
          unoptimized
          fill
          src={cover}
          alt=""
          onError={() => setFailed(true)}
          className="object-cover"
        />
      </span>
    );
  const parts = date.formatToParts(new Date(session.dateTime));
  return (
    <span aria-hidden="true" className="session-calendar">
      {parts.find((p) => p.type === "month")?.value}
      <b>{parts.find((p) => p.type === "day")?.value}</b>
    </span>
  );
}

export function SessionList({
  search,
  expanded,
  page,
}: {
  search: string;
  expanded: boolean;
  page: number;
}) {
  const [retry, setRetry] = useState(0);
  const weekend = !expanded && !search;
  const limit = expanded ? 12 : 2;
  const params = new URLSearchParams({
    search,
    period: weekend ? "weekend" : "all",
    limit: String(limit),
    page: String(page),
  });
  const { data, failed } = useRead<{ data: Session[]; total: number }>(
    apiRequest,
    "/community/sessions?" + params,
    retry,
  );
  const href = (n: number) =>
    "/studios?" +
    new URLSearchParams({ view: "sessions", search, page: String(n) });
  return (
    <section className="session-list">
      <div className="section-heading">
        <h2>{weekend ? "This weekend" : "Upcoming sessions"}</h2>
        <Link
          href={expanded ? "/studios" : href(1)}
          aria-label={expanded ? "Back to Discover" : "See all sessions"}
        >
          {expanded ? "Discover" : "See all"}
        </Link>
      </div>
      {failed ? (
        <p role="alert">
          Sessions couldn’t load.{" "}
          <button
            className="text-brand-soft underline"
            onClick={() => setRetry((n) => n + 1)}
          >
            Retry
          </button>
        </p>
      ) : !data ? (
        <p role="status">Finding sessions…</p>
      ) : !data.data.length ? (
        <p>{weekend ? "No sessions this weekend." : "No matching sessions."}</p>
      ) : (
        data.data.map((item) => (
          <Link
            className="session-row"
            key={item.id}
            href={"/sessions/" + encodeURIComponent(item.id)}
          >
            <SessionArt session={item} />
            <span>
              <strong>{item.eventName}</strong>
              <small>
                {date.format(new Date(item.dateTime))} IST ·{" "}
                {item.studio.location}
              </small>
            </span>
            <span aria-hidden="true">›</span>
          </Link>
        ))
      )}
      {expanded && data && (
        <div className="mt-5 flex justify-between">
          {page > 1 && (
            <Link className="button-secondary" href={href(page - 1)}>
              Previous sessions
            </Link>
          )}
          {page * limit < data.total && (
            <Link className="button-secondary" href={href(page + 1)}>
              Next sessions
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
