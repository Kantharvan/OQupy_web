import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// The normal CI companion is main until the API rolls out.
test("free workshop with real registration, reschedule and arrival", async ({
  page,
  browser,
  request,
}) => {
  test.skip(
    process.env.OPENBEE_HOST_REHEARSAL !== "1",
    "Opt in against the migrated disposable API.",
  );
  const fixture = JSON.parse(
    readFileSync(process.env.OQUPY_INTEGRATION_FIXTURE!, "utf8"),
  ) as { users: { purpose: string; refresh: string; id: string }[] };
  const account = (purpose: string) =>
    fixture.users.find((u) => u.purpose === purpose)!;
  const api = "http://127.0.0.1:4401/api/v1";
  const auth = await request.post(api + "/auth/refresh", {
    data: { refreshToken: account("admin").refresh },
  });
  expect(auth.ok()).toBe(true);
  const headers = {
    Authorization: "Bearer " + (await auth.json()).accessToken,
  };
  const attendee = await browser.newPage({ baseURL: "http://127.0.0.1:3101" });
  const setup = async (p: Page, role: string) => {
    await p.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.hostname === "127.0.0.1" && ["4401", "3101"].includes(url.port)
        ? route.continue()
        : route.abort();
    });
    await p.addInitScript(
      (token) => localStorage.setItem("oqupy_refresh", token),
      account(role).refresh,
    );
  };
  const saved = new Map<
    string,
    { mode: string; testerIds: string[]; revision: number }
  >();
  try {
    for (const key of [
      "workshops",
      "workshop_editing",
      "workshop_attendance",
      "workshop_contacts",
      "workshop_passes",
      "public_workshop_links",
    ]) {
      const url = api + "/admin/features/" + key;
      const before = await (await request.get(url, { headers })).json();
      saved.set(url, before);
      const res = await request.patch(url, {
        headers,
        data: {
          mode: "everyone",
          testerIds: key === "workshops" ? [account("studio_owner").id] : [],
          expectedRevision: before.revision,
        },
      });
      expect(res.ok(), key).toBe(true);
    }
    await setup(page, "studio_owner");
    await setup(attendee, "student");
    const click = (p: Page, name: string) =>
      p.getByRole("button", { name, exact: true }).click();
    const ist = new Date(Date.now() + 19800000 + 30 * 60000).toISOString();
    await page.goto("/workshops");
    await click(page, "Host a workshop");
    for (const [name, value] of [
      ["Workshop title", "Dance rehearsal"],
      ["Category", "Dance"],
      ["About this workshop", "Bring water"],
      ["Venue name", "Rehearsal hall"],
      ["Seats", "8"],
      ["Date (", ist.slice(0, 10)],
      ["Start in IST", ist.slice(11, 16)],
    ]) {
      await page.getByLabel(name).fill(value);
    }
    await click(page, "Publish workshop");
    await expect(
      page.getByRole("button", { name: "Refresh roster" }),
    ).toBeVisible();
    await attendee.goto(page.url());
    await click(attendee, "Register");
    await attendee.getByRole("checkbox", { name: /Share my WhatsApp/ }).check();
    await attendee
      .getByLabel("WhatsApp number", { exact: true })
      .fill("9876543210");
    await click(attendee, "Confirm register");
    await expect(
      attendee.getByText("Your workshop pass", { exact: true }),
    ).toBeVisible();
    await click(page, "Refresh roster");
    await expect(page.getByText(/919876543210/)).toBeVisible();
    await click(page, "Edit workshop");
    await page
      .getByLabel("Date (")
      .fill(new Date(Date.parse(ist) + 60000).toISOString().slice(0, 10));
    await page
      .getByLabel("Start in IST")
      .fill(new Date(Date.parse(ist) + 60000).toISOString().slice(11, 16));
    await page.getByLabel("Workshop title").fill("Updated dance rehearsal");
    await click(page, "Review changes");
    await click(page, "Save changes");
    await expect(page.getByText(/Workshop updated/)).toBeVisible();
    await attendee.reload();
    await expect(
      attendee.getByText("Updated dance rehearsal", { exact: true }).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: /^Check in / }).click();
    await click(page, "Confirm check-in");
    await page.getByText("1 checked in · 0 remaining").waitFor();
    await page.reload();
    await expect(page.getByText("1 checked in · 0 remaining")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Edit workshop" }),
    ).toHaveCount(0);
  } finally {
    await attendee.close();
    for (const [url, { mode, testerIds }] of saved) {
      const current = await (await request.get(url, { headers })).json();
      expect(
        (
          await request.patch(url, {
            headers,
            data: { mode, testerIds, expectedRevision: current.revision },
          })
        ).ok(),
      ).toBe(true);
    }
  }
});
