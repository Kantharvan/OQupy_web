"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { InstallButton } from "./app-install";
import { useAuth } from "@/context/AuthContext";

const tabs = [
  [
    "Discover",
    "/studios",
    "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM16 8l-3 5-5 3 3-5Z",
  ],
  [
    "Schedule",
    "/dashboard/bookings",
    "M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2ZM3 10h18M8 2v5m8-5v5",
  ],
  [
    "Account",
    "/dashboard",
    "M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM3 22a9 8 0 0 1 18 0",
  ],
];

export function SiteHeader({ location, hideTabs = false }: { location?: string; hideTabs?: boolean }) {
  const { user } = useAuth();
  const path = usePathname();
  const home = path === "/studios";
  const workshop = path.startsWith("/workshops/");
  const signIn = workshop
    ? "/login?next=" + encodeURIComponent(path)
    : "/login";
  const active = /^\/dashboard\/(bookings|classes)/.test(path)
    ? "Schedule"
    : path.startsWith("/dashboard")
      ? "Account"
      : "Discover";
  return (
    <>
      <header className="site-header">
        <Link href="/studios" aria-label="OpenBee home" className="wordmark">
          <picture>
            <source
              media="(prefers-color-scheme: dark)"
              srcSet="/bee-dark.png"
            />
            <Image
              src="/bee-192.png"
              unoptimized
              width={36}
              height={36}
              alt=""
              className="brand-icon"
            />
          </picture>
          <span className="brand-name">
            open<span>bee</span>
          </span>
        </Link>
        <nav
          aria-label="Main navigation"
          className="flex items-center gap-5 text-sm"
        >
          {location !== undefined && (
            <label className="area-search">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M12 23S3 14 3 10a9 9 0 1 1 18 0c0 4-9 13-9 13ZM12 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7"
                />
              </svg>
              <span className="sr-only">Where?</span>
              <input
                key={location}
                name="location"
                form="studio-search"
                defaultValue={location}
                placeholder="Location"
                enterKeyHint="search"
              />
            </label>
          )}
          {home && <InstallButton />}
          {!home && !workshop && (
            <Link href="/studios" className="header-explore">
              Explore studios
            </Link>
          )}
          <Link
            href={user ? (workshop ? "/workshops" : "/dashboard") : signIn}
            className={
              home ? "button-secondary desktop-action" : "button-secondary"
            }
          >
            {user ? (workshop ? "Workshops" : "My workspace") : "Sign in"}
            <span aria-hidden="true"> ↗</span>
          </Link>
        </nav>
      </header>
      {!hideTabs && /^(\/studios|\/sessions|\/workshops|\/dashboard)(\/|$)/.test(path) && (
        <nav className="app-tabs" aria-label="App navigation">
          {tabs.map(([name, href, icon]) => (
            <Link
              key={name}
              href={
                name === "Account" && !user
                  ? signIn
                  : name === "Schedule" && !user
                    ? "/login?next=%2Fdashboard%2Fbookings"
                    : href
              }
              aria-current={active === name ? "page" : undefined}
            >
              <svg
                width="23"
                height="23"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d={icon} />
              </svg>
              {name}
            </Link>
          ))}
        </nav>
      )}
    </>
  );
}
