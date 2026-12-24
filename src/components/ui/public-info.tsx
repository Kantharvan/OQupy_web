import { InfoLinks, type InfoPage } from "./info-links";
import Link from "next/link";
import { SiteHeader } from "./site-header";

const pages = {
  about: {
    title: "About OpenBee",
    intro: "You don’t have to be good at it to be part of it.",
    sections: [
      [
        "Start with dance",
        "OpenBee helps you find dance workshops and creative spaces in Bengaluru. Look for a style, level and time that feel right for you.",
      ],
      [
        "Your first workshop",
        "Open an invitation to see the venue, timing and experience level. Sign in to reserve a spot. Once confirmed, show your QR code from your email or your OpenBee pass at the door.",
      ],
      [
        "Who’s behind it",
        "Navavasagam Kantharvan runs OpenBee as a sole proprietorship in Bengaluru, India. OpenBee currently hosts its own workshops. Studio owners manage requests for their spaces separately.",
      ],
    ],
  },
  contact: {
    title: "Contact OpenBee",
    intro:
      "Need help with a workshop or your account? Write to us in Bengaluru.",
    sections: [
      [
        "Workshop help",
        "For registration, a missing pass, venue questions or withdrawal, include the workshop name and date. If you’re at the venue, ask the host to check your name on the list.",
      ],
      [
        "Missing confirmation?",
        "Check Updates, Promotions and Spam for workshops@openbee.in. You can also sign in with the account you used to register and reopen your workshop.",
      ],
      [
        "Accounts and privacy",
        "For account access, privacy requests, feedback or a studio booking issue, contact OpenBee in Bengaluru, India. Include only what we need to identify the issue.",
      ],
      [
        "Keep your pass private",
        "Never email your sign-in code, password, QR pass, identity documents or bank details.",
      ],
    ],
  },
  privacy: {
    title: "Privacy policy",
    intro:
      "What OpenBee uses to run your account, workshop registrations and studio requests.",
    sections: [
      [
        "Browsing and sign-in",
        "You can view public invitations without signing in. When you sign in, we use account details such as your name, email, sign-in identifier and role. Phone sign-in, where available, uses your mobile number. We store session and preference data on your device.",
      ],
      [
        "Registering and checking in",
        "We use your registration, chosen workshop, pass and attendance status to reserve your spot and check you in. The host can see your name, email when available and attendance. If you choose to share a WhatsApp number for a workshop, the host receives it for that workshop. This does not sign you up for marketing or a group.",
      ],
      [
        "Studio requests",
        "We share booking information such as the requested time, session details and relevant account information with the studio owner and authorised managers so they can handle your request.",
      ],
      [
        "Service providers",
        "Google helps with sign-in. Vercel, Railway and Cloudflare support hosting, storage and security. Resend or Amazon SES delivers service emails, which can include your private QR pass. Choosing Google Calendar opens Google with the workshop name, time and venue. Providers may process data outside India.",
      ],
      [
        "Security and retention",
        "We use technical data such as IP addresses, request logs and error reports to protect the service and resolve problems. We keep account and activity records for service, support, security and legal needs. Withdrawing from an event does not erase your account or existing emails.",
      ],
      [
        "Your choices",
        "Contact OpenBee to request access, correction or deletion, withdraw optional consent or raise a privacy concern. Use your account email where possible so we can verify the request. We may need to retain some records for legal or security reasons.",
      ],
    ],
  },
  terms: {
    title: "Terms of use",
    intro:
      "These terms cover using OpenBee to join workshops and request creative spaces.",
    sections: [
      [
        "Your account",
        "Use accurate details and keep your sign-in and workshop pass private. Use only your own account. Do not misuse another person’s information or try to bypass registration limits.",
      ],
      [
        "Workshop registrations",
        "Check the date, time, level and venue before confirming. A shared link alone does not reserve a place. Your place is reserved once OpenBee confirms your registration. Each registration covers one person.",
      ],
      [
        "Taking part",
        "Respect other participants, the host and the venue. Ask before photographing or recording others. Tell the host if you need help or an adjustment. Stop if you feel unsafe.",
      ],
      [
        "Venue bookings",
        "A request to book a studio is separate from a workshop registration. Wait for the studio to confirm before making plans. Check the studio’s hours, rates and cancellation conditions.",
      ],
      [
        "Changes and questions",
        "Check the workshop page for changes before travelling. Our cancellation policy explains how to withdraw. Contact OpenBee if a listing looks inaccurate, you have a complaint or you need help.",
      ],
    ],
  },
  cancellation: {
    title: "Cancellation policy",
    intro: "Can’t make it? Free up your place so someone else can join.",
    sections: [
      [
        "Withdraw from a free workshop",
        "Before the workshop starts and before check-in, sign in with the account you registered with. Open the workshop, choose Withdraw and confirm. Your old QR pass will no longer work.",
      ],
      [
        "Changed your mind?",
        "Register again if the workshop is still open and has space. Use the newest pass. A saved calendar event does not update or disappear automatically.",
      ],
      [
        "If the host changes or cancels",
        "Check the workshop page for the latest details. We send changes to the email on your account when available. A cancelled workshop cannot be attended. No money is collected for free workshops, so there is no payment to refund.",
      ],
      [
        "Studio bookings",
        "For a separate studio request, open the booking in your schedule and check the cancellation options. Contact the studio or OpenBee if you need help. Studio conditions can differ from those for free workshops.",
      ],
    ],
  },
} as const;

export function Info({ page }: { page: InfoPage }) {
  const { title, intro, sections } = pages[page];
  const workshop = page === "cancellation";
  return (
    <>
      <SiteHeader hideTabs />
      <main className="mx-auto w-full max-w-2xl px-5 pt-8 pb-12">
        <div className="mb-4">
          <div className="w-10 h-1.5 bg-brand rounded-full mb-5" />
          <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
          <p className="mt-3 text-lg text-text-secondary leading-relaxed">
            {intro}
          </p>
          {page !== "contact" && page !== "about" && (
            <p className="text-sm mt-3 text-text-secondary">
              Last updated <time dateTime="2026-12-24">24 December 2026</time>
            </p>
          )}
        </div>
        <div className="divide-y divide-border">
          {sections.map(([heading, body], i) => {
            const address =
              page === "contact"
                ? i === 0
                  ? "workshops"
                  : i === 2
                    ? "hello"
                    : null
                : null;
            return (
              <section className="py-5" key={heading}>
                <h2 className="text-xl font-semibold">{heading}</h2>
                <p className="mt-2 text-text-secondary leading-7">{body}</p>
                {address && (
                  <a
                    className="inline-block py-3 font-semibold underline underline-offset-4"
                    href={"mailto:" + address + "@openbee.in"}
                  >
                    {address}@openbee.in
                  </a>
                )}
              </section>
            );
          })}
        </div>
        {page !== "contact" && (
          <div className="rounded-2xl bg-bg-card border border-border p-5 mb-7">
            <h2 className="text-lg font-semibold">
              {page === "about" ? "Ready to join?" : "Questions?"}
            </h2>
            {page === "about" ? (
              <Link
                className="inline-block py-3 font-semibold underline"
                href="/workshops"
              >
                Explore workshops →
              </Link>
            ) : (
              <a
                className="inline-block py-3 underline"
                href={
                  workshop
                    ? "mailto:workshops@openbee.in"
                    : "mailto:hello@openbee.in"
                }
              >
                {workshop ? "workshops" : "hello"}@openbee.in
              </a>
            )}
          </div>
        )}
        <InfoLinks current={page} />
      </main>
    </>
  );
}
