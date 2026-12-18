import { useEffect, useRef, useState } from "react";

export type Workshop = {
  draft?: boolean;
  awaitingApproval?: boolean;
  id: string;
  title: string;
  description: string;
  category: string;
  level: string;
  venue: string;
  startsAt: string;
  minutes: number;
  fee: number;
  capacity: number;
  going: number;
  host: string;
  joined: boolean;
  hosting: boolean;
  open: boolean;
  cancelled: boolean;
  poster?: string;
};
export type Slot = {
  id: string;
  studioName: string;
  dateTime: string;
  durationHours: number;
};
export type Seat = {
  joinedAt: string;
  student: { name: string; email: string | null };
};
export type Transport = <T>(
  path: string,
  options?: { method?: "POST" | "PATCH"; body?: unknown; signal?: AbortSignal },
) => Promise<T>;
export const blank = {
  title: "",
  category: "",
  level: "Open level",
  description: "",
  fee: "0",
  capacity: "",
  venue: "",
  date: "",
  time: "",
  minutes: "90",
  bookingId: "",
  poster: "",
};
export type Draft = typeof blank;
export const labels = {
  title: "Workshop title",
  category: "Category",
  level: "Skill level",
  description: "About this workshop",
  fee: "Fee per person (₹, 0 for free)",
  capacity: "Seats (1–500)",
  venue: "Venue name and full address",
  date: "Date (YYYY-MM-DD)",
  time: "Start in IST (HH:mm)",
  minutes: "Duration in minutes",
};
export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }) + " IST";
export function status(w: Workshop) {
  if (w.draft && !w.cancelled && Date.parse(w.startsAt) > Date.now())
    return w.awaitingApproval ? "Awaiting studio approval" : "Ready to publish";

  return w.cancelled
    ? "Cancelled"
    : Date.parse(w.startsAt) <= Date.now()
      ? "Past"
      : w.joined
        ? "Registered"
        : !w.open
          ? "Registration closed"
          : w.going >= w.capacity
            ? "Full"
            : w.capacity - w.going + " spots left";
}
export const price = (fee: number) =>
  fee ? "₹" + fee + " per person" : "Free";
export function payload(d: Draft, newStudio = false) {
  const {
    title,
    category,
    level,
    description,
    bookingId,
    venue,
    date,
    time,
    poster,
  } = d;
  const fee = Number(d.fee),
    capacity = Number(d.capacity),
    minutes = Number(d.minutes);
  if (
    [
      title,
      category,
      level,
      description,
      ...(bookingId || newStudio ? [] : [venue]),
    ].some((v) => v.trim().length < 2)
  )
    throw Error("Complete the workshop and venue details.");
  if (
    !/^\d+$/.test(d.fee) ||
    fee > 100000 ||
    !Number.isInteger(capacity) ||
    capacity < 1 ||
    capacity > 500
  )
    throw Error("Enter a whole rupee fee up to ₹100,000 and 1–500 seats.");
  const base = {
    title,
    category,
    level,
    description,
    fee,
    capacity,
    poster: poster || undefined,
  };
  if (newStudio) return base;
  if (bookingId) return { ...base, bookingId };
  const start = new Date(date + "T" + time + ":00+05:30");
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    !(start.getTime() > Date.now()) ||
    new Date(start.getTime() + 19800000).toISOString().slice(0, 10) !== date ||
    !Number.isInteger(minutes) ||
    minutes < 15 ||
    minutes > 1440
  )
    throw Error(
      "Choose a valid future date and time in IST and a duration of 15–1440 minutes.",
    );
  return { ...base, venue, startsAt: start.toISOString(), minutes };
}
export const actions = {
  publish: "Publish workshop",
  join: "Register",
  leave: "Withdraw",
  close: "Close registration",
  open: "Open registration",
  cancel: "Cancel workshop",
};
export type ActionName = keyof typeof actions;
export function options(w: Workshop, enabled: boolean): ActionName[] {
  if (w.cancelled || Date.parse(w.startsAt) <= Date.now()) return [];
  if (w.draft)
    return w.hosting && enabled && !w.awaitingApproval ? ["publish"] : [];
  if (w.hosting)
    return [
      ...(w.open ? ["close" as const] : enabled ? ["open" as const] : []),
      "cancel",
    ];
  if (w.joined) return ["leave"];
  return enabled && w.open && w.going < w.capacity ? ["join"] : [];
}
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
export function useWorkshop(request: Transport, id: string) {
  const [revision, refresh] = useState(0);
  const [review, setReview] = useState<ActionName>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const lock = useRef(false);
  const path = "/workshops/" + id;
  const { data: w, failed } = useRead<Workshop>(request, path, revision);
  const roster = useRead<Seat[]>(
    request,
    w?.hosting ? path + "/roster" : "",
    revision,
  );
  function reload() {
    setReview(undefined);
    refresh((n) => n + 1);
  }
  async function confirm() {
    if (!review || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await request(path, { method: "PATCH", body: { action: review } });
      say(
        {
          join: "Registration confirmed. No payment collected.",
          publish: "Workshop published. Registration is open.",
          leave: "Registration withdrawn.",
          cancel: "Workshop cancelled.",
          close: "Registration closed.",
          open: "Registration opened.",
        }[review],
      );
    } catch {
      say(
        "Could not confirm the change. Check the refreshed status before trying again.",
      );
    } finally {
      reload();
      lock.current = false;
      setBusy(false);
    }
  }
  return {
    w,
    failed,
    roster,
    review,
    setReview,
    busy,
    message,
    confirm,
    reload,
  };
}

export type WorkshopRequest = {
  title: string;
  description: string;
  category: string;
  level: string;
  capacity: number;
  fee: number;
  poster?: string;
};
export function useStudioSearch<T>(request: Transport, enabled: boolean) {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const [revision, retry] = useState(0);
  const { data, failed } = useRead<{ data: T[]; total: number }>(
    request,
    enabled
      ? "/studios?page=" +
          page +
          "&limit=10&search=" +
          encodeURIComponent(term.trim())
      : "",
    revision,
  );
  return {
    term,
    search: (value: string) => {
      setTerm(value);
      setPage(1);
    },
    rows: data?.data,
    failed,
    retry: () => retry((n) => n + 1),
    previous: page > 1 ? () => setPage(page - 1) : undefined,
    next: data && page * 10 < data.total ? () => setPage(page + 1) : undefined,
  };
}
