"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SiteHeader } from "@/components/ui/site-header";
import { contextSchema, responseSchema, type DiscoveryContext, type DiscoveryResponse } from "@/lib/discovery/contract";
import { priceLabel } from "@/lib/booking/price";
import { studioToday, timeLabel } from "@/lib/booking/availability";

const STORAGE = "oqupy-discovery-v1";
function Filters({ context, change, disabled }: { context: DiscoveryContext; change: (context: DiscoveryContext) => void; disabled: boolean }) {
  const defaults = contextSchema.parse({});
  const active = (Object.keys(context) as (keyof DiscoveryContext)[]).filter(key => context[key] !== defaults[key]);
  return <><div className="flex flex-wrap gap-2 mb-4" aria-label="Active filters">
    {active.map(key => <button key={key} className="button-secondary text-sm" disabled={disabled} aria-label={`Remove ${key} filter`} onClick={() => change({ ...context, [key]: defaults[key] })}>
      {key === "mirrors" ? "Mirrors" : key === "evening" ? "Evening" : key === "maxPrice" ? `Up to ₹${context.maxPrice}/hr` : key === "people" ? `${context.people} people · unverified` : key === "duration" ? `${context.duration} hours` : String(context[key])} <span aria-hidden="true">×</span>
    </button>)}
  </div><fieldset disabled={disabled} className="surface-card p-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    <legend className="px-2 font-semibold">Your search constraints</legend>
    <label>Location<input className="control-input mt-2 block w-full" maxLength={100} value={context.location} onChange={e => change({ ...context, location: e.target.value })} /></label>
    <label>Activity<select className="control-input mt-2 block w-full" value={context.activity} onChange={e => change({ ...context, activity: e.target.value as DiscoveryContext["activity"] })}>{["", "Dance", "Music", "Yoga", "Fitness", "Art"].map(a => <option key={a} value={a}>{a || "Any activity"}</option>)}</select></label>
    <label>Maximum ₹/hour<input className="control-input mt-2 block w-full" type="number" min="1" max="1000000" value={context.maxPrice ?? ""} onChange={e => change({ ...context, maxPrice: e.target.value ? Number(e.target.value) : null })} /></label>
    <label>People (unverified)<input className="control-input mt-2 block w-full" type="number" min="1" max="10000" value={context.people ?? ""} onChange={e => change({ ...context, people: e.target.value ? Number(e.target.value) : null })} /></label>
    <label>Date (IST)<input className="control-input mt-2 block w-full" type="date" min={studioToday()} value={context.date} onChange={e => change({ ...context, date: e.target.value })} /></label>
    <label>Session hours<input className="control-input mt-2 block w-full" type="number" min="0.5" max="24" step="0.5" value={context.duration} onChange={e => change({ ...context, duration: Number(e.target.value) })} /></label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={context.mirrors} onChange={e => change({ ...context, mirrors: e.target.checked })} /> Mirrors required</label>
    <label className="flex items-center gap-2"><input type="checkbox" checked={context.evening} onChange={e => change({ ...context, evening: e.target.checked })} /> Evening starts</label>
  </fieldset></>;
}

export function Discovery() {
  const [context, setContext] = useState(() => contextSchema.parse({}));
  const [result, setResult] = useState<DiscoveryResponse | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE);
      // One hydration update: sessionStorage is unavailable during server rendering.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved) setContext(contextSchema.parse(JSON.parse(saved)));
    } catch { /* Corrupt or unavailable storage must not prevent discovery. */ }
  }, []);

  function change(next: DiscoveryContext) {
    setContext(next);
    setResult(null); // Never display stale availability after editing constraints.
    try { sessionStorage.setItem(STORAGE, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
  }
  async function search() {
    setBusy(true); setError(""); setResult(null);
    try {
      const response = await fetch("/api/discovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, context }), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error("Search could not complete. Check your filters and retry, or use conventional search.");
      const data = responseSchema.parse(await response.json());
      change(data.context); setResult(data); setMessage("");
    } catch { setError("Search could not complete. Check your filters and retry, or use conventional search."); }
    finally { setBusy(false); }
  }
  const components = result?.messages[1].updateComponents.components ?? [];
  const root = components.find(c => c.component === "Column");
  const fallback = new URLSearchParams();
  if (context.location) fallback.set("location", context.location);
  if (context.activity) fallback.set("search", context.activity);
  return <><SiteHeader /><main className="mx-auto max-w-6xl px-4 py-10 space-y-6">
    <p className="text-brand-soft text-sm">OpenBee discovery · Experimental</p>
    <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">A space for what you have in mind.</h1>
    <p className="text-stone-400">Describe your session, then refine the spaces together. This preview uses a limited language parser, not a general AI assistant.</p>
    <form className="flex flex-col sm:flex-row gap-3" onSubmit={e => { e.preventDefault(); void search(); }}>
      <label className="flex-1 min-w-0"><span className="sr-only">Describe your session</span><textarea className="control-input w-full" rows={3} maxLength={1000} disabled={busy} value={message} onChange={e => setMessage(e.target.value)} placeholder="Find a dance studio in Indiranagar for 15 people this Saturday evening, under ₹1,500 per hour." /></label>
      <button className="button-primary" disabled={busy}>{busy ? "Finding spaces…" : "Find spaces"}</button>
    </form>
    <div className="flex flex-wrap gap-3">
      <button className="button-secondary" disabled={busy} onClick={() => setMessage("Only studios with mirrors")}>Only studios with mirrors</button>
      <button className="button-secondary" disabled={busy} onClick={() => { change(contextSchema.parse({})); setMessage(""); setError(""); }}>Reset search</button>
      <Link className="text-brand-soft underline" href={`/studios?${fallback}`}>Conventional search</Link>
    </div>
    <p className="text-sm text-stone-400">Conventional search carries location and activity; review other constraints on the studio page.</p>
    {error && <p role="alert" className="surface-card p-4">{error}</p>}
    {busy && <p role="status">Checking studios and availability…</p>}
    {!result && <Filters context={context} change={change} disabled={busy} />}
    <section aria-label="Discovery results" className="space-y-5">
      {root?.component === "Column" && root.children.map(id => {
        const component = components.find(c => c.id === id)!;
        switch (component.component) {
          case "Notice": return <p key={id} role="status" className="text-sm text-stone-400 leading-6">{component.text}</p>;
          case "FilterBar": return <Filters key={id} context={context} change={change} disabled={busy} />;
          case "StudioOption": {
            const studio = component.studio;
            const path = `/studios/${encodeURIComponent(studio.name)}`;
            return <article key={id} className="surface-card p-6 space-y-3">
              <p className="text-sm text-stone-400">{studio.location} · {studio.type.join(" / ")}</p>
              <h2 className="text-2xl font-semibold">{studio.name}</h2>
              <p>{priceLabel(studio.price)}</p><p className="text-sm text-stone-400">{studio.amenities.join(" · ")}</p>
              {component.availability === "unchecked" && <p>Choose a date to check availability.</p>}
              {component.availability === "unavailable" && <p>Availability could not be verified. Retry search or check the studio page.</p>}
              {component.availability === "checked" && !component.slots.length && <p>No available starts for this date, time window and session length.</p>}
              <div className="flex flex-wrap gap-2">{component.slots.map(time => <Link key={time} className="button-secondary" aria-label={`Review ${studio.name} at ${timeLabel(time)}`} href={`${path}?${new URLSearchParams({ date: context.date, time, duration: String(context.duration) })}`}>{timeLabel(time)} IST · Review</Link>)}</div>
              <Link href={path} className="text-brand-soft underline">View studio details</Link>
              <p className="text-xs text-stone-400">No booking made. Review details and explicitly submit in the existing booking flow.</p>
            </article>;
          }
          default: return null;
        }
      })}
    </section>
  </main></>;
}
