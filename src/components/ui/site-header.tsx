"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { InstallButton } from "./app-install";
import { useAuth } from "@/context/AuthContext";

export function SiteHeader() {
  const { user } = useAuth();
  const home = usePathname() === "/studios";
  return (
    <header className="site-header">
      <Link href="/studios" aria-label="OpenBee home" className="wordmark">
        <Image
          src="/openbee-icon.png"
          width={36}
          height={36}
          alt=""
          className="brand-icon"
        />
        <span className="brand-name">
          open<span>bee</span>
        </span>
      </Link>
      <nav
        aria-label="Main navigation"
        className="flex items-center gap-5 text-sm"
      >
        {home && <InstallButton />}
        <Link href="/studios" className="header-explore">
          Explore studios
        </Link>
        <Link
          href={user ? "/dashboard" : "/login"}
          className="button-secondary"
        >
          {user ? "My workspace" : "Sign in"}
          <span aria-hidden="true"> ↗</span>
        </Link>
      </nav>
    </header>
  );
}
