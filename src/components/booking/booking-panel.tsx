"use client";
import type { WorkshopRequest } from "@/lib/workshops";
import { apiRequest } from "@/lib/api/client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useFeatures } from "@/context/FeatureContext";
import { useAuth } from "@/context/AuthContext";
import {
  getStudioAvailability,
  type AvailabilityResponse,
  type Studio,
} from "@/lib/api/studios";
import { createBooking } from "@/lib/api/bookings";
import { hourlyRate, money, priceLabel } from "@/lib/booking/price";
import {
  slotISO,
  studioToday,
  timeOptions,
  timeLabel,
  validDuration,
  durationLabel,
} from "@/lib/booking/availability";

export function BookingPanel({
  studio,
  workshop,
}: {
  studio: Studio;
  workshop?: WorkshopRequest;
}) {
  const router = useRouter();
  const lock = useRef(false);
  const [uncertain, setUncertain] = useState(false);
  const params = useSearchParams();
  const { user, isLoading: authLoading } = useAuth();
  const today = studioToday();
  const initialDate = params.get("date") || "";
  const [date, setDate] = useState(
    /^\d{4}-\d{2}-\d{2}$/.test(initialDate) && initialDate >= today
      ? initialDate
      : "",
  );
  const [durationInput, setDurationInput] = useState(() => {
    const restored = Number(params.get("duration"));
    return validDuration(restored) ? String(restored) : "1";
  });
  const duration = Number(durationInput);
  const durationValid = validDuration(duration);
  const [time, setTime] = useState(params.get("time") || "");
  const [availability, setAvailability] = useState<AvailabilityResponse | null>(
    null,
  );
  const [error, setError] = useState("");
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [event, setEvent] = useState(workshop?.title ?? "");
  const { workshops, hosting } = useFeatures();
  const mayPublish = !workshops || hosting;
  const [isPublic, setIsPublic] = useState(false);
  function changeDate(value: string) {
    if (value === date) return;
    setDate(value);
    setTime("");
    setAvailability(null);
    setError("");
    setLoading(!!value);
  }
  const rate = hourlyRate(studio.price);
  const isInstructor = user?.role === "instructor";
  useEffect(() => {
    if (!date) return;
    let active = true;
    getStudioAvailability(studio.id, date)
      .then((data) => {
        if (active) {
          setAvailability(data);
          setError("");
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Availability could not be loaded",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [studio.id, date, retry]);
  const options =
    availability?.date === date && !error && durationValid
      ? timeOptions(availability, duration)
      : [];
  const selectionValid =
    durationValid &&
    !loading &&
    options.some((s) => s.time === time && s.available);
  const canBook =
    selectionValid &&
    rate !== null &&
    !!event.trim() &&
    !!user &&
    user.role !== "studio_owner" &&
    !!user.role &&
    !uncertain &&
    !sending;
  const nextQuery = new URLSearchParams();
  if (date) nextQuery.set("date", date);
  if (time) nextQuery.set("time", time);
  nextQuery.set("duration", String(duration));
  const next = `/studios/${encodeURIComponent(studio.name)}?${nextQuery}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canBook || rate === null || lock.current) return;
    lock.current = true;
    setSending(true);
    setFormError("");
    try {
      if (workshop) {
        const result = await apiRequest<{
          id: string;
          booking: {
            status: string;
            bookedBy: string;
            studioId: string;
            isPublic: boolean;
          };
        }>("/workshops/request", {
          method: "POST",
          body: {
            ...workshop,
            studioId: studio.id,
            dateTime: slotISO(date, time),
            durationHours: duration,
          },
        });
        if (
          !result.id ||
          result.booking?.bookedBy !== user?.id ||
          result.booking?.studioId !== studio.id ||
          result.booking.isPublic !== false ||
          result.booking.status !== "AwaitingApproval"
        )
          throw Error("Unexpected response");
        setUncertain(true);
        router.replace("/workshops/" + result.id);
        return;
      }
      await createBooking({
        studioId: studio.id,
        bookingType: isInstructor ? "instructor_event" : "student_practice",
        eventName: event.trim(),
        dateTime: slotISO(date, time),
        durationHours: duration,
        isPublic: isInstructor ? mayPublish && isPublic : undefined,
        paymentStatus: "Pending",
        paymentAmount: Math.round(rate * duration * 100) / 100,
      });
      setSubmitted(true);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Booking could not be requested";
      if (workshop && !/conflict|already booked|overlap/i.test(message)) {
        setUncertain(true);
        setFormError(
          "Request unconfirmed. Check My workshops and your studio bookings before trying again.",
        );
        return;
      }
      setFormError(
        /conflict|already booked|overlap/i.test(message)
          ? "That time was just taken. Choose another available time."
          : message,
      );
      setTime("");
      setLoading(true);
      setRetry((n) => n + 1);
    } finally {
      lock.current = false;
      setSending(false);
    }
  }

  if (submitted)
    return (
      <section className="booking-panel" role="status">
        <p className="eyebrow">REQUEST SENT</p>
        <h2 className="text-3xl mt-3">You’re one step closer.</h2>
        <p className="mt-4 text-stone-300 leading-7">
          Your booking is awaiting approval. No payment has been taken. Check
          your bookings for the latest status.
        </p>
        <Link className="button-primary mt-6" href="/dashboard/bookings">
          View my bookings →
        </Link>
      </section>
    );
  return (
    <aside id="availability" className="booking-panel" aria-label="Booking">
      <div className="flex justify-between gap-4 items-start">
        <div>
          <h2 className="text-2xl font-semibold">Check availability</h2>
        </div>
      </div>
      <p className="text-xl font-semibold mt-4">{priceLabel(studio.price)}</p>
      <p className="text-sm text-stone-400 mt-2">
        Choose your date and time. All times are IST.
      </p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-5">
        <div>
          <div
            role="group"
            aria-label="Quick dates in IST"
            className="booking-days"
          >
            {[0, 1, 2, 3].map((offset) => {
              const day = new Date(today + "T00:00:00Z");
              day.setUTCDate(day.getUTCDate() + offset);
              const value = day.toISOString().slice(0, 10);
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={date === value}
                  className={
                    date === value ? "choice choice-selected" : "choice"
                  }
                  onClick={() => changeDate(value)}
                >
                  {offset === 0
                    ? "Today"
                    : day.toLocaleDateString("en-IN", {
                        timeZone: "UTC",
                        weekday: "short",
                      })}
                  <b>
                    {day.toLocaleDateString("en-IN", {
                      timeZone: "UTC",
                      day: "numeric",
                      month: "short",
                    })}
                  </b>
                </button>
              );
            })}
          </div>
          <label className="form-field">
            Date
            <input
              type="date"
              min={today}
              value={date}
              onChange={(e) => changeDate(e.target.value)}
            />
          </label>
        </div>
        <label className="form-field">
          Session length (hours)
          <input
            type="number"
            min="0.5"
            max="24"
            step="0.5"
            required
            value={durationInput}
            aria-describedby="duration-help"
            aria-invalid={!durationValid}
            onChange={(e) => {
              setDurationInput(e.target.value);
              setTime("");
            }}
          />
          <span id="duration-help" className="text-xs text-text-secondary">
            Choose 30 minutes to 24 hours, in half-hour steps. For example, 1.5
            is 1 hour 30 min.
          </span>
        </label>
        {!durationValid && (
          <p role="alert" className="text-sm text-red-300">
            Enter a length from 0.5 to 24 hours, in 0.5-hour steps.
          </p>
        )}
        {date && durationValid && (
          <fieldset>
            <legend className="field-label">Start time</legend>
            {loading ? (
              <p role="status" className="text-sm text-stone-400">
                Checking available times…
              </p>
            ) : error ? (
              <div role="alert">
                <p className="text-sm text-red-300">
                  We couldn’t check availability.
                </p>
                <button
                  type="button"
                  className="text-brand-soft underline mt-2"
                  onClick={() => {
                    setLoading(true);
                    setRetry((n) => n + 1);
                  }}
                >
                  Retry availability
                </button>
              </div>
            ) : options.length ? (
              <>
                <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto">
                  {options.map((slot) => (
                    <button
                      type="button"
                      key={timeLabel(slot.time)}
                      disabled={!slot.available}
                      aria-label={`${timeLabel(slot.time)}${slot.reason ? ` — ${slot.reason}` : ""}`}
                      aria-pressed={time === slot.time}
                      className={`choice ${time === slot.time ? "choice-selected" : ""}`}
                      onClick={() => setTime(slot.time)}
                    >
                      {timeLabel(slot.time)}
                    </button>
                  ))}
                </div>
                {!options.some((s) => s.available) && (
                  <p className="text-sm text-stone-400 mt-3">
                    No times fit this session. Try a shorter duration or another
                    date.
                  </p>
                )}
              </>
            ) : (
              <p className="text-sm text-stone-400">
                The studio is closed on this date. Try another day.
              </p>
            )}
          </fieldset>
        )}
        {rate === null && (
          <p role="alert" className="text-sm text-amber-300">
            This studio’s price needs confirmation before it can be booked.
          </p>
        )}
        {selectionValid && rate !== null && (
          <div className="booking-total">
            <span>
              {durationLabel(duration)} × {money(rate)}
            </span>
            <strong>{money(Math.round(rate * duration * 100) / 100)}</strong>
          </div>
        )}
        {user &&
          user.role &&
          user.role !== "studio_owner" &&
          selectionValid && (
            <>
              <label className="form-field">
                {isInstructor
                  ? "Class or event name"
                  : "What’s your session for?"}
                <input
                  readOnly={!!workshop}
                  value={event}
                  onChange={(e) => setEvent(e.target.value)}
                  placeholder="e.g. Dance rehearsal"
                  maxLength={200}
                  required
                />
              </label>
              {isInstructor && mayPublish && !workshop && (
                <label className="flex gap-3 text-sm text-stone-300">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                  />
                  Open for student enrollment after approval
                </label>
              )}
            </>
          )}
        {formError && (
          <p role="alert" className="text-sm text-red-300">
            {formError}
          </p>
        )}
        {authLoading ? (
          <p role="status">Checking your session…</p>
        ) : !user ? (
          <>
            <Link
              className="button-primary w-full"
              href={`/login?next=${encodeURIComponent(next)}`}
            >
              Sign in to request booking →
            </Link>
            <p className="text-center text-xs leading-5 text-stone-400">
              Explore times freely. Sign in when you’re ready to request a
              booking.
            </p>
          </>
        ) : user.role === "studio_owner" ? (
          <p className="text-sm text-stone-300">
            Studio owners manage their schedule from the dashboard.
          </p>
        ) : !user.role ? (
          <Link
            href={`/onboarding?next=${encodeURIComponent(next)}`}
            className="button-primary"
          >
            Complete your profile to book
          </Link>
        ) : (
          <>
            <button
              className="button-primary"
              type="submit"
              disabled={!canBook}
            >
              {sending ? "Sending request…" : "Request booking →"}
            </button>
            <p className="text-center text-xs leading-5 text-stone-400">
              {workshop
                ? "Saves a private workshop draft. Publish separately after approval. No payment taken."
                : "Subject to approval. No payment is taken now."}
            </p>
          </>
        )}
      </form>
    </aside>
  );
}
