# OpenBee display-name transition

The user-facing product name is **OpenBee**; the wordmark is lowercase **openbee**.
This experiment updates visible UI copy and metadata. Mobile also changes the Expo
home-screen display name. The approved orange sideways bee (without a stinger)
is now used for app icons, the mobile splash screen and shared screen headers.
Web tab and Apple touch icons also use the bee. Source artwork is copied unchanged.

GitHub repositories now use OpenBee names. Existing hosted URLs, API contracts, saved session keys, deep-link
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

## Full visual rollout — 2026-11-27

The approved orange bee is bundled in the repository, with no image-generation
dependency at runtime. Headers, launcher/favicon and splash configuration now use it.
Web also has an OpenBee manifest, share image and the tagline “Be open to your next thing.”
Current introductory documentation uses OpenBee; historical build evidence stays intact.

External names still require a coordinated rollout: store listings, OAuth consent
screen, configured email sender, repository/project names and owned domains. None
were changed here. Keep existing native IDs, session keys and URL schemes for upgrades.
On web, set SITE_URL to the public origin when deploying outside Vercel; VERCEL_URL
is used automatically there. Local builds use localhost for share-image URLs.

Visual rollout checks: lint/types and fixture suites passed (54 web, 86 mobile).
Android/iOS/web JavaScript exports passed. Backend copy passed lint/build/types;
provider delivery was not exercised. Native compilation/device checks remain pending.
