import { WorkshopPage } from "@/components/workshops";
import { publicWorkshop } from "./public";
type Props = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: Props) {
  const { id } = await params,
    w = await publicWorkshop(id);
  const robots = { index: false, follow: false };
  if (!w) return { title: "Workshops · OpenBee", robots };
  const title = w.title + " · OpenBee",
    description = [
      w.host,
      w.venue,
      new Date(w.startsAt).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
      }) + " IST",
      w.fee ? (w.testPayment ? "Test · " : "") + "₹" + w.fee : "Free",
    ].join(" · ");
  return {
    title,
    description,
    robots,
    openGraph: {
      url: "/workshops/" + id,
      siteName: "OpenBee",
      title,
      description,
      images: [w.poster ? "/workshops/" + id + "/poster" : "/openbee-icon.png"],
    },
  };
}
export default async function Page({ params }: Props) {
  const { id } = await params;
  return /^[a-f0-9-]{36}$/i.test(id) ? (
    <WorkshopPage id={id} invite={await publicWorkshop(id)} />
  ) : (
    <p>Invalid workshop link</p>
  );
}
