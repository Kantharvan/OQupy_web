import type { Workshop } from "@/lib/workshops";
export async function publicWorkshop(id: string): Promise<Workshop | null> {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  try {
    const response = await fetch(
      (process.env.NEXT_PUBLIC_API_URL ??
        "https://oqupy-prod.up.railway.app/api/v1") +
        "/workshops/" +
        id,
      { cache: "no-store", signal: AbortSignal.timeout(4500) },
    );
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}
