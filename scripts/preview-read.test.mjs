import assert from "node:assert/strict";
import test from "node:test";
import { previewRead } from "./preview-read.mjs";

test("preview cannot send writes, access private endpoints or relay other origins", async () => {
  for (const [method, path] of [
    ["POST", "workshops"], ["PUT", "studios"], ["DELETE", "studios"],
    ["GET", "admin/users"], ["GET", "auth/me"], ["GET", "workshops/mine"],
    ["GET", "//example.org"], ["GET", "studios/../admin"],
  ]) {
    const response = await previewRead(
      new Request("https://preview.invalid/api/v1/" + path, { method }),
      () => assert.fail("network request"),
    );
    assert.equal(response.status, 403);
  }
});

test("only anonymous dev reads pass through and responses cannot set cookies", async () => {
  const response = await previewRead(
    new Request("https://preview.invalid/api/v1/studios?page=2", {
      headers: { cookie: "test=a", authorization: "Bearer fixture" },
    }),
    (url, options) => {
      assert.equal(url, "https://oqupy-dev.up.railway.app/api/v1/studios?page=2");
      assert.equal(options.headers, undefined);
      assert.equal(options.redirect, "error");
      return new Response("{}", {status: 429, headers: {"Set-Cookie": "test=b", "Retry-After": "20"}});
    },
  );
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("set-cookie"), null);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("retry-after"), "20");
});
