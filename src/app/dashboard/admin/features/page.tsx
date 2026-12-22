"use client";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useFeatures } from "@/context/FeatureContext";
import { apiRequest } from "@/lib/api/client";
import { getUsers, type AdminUser } from "@/lib/api/admin";
import { t } from "@/styles/tokens";
type Mode = "off" | "testers" | "everyone";
type Setting = { mode: Mode; testerIds: string[]; revision: number };
type Change = {
  id: string;
  actorId: string;
  previousMode: Mode;
  mode: Mode;
  revision: number;
  createdAt: string;
};
const labels: Record<Mode, string> = {
  off: "Off",
  testers: "Test accounts only",
  everyone: "Everyone",
};
const featureNames: Record<string, string> = {
  community: "Community",
  otp_login: "Phone OTP",
  workshops: "Workshops",
  workshop_attendance:"Workshop attendance",
  workshop_editing:"Workshop editing",
  workshop_contacts:"Workshop WhatsApp",
  workshop_passes: "Workshop passes",
  workshop_emails: "Workshop emails",
  workshop_reminders: "Workshop reminders",
  public_workshop_links: "Public workshop links",
  workshop_payments: "Workshop payments",
  paid_workshop_hosting: "Paid hosting",
};
const workshopNotes: Record<string, string> = {
  otp_login: "Show phone sign-in alongside Google. Configure SMS delivery first. Turning this off also stops verification of outstanding codes.",
  workshops: "Everyone opens attendance. Only the selected host may publish workshops or public studio events. Select no host to pause publishing.",
  workshop_attendance:"Allow the designated host to search and check in participants from one hour before start. QR requires enabled attendee passes.",
  workshop_editing:"Edit upcoming free workshops until check-in starts. Registered students receive changes only when workshop emails are enabled.",
  workshop_contacts:"Allow optional contact sharing on free registration. Include both host and students for tests. Turning this off hides numbers.",
  workshop_passes:
    "Show registered attendees a private QR pass and calendar options. A pass does not record attendance.",
  workshop_emails:
    "Email confirmations, withdrawals, cancellations and completed test refunds for new changes. Configure Amazon SES before enabling.",
  workshop_reminders:
    "Schedule emails for new registrations 24 hours and 2 hours before the start. Past reminders are skipped. Configure Amazon SES first.",
};
export default function FeaturePage() {
  const { user } = useAuth();
  const [feature, select] = useState("community");
  return user?.role === "admin" ? (
    <>
      <div className="flex flex-wrap gap-2 mb-4">
        {Object.keys(featureNames).map((k) => (
          <button
            key={k}
            className={feature === k ? t.btnPrimary : "button-secondary"}
            aria-pressed={feature === k}
            onClick={() => select(k)}
          >
            {featureNames[k]}
          </button>
        ))}
      </div>
      <Controls key={user.id + feature} feature={feature} />
    </>
  ) : (
    <p>Admin access required.</p>
  );
}
function Controls({ feature }: { feature: string }) {
  const name = featureNames[feature];
  const features = useFeatures();
  const [saved, setSaved] = useState<Setting>();
  const [mode, setMode] = useState<Mode>("off");
  const [testerIds, setTesterIds] = useState<string[]>([]);
  const publicWorkshops = feature === "workshops" && mode === "everyone";
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [history, setHistory] = useState<Change[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [setting, changes] = await Promise.all([
          apiRequest<Setting>(`/admin/features/${feature}`),
          apiRequest<{ data: Change[] }>(
            `/admin/features/${feature}/history?limit=20`,
          ),
        ]);
        const accounts: AdminUser[] = [];
        for (let page = 1; feature !== "otp_login"; page++) {
          const result = await getUsers(page, 100);
          accounts.push(...result.data);
          if (!result.data.length || accounts.length >= result.total) break;
        }
        if (!active) return;
        setSaved(setting);
        setMode(setting.mode);
        setTesterIds(setting.testerIds);
        setHistory(changes.data);
        setUsers(accounts);
      } catch {
        if (active)
          setMessage("Could not load feature settings. Reload to try again.");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [reload, feature]);
  async function save() {
    if (!saved || busy) return;
    setBusy(true);
    setMessage("");
    try {
      await apiRequest<Setting>(`/admin/features/${feature}`, {
        method: "PATCH",
        body: { mode, testerIds, expectedRevision: saved.revision },
      });
      setSaved(undefined);
      setReview(false);
      setMessage(name + " settings saved.");
      features.refresh();
      setReload((value) => value + 1);
    } catch (error) {
      // Never replay an ambiguous mutation or silently overwrite a newer revision.
      setMessage(
        `${error instanceof Error ? error.message : "Save failed"} Reload settings to check the current state before trying again.`,
      );
      setSaved(undefined);
      setReview(false);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="eyebrow">RELEASE CONTROLS</p>
        <h1 className="text-2xl font-semibold">
          Release features at your pace
        </h1>
        <p className="text-muted mt-2">
          Controls apply to supported web and mobile versions. Existing
          activities and studio bookings stay available.
        </p>
      </div>
      <section
        className={`${t.cardBox} p-6 space-y-4`}
        aria-label={name + " release"}
      >
        <h2 className="text-xl font-semibold">{name}</h2>
        <p>
          {workshopNotes[feature] ??
            (feature === "public_workshop_links"
              ? "Everyone lets anyone with a link see all upcoming published workshops, including posters and full venue addresses. Test accounts only requires sign-in. Workshops must be on. Registration and payments keep their own limits."
              : feature === "paid_workshop_hosting"
                ? "Only the single server-configured host can publish paid workshops, even with Everyone selected. Workshops and test payments must also be enabled."
                : feature === "workshop_payments"
                  ? "Razorpay test checkout only. Turning off blocks new checkout. Existing links may settle and refunds remain available."
                  : "community" === feature
                    ? "Discover sessions, view hosts and join new sessions."
                    : "Publish, share and register for workshops. Existing participants keep access when off.")}
        </p>
        <fieldset disabled={!saved || busy || review} className="space-y-4">
          <label className="block">
            Available to
            <select
              aria-label="Available to"
              className={`${t.inputField} block mt-2 w-full`}
              value={mode}
              onChange={(event) => {
                const next = event.target.value as Mode;
                if (feature === "workshops" && next === "everyone") {
                  const eligible = users.filter(u => testerIds.includes(u.id) && u.isActive &&
                    (u.role === "studio_owner" || u.role === "instructor"));
                  setTesterIds(eligible.length === 1 ? [eligible[0].id] : []);
                }
                setMode(next);
              }}
            >
              {Object.entries(labels).filter(([value]) => feature !== "otp_login" || value !== "testers").map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {publicWorkshops && (
            <label className="block">
              Workshop host
              <select aria-label="Workshop host" className={t.inputField}
                value={testerIds.length === 1 ? testerIds[0] : ""}
                onChange={(e) => setTesterIds(e.target.value ? [e.target.value] : [])}>
                <option value="">Hosting off</option>
                {users.filter((u) => u.isActive && (u.role === "studio_owner" || u.role === "instructor"))
                  .map((u) => <option key={u.id} value={u.id}>{u.name} · {u.email || u.id}</option>)}
              </select>
            </label>
          )}
          {mode === "testers" && (
            <div>
              <p className="mb-2">
                Active admins can preview automatically. Choose up to 100
                additional test accounts.
              </p>
              <div className="max-h-64 overflow-y-auto space-y-2">
                {users
                  .filter(
                    (user) =>
                      (user.isActive && user.role !== "admin") ||
                      testerIds.includes(user.id),
                  )
                  .map((user) => (
                    <label key={user.id} className="flex gap-3 items-center">
                      <input
                        type="checkbox"
                        checked={testerIds.includes(user.id)}
                        disabled={
                          !testerIds.includes(user.id) &&
                          (!user.isActive || testerIds.length >= 100)
                        }
                        onChange={(event) =>
                          setTesterIds((ids) =>
                            event.target.checked
                              ? [...ids, user.id]
                              : ids.filter((id) => id !== user.id),
                          )
                        }
                      />
                      <span>
                        {user.name || user.email || user.id}
                        {!user.isActive ? " (inactive — remove to save)" : ""}
                      </span>
                    </label>
                  ))}
              </div>
            </div>
          )}
        </fieldset>
        {saved && (
          <p className="text-sm">
            Current: {labels[saved.mode]} · Revision {saved.revision}
          </p>
        )}
        {!review ? (
          <button
            className={t.btnPrimary}
            disabled={!saved || busy}
            onClick={() => setReview(true)}
          >
            Review change
          </button>
        ) : (
          <div
            className="space-y-3"
            role="group"
            aria-label="Confirm release change"
          >
            <p>
              {publicWorkshops && <>Host — {users.find(u => u.id === testerIds[0])?.email || testerIds[0] || "Hosting off"}. </>}
              Set {name} to <strong>{labels[mode]}</strong>?{" "}
              {workshopNotes[feature] ??
                "Existing activities remain available."}
            </p>
            <button
              className={t.btnPrimary}
              disabled={busy}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : "Confirm release change"}
            </button>
            <button
              className="button-secondary ml-3"
              disabled={busy}
              onClick={() => setReview(false)}
            >
              Cancel
            </button>
          </div>
        )}
        <button
          className="button-secondary ml-3"
          disabled={busy}
          onClick={() => {
            setSaved(undefined);
            setReview(false);
            setMessage("");
            setReload((value) => value + 1);
          }}
        >
          Reload settings
        </button>
        {message && <p role="status">{message}</p>}
      </section>
      <section className={`${t.cardBox} p-6 space-y-3`}>
        <h2 className="font-semibold">Recent changes</h2>
        <p className="text-sm">
          Latest 20 changes. The full audit history is retained on the server.
        </p>
        {history.length === 0 ? (
          <p>No changes recorded.</p>
        ) : (
          <ul className="space-y-3">
            {history.map((change) => (
              <li key={change.id}>
                <strong>
                  {labels[change.previousMode]} → {labels[change.mode]}
                </strong>
                <p className="text-sm">
                  {users.find((user) => user.id === change.actorId)?.name ||
                    "Admin"}{" "}
                  · {new Date(change.createdAt).toLocaleString()} · Revision{" "}
                  {change.revision}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
