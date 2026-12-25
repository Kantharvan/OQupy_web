import Link from "next/link";

const links = {
  about: "About",
  contact: "Contact",
  privacy: "Privacy",
  terms: "Terms",
  cancellation: "Cancellations",
};
export type InfoPage = keyof typeof links;

export function InfoLinks({ current }: { current?: InfoPage }) {
  return (
    <nav
      aria-label="About and support"
      className="flex flex-wrap justify-center gap-x-5 border-t border-border py-4 text-sm text-text-secondary"
    >
      {(Object.keys(links) as InfoPage[]).map((key) => (
        <Link
          className="inline-flex items-center min-h-11 underline-offset-4 hover:underline aria-[current=page]:underline"
          key={key}
          href={"/" + key}
          aria-current={current === key ? "page" : undefined}
        >
          {links[key]}
        </Link>
      ))}
    </nav>
  );
}
