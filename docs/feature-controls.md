# Central feature release controls

The first controlled feature is Community: session discovery, host profiles and new joins. Studio search, rental booking, existing joined activities, membership checks and withdrawal stay available in every mode. Instructor/owner event creation and approval retain their existing permissions. The separate A2UI experiment flag is unchanged.

## Admin workflow

Sign in as an active admin on the web and open `/dashboard/admin/features` (Workspace → Feature controls). Choose Off, Test accounts only, or Everyone; select active test accounts when needed; Review change → Confirm release change. Test mode includes active admins automatically. Up to 100 additional account IDs are allowed. Each real change records its actor, prior/new values, revision and time atomically. The UI shows the latest 20 entries; the API supports paginating the full history.

Two admins editing the same revision cannot overwrite each other: one succeeds and the other receives 409 and must reload. Failed/ambiguous saves are not automatically replayed. No-op saves do not generate revisions. Changing the flag never deletes sessions, bookings or enrollments. Turning it back on reveals eligible sessions again.

## API contract

All paths below are under `/api/v1`.

- `GET /features` returns `{community:{enabled:boolean,revision:number}}`. Anonymous requests are supported. Supplied tokens must be valid, unrevoked and belong to an active user. The response never exposes mode, tester IDs or audit actors. Cache-Control is private, no-store.
- Admin-only `GET /admin/features/community` returns `{key,mode,testerIds,revision,updatedAt,updatedBy}`.
- Admin-only `PATCH /admin/features/community`: strict `{mode:"off"|"testers"|"everyone",testerIds:string[],expectedRevision:number}`. IDs must identify active users; duplicates normalize. Extra fields, invalid modes/IDs/revisions and lists over 100 fail validation. A stale revision returns 409.
- Admin-only `GET /admin/features/community/history?page=1&limit=20` returns `{data,total,page,limit}`; limit 1–100.
- Disabled access to community list/detail/host, legacy public studio classes, and new `POST /enrollments` returns 403. Existing enrollment history, own membership and DELETE withdrawal remain protected by their existing authorization, independently of rollout mode.

Backend authorization is authoritative. Enrollment holds a shared feature-row lock before taking the existing studio lock. Flag changes take an exclusive feature-row lock. A join that commits before disabling remains an existing activity; a join waiting behind disabling reads Off and cannot insert. Client visibility is never permission.

## Clients and failure behavior

Web and mobile fetch on identity changes, foreground/resume and every 30 seconds while active. Identity changes immediately hide previous access; late/aborted responses are ignored. There is no persisted permission cache. Malformed/failed responses disable Community, and a stalled request times out after eight seconds. A currently open view may briefly remain visible before refresh, but new joins are checked on the server immediately. Existing activities remain reachable from Account/My classes even while Community is unavailable.

Mobile uses the normal authenticated session transport for tester-only discovery. Deep links are gated. Admin controls currently live on web; Android and iOS consume the same availability response through native components.

## Preview and rollout order

1. Use the experimental backend with a disposable database. Apply `202611300001_feature_controls` using `prisma migrate deploy`, then build/start the API. The migration seeds Community **Off**. It is additive and does not rewrite existing bookings.
2. Point web and mobile at that verified local/development API. Start web with its documented dev command; start mobile with Expo or a development build. Sign in with an existing active admin, open Feature controls and enable Test accounts only.
3. Check discovery/join with an allowed tester, rejection with an ordinary account, and history/withdrawal after Off. Use fixtures only; do not make production bookings or payments.
4. Release the backend/migration before either new client. Missing older-backend endpoints fail closed in new clients. Old app binaries cannot acquire new screens through this flag and may show API errors when their old community flows are disabled. Ship a new mobile binary before relying on its improved disabled-state UX.

No production deployment, merge, payment or native device acceptance is performed by this change. Roll back exposure using Off; retain the additive schema and audit history. Ordinary authorization, cancellation rules and server validation still apply.

## Validation scope

Backend tests use real isolated PostgreSQL/Redis and cover role changes, token rejection, tester targeting, input validation, no-op/audit behavior, concurrent admin writes, a join blocked behind disabling, and preserved activities/withdrawal. Existing booking/authorization suites remain enabled with explicit fixture rollout settings.

Web/browser tests cover reviewed admin saves, conflicts, role restrictions, failed/malformed configuration and retained studio controls. Real web-to-backend journeys cover rollout changes plus booking/approval/cancellation with Community Off, and enrollment/withdrawal with it enabled. Mobile Chromium/WebKit tests cover disabled deep links, recovery, late server rejection, foreground polling, request timeout and existing activities. Platform JS exports do not substitute for physical Android/iOS acceptance.
