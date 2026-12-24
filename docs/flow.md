# OpenBee web — Current user flows

This describes the current implemented frontend; historical review records remain under `docs/review/`. Source and tests define actual behavior; API contracts live in the separate backend/shared-contract repositories. Setup and test commands are in the [README](../README.md).

## Routes

| Route | Purpose / access |
| --- | --- |
| `/` | Redirects to `/studios` |
| `/studios` | Public discovery and search |
| `/studios/[name]` | Public detail and booking panel; names are URL-encoded |
| `/login` | Google sign-in and optional Phone OTP |
| `/verify-otp` | Verification and resend only when Phone OTP is enabled |
| `/onboarding` | Signed-in profile completion; sets new users to student |
| `/dashboard` | Role-specific overview |
| `/dashboard/bookings` | Personal bookings or owner studio bookings |
| `/dashboard/profile` | View account details and edit display name |
| `/dashboard/studios` | Owner studio creation/editing and availability management |
| `/dashboard/blockouts` | Owner availability/blockout management |
| `/dashboard/admin` | Admin studio review and user-role management |

Dashboard layout waits for auth, redirects guests to login and users without a role to onboarding. Owner/admin-only pages deny other roles without mounting their page content. Backend authorization is still required. Unknown routes use the shared branded not-found page.

## Discovery → booking request

1. Browse or search studios, then open a studio detail page.
2. Choose a date and session length: 0.5–24 hours in half-hour increments. Availability must fit the entire duration; busy intervals and closing time disable invalid slots.
3. Choose a start time labelled in AM/PM. All scheduling uses IST rather than the browser timezone. The API receives an ISO timestamp and numeric `durationHours`.
4. Guests can inspect availability. Sign-in links carry the selected studio/date/time/duration in a validated `next` path. OTP, Google and onboarding retain that path and availability is checked again on return.
5. Signed-in users enter a session name. Instructors can request a public instructor event; studio owners are directed to their workspace rather than the public booking form.
6. Submitting creates a request awaiting approval. The confirmation links to `/dashboard/bookings`. No payment is collected. Conflicts clear the selected time and reload availability.

The displayed estimate comes from the parsed hourly studio rate multiplied by duration. Invalid/zero rates block requests. The backend recalculates the amount from the stored studio rate and duration, ignoring client totals and payment states. Schedule edits reprice; metadata-only edits preserve the quote.

Upcoming public instructor classes are shown to students when applicable, with enrollment actions. The page restores enrolled status from all pages of the student’s enrollment history, including after reload. If history cannot load, it shows an error instead of offering an uncertain enrollment action. Do not assume class enrollment and personal studio requests are the same booking-history contract.

## Authentication and session lifecycle

Phone login calls `POST /auth/send-otp` before navigating to verification. Verification and Google ID-token sign-in set user/token state. New users complete their display name and become students; there is no self-service elevated-role picker.

After sign-in, a valid studio return path takes precedence for non-owner users. Otherwise students go to discovery, admins to `/dashboard/admin`, and owners/instructors to the workspace. See the auth pages for role-specific routing.

Access tokens are in memory; refresh tokens also persist under localStorage key `oqupy_refresh`. `apiRequest` refreshes and retries a protected request once on 401. OTP/Google failures stay on their auth screens. Session expiry clears tokens and navigates to login, preserving a safe studio return path where applicable. Workspace sign-out uses the auth logout method and returns to discovery.

Google requires a configured client ID and registered origin. Preview environments hide the button. SDK fixtures verify the callback and configuration, not real OAuth.

## Workspace

All pages share the public header, dark theme and role-aware navigation. Desktop uses a sidebar; mobile uses a horizontal navigation strip.

- Overview shows booking summaries and relevant links; confirmed booking value is not revenue.
- Bookings provide status filtering and permitted confirmation/cancellation actions. Failed approval remains visible and retryable.
- Profile saves the display name and updates auth context.
- Studio management shows each returned owner studio with independent edit and availability controls. It edits listing fields and opening/closing times with explicit hour/minute/AM-PM controls. API hours remain `HH:mm`.
- Availability supports timed/all-day and recurring blockouts. Timed inputs convert IST to ISO timestamps; all-day and recurrence-date semantics retain the existing contract.
- Admin reviews pending studios and changes user roles.

## Verification boundaries

Playwright protects booking calculations, full-duration availability, auth handoff, workspace mutations/failures, role navigation and viewport layout using API fixtures. Desktop runs in IST; mobile Chromium runs in America/New_York. There is no coverage-percentage gate or installed Vitest/MSW test stack.

The separate full-stack CI suite exercises real-backend role journeys against disposable services. Real Google/SMS and production authenticated walkthroughs still require separate verification. See [remaining work](progress.md) and [review evidence](review/unified-app/README.md).

## Delegated studio management

[Studio managers](studio-managers.md) use `/dashboard/managed` to operate assigned studios while retaining their personal account role. Owners assign/remove managers from My studios. Manager booking decisions and availability use the existing API endpoints with studio-scoped authorization; listing and access controls stay owner-only.

## MVP cancellation and enrolled classes

Bookers can cancel pending or confirmed personal bookings from Bookings after a confirmation prompt. Owners can also cancel confirmed bookings in their own studios; manager permissions are unchanged. Completed/cancelled bookings have no cancel action. The screen uses the server response and retains the booking on failure.

`/dashboard/classes` lists all pages of the current account's enrollments, including cancelled class statuses. Withdrawal asks for confirmation and removes the item only after the server succeeds. Empty successful API responses are supported for deletion endpoints. Cancelled classes remain visible until withdrawn; no refund or payment action is implied.

## API traffic controls

The public API is https://api.openbee.in/api/v1. Browser calls, server-rendered invitations and production smoke checks use this host. Local and development overrides remain isolated. OTP throttling displays a wait time when provided. A throttled refresh preserves the saved session for a later retry. No mutation is automatically replayed after HTTP 429.

## Workshop launch

Deploy the companion backend with the hosting capability first. In Workshops → Everyone, select a single active instructor or studio owner to publish. Nobody can host when left blank. Public visitors can view published invitations when Public workshop links is also enabled. Registration requires authentication. Only registered attendees can see their pass. The calendar file suggests alerts at 24 hours and two hours when still in the future. Google Calendar uses the visitor’s settings. Emails and payment access have separate release switches.

## Phone sign-in rollout

Admin → Features → Phone OTP controls the optional SMS form. Google remains independent. Only Everyone and Off are supported because no account is known at sign-in. The API checks SMS configuration and enforces the switch for both requests and verification. Missing or malformed otpLogin data hides the phone form. Direct verification links return to login with the validated booking or workshop destination and no phone parameter. Phone verification does not opt users into outreach or group invitations.


Phone sign-in uses OpenBee’s server-side MSG91 widget integration. The pending phone stays in tab session storage across refreshes. Verification URLs omit it. Success, Back to Login or a disabled verification gate clears the pending number. Enter or paste the four-digit widget code (six digits for legacy SMS) within ten minutes. Resend becomes available after 30 seconds. The API enforces cooldowns and validates the verified identity. No provider tokens enter the browser.

[SMS verification preview](phone-login.png) from the local integration build with simulated delivery.

## Public information and workshop support

Visitors can reach /about, /contact, /privacy, /terms and /cancellation from studio discovery, workshops and sign-in. The registration review opens privacy and cancellation in a separate tab so the attendee can keep the partially completed form. These static pages require no login or backend data. Contact links open the visitor's email app. They do not submit a request automatically.

Before publishing, the operator should review the business identity, data uses, retention practices and cancellation terms. Confirm messages actually arrive at hello@openbee.in and workshops@openbee.in. Revisit the free-only cancellation language before accepting live payments. No new consent collection, tracking or paid service is introduced.
