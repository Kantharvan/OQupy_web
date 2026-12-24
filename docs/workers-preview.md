# OpenBee Workers trial

Keep production on Vercel. The [Workers preview](https://openbee-web-preview.openbee-web.workers.dev/studios) has no custom domain or production bindings. The deployment uses the OpenNext adapter to preserve the Next.js build and routing. Cloudflare serves public assets directly. The Worker adds noindex and a fixed list of anonymous, read-only development API routes. It forwards no credentials and rejects redirects. Public dev flags govern the catalog. The login handoff explains the preview limit.

## Repeat the checks

Use Node 22 or 24 and a clean checkout with no production environment files.

- Run `npm ci`, `npm run lint`, `npx tsc --noEmit` and `node --test scripts/preview-read.test.mjs`.
- Run `npm run build:workers:test`, `npm run test:workers` and `TEST_WORKERS=1 npm run test:discovery`. The fixture API and browser routes stay local.
- For the real database journeys, prepare the disposable stack in [integration instructions](../integration/README.md). Run `npm run build:workers:integration` then `TEST_WORKERS=1 OPENBEE_HOST_REHEARSAL=1 npm run test:integration` with the isolated fixture environment. Clean up afterwards.
- Inspect the public build with `npm run build:workers && npx wrangler deploy --dry-run`. Use `npm run deploy:workers:preview` to rebuild and deploy only the preview. Never publish the test or integration build.
- Run `TEST_WORKERS=1 npm run test:smoke` against the deployed preview. The regular smoke command still targets the existing site. Preview selects a development studio with full weekday keys because older abbreviated schedules returned closed availability.
- Delete only the dedicated openbee-web-preview Worker to retire the trial. Production DNS needs no change.

## Timing observations

Compared revision d55dad2 on the [Vercel preview](https://openbee-2divql234-kandy-s-projects.vercel.app/studios) and Workers version 21effdb7-b59a-4e7d-b180-3bc161f302d5. Each origin received eight GETs per route from the same Mac. All 64 returned HTTP 200. The table gives median time to first byte in milliseconds after discarding the first sample per route. Used curl time_starttransfer directly on Workers and via vercel curl on the protected preview, excluding CLI startup. Samples were collected in overlapping runs at different cadences.

| Route | Vercel | Workers |
| --- | ---: | ---: |
| /studios | 121 | 537 |
| /contact | 127 | 569 |
| /workshops | 121 | 373 |
| Workshop detail with missing ID | 269 | 286 |

The last route used 00000000-0000-4000-8000-000000000000. The workshop index and detail measurements cover the initial document only. They do not measure loading a published event, client data fetches, checkout, or device rendering. The Worker uses a read-only sign-in screen and an extra hop for browser API reads. Vercel preview protection also differs. Recheck real mobile loading and a published event before considering a switch. Never cache private registration responses, availability or passes.
