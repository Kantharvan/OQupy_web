// Public preview only. No cookies, bearer tokens, arbitrary destinations or writes.
const allowed = /^\/api\/v1\/(features|studios|studios\/by-name\/[^/]+|studios\/[a-f0-9-]{36}\/availability|(?:community\/sessions|workshops)(?:\/[a-f0-9-]{36})?)$/i;
export async function previewRead(request, send = fetch) {
  const { pathname, search } = new URL(request.url);
  if (request.method !== "GET" || !allowed.test(pathname))
    return Response.json({ message: "Read-only preview" }, { status: 403 });
  const upstream = await send("https://oqupy-dev.up.railway.app" + pathname + search, {
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Robots-Tag": "noindex",
  });
  const retry = upstream.headers.get("retry-after");
  if (retry) headers.set("Retry-After", retry);
  return new Response(upstream.body, { status: upstream.status, headers });
}
