# OpenBee display-name transition

The user-facing product name is **OpenBee**; the wordmark is lowercase **openbee**.
This experiment updates visible UI copy and metadata. Mobile also changes the Expo
home-screen display name. Existing logos/icons are unchanged in this name-only pass;
the orange bee asset rollout is separate.

Repository/package names, hosted URLs, API contracts, saved session keys, deep-link
schemes, native bundle/package IDs and EAS project/signing identity remain unchanged.
Do not globally replace `oqupy`: doing so can break existing installs, links and sessions.

These changes are local to `experiment/a2ui-agentic-ux`. They do not rename GitHub
repositories, provider consent screens or store listings, and do not deploy production.
A new native build is required before installed apps show the new launcher name.

## Review

Run the existing lint, typecheck and fixture browser checks. Review the longer wordmark
on narrow layouts, public discovery and sign-in. Native launcher naming still needs
an Android/iOS build and device acceptance. No actual bookings or payments are needed.

## Local validation — 2026-11-27

Lint and TypeScript passed. The default Turbopack build failed while binding a
local worker port (operation not permitted); `npm run build:test -- --webpack`
passed. All 54 fixture regression tests passed, including narrow layouts.
No live provider, backend mutation or production deployment was exercised.
