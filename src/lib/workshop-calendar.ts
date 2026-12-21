import type { Workshop } from "./workshops";

const stamp = (date: Date) =>
  date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
const escapeText = (value: string) =>
  value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");

// Fold on UTF-8 boundaries so Indic scripts survive import into calendar apps.
function fold(line: string) {
  const encoder = new TextEncoder();
  let bytes = 0,
    result = "";
  for (const c of line) {
    const n = encoder.encode(c).length;
    if (bytes + n > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += c;
    bytes += n;
  }
  return result;
}

export function reminderMinutes(startsAt: string, now = new Date()) {
  return [1440, 120].filter(minutes => Date.parse(startsAt) - minutes * 60000 > now.getTime());
}

export function workshopCalendar(
  w: Pick<Workshop, "id" | "startsAt" | "minutes" | "title" | "venue">,
  now = new Date(),
) {
  const start = stamp(new Date(w.startsAt));
  const end = stamp(new Date(Date.parse(w.startsAt) + w.minutes * 60000));
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: w.title,
    location: w.venue,
    dates: start + "/" + end,
  });
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OpenBee//Workshops//EN",
    "BEGIN:VEVENT",
    "UID:" + escapeText(w.id) + "@openbee",
    "DTSTAMP:" + stamp(now),
    "DTSTART:" + start,
    "DTEND:" + end,
    "SUMMARY:" + escapeText(w.title),
    "LOCATION:" + escapeText(w.venue),
    ...reminderMinutes(w.startsAt, now).flatMap(minutes => [
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:OpenBee workshop",
      `TRIGGER:-PT${minutes}M`,
      "END:VALARM",
    ]),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
  return {
    google: "https://calendar.google.com/calendar/render?" + params.toString(),
    ics,
  };
}
