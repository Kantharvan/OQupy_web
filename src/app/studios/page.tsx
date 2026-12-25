"use client";

import { InfoLinks } from "@/components/ui/info-links";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useRead } from "@/lib/api/use-read";
import { apiRequest } from "@/lib/api/client";
import { studiosPath, type StudiosResponse } from "@/lib/api/studios";
import Link from "next/link";
import { useFeatures } from "@/context/FeatureContext";
import { SessionList } from "@/components/studios/session-list";
import { SiteHeader } from "@/components/ui/site-header";
import { StudioCard } from "@/components/studios/studio-card";

function StudiosContent() {
  const params = useSearchParams();
  const router = useRouter();
  const search = params.get("search") || "";
  const location = params.get("location") || "";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const { community, workshops } = useFeatures();
  const sessions = community && params.get("view") === "sessions";
  const spaces = params.get("view") === "spaces";
  const home = !search && !location && page === 1 && !sessions && !spaces;
  const showSessions =
    community && (sessions || (!spaces && !location && page === 1));
  const [retry, setRetry] = useState(0);
  const { data: result, failed: error } = useRead<StudiosResponse>(
    apiRequest,
    sessions ? "" : studiosPath({ search, location, page, limit: 12 }),
    retry,
  );
  const loading = !result && !error;

  function navigate(query: URLSearchParams) {
    if (query.toString() === params.toString()) setRetry((n) => n + 1);
    else
      router.push(`/studios${query.size ? `?${query}` : ""}`, {
        scroll: false,
      });
  }

  return (
    <>
      <SiteHeader location={sessions ? undefined : location} />
      <main className="page-wrap discover">
        <h1 className="sr-only">Find your space. Make it yours.</h1>
        <form
          key={JSON.stringify([search, location])}
          className="search-panel"
          id="studio-search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const q = new URLSearchParams();
            for (const key of ["search", "location"]) {
              const value = String(data.get(key) || "").trim();
              if (value) q.set(key, value);
            }
            if (spaces) q.set("view", "spaces");
            if (sessions) q.set("view", "sessions");
            navigate(q);
          }}
        >
          <input
            type="search"
            aria-label="What are you looking for?"
            name="search"
            maxLength={100}
            defaultValue={search}
            placeholder={
              sessions
                ? "Search sessions or areas"
                : community && !spaces && !location
                  ? "Search spaces and sessions"
                  : "Search spaces"
            }
          />
          <button
            aria-label={sessions ? "Search sessions" : "Find a studio"}
            type="submit"
          >
            <svg
              aria-hidden="true"
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <circle cx="10" cy="10" r="7" />
              <path d="m15 15 6 6" />
            </svg>
          </button>
        </form>
        <div className="discover-top">
          {home && (community || workshops) && (
            <div className="discover-tiles">
              <Link
                aria-label={community ? "Join a session" : "Explore workshops"}
                href={community ? "/studios?view=sessions" : "/workshops"}
              >
                {community ? (
                  <>
                    Join a<br />
                    session
                  </>
                ) : (
                  <>
                    Browse
                    <br />
                    workshops
                  </>
                )}
                <span aria-hidden="true">↗</span>
              </Link>
              <Link href="/studios?view=spaces">
                Find
                <br />a space<span aria-hidden="true">↗</span>
              </Link>
            </div>
          )}
          {showSessions && (
            <SessionList
              search={search}
              expanded={sessions}
              page={sessions ? page : 1}
            />
          )}
        </div>
        {home && community && workshops && (
          <Link className="workshop-entry" href="/workshops">
            Explore workshops <span aria-hidden="true">↗</span>
          </Link>
        )}
        {!sessions && (
          <>
            <div className="section-heading">
              <h2>
                {search || location ? "Your search results" : "Explore spaces"}
              </h2>
              {home && result && result.total > 2 ? (
                <Link href="/studios?view=spaces" aria-label="See all spaces">
                  See all
                </Link>
              ) : (
                <p className="text-sm text-stone-400" role="status">
                  {loading
                    ? "Finding studios…"
                    : error
                      ? ""
                      : `${result?.total || 0} ${result?.total === 1 ? "space" : "spaces"}`}
                </p>
              )}
            </div>
            {(search || location) && (
              <div className="mb-6 break-all flex flex-wrap items-center gap-3 text-sm text-stone-300">
                <span>
                  Showing {search && `“${search}”`}
                  {search && location && " in "}
                  {location}
                </span>
                <button
                  className="text-brand-soft underline underline-offset-4"
                  onClick={() => navigate(new URLSearchParams())}
                >
                  Clear filters
                </button>
              </div>
            )}
            {error ? (
              <section role="alert" className="empty-state">
                <h3>We couldn’t load the studios</h3>
                <p>Please try again in a moment.</p>
                <button
                  className="button-primary"
                  onClick={() => {
                    setRetry((n) => n + 1);
                  }}
                >
                  Try again
                </button>
              </section>
            ) : loading ? (
              <div className="studio-grid" aria-label="Loading studios">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="aspect-video rounded-2xl bg-bg-card animate-pulse"
                  />
                ))}
              </div>
            ) : result?.data.length ? (
              <div
                className={home ? "studio-grid preview-grid" : "studio-grid"}
              >
                {result.data.map((studio) => (
                  <StudioCard key={studio.id} studio={studio} />
                ))}
              </div>
            ) : (
              <section className="empty-state">
                <span className="text-4xl text-brand-soft" aria-hidden="true">
                  ⌕
                </span>
                <h3>
                  {search || location
                    ? "No spaces match just yet"
                    : "New spaces are on their way"}
                </h3>
                <p>
                  {search || location
                    ? "Try a different neighbourhood or clear your filters to explore all studios."
                    : "Check back soon to discover studios near you."}
                </p>
                {(search || location) && (
                  <button
                    className="button-primary"
                    onClick={() => navigate(new URLSearchParams())}
                  >
                    Explore all studios
                  </button>
                )}
              </section>
            )}
            {!loading && !error && result && !home && result.total > 12 && (
              <nav
                aria-label="Results pages"
                className="flex justify-center items-center gap-5 mt-10"
              >
                <button
                  className="button-secondary"
                  disabled={page === 1}
                  onClick={() => {
                    const q = new URLSearchParams(params);
                    q.set("page", String(page - 1));
                    navigate(q);
                  }}
                >
                  Previous
                </button>
                <span>
                  {page} / {Math.ceil(result.total / 12)}
                </span>
                <button
                  className="button-secondary"
                  disabled={page >= Math.ceil(result.total / 12)}
                  onClick={() => {
                    const q = new URLSearchParams(params);
                    q.set("page", String(page + 1));
                    navigate(q);
                  }}
                >
                  Next
                </button>
              </nav>
            )}
          </>
        )}
        <InfoLinks />
      </main>
    </>
  );
}

export default function StudiosPage() {
  return (
    <Suspense>
      <StudiosContent />
    </Suspense>
  );
}
