"use client";
import { useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useFeatures } from "@/context/FeatureContext";
import { SiteHeader } from "@/components/ui/site-header";
import { apiRequest } from "@/lib/api/client";
import {
  actions,
  blank,
  labels,
  options,
  payload,
  price,
  status,
  useRead,
  useWorkshop,
  when,
  type Slot,
  type Workshop,
} from "@/lib/workshops";
import { t } from "@/styles/tokens";
export function WorkshopLink({ personal = false }: { personal?: boolean }) {
  const { workshops, personalWorkshops } = useFeatures();
  return workshops || (personal && personalWorkshops) ? (
    <Link
      href="/workshops"
      className="block mx-auto text-center py-3 text-brand font-semibold"
    >
      {personal ? "My workshops" : "Explore workshops"} ↗
    </Link>
  ) : null;
}
export function WorkshopPage({ id }: { id?: string }) {
  const { user, isLoading } = useAuth();
  const { workshops } = useFeatures();
  return (
    <>
      <SiteHeader />
      <main
        className="mx-auto w-full max-w-2xl p-5 pb-24 space-y-5 break-words"
        key={(user?.id ?? "guest") + String(workshops) + (id ?? "")}
      >
        {isLoading ? <p>Loading…</p> : id ? <Detail id={id} /> : <Browse />}
      </main>
    </>
  );
}
function Browse() {
  const { user } = useAuth();
  const { workshops } = useFeatures();
  const [create, setCreate] = useState(false);
  const [rev, retry] = useState(0);
  const list = useRead<Workshop[]>(
    apiRequest,
    workshops ? "/workshops" : "",
    rev,
  );
  const mine = useRead<Workshop[]>(
    apiRequest,
    user ? "/workshops/mine" : "",
    rev,
  );
  const host =
    workshops && (user?.role === "instructor" || user?.role === "studio_owner");
  return (
    <>
      <p className="eyebrow">OPENBEE / WORKSHOPS</p>
      <h1 className="text-4xl font-bold tracking-tight">
        {create ? "Host a workshop" : "Workshops"}
      </h1>
      {host && (
        <button
          className={create ? "button-secondary" : t.btnPrimary}
          onClick={() => setCreate(!create)}
        >
          {create ? "Back to workshops" : "Host a workshop"}
        </button>
      )}
      {host && create ? (
        <Create />
      ) : (
        <>
          {(list.failed || mine.failed) && (
            <button onClick={() => retry(rev + 1)}>
              Couldn’t load workshops. Retry
            </button>
          )}
          {!!mine.data?.length && (
            <Cards title="My workshops" rows={mine.data} />
          )}
          {workshops && list.data && (
            <Cards
              title="Coming up"
              rows={list.data.filter((w) => !w.joined && !w.hosting)}
            />
          )}
          {!workshops && !mine.data?.length && (
            <p>Workshop discovery is unavailable for this account.</p>
          )}
        </>
      )}
    </>
  );
}
function Cards({ title, rows }: { title: string; rows: Workshop[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      {!rows.length && <p>No more workshops yet.</p>}
      {rows.map((w) => (
        <Link
          key={w.id}
          href={"/workshops/" + w.id}
          className="surface-card block p-5 space-y-2"
        >
          <p className={t.brandText}>{when(w.startsAt)}</p>
          <h3 className="text-2xl font-semibold">{w.title} ↗</h3>
          <p>
            {w.venue} · {price(w.fee)}
          </p>
          <p>
            {w.hosting ? "Hosting · " : ""}
            {status(w)}
          </p>
        </Link>
      ))}
    </section>
  );
}
async function resize(file: File) {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas"),
      scale = Math.min(1, 840 / Math.max(image.width, image.height));
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas
      .getContext("2d")!
      .drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const q of [0.82, 0.6, 0.4, 0.25]) {
      const data = canvas.toDataURL("image/jpeg", q).split(",")[1];
      if (data && data.length <= 86000) return data;
    }
    throw Error();
  } finally {
    image.close();
  }
}
function Create() {
  const [d, set] = useState(blank);
  const [busy, wait] = useState(false);
  const [error, say] = useState("");
  const [unknown, check] = useState(false);
  const lock = useRef(false);
  const slots = useRead<Slot[]>(apiRequest, "/workshops/venues");
  const router = useRouter();
  async function publish() {
    if (lock.current) return;
    let body;
    try {
      body = payload(d);
    } catch (e) {
      say((e as Error).message);
      return;
    }
    lock.current = true;
    wait(true);
    try {
      const result = await apiRequest<{ id: string }>("/workshops", {
        method: "POST",
        body,
      });
      router.replace("/workshops/" + result.id);
    } catch {
      check(true);
      say("Publication unconfirmed. Check My workshops before trying again.");
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void publish();
      }}
    >
      <fieldset disabled={busy || unknown} className="space-y-5">
        <label className="block">
          Workshop poster (optional)
          <input
            className="block max-w-full my-2"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              wait(true);
              say("");
              try {
                const poster = await resize(file);
                set((old) => ({ ...old, poster }));
              } catch {
                say("Try a smaller JPEG or PNG.");
                set((old) => ({ ...old, poster: "" }));
              } finally {
                wait(false);
              }
            }}
          />
        </label>
        {d.poster && <Poster data={d.poster} />}
        <label className="block">
          Venue
          <select
            className={t.inputField}
            value={d.bookingId}
            onChange={(e) => set({ ...d, bookingId: e.target.value })}
          >
            <option value="">External venue</option>
            {slots.data?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.studioName} · {when(s.dateTime)} · {s.durationHours} h
              </option>
            ))}
          </select>
        </label>
        <p className="text-sm text-muted">
          {slots.failed ? "Studio bookings unavailable. " : ""}Use a confirmed
          private booking or a venue you’ve arranged. The address will be
          public.
        </p>
        {(Object.keys(labels) as (keyof typeof labels)[])
          .filter(
            (k) =>
              !d.bookingId || !["date", "time", "venue", "minutes"].includes(k),
          )
          .map((k) => {
            const props = {
              value: d[k],
              required: true,
              className: t.inputField + " w-full mt-1",
              onChange: (e: { target: { value: string } }) => {
                set({ ...d, [k]: e.target.value });
                say("");
              },
            };
            return (
              <label key={k} className="block">
                {labels[k]}
                {k === "description" ? (
                  <textarea {...props} maxLength={1500} />
                ) : (
                  <input
                    {...props}
                    maxLength={k === "venue" ? 250 : k === "title" ? 100 : 48}
                    type={
                      ["date", "time"].includes(k)
                        ? k
                        : ["minutes", "capacity", "fee"].includes(k)
                          ? "number"
                          : "text"
                    }
                  />
                )}
              </label>
            );
          })}
        <p>Publishing opens registration. Hosts collect any fees separately.</p>
        <button className={t.btnPrimary}>Publish workshop</button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
function Poster({ data }: { data: string }) {
  return (
    <Image
      unoptimized
      width={800}
      height={800}
      className="rounded-3xl w-full h-auto max-h-[65vh] object-contain"
      src={"data:image/jpeg;base64," + data}
      alt="Workshop poster"
    />
  );
}
function Detail({ id }: { id: string }) {
  const { user } = useAuth();
  const { workshops } = useFeatures();
  const {
    w,
    failed,
    roster,
    review,
    setReview,
    busy,
    message,
    confirm,
    reload,
  } = useWorkshop(apiRequest, id);
  const [copy, setCopy] = useState("");
  const next = encodeURIComponent("/workshops/" + id);
  return (
    <>
      <Link href="/workshops" className={t.link}>
        ← Workshops
      </Link>
      {message && <p role="status">{message}</p>}
      {!w ? (
        failed ? (
          <>
            <p>Workshop unavailable or restricted.</p>
            {!user && <Link href={"/login?next=" + next}>Sign in</Link>}
            <button className="button-secondary" onClick={reload}>
              Retry
            </button>
          </>
        ) : (
          <p>Loading…</p>
        )
      ) : (
        <>
          {w.poster && <Poster data={w.poster} />}
          <p className="eyebrow">
            {w.category} · {w.level}
          </p>
          <h1 className="text-4xl font-bold tracking-tight">{w.title}</h1>
          <p>Hosted by {w.host}</p>
          <div className="surface-card p-5 space-y-2">
            <strong>
              {when(w.startsAt)} · {w.minutes} min
            </strong>
            <p>{w.venue}</p>
            <p>
              {price(w.fee)} · {w.going}/{w.capacity} registered
            </p>
            <p className={t.brandText}>{status(w)}</p>
          </div>
          <p className="whitespace-pre-wrap">{w.description}</p>
          {w.fee > 0 && (
            <p>
              Arrange payment with the host. Registration does not collect
              payment.
            </p>
          )}
          {workshops && !w.cancelled && (
            <button
              className="button-secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href);
                  setCopy("Link copied");
                } catch {
                  setCopy(location.href);
                }
              }}
            >
              Copy workshop link
            </button>
          )}
          <p>{copy}</p>
          {review ? (
            <div className="surface-card p-4 space-y-3">
              <p>
                {actions[review]} · {w.title}?
              </p>
              {review === "join" && (
                <p>The host will see your name and email if available.</p>
              )}
              {review === "cancel" && (
                <p>This cannot be undone. Studio bookings remain separate.</p>
              )}
              <button
                className={t.btnPrimary}
                disabled={busy}
                onClick={confirm}
              >
                Confirm {actions[review].toLowerCase()}
              </button>
              <button
                disabled={busy}
                className="button-secondary"
                onClick={() => setReview(undefined)}
              >
                Go back
              </button>
            </div>
          ) : (
            options(w, workshops).map((a) =>
              !user?.role ? (
                <Link
                  key={a}
                  className={t.btnPrimary}
                  href={(user ? "/onboarding" : "/login") + "?next=" + next}
                >
                  {user ? "Complete profile" : "Sign in"} to register
                </Link>
              ) : (
                <button
                  key={a}
                  className={
                    a === "cancel" || a === "leave"
                      ? "button-secondary"
                      : t.btnPrimary
                  }
                  onClick={() => setReview(a)}
                >
                  {actions[a]}
                </button>
              ),
            )
          )}
          {w.hosting && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">
                Participants ({w.going})
              </h2>
              <button className={t.link} onClick={reload}>
                Refresh roster
              </button>
              {roster.failed && <p>Couldn’t load participants.</p>}
              {roster.data?.map((s, i) => (
                <div key={i} className="surface-card p-4">
                  {s.student.name} · {s.student.email || "No email"}
                  <p>{when(s.joinedAt)}</p>
                </div>
              ))}
            </section>
          )}
        </>
      )}
    </>
  );
}
