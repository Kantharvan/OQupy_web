import { publicWorkshop } from "../public";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const w = await publicWorkshop((await params).id);
  return w?.poster
    ? new Response(new Uint8Array(Buffer.from(w.poster, "base64")), {
        headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
      })
    : new Response(null, { status: 404 });
}
