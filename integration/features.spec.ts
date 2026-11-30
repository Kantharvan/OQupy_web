import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const fixture = JSON.parse(
  readFileSync(process.env.OQUPY_INTEGRATION_FIXTURE!, "utf8"),
) as { users: { refresh: string; purpose: string }[] };
const api = "http://127.0.0.1:4401/api/v1";
test("real admin rollout changes public availability and preserves the revision audit", async ({
  page,
  request,
}) => {
  const admin = fixture.users.find((user) => user.purpose === "admin")!;
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return url.hostname === "127.0.0.1" && ["3101", "4401"].includes(url.port)
      ? route.continue()
      : route.abort();
  });
  await page.addInitScript(
    (refresh) => localStorage.setItem("oqupy_refresh", refresh),
    admin.refresh,
  );
  const auth = await request.post(`${api}/auth/refresh`, {
    data: { refreshToken: admin.refresh },
  });
  expect(auth.ok()).toBe(true);
  const headers = {
    Authorization: `Bearer ${(await auth.json()).accessToken}`,
  };
  const initial = await (
    await request.get(`${api}/admin/features/community`, { headers })
  ).json();
  await request.patch(`${api}/admin/features/community`, {
    headers,
    data: {
      mode: "everyone",
      testerIds: [],
      expectedRevision: initial.revision,
    },
  });
  try {
    await page.goto("/dashboard/admin/features");
    await expect(page.getByLabel("Available to")).toBeEnabled();
    for (const [mode, enabled] of [
      ["off", false],
      ["testers", false],
      ["everyone", true],
    ] as const) {
      await page.getByLabel("Available to").selectOption(mode);
      await page.getByRole("button", { name: "Review change" }).click();
      const saved = page.waitForResponse(
        (response) =>
          response.url() === `${api}/admin/features/community` &&
          response.request().method() === "PATCH",
      );
      await page
        .getByRole("button", { name: "Confirm release change", exact: true })
        .click();
      expect((await saved).status()).toBe(200);
      await expect(page.getByRole("status")).toHaveText(
        "Community settings saved.",
      );
      await expect(page.getByLabel("Available to")).toHaveValue(mode);
      const availability = await request.get(`${api}/features`);
      expect((await availability.json()).community.enabled).toBe(enabled);
      const adminAvailability = await request.get(`${api}/features`, {
        headers,
      });
      expect((await adminAvailability.json()).community.enabled).toBe(
        mode !== "off",
      );
    }
    const history = await request.get(
      `${api}/admin/features/community/history`,
      { headers },
    );
    expect((await history.json()).total).toBeGreaterThanOrEqual(3);
  } finally {
    const settings = await (
      await request.get(`${api}/admin/features/community`, { headers })
    ).json();
    const restored = await request.patch(`${api}/admin/features/community`, {
      headers,
      data: {
        mode: "everyone",
        testerIds: [],
        expectedRevision: settings.revision,
      },
    });
    expect(restored.ok()).toBe(true);
  }
});
