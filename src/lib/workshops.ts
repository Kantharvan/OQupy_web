import { useEffect, useRef, useState } from "react";
import { useRead, type Transport } from "./api/use-read";

export type Workshop = {
  external?:boolean;
  attendance?:boolean;
  editRevision?:number;
  contactAllowed?:boolean;
  pass?: { name: string; code: string; qr: string };
  publicLink?: boolean;
  testPayment?: boolean;
  held?: number;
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
  checkedIn?: boolean;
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
  attendanceId?:string;
  checkedInAt?:string|null;
  whatsapp?:string|null;
  joinedAt: string;
  student: { name: string; email: string | null };
};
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

  if (w.cancelled) return "Cancelled";
  const start = Date.parse(w.startsAt);
  if (Date.now() >= start + w.minutes * 60000) return "Past";
  if (w.joined && w.checkedIn) return "Checked in";
  if (Date.now() >= start) return "In progress";
  if (w.joined) return "Registered";
  if (!w.open) return "Registration closed";
  if (w.going >= w.capacity) return "Full";
  const remaining = w.capacity - w.going - (w.held ?? 0);
  if (remaining <= 0) return "All remaining seats held";
  return remaining === 1 ? "1 spot left" : remaining + " spots left";
}

// Mirror the API window for guidance. The server authorizes each arrival.
export function useCheckInWindow(w: Workshop) {
  const start = Date.parse(w.startsAt);
  const opens = start - 3600000;
  const ends = start + w.minutes * 60000;
  const [now, setNow] = useState(() => Date.now());
  const next = now < opens ? opens : ends;
  useEffect(() => {
    if (!w.attendance || w.cancelled || now >= ends) return;
    // Long delays can overflow native timer limits.
    const delay = Math.min(86400000, Math.max(1, next - Date.now()));
    const timer = setTimeout(() => setNow(Date.now()), delay);
    return () => clearTimeout(timer);
  }, [ends, next, now, w.attendance, w.cancelled]);
  if (!w.attendance || w.cancelled) return { available: false };
  if (now < opens) return { available: false, note: "Check-in opens " + when(new Date(opens).toISOString()) };
  if (now >= ends) return { available: false, note: "Check-in has ended." };
  return { available: true, note: "Check-in is open. Scan a pass or find a participant by name." };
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
    ...(fee > 0 ? { testPayment: true } : {}),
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
// Summarize only a complete publishable draft. Studio requests get their time in booking.
export function previewDetails(d: Draft, mode: string, slots?: Slot[]) {
  if (mode === "new" || (mode === "existing" && !d.bookingId)) return;
  try {
    const draft = payload(d);
    const slot = slots?.find((item) => item.id === d.bookingId);
    const location = "venue" in draft ? draft.venue : slot?.studioName;
    const start = "startsAt" in draft ? draft.startsAt : slot?.dateTime;
    const duration =
      "minutes" in draft ? draft.minutes : slot && slot.durationHours * 60;
    if (!start || !location || !duration) return;
    return [
      draft.title,
      when(start) + " · " + duration + " min",
      location,
      draft.capacity +
        (draft.capacity === 1 ? " spot" : " spots") +
        " · " +
        (draft.fee ? "Test · " : "") +
        price(draft.fee),
    ];
  } catch {
    // The publish action reports validation errors when the host is ready.
    return;
  }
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
export function directions(venue: string) {
  return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(venue.trim());
}

export function options(w: Workshop, enabled: boolean): ActionName[] {
  if (w.cancelled || Date.parse(w.startsAt) <= Date.now()) return [];
  if (w.draft)
    return w.hosting && enabled && !w.awaitingApproval ? ["publish"] : [];
  if (w.hosting)
    return [
      ...(w.open ? ["close" as const] : enabled ? ["open" as const] : []),
      "cancel",
    ];
  if (w.joined) return w.checkedIn ? [] : ["leave"];
  if (w.fee > 0) return [];
  return enabled && w.open && w.going + (w.held ?? 0) < w.capacity ? ["join"] : [];
}
export function useWorkshop(request: Transport, id: string) {
  const [revision, refresh] = useState(0);
  const [review, setReview] = useState<ActionName>();
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const lock = useRef(false);
  const path = "/workshops/" + id;
  const { data: w, previous, failed } = useRead<Workshop>(request, path, revision);
  const roster = useRead<Seat[]>(
    request,
    (w ?? previous)?.hosting && !(w ?? previous)?.draft ? path + "/roster" : "",
    revision,
  );
  function reload() {
    clearContact();
    setReview(undefined);
    refresh((n) => n + 1);
  }
  const [phone,setPhone]=useState('');
  const [consent,allow]=useState(false);
  function clearContact(){setPhone('');allow(false)}
  async function confirm() {
    if (!review || lock.current) return;
    const share = review==='join' && w?.contactAllowed && consent;
    if(share && !/^[6-9]\d{9}$/.test(phone.trim())){say('Enter a 10-digit Indian WhatsApp number or turn off sharing.');return;}
    const contact=share?{whatsapp:'+91'+phone.trim(),consent:true}:undefined;
    lock.current = true;
    setBusy(true);
    try {
      await request(path, { method: "PATCH", body: { action: review, ...(contact?{contact}:{}) } });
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
    refreshingTitle: previous?.title,
    failed,
    say,roster,phone,setPhone,consent,allow,clearContact,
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

export function useHostTools(
  w: Workshop,
  rows: Seat[],
  request: Transport,
  reload: () => void,
  say: (message: string) => void,
) {
  const [query, search] = useState("");
  const [scanning, scan] = useState(false);
  const [editing, edit] = useState(false);
  const [pending, prompt] = useState<Seat>();
  const [waiting, wait] = useState(false);
  const [error, fail] = useState("");
  const lock = useRef(false);
  const ist = new Date(Date.parse(w.startsAt) + 19800000).toISOString();
  const [draft, set] = useState({
    ...blank,
    title: w.title,
    category: w.category,
    level: w.level,
    description: w.description,
    capacity: String(w.capacity),
    venue: w.venue,
    date: ist.slice(0, 10),
    time: ist.slice(11, 16),
    minutes: String(w.minutes),
  });
  const [reviewing, review] = useState(false);
  const path = "/workshops/" + w.id;
  const fields = [
    "title",
    "description",
    "category",
    "level",
    "capacity",
    ...(w.external ? (["venue", "date", "time", "minutes"] as const) : []),
  ] as const;
  const count = rows.filter((s) => s.checkedInAt).length;
  const needle = query.trim().toLowerCase();
  const filtered = rows.filter((s) =>
    [s.student.name, s.student.email, s.whatsapp].some((v) =>
      v?.toLowerCase().includes(needle),
    ),
  );
  async function check(input: { attendanceId: string } | { passId: string }) {
    if (lock.current) return;
    scan(false);
    prompt(undefined);
    if (
      "passId" in input &&
      !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
        input.passId,
      )
    ) {
      fail("Not an OpenBee pass. Scan again or find the participant by name.");
      return;
    }
    lock.current = true;
    wait(true);
    fail("");
    try {
      const result = await request<{ name: string; alreadyCheckedIn: boolean }>(
        path + "/check-in",
        { method: "POST", body: input },
      );
      say(
        result.name +
          (result.alreadyCheckedIn
            ? " was already checked in."
            : " checked in."),
      );
    } catch {
      say(
        "Check-in not confirmed. Check the roster, pass and workshop time before retrying.",
      );
    } finally {
      lock.current = false;
      wait(false);
      reload();
    }
  }
  async function save() {
    if (lock.current) return;
    let body;
    try {
      const input = payload(draft, !w.external);
      if (input.capacity < w.going)
        throw Error("Keep enough seats for everyone already registered.");
      body = {
        title: input.title,
        description: input.description,
        category: input.category,
        level: input.level,
        capacity: input.capacity,
        revision: w.editRevision,
        ...("startsAt" in input
          ? {
              startsAt: input.startsAt,
              minutes: input.minutes,
              venue: input.venue,
            }
          : {}),
      };
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check your workshop details.");
      return;
    }
    fail("");
    if (!reviewing) {
      review(true);
      return;
    }
    lock.current = true;
    wait(true);
    try {
      await request(path + "/details", { method: "PATCH", body });
      say(
        "Workshop updated. Check the details and remind attendees of any changes.",
      );
      reload();
    } catch {
      fail(
        "Update not confirmed. Refresh the roster to check the latest details before retrying.",
      );
      review(false);
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  return {
    query,
    search,
    scanning,
    scan,
    editing,
    edit,
    pending,
    prompt,
    waiting,
    error,
    fail,
    draft,
    set,
    reviewing,
    review,
    fields,
    count,
    filtered,
    check,
    save,
  };
}
