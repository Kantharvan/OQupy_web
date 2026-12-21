import { expect, test } from "@playwright/test";
import { apiEndpoint } from "../src/lib/api/endpoint";

test("legacy production endpoints move to the edge and local targets stay isolated", () => {
  expect(apiEndpoint("https://oqupy-prod.up.railway.app/api/v1/")).toBe("https://api.openbee.in/api/v1");
  expect(apiEndpoint("http://localhost:4000/api/v1/")).toBe("http://localhost:4000/api/v1");
});

test("OTP throttling shows a safe retry time without replay or navigation", async ({page}) => {
  let sends = 0;
  await page.route("**/api/v1/**", route => {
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
