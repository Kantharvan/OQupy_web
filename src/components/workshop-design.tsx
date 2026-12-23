import { type Workshop, price, status } from "@/lib/workshops";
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
const timeZone = "Asia/Kolkata";
const clock = new Intl.DateTimeFormat("en-US", {
  timeZone,
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
function calendar(iso: string, minutes: number) {
  const start = new Date(iso);
  const end = new Date(start.getTime() + minutes * 60000);
  const part = (options: Intl.DateTimeFormatOptions) =>
    start.toLocaleDateString("en-IN", { timeZone, ...options });
  const dayKey = (date: Date) => date.toLocaleDateString("en-IN", { timeZone });
  const overnight = dayKey(start) !== dayKey(end);
  const from = clock.format(start).replace(/\s+/g, " ");
  const to = clock.format(end).replace(/\s+/g, " ");
  // Omit the first AM/PM only when the whole range is unambiguous.
  const short = !overnight && from.slice(-2) === to.slice(-2);
  return {
    day: part({ day: "numeric" }),
    month: part({ month: "short" }),
    weekday: part({ weekday: "long" }),
    range: (short ? from.slice(0, -3) : from) + " – " + to,
    overnight,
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
export function WorkshopTime({
  w,
  inset = false,
}: {
  w: Workshop;
  inset?: boolean;
}) {
  const { day, month, weekday, range, overnight } = calendar(
    w.startsAt,
    w.minutes,
  );
  return (
    <div className={"flex items-center gap-3.5 " + (inset ? "py-1.5" : "")}>
      <div
        className={
          "rounded-2xl text-center px-4 py-2 " +
          (inset ? "bg-bg-page" : "bg-brand/15")
        }
      >
        <div className="uppercase font-bold text-xs tracking-wider text-brand-soft">
          {month}
        </div>
        <div className="font-extrabold text-[26px] leading-tight">{day}</div>
      </div>
      <div className="min-w-0 space-y-1">
        <p className="font-semibold text-[15px]">
          {weekday}
          <span className="font-normal text-sm text-text-secondary">
            {" "}
            · {w.minutes} min
          </span>
        </p>
        <time
          className={
            "block font-extrabold tracking-tight leading-tight " +
            (inset ? "text-[19px]" : "text-[clamp(17px,5.3vw,22px)]")
          }
          dateTime={w.startsAt}
        >
          {range}
          <span className="text-[13px] font-medium text-text-secondary tracking-normal">
            {" "}
            IST
          </span>
        </time>
        {overnight && <p className="text-sm text-brand-soft">Ends next day</p>}
      </div>
    </div>
  );
}
export function Schedule({ w }: { w: Workshop }) {
  return (
    <div className="space-y-4">
      <WorkshopTime w={w} />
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
