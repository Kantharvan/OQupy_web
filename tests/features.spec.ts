import { test, expect, type Page } from "@playwright/test";
async function setup(page: Page, role = "admin") {
  const state = {
    mode: "off",
    testerIds: [] as string[],
    revision: 0,
    writes: 0,
    conflict: false,
    history: [] as object[],
  };
  await page.addInitScript(() =>
    localStorage.setItem("oqupy_refresh", "fixture-refresh"),
  );
  await page.route("http://127.0.0.1:4400/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace("/api/v1", "");
    if (path === "/auth/refresh")
      return route.fulfill({ json: { accessToken: "fixture" } });
    if (path === "/auth/me")
      return route.fulfill({ json: { id: "admin", name: "Admin", role } });
    if (path === "/features")
      return route.fulfill({
        json: {
          community: {
            enabled: state.mode !== "off",
            revision: state.revision,
          },
        },
      });
    if (path === "/admin/users")
      return route.fulfill({
        json: {
          data: [
            {
              id: "tester",
              name: "Test member",
              role: "student",
              isActive: true,
            },
          ],
          total: 1,
        },
      });
    if (path.endsWith("/history"))
      return route.fulfill({
        json: { data: state.history, total: state.history.length },
      });
    if (path === "/admin/features/community") {
      if (route.request().method() === "PATCH") {
        state.writes++;
        if (state.conflict)
          return route.fulfill({
            status: 409,
            json: { message: "Settings changed in another window." },
          });
        const body = route.request().postDataJSON();
        expect(body.expectedRevision).toBe(state.revision);
        state.history = [
          {
            id: "change",
            actorId: "admin",
            previousMode: state.mode,
            mode: body.mode,
            revision: state.revision + 1,
            createdAt: "2026-11-30T10:00:00Z",
          },
        ];
        state.mode = body.mode;
        state.testerIds = body.testerIds;
        state.revision++;
      }
      return route.fulfill({ json: state });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return state;
}
test("admin reviews rollout, selects testers and sees saved audit history", async ({
  page,
}, info) => {
  const state = await setup(page);
  await page.goto("/dashboard/admin/features");
  await expect(page.getByText("Current: Off · Revision 0")).toBeVisible();
  await page.getByLabel("Available to").selectOption("testers");
  await page.getByLabel("Test member").check();
  await page.getByRole("button", { name: "Review change" }).click();
  expect(state.writes).toBe(0);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.writes).toBe(0);
  await page.getByRole("button", { name: "Review change" }).click();
  await page
    .getByRole("button", { name: "Confirm release change", exact: true })
    .click();
  await expect(
    page.getByText("Current: Test accounts only · Revision 1"),
  ).toBeVisible();
  expect(state.testerIds).toEqual(["tester"]);
  await expect(page.getByText("Off → Test accounts only")).toBeVisible();
  await page.screenshot({
    path: info.outputPath("feature-controls.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
test("conflicting save never silently retries and requires reload", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto("/dashboard/admin/features");
  await page.getByLabel("Available to").selectOption("everyone");
  state.conflict = true;
  await page.getByRole("button", { name: "Review change" }).click();
  await page
    .getByRole("button", { name: "Confirm release change", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Reload settings");
  expect(state.writes).toBe(1);
  await expect(
    page.getByRole("button", { name: "Review change" }),
  ).toBeDisabled();
  state.conflict = false;
  await page.getByRole("button", { name: "Reload settings" }).click();
  await expect(page.getByText("Current: Off · Revision 0")).toBeVisible();
});
test("member cannot open admin controls", async ({ page }) => {
  const state = await setup(page, "student");
  await page.goto("/dashboard/admin/features");
  await expect(
    page.getByText("This page isn’t available for your role"),
  ).toBeVisible();
  expect(state.writes).toBe(0);
  await expect(page.getByRole("combobox")).toHaveCount(0);
});

test('saving locks editing until the authoritative reload completes', async ({ page }) => {
  await setup(page);
  let reads = 0;
  let release!: () => void;
  let loading!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  const started = new Promise<void>(resolve => { loading = resolve; });
  await page.route('**/admin/users?*', async route => {
    if (++reads === 2) { loading(); await blocked; }
    await route.fulfill({ json: { data: [], total: 0 } });
  });
  await page.goto('/dashboard/admin/features');
  await page.getByLabel('Available to').selectOption('everyone');
  await page.getByRole('button', { name: 'Review change' }).click();
  await page.getByRole('button', { name: 'Confirm release change', exact: true }).click();
  await started;
  try { await expect(page.getByLabel('Available to')).toBeDisabled(); }
  finally { release(); }
  await expect(page.getByLabel('Available to')).toBeEnabled();
  await page.getByLabel('Available to').selectOption('off');
  await expect(page.getByLabel('Available to')).toHaveValue('off');
});

test("public attendance preserves only the designated host", async ({page})=>{
  await setup(page);
  await page.route("**/admin/users?*", route=>route.fulfill({json:{total:2,data:[
    {id:"host",role:"studio_owner",isActive:true,name:"Owner",email:"host@example.test"},
    {id:"guest",role:"student",isActive:true,name:"Guest"}
  ]}}));
  let saved=false;
  await page.route("**/admin/features/workshops",route=>{
    if(route.request().method()==="PATCH"){
      expect(route.request().postDataJSON()).toEqual({mode:"everyone",testerIds:["host"],expectedRevision:1});
      saved=true;
    }
    return route.fulfill({json:{mode:saved?"everyone":"testers",testerIds:saved?["host"]:["host","guest"],revision:saved?2:1}});
  });
  await page.goto("/dashboard/admin/features");
  await page.getByRole("button",{name:"Workshops"}).click();
  await page.getByLabel("Available to").selectOption("everyone");
  await expect(page.getByLabel("Workshop host")).toHaveValue("host");
  await expect(page.getByRole("option",{name:/Guest/})).toHaveCount(0);
  await page.getByRole("button",{name:"Review change"}).click();
  await page.getByRole("button",{name:"Confirm release change"}).click();
  await expect(page.getByText("Current: Everyone · Revision 2")).toBeVisible();
});

test("workshop release controls save without touching Community" , async ({page})=>{
 const state=await setup(page);
 let writes=0;
 await page.route('**/admin/features/workshops',route=>{
 if(route.request().method()==='PATCH'){
 expect(route.request().postDataJSON()).toEqual({mode:'everyone',testerIds:[],expectedRevision:0});
 writes++;
 }
 return route.fulfill({json:{mode:writes?'everyone':'off',testerIds:[],revision:writes}});
 });
 await page.goto('/dashboard/admin/features');
 await page.getByRole('button',{name:'Workshops'}).click();
 await page.getByLabel('Available to').selectOption('everyone');
 await page.getByRole('button',{name:'Review change'}).click();
 await page.getByRole('button',{name:'Confirm release change'}).click();
 await expect(page.getByText('Current: Everyone · Revision 1')).toBeVisible();
 expect(state.writes).toBe(0);
});

for (const [label, key] of [
  ["Workshop attendance","workshop_attendance"],
  ["Workshop editing","workshop_editing"],
  ["Workshop WhatsApp","workshop_contacts"],
  ["Workshop passes", "workshop_passes"],
  ["Workshop emails", "workshop_emails"],
  ["Workshop reminders", "workshop_reminders"],
  ["Public workshop links", "public_workshop_links"],
  ["Paid hosting", "paid_workshop_hosting"],
  ["Workshop payments", "workshop_payments"],
]) {
  test(label + " changes only its own switch after confirmation", async ({ page }) => {
    const state = await setup(page);
    let writes = 0;
    await page.route("**/admin/features/" + key, (route) => {
      if (route.request().method() === "PATCH") {
        expect(route.request().postDataJSON()).toEqual({
          mode: "everyone", testerIds: [], expectedRevision: 0,
        });
        writes++;
      }
      return route.fulfill({json: {mode: writes ? "everyone" : "off",testerIds: [],revision: writes}});
    });
    await page.goto("/dashboard/admin/features");
    await page.getByRole("button", {name: label, exact: true}).click();
    await page.getByLabel("Available to").selectOption("everyone");
    await page.getByRole("button", {name: "Review change"}).click();
    expect(writes).toBe(0);
    await page.getByRole("button", {name:"Confirm release change"}).click();
    await expect(page.getByText("Current: Everyone · Revision 1")).toBeVisible();
    expect(state.writes).toBe(0);
  });
}

test("phone sign-in has no tester mode and requires confirmation", async ({page}) => {
  await setup(page);
  let saved = false;
  await page.route("**/admin/features/otp_login**", async route => {
    if (route.request().url().includes("history")) return route.fulfill({json:{data:[],total:0}});
    if (route.request().method() === "PATCH") {
      expect(route.request().postDataJSON()).toEqual({mode:"everyone",testerIds:[],expectedRevision:0});
      saved = true;
    }
    await route.fulfill({json:{mode:saved?"everyone":"off",testerIds:[],revision:saved?1:0}});
  });
  await page.goto("/dashboard/admin/features");
  await page.getByRole("button",{name:"Phone OTP"}).click();
  const selector = page.getByLabel("Available to");
  await expect(selector.locator("option")).toHaveCount(2);
  await selector.selectOption("everyone");
  await page.getByRole("button",{name:"Review change"}).click();
  expect(saved).toBe(false);
  await page.getByRole("button",{name:"Confirm release change"}).click();
  await expect.poll(()=>saved).toBe(true);
});
