import { useEffect, useRef, useState } from "react";
import { when, type Workshop } from "./workshops";
import { useRead, type Transport } from "./api/use-read";

const labels = {
  pending: "Awaiting test payment",
  paid: "Test payment verified",
  review: "Host review required",
  refunding: "Refund pending confirmation",
  refunded: "Test refund processed",
  expired: "Checkout expired",
};
type Payment = {
  id: string;
  amount: number;
  name?: string;
  reference?: string;
  state: keyof typeof labels;
  expiresAt: string;
  url?: string;
};
type Choice = { label: string; secondary?: boolean } & (
  { run: () => void } | { submit: "check" | "refund" | "start"; id?: string }
);

export function usePayments(
  w: Workshop,
  request: Transport,
  signedIn: boolean,
  enabled: boolean,
  reload: () => void,
) {
  const path = "/workshops/" + w.id + "/payments";
  const [revision, refresh] = useState(0);
  const { data, failed } = useRead<Payment[]>(
    request,
    signedIn && w.testPayment ? path : "",
    revision,
  );
  const [review, ask] = useState<Payment | "start">();
  const [link, setLink] = useState<string>();
  const [message, say] = useState("");
  const [busy, wait] = useState(false);
  const lock = useRef(false);
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    if (!data?.some((p) => p.state === "pending")) return;
    const timer = setInterval(() => tick(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [data]);
  function trigger(choice: Choice) {
    if ("submit" in choice) void send(choice.submit, choice.id);
    else choice.run();
  }
  const choices: Choice[] = [];
  const notes: string[] = [];
  const active =
    w.open &&
    !w.cancelled &&
    !w.draft &&
    !w.joined &&
    !w.hosting &&
    w.going < w.capacity;
  const cutoff = Date.parse(w.startsAt) - 30 * 60000;
  const allowed = enabled && active && w.testPayment === true;
  const current = data?.find(
    (p) =>
      p.state === "pending" ||
      p.state === "paid" ||
      p.state === "refunding" ||
      p.state === "review",
  );
  const retry = () => {
    ask(undefined);
    refresh((n) => n + 1);
  };
  async function send(action: "start" | "refund" | "check", id?: string) {
    if (lock.current || (action === "start" && !allowed)) return;
    lock.current = true;
    wait(true);
    say("");
    setLink(undefined);
    ask(undefined);
    try {
      const result = await request<Payment>(
        path + (id ? "/" + id + "/" + action : ""),
        { method: "POST", body: { confirm: true } },
      );
      if (action === "start" && result.state === "pending") {
        if (
          !result.url ||
          !/^https:\/\/(rzp\.io|rzp\.in|razorpay\.com)\//.test(result.url) ||
          result.amount !== w.fee * 100
        )
          throw Error();
        setLink(result.url);
        retry();
      } else if (result.state === "pending") {
        say("Still waiting for Razorpay. Check again after checkout.");
        retry();
      } else reload();
    } catch {
      say(
        action === "refund"
          ? "Refund unconfirmed. Check the payment and test balance in Razorpay before retrying here."
          : "Couldn’t confirm. Check the latest status before retrying. Seats may be held by other students.",
      );
      retry();
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  if (!w.testPayment)
    notes.push(
      "Registration unavailable for this older fee listing. Contact the host.",
    );
  else {
    notes.push("Razorpay test mode · No real money changes hands.");
    if (w.hosting)
      notes.push(
        "Refunds require your confirmation. The seat stays registered until Razorpay processes the refund.",
      );
    if (!enabled && active && signedIn)
      notes.push("New test payments are paused.");
    if (failed) {
      notes.push("Couldn’t load payment history.");
      choices.push({ label: "Retry payment history", run: retry });
    } else if (signedIn && !data) notes.push("Checking payments…");
    else if (data) {
      for (const p of data) {
        const expired = p.state === "pending" && Date.parse(p.expiresAt) <= now;
        notes.push(
          [
            p.name,
            "₹" + p.amount / 100,
            expired ? labels.expired : labels[p.state],
            p.reference,
          ]
            .filter(Boolean)
            .join(" · "),
        );
        if (w.hosting && ["review", "paid", "refunding"].includes(p.state))
          choices.push({
            label:
              (p.state === "refunding" ? "Check or retry refund" : "Refund") +
              " · " +
              (p.name || "Member") +
              " · " +
              p.reference,
            run: () => ask(p),
            secondary: true,
          });
        if (!w.hosting && p.state === "pending") {
          if (!expired)
            notes.push(
              "Seat held until " +
                when(p.expiresAt) +
                ". Return here after checkout to verify.",
            );
          choices.push({
            label: "Check payment status",
            submit: "check",
            id: p.id,
            secondary: true,
          });
        }
      }
      const canStart =
        allowed &&
        (!current || current.state === "pending") &&
        (now < cutoff || (!!current && Date.parse(current.expiresAt) > now));
      if (allowed && !canStart && now >= cutoff && !current)
        notes.push("Checkout closed 30 minutes before the workshop.");
      if (
        canStart &&
        (!link || !current || Date.parse(current.expiresAt) <= now)
      ) {
        const resume = current && Date.parse(current.expiresAt) > now;
        choices.push({
          label: resume
            ? "Resume test checkout"
            : "Review test payment · ₹" + w.fee,
          run: () => ask("start"),
        });
      }
      if (w.hosting)
        choices.push({
          label: "Refresh payments",
          run: reload,
          secondary: true,
        });
      if (review && (review !== "start" || canStart)) {
        choices.length = 0;
        notes.push(
          review === "start"
            ? "Reserve one place for 30 minutes. Only a verified test payment registers you. The host can see your name and email."
            : "Refund ₹" +
                review.amount / 100 +
                " to " +
                (review.name || "this member") +
                "? " +
                review.reference,
        );
        choices.push({
          label:
            review === "start"
              ? "Confirm test payment · ₹" + w.fee
              : "Confirm test refund",
          submit: review === "start" ? "start" : "refund",
          id: review === "start" ? undefined : review.id,
        });
        choices.push({
          label: "Go back",
          secondary: true,
          run: () => ask(undefined),
        });
      }
    }
  }
  return {
    trigger,
    notes,
    choices,
    busy,
    message,
    say,
    url:
      allowed &&
      current?.state === "pending" &&
      Date.parse(current.expiresAt) > now
        ? link
        : undefined,
    login: active && !!w.testPayment && !signedIn,
  };
}
