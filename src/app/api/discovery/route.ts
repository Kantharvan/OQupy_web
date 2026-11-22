import { requestSchema } from "@/lib/discovery/contract";
import { extractIntent } from "@/lib/discovery/intent";
import { apiReader, discover } from "@/lib/discovery/service";
import { studioToday } from "@/lib/booking/availability";

export async function POST(request: Request) {
  if (process.env.A2UI_DISCOVERY_ENABLED !== "true") return new Response(null, { status: 404 });
  const origin = request.headers.get("origin");
  // Next can normalize request.url to localhost behind its HTTP adapter.
  // Compare the browser origin with the actual incoming Host, not that internal URL.
  if (origin && origin !== `${new URL(request.url).protocol}//${request.headers.get("host")}`) return new Response(null, { status: 403 });
  let input;
  try {
    const body = await request.text();
    if (body.length > 8192) return new Response(null, { status: 413 });
    input = requestSchema.parse(JSON.parse(body));
    input.context = extractIntent(input.message, input.context, studioToday());
  } catch {
    return Response.json({ error: "Please check your search and filters. Dates use YYYY-MM-DD; durations use half-hour steps." }, { status: 400 });
  }
  if (!process.env.A2UI_API_URL) return Response.json({ error: "Discovery needs a configured development API. Conventional search is still available." }, { status: 503 });
  try {
    return Response.json(await discover(input.context, apiReader(process.env.A2UI_API_URL)), { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Studio search is unavailable. Your filters are preserved; retry or use conventional search." }, { status: 502 });
  }
}
