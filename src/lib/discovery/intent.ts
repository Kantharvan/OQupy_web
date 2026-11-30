import { contextSchema, type DiscoveryContext } from "./contract";

/** Bounded, credential-free extractor. Never treats prose as a tool or URL. */
export function extractIntent(message: string, previous: DiscoveryContext, today: string) {
  const next = { ...previous };
  const text = message.toLowerCase();
  for (const activity of ["Dance", "Music", "Yoga", "Fitness", "Art"] as const) {
    if (new RegExp(`\\b${activity}\\b`, "i").test(text)) next.activity = activity;
  }
  const location = message.match(/\bin\s+([a-z][a-z .'-]*?)(?=\s+(?:for|this|next|today|tomorrow|under|below|on|with|at)\b|[,;.!]|$)/i);
  if (location) next.location = location[1].trim();
  const budget = text.match(/(?:under|below|up to|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*([\d,]+(?:\.\d+)?)/);
  if (budget) next.maxPrice = Number(budget[1].replaceAll(",", ""));
  const people = text.match(/\b(\d+)\s*(?:people|persons|guests)\b/);
  if (people) next.people = Number(people[1]);
  const duration = text.match(/(?:for\s+)(\d+(?:\.\d+)?)\s*hours?\b/);
  if (duration) next.duration = Number(duration[1]);
  if (/\bmirrors?\b/.test(text)) next.mirrors = !/\b(?:remove|ignore|any|without requiring)\b/.test(text);
  if (/\bevening\b/.test(text)) next.evening = true;
  if (/\bany time\b/.test(text)) next.evening = false;
  if (/\b(?:no budget|any price|remove budget)\b/.test(text)) next.maxPrice = null;
  const exactDate = text.match(/\b\d{4}-\d{2}-\d{2}\b/);
  if (exactDate) next.date = exactDate[0];
  else {
    const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const weekday = weekdays.findIndex(day => text.includes(day));
    const day = new Date(`${today}T12:00:00Z`);
    let offset: number | undefined;
    if (/\btomorrow\b/.test(text)) offset = 1;
    else if (/\btoday\b/.test(text)) offset = 0;
    else if (weekday >= 0) offset = (weekday - day.getUTCDay() + 7) % 7 || 7;
    if (offset !== undefined) {
      day.setUTCDate(day.getUTCDate() + offset);
      next.date = day.toISOString().slice(0, 10);
    }
  }
  return contextSchema.parse(next);
}
