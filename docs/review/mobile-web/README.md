# OpenBee mobile web

The screenshots show the production-mode web client against local fixtures without uploaded photos. The illustrated tiles use the native Discover artwork. The studio cards use the API's first photo when available. Sessions without a usable cover show the local calendar day in India.

| Discover in Chromium | Discover in WebKit | Booking in Chromium |
| --- | --- | --- |
| ![Light mode](chromium-390-light.png) | ![Dark mode](webkit-390-dark.png) | ![Availability](chromium-availability.png) |

## Preview and navigation

Use a secure preview origin with an approved development API and matching CORS settings. The API client defaults to production if the public API variable is omitted. For local phone-sized checks, run the isolated tests below.

- Open `/studios`. Use the location field for studio searches. With Community enabled, a keyword without a location searches both sessions and studios. The dedicated session view searches session names or areas. The weekend filter uses the server's IST window.
- Community and Workshops use their existing independent controls. With both off, users still have studio search and bookings. A session link opens details, checks membership for a signed-in user, and requires a separate confirmation to enroll. Workshop invitations retain their existing workflow.
- Discover resets to home. Schedule opens Bookings, with My classes in workspace navigation. Account opens the role-aware workspace or sign-in. Mobile studio pages have a direct link to availability. The four date shortcuts and full date field share the same availability checks.

## Installation and offline behavior

On Android, tap the install icon in Discover or use the browser menu. In Safari on iPhone, use Share, then Add to Home Screen. Check that a launch opens Discover in standalone mode. Installation is origin-specific. A preview installation will continue to open that preview.

The production build registers `/sw.js` on a secure origin or loopback. After activation, a failed document navigation can display the public offline page. Retry reloads the original URL. The service worker never stores app pages, API responses, tokens, schedules or bookings, and does not queue requests. Normal HTTP errors remain visible. A connection is required for data and mutations. If connectivity was lost during submission, check your schedule before resubmitting.

Bump the named offline cache in `public/sw.js` when changing the offline page or icon. Close existing tabs and standalone windows to let a waiting worker activate. To retire it, serve a cleanup worker at the same URL that deletes only OpenBee offline caches and unregisters itself.

## Verification

Run `npm run lint`, `npx tsc --noEmit`, `npm run build:test`, `CI=true npm test` and `CI=true npm run test:discovery`. The fixture build is for isolated tests only. The new browser cases cover feature changes, session search and explicit enrollment, failure recovery, theme and layout, install event handling and offline navigation. Browser automation exercises the worker but simulates the installation prompt. Verify actual home-screen installation and OAuth on physical devices before launch.
