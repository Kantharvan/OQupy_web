import next from "./.open-next/worker.js";
import { previewRead } from "./scripts/preview-read.mjs";

const worker = {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/v1/")) return previewRead(request);
    const response = await next.fetch(request, env, ctx);
    const result = new Response(response.body, response);
    result.headers.set("X-Robots-Tag", "noindex, nofollow");
    return result;
  },
};
export default worker;
