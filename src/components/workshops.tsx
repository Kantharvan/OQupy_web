"use client";
import { Cover, Schedule, hints, presets, Availability } from '@/components/workshop-design';
import { HostTools } from './workshop-host';
import { workshopCalendar } from "@/lib/workshop-calendar";
import { usePayments } from "@/lib/workshop-payments";
import { BookingPanel } from "@/components/booking/booking-panel";
import type { Studio } from "@/lib/api/studios";
import { priceLabel } from "@/lib/booking/price";
import { Suspense, useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useFeatures } from "@/context/FeatureContext";
import { SiteHeader } from "@/components/ui/site-header";
import { useRead } from "@/lib/api/use-read";
import { apiRequest } from "@/lib/api/client";
import {
  actions,
  directions,
  useStudioSearch,
  type WorkshopRequest,
  blank,
  labels,
  options,
  payload,
  previewDetails,
  price,
  status,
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
export function WorkshopPage({
  id,
  invite,
}: {
  id?: string;
  invite?: Workshop | null;
}) {
  const { user, isLoading } = useAuth();
  const { workshops, resolved } = useFeatures();
  // Keep the first detail request alive while flags load. Actions still use real access.
  const detailKey = id && !resolved ? true : workshops;
  return (
    <>
      <SiteHeader hideTabs={!!id} />
      <main
        className="mx-auto w-full max-w-2xl p-5 pb-10 space-y-5 break-words"
        key={(user?.id ?? "guest") + String(detailKey) + (id ?? "")}
      >
        {invite && !user ? (
          <Invite w={invite} />
        ) : isLoading ? (
          <p>Loading…</p>
        ) : id ? (
          <Detail id={id} />
        ) : (
          <Browse />
        )}
      </main>
    </>
  );
}
function Browse() {
  const { user } = useAuth();
  const { workshops, hosting } = useFeatures();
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
    workshops && hosting && (user?.role === "instructor" || user?.role === "studio_owner");
  return (
    <>
      {create && <button className={t.link} onClick={()=>setCreate(false)}>← Back to workshops</button>}
      <h1 className="text-4xl font-bold tracking-tight">
        {create ? "Host a workshop" : "Workshops"}
      </h1>
      {host && !create && (
        <button
          className={t.btnPrimary}
          onClick={() => setCreate(!create)}
        >
          Host a workshop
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
            {w.venue} · {w.testPayment ? "Test · " : ""}
            {price(w.fee)}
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
  const { paidHosting } = useFeatures();
  const { user } = useAuth();
  const [mode, choose] = useState("external");
  const [studio, select] = useState<Studio>();
  const [request, reserve] = useState<WorkshopRequest>();
  const studios = useStudioSearch<Studio>(apiRequest, mode === "new");
  const [d, set] = useState(blank);
  const [busy, wait] = useState(false);
  const [error, say] = useState("");
  const [unknown, check] = useState(false);
  const lock = useRef(false);
  const slots = useRead<Slot[]>(apiRequest, mode === "existing" ? "/workshops/venues" : "");
  const router = useRouter();
  async function publish() {
    if (lock.current) return;
    let body;
    try {
      if (!paidHosting && Number(d.fee) > 0)
        throw Error("Paid hosting unavailable. Reset the fee to zero.");
      body = payload(d, mode === "new");
      if (mode === "new") {
        if (!studio) throw Error("Choose a studio.");
        reserve(body);
        window.scrollTo(0, 0);
        return;
      }
      if (mode === "existing" && !d.bookingId)
        throw Error("Choose a confirmed booking.");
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
  const summary = previewDetails(d, mode, slots.data);
  const field = (k: keyof typeof labels) => {
    const props = {
      value: d[k],
      placeholder: hints[k],
      "aria-label": labels[k],
      required: true,
      className: t.inputField + " w-full mt-2 font-normal text-base",
      onChange: (e: { target: { value: string } }) => {
        set({ ...d, [k]: e.target.value });
        say("");
      },
    };
    return (
      <label key={k} className="block min-w-0 text-sm font-semibold">
        {k === "date" ? "Date" : k === "time" ? "Start time (IST)" : labels[k]}
        {k === "description" ? (
          <textarea rows={3} {...props} maxLength={1500} />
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
  };
  const chips = (k: keyof typeof presets) => (
    <div className="flex flex-wrap gap-2">
      {presets[k].map((v) => (
        <button
          key={v}
          type="button"
          className="workshop-chip"
          aria-pressed={d[k] === v}
          onClick={() => {
            set({ ...d, [k]: v });
            say("");
          }}
        >
          {k === "minutes" ? v + " min" : v}
        </button>
      ))}
    </div>
  );
  const heading = (n: string, title: string) => (
    <h2 className="text-xl font-bold tracking-tight pt-2">
      <span className="mr-3 text-brand-soft text-sm">{n}</span>
      {title}
    </h2>
  );
  if (request && studio)
    return (
      <section className="space-y-4">
        <button className={t.link} onClick={() => reserve(undefined)}>
          ← Edit workshop
        </button>
        <h2 className="text-2xl font-semibold">{studio.name}</h2>
        <p>
          {studio.location} · {request.title}
        </p>
        <p>
          Studio rental is separate from the workshop fee. Your draft stays
          private until you publish after approval.
        </p>
        <Suspense fallback={<p>Loading availability…</p>}>
          <BookingPanel key={studio.id} studio={studio} workshop={request} />
        </Suspense>
      </section>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void publish();
      }}
    >
      <fieldset disabled={busy || unknown} className="space-y-4 min-w-0">
        {d.poster && <Poster data={d.poster} />}
        <Cover {...d} />
        <label className="workshop-chip inline-flex items-center focus-within:outline">
          {d.poster ? "Change poster" : "+ Add poster"}
          <input
            aria-label="Workshop poster (optional)"
            className="sr-only"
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
        {heading("01", "Workshop details")}
        {field("title")}
        {field("category")}
        {chips("category")}
        {field("level")}
        {field("description")}
        {heading("02", "Where & when")}
        <div className="flex gap-2 flex-wrap">
          {[
            ...(user?.role === "instructor" ? [["new", "Book a studio"]] : []),
            ["existing", "Use an existing booking"],
            ["external", "External venue"],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === mode}
              className="workshop-chip"
              onClick={() => {
                choose(key);
                set({ ...d, bookingId: "" });
                say("");
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {mode === "existing" && (
          <label className="block">
            Venue
            <select
              required
              className={t.inputField}
              value={d.bookingId}
              onChange={(e) => set({ ...d, bookingId: e.target.value })}
            >
              <option value="">
                {slots.failed
                  ? "Bookings unavailable"
                  : slots.data?.length
                    ? "Choose a private booking"
                    : "No confirmed private bookings"}
              </option>
              {slots.data?.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.studioName} · {when(s.dateTime)} · {s.durationHours} h
                </option>
              ))}
            </select>
          </label>
        )}
        {mode === "external" && (
          <p>Use a venue you’ve arranged. This address will be public.</p>
        )}
        {mode === "new" && (
          <section className="space-y-3">
            <label>
              Search studios
              <input
                className={t.inputField}
                value={studios.term}
                onChange={(e) => {
                  select(undefined);
                  studios.search(e.target.value);
                }}
              />
            </label>
            {studios.failed ? (
              <button type="button" onClick={studios.retry}>
                Retry studio search
              </button>
            ) : !studios.rows ? (
              <p>Finding studios…</p>
            ) : !studios.rows.length ? (
              <p>No matching studios</p>
            ) : (
              studios.rows.map((s) => (
                <button
                  type="button"
                  key={s.id}
                  className={
                    "surface-card block text-left w-full p-4 " +
                    (studio?.id === s.id ? "ring-2 ring-brand" : "")
                  }
                  aria-pressed={studio?.id === s.id}
                  onClick={() => {
                    select(s);
                    say("");
                  }}
                >
                  <strong>{s.name}</strong> · {priceLabel(s.price)}
                  <p>{s.location}</p>
                </button>
              ))
            )}
            {studios.previous && (
              <button
                type="button"
                onClick={() => {
                  select(undefined);
                  studios.previous?.();
                }}
              >
                Previous studios
              </button>
            )}
            {studios.next && (
              <button
                type="button"
                onClick={() => {
                  select(undefined);
                  studios.next?.();
                }}
              >
                More studios
              </button>
            )}
          </section>
        )}
        {mode === "external" && (
          <>
            {field("venue")}
            <div className="grid gap-3 grid-cols-2">
              {field("date")}
              {field("time")}
            </div>
            {field("minutes")}
            {chips("minutes")}
          </>
        )}
        {heading("03", "Spots & pricing")}
        {field("capacity")}
        {paidHosting || Number(d.fee) > 0 ? (
          field("fee")
        ) : (
          <p>Free to attend</p>
        )}
        {paidHosting && (
          <p>
            A fee above ₹0 requires Razorpay test checkout. No real money will
            be collected.
          </p>
        )}
        {summary && (
          <section className="surface-card p-5 space-y-2">
            <h2 className="eyebrow">Before you publish</h2>
            {summary.map((line, index) => (
              <p
                key={index}
                className={
                  index === 0 ? "font-bold text-xl" : "text-text-secondary"
                }
              >
                {line}
              </p>
            ))}
          </section>
        )}
        <p>
          {mode === "new"
            ? "Next, choose a time and explicitly request the studio. The workshop stays private until you publish it."
            : "Publishing opens registration."}
        </p>
        <button className={t.btnPrimary + " w-full"}>
          {busy && !unknown
            ? "Publishing…"
            : mode === "new"
              ? "Choose studio time"
              : "Publish workshop"}
        </button>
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
      className="rounded-3xl w-full h-auto max-h-[77svh] object-contain"
      src={"data:image/jpeg;base64," + data}
      alt="Workshop poster"
    />
  );
}
function Detail({ id }: { id: string }) {
  const { user } = useAuth();
  const { workshops, hosting, resolved: accessResolved } = useFeatures();
  const {
    w,
    failed,
    refreshingTitle,
    roster,
    phone,
    setPhone,
    consent,
    allow,
    clearContact,
    say,
    review,
    setReview,
    busy,
    message,
    confirm,
    reload,
  } = useWorkshop(apiRequest, id);

  const next = encodeURIComponent("/workshops/" + id);
  const dialog = useRef<HTMLDialogElement>(null);
  const joining = review === "join";
  const ticket =
    w?.joined &&
    !w.checkedIn &&
    !w.cancelled &&
    !w.draft &&
    !w.hosting &&
    w.pass;
  useEffect(() => {
    const node = dialog.current;
    if (!joining || !node) return;
    node.showModal();
    return () => node.close();
  }, [joining]);
  useEffect(() => {
    if (ticket) window.scrollTo(0, 0);
  }, [ticket]);
  const canJoin = w && user?.role && options(w, workshops).includes("join");
  function backToInvite() {
    if (busy) return;
    clearContact();
    say("");
    setReview(undefined);
  }
  const sheet = w && user && joining && (
    <dialog
      className="registration-sheet"
      ref={dialog}
      aria-labelledby="registration-title"
      onCancel={(e) => {
        e.preventDefault();
        backToInvite();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) backToInvite();
      }}
    >
      <section className="p-5 space-y-4">
        <header className="flex items-center justify-between gap-2">
          <h2
            id="registration-title"
            className="text-2xl font-extrabold tracking-tight"
          >
            Confirm your spot
          </h2>
          <button
            aria-label="Go back"
            disabled={busy}
            onClick={backToInvite}
            className="rounded-full size-11 text-2xl bg-bg-card border border-border"
          >
            ×
          </button>
        </header>
        <div className="rounded-2xl bg-brand/10 p-4 space-y-1">
          <h3 className="text-xl font-bold">{w.title}</h3>
          <p className="text-sm font-semibold">
            {when(w.startsAt)} · {w.minutes} min
          </p>
          <p className="text-sm">{w.venue}</p>
          <div className="flex justify-between border-t border-brand/30 mt-3 pt-3">
            <span>1 spot</span>
            <strong>Free</strong>
          </div>
        </div>
        <p className="text-sm text-text-secondary">
          The host will see your name and email if available.
        </p>
        {w.contactAllowed && (
          <>
            <label className="flex gap-3 items-center border-t border-border pt-3 text-sm">
              <input
                className="size-5 shrink-0 accent-brand"
                type="checkbox"
                disabled={busy}
                checked={consent}
                onChange={(e) => {
                  allow(e.target.checked);
                  setPhone("");
                  say("");
                }}
              />
              Share my WhatsApp number with the host for this workshop only
              (optional)
            </label>
            {consent && (
              <input
                disabled={busy}
                type="tel"
                className={t.inputField + " w-full"}
                aria-label="WhatsApp number"
                placeholder="10-digit Indian number"
                maxLength={10}
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  say("");
                }}
              />
            )}
          </>
        )}
        {message && <p role="alert">{message}</p>}

        <button
          className={t.btnPrimary + " w-full"}
          disabled={busy}
          onClick={confirm}
        >
          {busy ? "Registering…" : "Confirm registration"}
        </button>
      </section>
    </dialog>
  );
  if (w && !user && w.publicLink) return <Invite w={w} />;
  return (
    <>
      {sheet}
      {!joining &&
        message &&
        (!ticket || !message.startsWith("Registration confirmed")) && (
          <p role="status">{message}</p>
        )}
      {!w || !user ? (
        failed || !!w ? (
          <>
            <p>
              This invite may be private, expired or unavailable. Try the
              account you were invited with.
            </p>
            {!user && <Link href={"/login?next=" + next}>Sign in</Link>}
            <button className="button-secondary" onClick={reload}>
              Retry
            </button>
          </>
        ) : (
          <p role="status">
            {refreshingTitle ? `Updating ${refreshingTitle}…` : "Loading…"}
          </p>
        )
      ) : (
        <>
          {w.joined && !w.pass && options(w, workshops).includes("leave") && (
            <h2 className="text-3xl font-extrabold">You’re in! 🎉</h2>
          )}
          {ticket ? (
            <WorkshopPass w={w} pass={ticket} reload={reload} />
          ) : (
            <>
              {w.poster && <Poster data={w.poster} />}
              <Cover {...w} />
              <Schedule w={w} />
              {!canJoin && (
                <div className="border-t border-border pt-4">
                  <Availability w={w} />
                  <p className="text-sm text-text-secondary">
                    {w.going}/{w.capacity} registered
                  </p>
                </div>
              )}
            </>
          )}
          {w.fee > 0 && <Payments w={w} reload={reload} />}
          {w.draft && !w.cancelled && (
            <div className="surface-card p-4">
              <p>
                Private draft saved.{" "}
                {w.awaitingApproval
                  ? "Your booking request is with the studio. Return to My workshops after approval."
                  : "Review the details before publishing."}
              </p>
              <button className={t.link} onClick={reload}>
                Refresh booking status
              </button>
            </div>
          )}
          {user?.role &&
            accessResolved &&
            !workshops &&
            !w.hosting &&
            !w.joined &&
            w.open && (
              <p role="status">
                Registration isn’t available for this account yet.
              </p>
            )}
          {joining ? null : review ? (
            <div className="surface-card p-4 space-y-3">
              <h2 className="text-xl font-bold">
                {actions[review]} · {w.title}?
              </h2>
              {w.testPayment && (review === "leave" || review === "cancel") && (
                <p>The host must process any test refunds separately.</p>
              )}
              {review === "cancel" && (
                <p>This cannot be undone. Studio bookings remain separate.</p>
              )}
              <button
                className={t.btnPrimary + " w-full"}
                disabled={busy}
                onClick={confirm}
              >
                {busy
                  ? "Saving…"
                  : review === "leave"
                    ? "Confirm withdrawal"
                    : "Confirm " + actions[review].toLowerCase()}
              </button>
              <button
                disabled={busy}
                className="button-secondary"
                onClick={() => {
                  clearContact();
                  setReview(undefined);
                }}
              >
                Go back
              </button>
            </div>
          ) : (
            options(w, workshops)
              .filter((a) => a !== "join" || !canJoin)
              .filter((a) => hosting || (a !== "publish" && a !== "open"))
              .map((a) =>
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
                        : t.btnPrimary + " w-full"
                    }
                    onClick={() => setReview(a)}
                  >
                    {actions[a]}
                  </button>
                ),
              )
          )}
          {w.joined &&
            !w.cancelled &&
            !w.checkedIn &&
            !w.pass &&
            !w.hosting &&
            options(w, workshops).includes("leave") && (
              <p className="surface-card p-4">
                Your spot is saved.{" "}
                <Link className={t.link} href="/workshops">
                  Find it in My workshops
                </Link>
              </p>
            )}
          <section className="space-y-2">
            <h2 className="text-xl font-semibold">About the workshop</h2>
            <p className="whitespace-pre-wrap text-text-secondary">
              {w.description}
            </p>
          </section>
          {w.publicLink ? (
            <ShareInvite w={w} />
          ) : (
            w.hosting &&
            !w.draft &&
            !w.cancelled && (
              <p className="text-sm text-text-secondary">
                Public sharing is off. Only eligible accounts can view this
                workshop.
              </p>
            )
          )}
          {canJoin && (
            <div className="workshop-dock">
              <div>
                <strong className="text-xl">Free</strong>
                <p className="text-sm text-text-secondary">{status(w)}</p>
              </div>
              <button
                className={t.btnPrimary + " grow"}
                onClick={() => {
                  say("");
                  setReview("join");
                }}
              >
                Register
              </button>
            </div>
          )}
          {w.hosting && !w.draft && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">
                Participants ({w.going})
              </h2>
              <button className={t.link} onClick={reload}>
                Refresh roster
              </button>
              {!roster.data && !roster.failed && (
                <p role="status">Loading participants…</p>
              )}
              {roster.failed && <p>Couldn’t load participants.</p>}
              {roster.data && (
                <HostTools
                  key={w.id}
                  w={w}
                  rows={roster.data}
                  reload={reload}
                  say={say}
                />
              )}
            </section>
          )}
        </>
      )}
    </>
  );
}

function Payments({ w, reload }: { w: Workshop; reload: () => void }) {
  const { user } = useAuth();
  const { payments } = useFeatures();
  const panel = usePayments(w, apiRequest, !!user?.role, payments, reload);
  return (
    <section aria-label="Test payments" className="surface-card p-4 space-y-3">
      {panel.notes.map((note, i) => (
        <p
          className={i === 0 ? "font-bold text-brand-soft" : "text-sm"}
          key={i}
        >
          {note}
        </p>
      ))}
      {panel.message && <p role="status">{panel.message}</p>}
      {panel.login && (
        <Link
          className="button-primary w-full"
          href={
            (user ? "/onboarding" : "/login") +
            "?next=" +
            encodeURIComponent("/workshops/" + w.id)
          }
        >
          {user ? "Complete profile" : "Sign in"} to register
        </Link>
      )}
      {panel.url && (
        <a
          href={panel.url}
          className="button-primary w-full"
          target="_blank"
          rel="noopener noreferrer"
        >
          Open Razorpay test checkout ↗
        </a>
      )}
      {panel.choices.map((c) => (
        <button
          type="button"
          key={c.label}
          className={
            (c.secondary ? "button-secondary" : "button-primary") +
            " w-full break-all"
          }
          disabled={panel.busy}
          onClick={() => panel.trigger(c)}
        >
          {c.label}
        </button>
      ))}
    </section>
  );
}

function ShareInvite({ w }: { w: Workshop }) {
  const [notice, setNotice] = useState("");
  async function share(native: boolean) {
    const url = new URL("/workshops/" + w.id, window.location.origin).href;
    if (native && navigator.share) {
      try {
        await navigator.share({
          title: w.title,
          text: w.title + " · " + when(w.startsAt),
          url,
        });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied");
    } catch {
      setNotice(url);
    }
  }
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        <button className="button-secondary" onClick={() => void share(true)}>
          Share workshop ↗
        </button>
        <button className={t.link} onClick={() => void share(false)}>
          Copy workshop link
        </button>
      </div>
      {notice && (
        <p role="status" className="select-all text-sm">
          {notice}
        </p>
      )}
    </div>
  );
}

function Invite({ w }: { w: Workshop }) {
  const path = "/workshops/" + w.id;
  const [now] = useState(() => Date.now());
  const available =
    Date.parse(w.startsAt) > now &&
    w.open &&
    !w.cancelled &&
    !w.draft &&
    w.going + (w.held ?? 0) < w.capacity &&
    (w.fee === 0 ||
      (w.testPayment && Date.parse(w.startsAt) - now > 30 * 60000));
  return (
    <article className="space-y-5">
      {w.poster && <Poster data={w.poster} />}
      <Cover {...w} />
      <Schedule w={w} />
      <section className="space-y-2">
        <h2 className="text-xl font-semibold">About the workshop</h2>
        <p className="whitespace-pre-wrap text-text-secondary">
          {w.description}
        </p>
      </section>
      <ShareInvite w={w} />
      <footer className="workshop-dock flex-wrap">
        <div>
          <strong className="text-xl">
            {w.testPayment ? "Test · " : ""}
            {price(w.fee)}
          </strong>
          <p className="text-sm text-text-secondary">{status(w)}</p>
        </div>
        {w.testPayment && (
          <p className="text-sm text-text-secondary">
            Razorpay test mode · No real money changes hands.
          </p>
        )}
        {available ? (
          <Link
            className="button-primary grow"
            href={"/login?next=" + encodeURIComponent(path)}
          >
            Sign in to register
          </Link>
        ) : (
          Date.parse(w.startsAt) > now &&
          w.open &&
          !w.cancelled &&
          !w.draft &&
          w.going + (w.held ?? 0) < w.capacity && (
            <p>Registration unavailable</p>
          )
        )}
      </footer>
    </article>
  );
}

function WorkshopPass({
  w,
  pass,
  reload,
}: {
  w: Workshop;
  pass: NonNullable<Workshop["pass"]>;
  reload: () => void;
}) {
  const { google, ics } = workshopCalendar(w);
  return (
    <section aria-label="Workshop pass" className="space-y-4">
      <header className="text-center space-y-1">
        <h1 className="text-4xl font-extrabold tracking-tight">
          You’re in! 🎉
        </h1>
        <p role="status" className="text-text-secondary">
          Registration confirmed for {pass.name}
        </p>
      </header>
      <div className="surface-card overflow-hidden">
        <div className="p-5 bg-brand/15 space-y-1">
          <h2 className="eyebrow">Your workshop pass</h2>
          <h3 className="text-2xl font-extrabold tracking-tight">{w.title}</h3>
          <p className="text-sm font-semibold">
            {when(w.startsAt)} · {w.minutes} min
          </p>
          <p className="text-sm">{w.venue}</p>
        </div>
        <div className="p-4 text-center space-y-2 border-t-2 border-dashed border-brand/40">
          {pass.qr.startsWith("data:image/png;base64,") && (
            <Image
              unoptimized
              src={pass.qr}
              width={180}
              height={180}
              className="mx-auto rounded-xl"
              alt="Private workshop QR code"
            />
          )}
          <p className="font-mono tracking-widest font-bold">{pass.code}</p>
          <p className="text-sm text-text-secondary">
            Keep this pass private. Show it at check-in.
          </p>
        </div>
      </div>
      <div className="workshop-actions grid grid-cols-2 gap-2 text-center">
        <a
          className="button-primary col-span-2"
          target="_blank"
          rel="noopener noreferrer"
          href={directions(w.venue)}
        >
          Get directions ↗
        </a>
        <a
          className="button-secondary"
          target="_blank"
          rel="noopener noreferrer"
          href={google}
        >
          Google Calendar
        </a>
        <a
          className="button-secondary"
          title="Download calendar file (.ics)"
          download="openbee-workshop.ics"
          href={"data:text/calendar;charset=utf-8," + encodeURIComponent(ics)}
        >
          Apple Calendar
        </a>
      </div>
      <button className={t.link + " w-full min-h-11"} onClick={reload}>
        Refresh pass
      </button>
    </section>
  );
}
