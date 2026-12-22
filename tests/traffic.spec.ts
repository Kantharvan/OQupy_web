import { expect, test } from "@playwright/test";
import { apiEndpoint } from "../src/lib/api/endpoint";

test("legacy production endpoints move to the edge and local targets stay isolated", () => {
  expect(apiEndpoint("https://oqupy-prod.up.railway.app/api/v1/")).toBe("https://api.openbee.in/api/v1");
  expect(apiEndpoint("http://localhost:4000/api/v1/")).toBe("http://localhost:4000/api/v1");
});

test("OTP throttling shows a safe retry time without replay or navigation", async ({page}) => {
  let sends = 0;
  await page.route("**/api/v1/**", route => {
    if (route.request().url().endsWith("/features")) return route.fulfill({json:{otpLogin:{enabled:true,revision:1}}});
    if (!route.request().url().endsWith("/auth/send-otp")) return route.fulfill({json:{}});
    sends++;
    return route.fulfill({status:429, headers:{"Retry-After":"27","Access-Control-Expose-Headers":"Retry-After"},body:"untrusted upstream error"});
  });
  await page.goto("/login");
  await page.getByPlaceholder("Enter your phone number").fill("9999900000");
  await page.getByRole("button",{name:"Send OTP"}).click();
  await expect(page.getByText("Too many attempts. Try again in 27 seconds.")).toBeVisible();
  expect(sends).toBe(1);
  await expect(page).toHaveURL(/\/login$/);
});

test("a throttled refresh keeps the existing session for later",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("oqupy_refresh","fixture"));
  await page.route("**/api/v1/**",route=>route.fulfill({status:route.request().url().endsWith("/auth/me")?401:429,json:{}}));
  const refresh = page.waitForResponse(r=>r.url().endsWith("/auth/refresh"));
  await page.goto("/studios");
  await refresh;
  await expect(page).toHaveURL(/\/studios$/);
  expect(await page.evaluate(()=>localStorage.getItem("oqupy_refresh"))).toBe("fixture");
});

for (const state of ["off", "missing", "malformed", "unavailable"]) {
  test("phone verification is closed when OTP is " + state, async ({ page }) => {
    const calls: string[] = [];
    await page.route("**/api/v1/**", route => {
      if (route.request().url().endsWith("/features")) {
        if (state === "unavailable") return route.abort();
        return route.fulfill({ json: state === "missing" ? {} : {
          otpLogin: {enabled: state === "malformed" ? "true" : false, revision: 3},
        }});
      }
      calls.push(route.request().url());
      return route.abort();
    });
    const next = "/workshops/741cef42-5b53-4dee-8c70-7e48d924e5c8";
    await page.goto("/verify-otp?phone=9999900000&next=" + encodeURIComponent(next));
    await expect(page).toHaveURL(url => url.pathname === "/login" &&
      url.searchParams.get("next") === next && !url.searchParams.has("phone"));
    await expect(page.getByLabel("Phone number")).toHaveCount(0);
    await expect(page.locator(".google-signin")).toHaveCount(1);
    expect(calls.filter(url => url.includes("-otp"))).toEqual([]);
  });
}

test("SMS autofill keeps phone out of URLs and sends only the four digits and phone to OpenBee", async ({page}) => {
  let verification;
  await page.route("**/api/v1/**", route => {
    const url = route.request().url();
    if (url.endsWith("/features")) return route.fulfill({json:{otpLogin:{enabled:true,revision:1}}});
    if (url.endsWith("/auth/send-otp")) return route.fulfill({json:{message:"OTP sent successfully",otpLength:4}});
    if (url.endsWith("/auth/verify-otp")) {
      verification = route.request().postDataJSON();
      return route.fulfill({status:502,json:{message:"SMS verification unavailable"}});
    }
    return route.fulfill({json:{}});
  });
  await page.goto("/login");
  const phone = page.getByLabel("Phone number");
  await phone.fill("1234567890");
  await expect(page.getByRole("button",{name:"Send OTP"})).toBeDisabled();
  await phone.fill("9999900000");
  await page.getByRole("button",{name:"Send OTP"}).click();
  await expect(page).toHaveURL(/\/verify-otp$/);
  await expect(page.getByLabel(/Code digit/)).toHaveCount(4);
  await page.locator('[autocomplete="one-time-code"]').fill("0123");
  await page.getByRole("button",{name:"Verify OTP"}).click();
  await expect(page.getByText("SMS verification unavailable")).toBeVisible();
  expect(verification).toEqual({phone:"9999900000",otp:"0123"});
  await page.getByText("Back to Login",{exact:false}).click();
  await expect(page.locator(".google-signin")).toHaveCount(1);
  expect(await page.evaluate(()=>sessionStorage.getItem("openbee.pendingPhone"))).toBeNull();
});
