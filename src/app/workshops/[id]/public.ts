import { apiEndpoint } from "@/lib/api/endpoint";
import type { Workshop } from "@/lib/workshops";
import { cache } from "react";
export const publicWorkshop = cache(async function publicWorkshop(
  id: string,
): Promise<Workshop | null> {
  if (!/^[a-f0-9-]{36}$/i.test(id)) return null;
  try {
    const response = await fetch(
      apiEndpoint() +
        "/workshops/" +
        id,
      { cache: "no-store", signal: AbortSignal.timeout(4500) },
    );
    if (!response.ok) return null;
    const w: Workshop = await response.json();
    return w.publicLink === true &&
      w.id === id &&
      !w.draft &&
      !w.cancelled &&
      Date.parse(w.startsAt) > Date.now()
      ? w
      : null;
  } catch {
    return null;
  }
});
