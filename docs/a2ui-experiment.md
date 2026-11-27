# A2UI discovery experiment

Status: first web vertical slice, 22 November 2026. Work only on
`experiment/a2ui-agentic-ux`; no production deployment, merge, booking or payment.
The requested experiment document was absent from both fetched frontend branches
(web base `dd74183`, mobile base `59c297a`). This document records the implemented
scope; it does not reconstruct an unavailable plan.

## Repository findings

| Area | Existing integration and implications |
| --- | --- |
| Web discovery | `src/app/studios/page.tsx`, `src/lib/api/studios.ts`; public search/location/pagination and studio details. |
| Studio model | String hourly price, activity array, location, amenities, operational hours. No capacity field. Parse rates with the existing booking helper; never infer capacity. |
| Server APIs | NestJS `src/studios/studios.controller.ts` and service: public `GET /studios` supports location/activity/search and optional date/time; `GET /studios/:id/availability` supplies operating hours and busy windows. Limit is at most 100. Public listings are approved and published by the server. |
| Booking | Web `booking-panel.tsx` consumes `date`, `time`, `duration` query parameters, preserves them through auth, rechecks availability and requires a separate submission. Server recalculates amounts and authorizes mutations. Discovery exposes no mutation tool. |
| Auth | Web access token in memory; persisted refresh token. Mobile has session management and native SecureStore. Discovery uses public GETs and forwards no auth headers. |
| Shared contracts | Existing web/mobile types are separate; sibling shared Markdown contracts contain dated URLs/statuses. Current source takes precedence. New `contract.ts` and `intent.ts` have no DOM/React dependencies and can become a versioned shared package. |
| Design | Existing header, surface-card, control-input, primary/secondary buttons and price/time helpers. No new design library. |
| Mobile | Expo 58 / React Native 0.88.1 / React 19.3; Expo Router, native studio/reserve/booking screens, theme tokens, public-resource hooks. No mobile source changed in this web milestone. |
| Validation/delivery | Web Playwright fixtures, separate real-backend integration suite, GitHub CI; Vercel settings are external. Mobile has browser journeys/exports and separate EAS builds. Backend uses Prisma/PostgreSQL/Redis and isolated E2E checks. No hosting settings changed. |

## Verified ecosystem and decision

Official sources inspected on 22 November 2026:

- [Version registry](https://raw.githubusercontent.com/a2ui-project/a2ui/main/specification/versions.json): v1.0 current, v0.9.1 previous, v0.8 deprecated.
- [Current SDK guide](https://a2ui.org/concepts/sdks/): official React/Core supports v1.0, v0.9.1 and v0.8. Older indexed renderer tables are stale.
- [React package source](https://github.com/a2ui-project/a2ui/blob/main/typescript/renderers/react/package.json): package source version 0.16.0, React and React DOM peer ranges include 19; Zod peer is 3.25.76. Source version is not proof of npm publication or compatibility tested in this app.
- [v0.9.1 wire specification](https://a2ui.org/specification/v0.9.1-a2ui/): catalog-selected components, versioned createSurface/updateComponents messages, root/child references.
- [Community renderers](https://a2ui.org/ecosystem/renderers/): React Native is community-maintained; the indexed matrix advertises v0.8. No official React Native compatibility was established. React DOM is not a native renderer.

This slice pins **v0.9.1**, uses catalog `urn:oqupy:discovery:1`, and validates a
restricted complete-snapshot profile with Zod 4. Every response contains a fresh
`createSurface` followed by `updateComponents`. The client replaces the previous
surface atomically. The catalog allowlist is Column, Notice, FilterBar and
StudioOption. Only a root Column and leaf children are supported; duplicate IDs,
missing children, cycles, unknown fields/components and versions are rejected.
Both the route and renderer validate the response. No executable HTML, dynamic
imports, expressions, remote catalogs, or agent-provided navigation URLs run.

This is a custom A2UI adapter, **not the official React renderer or a complete
A2UI implementation**. It does not implement streaming, data bindings, RPC,
arbitrary nesting, generic catalogs or protocol negotiation. The snapshot
transport wraps the ordered wire messages with application search context.
The runtime catalog schema is `src/lib/discovery/contract.ts`; no conformance to
the full upstream test suite is claimed. The official renderer is a viable
future choice for richer surfaces, but would add a web-specific state/rendering
layer and a separate Zod major. The bounded adapter keeps existing OpenBee styles
and gives native clients a small reusable contract. Upgrade version and catalog
intentionally, with fixtures and compatibility tests, when expanding scope.

## Implemented flow and boundaries

`/discover` → `POST /api/discovery` → validated intent/context → public OpenBee
GETs → validated A2UI snapshot → trusted React controls → existing booking page.

- Server-only `A2UI_DISCOVERY_ENABLED=true` gates page and endpoint; off by default.
- Server-only `A2UI_API_URL` is mandatory. It never inherits the production default.
- The initial extractor is deterministic, credential-free, and visibly labelled.
  It is **not an LLM agent**. Recognized language: activity, `in [location]`,
  `under ₹1,500`, `15 people`, today/tomorrow/weekday/ISO date, evening, mirrors,
  `for 2 hours`, `remove budget`, `any time`. Unsupported wording may not be
  understood; always review and edit the structured controls. A weekday means
  the next occurrence, including seven days ahead when it is today.
- Follow-ups merge with prior constraints; editable controls and Reset provide
  explicit replacement/removal. Successful context and manual edits persist in
  sessionStorage for this tab; results and availability are never persisted.
- Default session length is one hour. Evening means starts at 17:00–20:30 IST.
  Existing full-duration/overlap checks determine slots; malformed availability
  or upstream failures never create available times.
- Capacity stays in context and is visibly **unverified** because no API field
  supports it. API facts alone supply studio identity, price and amenities.
- Bounded preview: query at most 100 listings and check at most 12 matching
  studios, concurrently. A notice explains truncation; this is not exhaustive
  ranking or availability search across all pages.
- On error, preserve context/input, remove stale results, offer retry and
  conventional search. Conventional fallback carries location/activity only
  (activity becomes the existing free-text search); other filters need review.
- No provider keys are needed. The fixed server API adapter permits GET only,
  rejects redirects, uses timeouts and validates response shapes. Do not enable
  this experiment as a public production service: distributed rate limiting,
  authenticated agent sessions, provider budgets and abuse controls are future
  work before a hosted model is added.

## Launch and preview

From `OQupy_web`, with dependencies installed:

```sh
# Terminal 1: isolated fixture API, read-only and synthetic names
npm run dev:discovery:fixtures

# Terminal 2: independent development prototype (avoid ignored env overrides)
A2UI_DISCOVERY_ENABLED=true \
A2UI_API_URL=http://127.0.0.1:4410/api/v1 \
NEXT_PUBLIC_API_URL=http://127.0.0.1:4410/api/v1 \
npx next dev --webpack --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000/discover`. Try the example query, then “Only studios
with mirrors”. Fixture mode proves discovery; it does not support creating
bookings, authentication or payments. To exercise real development data, start
the existing backend separately with disposable services, and set **both** API
variables to `http://localhost:4000/api/v1`. Keep the browser target and server
adapter aligned. No real backend or provider credentials were needed for the
fixture checks. Do not point mutation tests at hosted databases.

```sh
npm run lint
npx tsc --noEmit
npm run build:test -- --webpack
npm run test:discovery
npm test
```

The test build uses the existing isolated browser API target. Do not deploy it.
Discovery tests start their own fixture API on 4410 and Next on 3100. Run suites
sequentially because both use 3100. CI runs both. The ordinary suite also checks
that the experiment page/API return 404 with the flag disabled.

## Next: model integration and React Native

1. Add a server-side model adapter that returns only a validated intent patch,
   including explicit removals and clarification requests. Keep listing facts,
   API reads and UI composition deterministic; evaluate multi-turn prompts,
   negations, unsupported constraints and prompt injection before enabling it.
2. Extract the portable context/catalog schemas into a versioned shared package.
   Move/reuse the orchestrator behind a configured development endpoint, with
   auth, quotas and explicit API origin policy for both client platforms.
3. On the mobile experiment branch, map the same four components to View, Text,
   TextInput, Pressable and existing OpenBee cards/theme. Use Expo Router for the
   existing studio/reserve handoff, preserving date/start/duration. No React DOM
   renderer, WebView substitution, Flutter or API keys in the mobile bundle.
4. Add native persistence and cancellation/stale-response handling; validate
   replies before rendering. Run the same context/contract fixtures on both
   clients, plus Android/iOS keyboard, safe-area, accessibility, navigation and
   booking-confirmation tests. Browser phone emulation is not native acceptance.
5. Confirm the product capacity source and more precise time/amenity semantics
   before claiming the complete example query is verified end-to-end.

## Verification recorded for this slice

- `npm run lint`: passed.
- `npx tsc --noEmit`: passed.
- `npm run build:test -- --webpack`: passed. The sandbox initially blocked
  Google Fonts network access; the approved network-enabled build succeeded.
- `npm run test:discovery`: **10 passed**, five scenarios across desktop IST
  and phone-sized Chromium in America/New_York. Final run includes filter-chip
  removal, preservation after reload, malformed payload rejection, failure
  recovery, overlap exclusion, handoff parameters and zero booking mutations.
- `npm test -- --workers=2`: **54 passed**, including two added flag-off checks.
  Existing auth/booking/workspace journeys use intercepted fixture requests;
  no hosted booking/payment was made. The final subsequent changes were confined
  to discovery layout, explanatory text and removable filter chips; the focused
  suite, lint, typecheck and build were rerun for those changes.
- Mobile-size screenshot inspected; viewport overflow assertion passed for both
  sizes. These checks are browser emulation, not Android/iOS device validation.
- `git diff --check`: passed. Local runtime was Node 25.9.0; CI uses Node 22.
- No real NestJS/PostgreSQL integration suite, OAuth/SMS provider flow, native
  build, upstream A2UI conformance suite or deployment was performed. The real
  API adapter is implemented against inspected contracts; live backend behavior
  remains unverified in this milestone.
