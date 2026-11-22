import { notFound } from "next/navigation";
import { Discovery } from "@/components/discovery/discovery";

export const dynamic = "force-dynamic";
export default function DiscoverPage() {
  if (process.env.A2UI_DISCOVERY_ENABLED !== "true") notFound();
  return <Discovery />;
}
