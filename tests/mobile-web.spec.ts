import { expect, test, type Page } from "@playwright/test";

const id = "11111111-1111-4111-a111-111111111111";
const studio = {
  id: "studio",
  name: "Practice Room",
  location: "Indiranagar",
  images: [],
  price: "₹600/hr",
  type: ["Dance"],
  amenities: [],
  instructors: [],
};
const session = {
  id,
  eventName: "Hip-hop jam",
  eventDescription: "Beginner friendly",
  creator: { name: "Host" },
  studio,
  dateTime: "2030-10-12T11:30:00Z",
  durationHours: 1,
};

async function fixture(page: Page, signedIn = false) {
  const state = {
    community: true,
    workshops: true,
    fail: false,
    joined: false,
    posts: [] as unknown[],
    queries: [] as URLSearchParams[],
  };
  if (signedIn)
    await page.addInitScript(() =>
      localStorage.setItem("oqupy_refresh", "fixture"),
    );
  await page.route("https://**/*", (r) => r.abort());
  await page.route("http://127.0.0.1:4400/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.slice("/api/v1".length);
    const send = (json: unknown) => route.fulfill({ json });
    if (path === "/features")
      return send({
        community: { enabled: state.community, revision: 1 },
        workshops: { enabled: state.workshops, revision: 1 },
      });
    if (path === "/auth/me")
      return send({ id: "member", name: "Test user", role: "student" });
    if (path === "/studios")
      return send({
        data: [studio, { ...studio, id: "b", name: "Room 04" }],
        total: 2,
      });
    if (path === "/community/sessions") {
      state.queries.push(url.searchParams);
      if (state.fail) return route.fulfill({ status: 503, json: {} });
      return send({ data: [session], total: 1 });
    }
    if (path === "/community/sessions/" + id) return send(session);
    if (path === "/enrollments/booking/" + id + "/mine")
      return send({ enrolled: state.joined });
    if (path === "/enrollments" && route.request().method() === "POST") {
      state.posts.push(route.request().postDataJSON());
      if (state.fail) return route.fulfill({ status: 409, json: {} });
      state.joined = true;
      return send({ id: "joined" });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}

test("Discover adapts to both themes, resets via tabs and respects independent switches", async ({
  page,
}) => {
  const state = await fixture(page);
  await page.goto("/studios");
  await expect(page.getByText("Hip-hop jam")).toBeVisible();
  expect(state.queries[0].get("period")).toBe("weekend");
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      colorScheme === "light" ? "rgb(255, 250, 246)" : "rgb(29, 29, 30)",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(320);
    const cards = await page
      .locator(".studio-card")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    expect(cards[0]).toBe(cards[1]);
  }
  await page.getByRole("link", { name: "Find a space" }).click();
  await expect(page.getByText("Hip-hop jam")).toHaveCount(0);
  await page.getByRole("link", { name: "Discover", exact: true }).click();
  await expect(page).toHaveURL(/\/studios$/);
  await expect(page.getByText("Hip-hop jam")).toBeVisible();
  state.community = false;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(page.getByText("Hip-hop jam")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /Explore workshops/ }),
  ).toBeVisible();
  state.workshops = false;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(
    page.getByRole("link", { name: /Explore workshops/ }),
  ).toHaveCount(0);
  const count = state.queries.length;
  await page.reload();
  await expect(page.getByRole("heading", { name: studio.name })).toBeVisible();
  expect(state.queries.length).toBe(count);
  await page.getByRole("link", { name: "Schedule" }).click();
  await expect(page).toHaveURL(/login\?next=%2Fdashboard%2Fbookings/);
});

test("session failure leaves spaces usable, retries and keeps guest intent through login", async ({
  page,
}) => {
  const state = await fixture(page);
  state.fail = true;
  await page.goto("/studios");
  await expect(page.getByRole("heading", { name: studio.name })).toBeVisible();
  await expect(page.getByText(/Sessions couldn’t load/)).toBeVisible();
  state.fail = false;
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("Hip-hop jam")).toBeVisible();
  await page.getByRole("link", { name: /Join a session/ }).click();
  await page.getByRole("searchbox").fill("Hip-hop");
  await page.getByRole("button", { name: "Search sessions" }).click();
  await expect.poll(() => state.queries.at(-1)?.get("search")).toBe("Hip-hop");
  expect(state.queries.at(-1)?.get("period")).toBe("all");
  await page.getByText("Hip-hop jam").click();
  await expect(
    page.getByRole("link", { name: "Sign in to join" }),
  ).toHaveAttribute("href", "/login?next=%2Fsessions%2F" + id);
  expect(state.posts).toEqual([]);
});

test("only explicit confirmation joins, failure rechecks and reload cannot duplicate", async ({
  page,
}) => {
  const state = await fixture(page, true);
  await page.goto("/sessions/" + id);
  const join = page.getByRole("button", { name: "Confirm and join" });
  await expect(join).toBeEnabled();
  expect(state.posts).toEqual([]);
  state.fail = true;
  await join.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Couldn’t confirm" }),
  ).toBeVisible();
  expect(state.posts).toEqual([{ bookingId: id }]);
  state.fail = false;
  await join.click();
  await expect(page.getByText(/Joined · View/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Joined · View/)).toBeVisible();
  expect(state.posts).toHaveLength(2);
  await expect(join).toHaveCount(0);
});

test("install manifest, browser prompt, manual guidance and installed state", async ({
  page,
  request,
}) => {
  await fixture(page);
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({
    start_url: "/studios",
    scope: "/",
    display: "standalone",
  });
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(
      (i: { sizes: string }) => i.sizes === size + "x" + size,
    );
    const buffer = await (await request.get(icon.src)).body();
    expect([buffer.readUInt32BE(16), buffer.readUInt32BE(20)]).toEqual([
      size,
      size,
    ]);
  }
  await page.goto("/studios");
  const install = page.getByRole("button", { name: "Install OpenBee" });
  await expect(page.getByText("Hip-hop jam")).toBeVisible();
  await page.evaluate(() =>
    window.dispatchEvent(
      Object.assign(new Event("beforeinstallprompt"), {
        prompt: () => Promise.reject(),
      }),
    ),
  );
  await install.click();
  await expect(page.getByRole("dialog")).toContainText("Safari");
  await page.getByRole("button", { name: "Got it" }).click();
  await page.evaluate(() =>
    window.dispatchEvent(
      Object.assign(new Event("beforeinstallprompt"), {
        prompt: async () => window.dispatchEvent(new Event("appinstalled")),
      }),
    ),
  );
  await install.click();
  await expect(install).toHaveCount(0);
});

test("offline navigation uses only public assets, retries the original URL and never replays a write", async ({
  page,
  context,
  request,
}) => {
  const state = await fixture(page, true);
  const worker = await request.get("/sw.js");
  expect(worker.headers()["cache-control"]).toContain("no-store");
  await page.goto("/sessions/" + id);
  await expect(
    page.getByRole("button", { name: "Confirm and join" }),
  ).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const keys = await page.evaluate(async () => {
    const name = (await caches.keys()).find((n) =>
      n.startsWith("openbee-offline-"),
    )!;
    return (await (await caches.open(name)).keys())
      .map((r) => new URL(r.url).pathname)
      .sort();
  });
  expect(keys).toEqual(["/bee-192.png", "/offline.html"]);
  await context.setOffline(true);
  await expect(page.getByText(/Offline · Reconnect/)).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "You’re offline" }),
  ).toBeVisible();
  await expect(page.getByText("Hip-hop jam")).toHaveCount(0);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("heading", { name: "Hip-hop jam" }),
  ).toBeVisible();
  expect(state.posts).toHaveLength(0);
});
