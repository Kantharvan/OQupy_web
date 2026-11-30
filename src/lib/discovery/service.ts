import { z } from "zod";
import { timeOptions } from "../booking/availability";
import { hourlyRate } from "../booking/price";
import { CATALOG, componentSchema, responseSchema, slotSchema, studioSchema, type DiscoveryContext } from "./contract";

const pageSchema = z.object({ data: z.array(studioSchema).max(100), total: z.number().int().nonnegative() });
const availabilitySchema = z.object({
  date: z.iso.date(), operationalHours: z.object({ open: slotSchema, close: slotSchema }).nullable(),
  busy: z.array(z.object({ start: z.iso.datetime({ offset: true }), end: z.iso.datetime({ offset: true }), kind: z.enum(["booking", "blockout"]) })).max(1000),
});
type Reader = (path: string) => Promise<unknown>;

export async function discover(context: DiscoveryContext, read: Reader, now = Date.now()) {
  const query = new URLSearchParams({ page: "1", limit: "100" });
  if (context.location) query.set("location", context.location);
  if (context.activity) query.set("activity", context.activity);
  const page = pageSchema.parse(await read(`/studios?${query}`));
  const matches = page.data.filter(studio => {
    const rate = hourlyRate(studio.price);
    return (!context.location || studio.location.toLowerCase().includes(context.location.toLowerCase())) &&
      (!context.activity || studio.type.includes(context.activity)) &&
      (context.maxPrice === null || (rate !== null && rate <= context.maxPrice)) &&
      (!context.mirrors || studio.amenities.some(a => /\bmirrors?\b/i.test(a) && !/\bno\b/i.test(a)));
  });
  const cards = await Promise.all(matches.slice(0, 12).map(async (studio, index) => {
    let availability: "unchecked" | "checked" | "unavailable" = "unchecked";
    let slots: string[] = [];
    if (context.date) {
      try {
        const result = availabilitySchema.parse(await read(`/studios/${encodeURIComponent(studio.id)}/availability?date=${context.date}`));
        if (result.date !== context.date || result.busy.some(b => Date.parse(b.end) <= Date.parse(b.start))) throw new Error("Invalid availability");
        slots = timeOptions(result, context.duration, now)
          .filter(slot => slot.available && (!context.evening || (slot.time >= "17:00" && slot.time < "21:00")))
          .map(slot => slot.time);
        availability = "checked";
      } catch { availability = "unavailable"; }
    }
    return { id: `studio-${index}`, component: "StudioOption" as const, studio, slots, availability };
  }));
  const notices = [
    "Review your filters before continuing; this preview may not understand every request.",
    context.people ? `Capacity for ${context.people} people is unverified. Confirm with the owner before requesting.` : "",
    "Times are IST. Evening starts are 5–8:30 PM. Availability is checked again when you review a booking.",
    page.total > page.data.length || matches.length > 12 ? "Limited preview: filters checked against the first 100 API results; showing at most 12 studios. Use conventional search to explore further." : "",
    cards.length ? "" : "No studios matched these filters. Adjust a filter or use conventional search.",
  ].filter(Boolean).join(" ");
  const components: z.infer<typeof componentSchema>[] = [
    { id: "root", component: "Column", children: ["notice", "filters", ...cards.map(c => c.id)] },
    { id: "notice", component: "Notice", text: notices },
    { id: "filters", component: "FilterBar", context }, ...cards,
  ];
  return responseSchema.parse({ context, messages: [
    { version: "v0.9.1", createSurface: { surfaceId: "discovery", catalogId: CATALOG } },
    { version: "v0.9.1", updateComponents: { surfaceId: "discovery", components } },
  ] });
}

/** Fixed operator-configured public read API; user text cannot choose a host or method. */
export function apiReader(base: string): Reader {
  const url = new URL(base);
  if (url.username || url.password || url.search || url.hash || !["http:", "https:"].includes(url.protocol)) throw new Error("Invalid API configuration");
  return async path => {
    const response = await fetch(`${base.replace(/\/$/, "")}${path}`, {
      method: "GET", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Studio API unavailable");
    const body = await response.text();
    if (body.length > 2_000_000) throw new Error("API response too large");
    return JSON.parse(body);
  };
}
