import { type Workshop, when, price, status } from "@/lib/workshops";
export const hints = {
  title: "e.g. Afro grooves",
  category: "Dance, music or another activity",
  level: "Who can join?",
  description: "What will you teach? Include what to wear or bring.",
  venue: "Studio, street, neighbourhood and city",
  capacity: "20",
  minutes: "90",
  fee: "0",
  date: "YYYY-MM-DD",
  time: "18:30",
};
export const presets = {
  category: ["Dance", "Yoga", "Music"],
  minutes: ["60", "90", "120"],
};
type CoverProps = {
  title: string;
  category: string;
  level: string;
  poster?: string;
  host?: string;
};
function calendar(iso: string) {
  const date = new Date(iso);
  const part = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...options });
  return {
    day: part({ day: "numeric" }),
    month: part({ month: "short" }),
    weekday: part({ weekday: "long" }),
  };
}
export function Cover({ title, category, level, poster, host }: CoverProps) {
  const space = !!category.trim() && !/dance/i.test(category);
  const Title = host ? "h1" : "h2";
  return (
    <>
      <header
        className={
          poster
            ? "space-y-2"
            : "workshop-cover" +
              (host ? " workshop-invite" : "") +
              (space ? " workshop-space" : "")
        }
      >
        <div className={poster ? "space-y-2" : "relative w-[59%] space-y-2"}>
          <p className="text-xs font-bold uppercase tracking-wider">
            {category.trim()
              ? [category, level].filter(Boolean).join(" · ")
              : "Workshop preview"}
          </p>
          <Title className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {title.trim() || "Your workshop"}
          </Title>
        </div>
      </header>
      {host && (
        <div className="flex items-center gap-3 border-b border-border pb-4">
          <span
            aria-hidden="true"
            className="grid size-12 shrink-0 place-items-center rounded-full bg-brand/15 text-xl font-extrabold text-brand-soft"
          >
            {Array.from(host.trim())[0]?.toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="text-sm text-text-secondary">Hosted by</p>
            <p className="text-lg font-bold">{host}</p>
          </div>
        </div>
      )}
    </>
  );
}
export function Schedule({ w }: { w: Workshop }) {
  const { day, month, weekday } = calendar(w.startsAt);
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="rounded-2xl bg-brand/15 text-center px-4 py-2">
          <div className="uppercase font-bold text-xs tracking-wider text-brand-soft">
            {month}
          </div>
          <div className="font-extrabold text-2xl">{day}</div>
        </div>
        <div>
          <p className="font-bold text-lg">
            {weekday} · {w.minutes} min
          </p>
          <time className="text-text-secondary text-sm" dateTime={w.startsAt}>
            {when(w.startsAt)}
          </time>
        </div>
      </div>
      <div>
        <h2 className="text-xs font-bold tracking-wider uppercase text-brand-soft">
          Venue
        </h2>
        <p className="font-semibold mt-1">{w.venue}</p>
      </div>
    </div>
  );
}
export function Availability({ w }: { w: Workshop }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
      <span className="text-xl">
        {w.testPayment ? "Test · " : ""}
        {price(w.fee)}
      </span>
      <span className="text-brand-soft">{status(w)}</span>
    </div>
  );
}
