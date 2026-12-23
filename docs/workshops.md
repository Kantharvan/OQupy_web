# Workshop pilot

Workshops have their own registration inventory. A studio rental pays for space. The workshop fee is a separate per-person amount in whole INR, including zero for free admission. Free registration works independently of the optional Razorpay test pilot below. Live payments are excluded. Attendance and reminder controls are described below.

## Rollout

1. Apply the backend migration 202612160001_workshops and verify the Workshops control is Off. Deploy compatible clients before enabling discovery. Older clients ignore the added feature field.
2. In the web dashboard under Admin → Features → Workshops choose Test accounts only, add an instructor or owner and a student, review and confirm. Community remains independent. Admin access to a test rollout does not grant a hosting role.
3. In a controlled environment, try an external venue and a confirmed private studio slot. Open the invite as a tester and as an anonymous visitor. Check the last seat, duplicate attempts, roster privacy, withdrawal, close, reopen and cancellation. Test real devices and platform sharing before inviting students.
4. Apply migration `202612210002_public_workshop_links` before rolling out the clients. Verify that the web origin and app use the same API environment.

### Public workshop links

The new **Public workshop links** control starts Off, including for existing workshops. Set it under Admin → Features.

| Mode | Who can open a published invite while Workshops is enabled |
| --- | --- |
| Off | Accounts with existing workshop access |
| Test accounts only | Also selected signed-in viewers and admins |
| Everyone | Anyone with the link, including guests |

Everyone exposes **all eligible upcoming published workshops**, including posters and full venue addresses. Third parties can cache previews. Review addresses before enabling. Only share when the detail API returns `publicLink: true`. Anonymous directory browsing requires both switches set to Everyone.

Registration requires sign-in and Workshops access. Keep Workshop payments limited to testers and paid hosting limited to the configured host. Turning Workshops off disables public links and new registrations. Hosts and participants retain personal access and can close, cancel or withdraw. A cancelled workshop does not cancel its studio rental.

## API under /api/v1

- GET /features includes workshops.enabled and revision. An optional personal flag preserves the private entry point when disabled. Admin settings and history follow the Community contract at /admin/features/workshops.
- GET /workshops lists upcoming visible workshops. GET /workshops/mine includes hosted and joined records. GET /workshops/:id adds an optional base64 JPEG. GET /workshops/:id/roster returns participant names, available email and registration timestamps only to the host.
- GET /workshops/venues lists unused confirmed private instructor or owner bookings. POST /workshops accepts title, category, level, description, fee, capacity (1–500), optional JPEG poster (up to 86,000 base64 characters), plus either bookingId or venue, startsAt (UTC ISO from IST input) and minutes. The server re-encodes posters, strips metadata and derives linked times and addresses from the confirmed booking. External venues are arranged by the host. Publishing opens registration immediately.
- PATCH /workshops/:id accepts action join, leave, close, open or cancel. Seat changes serialize per workshop. A linked booking cancellation or deletion disables the workshop. A private booking can be linked once. Public studio events keep their original enrollment flow.

Lists are intended for the initial pilot. Add pagination and move the small database-backed posters to media storage before expanding to large catalogues. After uncertain network results check personal records before submitting again.

## Web entry points

Explore workshops from /studios or open /workshops from the workspace. Invite links use /workshops/<uuid>. Set SITE_URL to the canonical web origin for Open Graph images. Server metadata reads anonymous data without cookies. Test link unfurling with the actual public domain before sharing.

## Three instructor venue paths

- **Book a studio** searches the studio catalogue. Select a space, fill in the workshop, choose an available time and send a private booking request. The server saves the request and workshop draft atomically. After studio approval open My workshops, refresh booking status, review and confirm Publish workshop. Approval alone never opens registration. Manage the rental separately in Bookings. Linked requests cannot be edited into public classes or moved to different times.
- **Use an existing booking** selects an unused, confirmed private reservation. Public classes already have enrollment and cannot be linked. The server supplies the date, duration and address.
- **External venue** takes an address and IST time without creating a studio reservation.

Apply migration 202612160002_workshop_drafts along with the workshop tables. POST /workshops/request takes the workshop fields plus studioId, dateTime and durationHours. It returns the private draft ID and booking. PATCH /workshops/:id with action publish checks host ownership, the feature setting, venue eligibility, future time and confirmed booking again. Drafts are private, including after approval. The host can resume on either client after submission. Unsaved form edits before sending stay on the current screen.

## Razorpay test pilot

Only free workshops use ordinary registration. The new paid path is a sandbox. A test seat is not proof of funds. Do not invite real customers to pay here. Existing positive-fee workshops have no verified test marker. They retain their records and withdrawal access but cannot accept new registrations or reopen. Create a fresh sandbox workshop for testing.

### Enable a private rehearsal

1. Apply the additive API migration `202612200001_workshop_test_payments`. Both new switches start Off. Release compatible clients before enabling either. Older clients cannot bypass checkout through the join action.
2. In the test backend only, set `PAID_WORKSHOP_HOST_ID` to the founder's **one exact OpenBee user UUID**. Use an active instructor or studio owner account. An admin login alone cannot host. Never use a phone, email, list, or role in this setting. Keep this ID stable while refunds are pending.
3. Set `RAZORPAY_TEST_KEY_ID` (must begin with `rzp_test_`), `RAZORPAY_TEST_KEY_SECRET` and a distinct `RAZORPAY_TEST_WEBHOOK_SECRET` in backend secrets. No keys belong in client environments. In Razorpay test mode, subscribe to `payment_link.paid` at the HTTPS API origin plus `/api/v1/workshops/razorpay/webhook` with the same webhook secret. Verify the configured account supports Standard Payment Links.
4. In the web admin feature controls, choose Test accounts only for Workshops and Workshop payments. Include the founder and each test student in both. Set Paid hosting to Test accounts only with just the founder. Even Everyone cannot broaden the configured host. Community is independent. Review and confirm each switch.
5. As the founder publish a ₹499 workshop, then as a tester review and confirm, open hosted checkout, use only Razorpay test instruments and return to the workshop. Check payment status. Compare the verified registration and host payment reference to the Razorpay test dashboard. Confirm a test refund, verify the seat release, and check until processed. Repeat on a physical iPhone and Android device. Automated tests substitute the provider.
6. Turn off Workshop payments to stop new checkouts. Paid hosting also gates new fee workshops, publication, reopening and checkout. Existing links can settle until expiry. Preserve the webhook, keys and host access to reconcile open attempts and refunds. Stop future new links before removing secrets.

### Checkout rules

- The server derives paise from the stored whole INR fee. A positive fee requires `testPayment: true` on creation or studio request. Studio rentals, their approval, and free registration are independent.
- A hold lasts 30 minutes and new checkouts close 30 minutes before the start. Reopening checkout resumes the same active attempt. The server serializes capacity decisions on the workshop row and excludes expired holds. An ambiguous create is looked up by unique reference. An unresolved hold may occupy a seat until expiry.
- Only a server lookup of a matching, fully captured INR link grants a seat. The webhook verifies the original request bytes and triggers the same lookup as the authenticated check button. Browser return never counts as success. If payment arrives after expiry or cancellation, review it with the host. No extra seat is created.
- Hosts see payment status and reference separately from the confirmed roster. Withdrawal or cancellation requires manual host refund handling. If a linked venue booking is cancelled, review all its payments as well. A host refund releases the associated seat only after Razorpay reports processed. A pending response, timeout or rejection preserves registration. Explicit withdrawal remains separate. If a refund cannot be confirmed, check the payment and available test balance in Razorpay, then use Check or retry refund on the same attempt. Never issue a second refund separately. A processed refund is final. For a provider-declared failed refund, inspect the test dashboard before further action. No payouts, commissions, live keys or automatic refund promises.

### API

Under `/api/v1/workshops/:id/payments`, GET returns personal attempts or the host ledger. POST with `{"confirm":true}` creates or resumes checkout. POST `/:attemptId/check` verifies the signed-in participant's attempt. POST `/:attemptId/refund` with the same explicit confirmation starts or checks a full host refund. Checkout URLs are private. Never log or share them. Payment history is retained, and deleting associated accounts or workshops requires a separate retention decision.

Provider references include [Standard Payment Links](https://razorpay.com/docs/api/payments/payment-links/create-standard/), [link verification](https://razorpay.com/docs/api/payments/payment-links/fetch-id-standard/), [webhook signatures](https://razorpay.com/docs/webhooks/validate-test/) and [idempotent refunds](https://razorpay.com/docs/api/refunds/create-normal/).

### Refund verification

Apply the API migration `202612210001_refund_seat_ownership` before updating clients. It links unambiguous existing paid registrations to their payment attempts. Previously removed seats are not automatically restored. Reconcile historical unresolved refunds against the provider ledger before opening registration.

In test mode, confirm a payment for the last seat, then try a refund with an insufficient test balance. Check that no other user can claim the seat. Retry the same refund with sufficient test funds and confirm the seat becomes available once, after processing. A separate late capture from the same participant must never remove their current registration.

## Private workshop passes and reminders

Three admin switches default to Off. Start with testers. Public links do not grant registration, payment or pass access.

- `workshop_passes` shows the confirmed student's named QR pass and calendar actions in workshop details. Eligibility follows the student's pass switch. Only that workshop's host can verify. The QR contains only a random registration identifier. Keep it private. A withdrawal and rejoin creates a new one. The host can validate the current pass with authenticated POST `/workshops/:id/verify-pass` and JSON `{ "passId": "<uuid>" }`. This check does not record attendance. Use the separate check-in action below to record attendance.
- `workshop_emails` controls confirmation, withdrawal, cancellation and processed test refund notices.
- `workshop_reminders` schedules email 24 hours and 2 hours before start for new registrations. Past windows are skipped. Delivery rechecks eligibility and suppresses reminders over 30 minutes late. No retroactive scheduling. Configure the backend SES sender and worker before enabling either email switch.

Calendar entries are saved by the student and do not automatically sync changes. Web offers Google Calendar and an ICS file. Android and iOS open the system event editor. A new native build including expo-calendar is required.

## Free workshop rehearsal

Apply the backend migration `202612220001_workshop_tools` before the clients. New controls default to Off. Use Admin → Feature controls with **Test accounts only** and the existing designated workshop host. A public workshop never grants host access.

- **Workshop attendance** enables participant search and timestamped arrivals. Open a hosted workshop and use Scan QR pass or search for the attendee and confirm by name. Scanning records arrival. QR requires Workshop passes for the student. Manual arrival uses a separate opaque identifier. Check-in opens one hour before the session and closes at its end. Repeated requests return the original timestamp. A checked-in participant cannot withdraw.
- **Workshop editing** permits reviewed changes to an upcoming free workshop until the first arrival. Studio bookings own the dates and venue. External venues allow rescheduling in IST. Capacity must cover registrations. The server rejects a stale revision. Reload before retrying an uncertain response. Existing calendar copies must be updated manually.
- **Workshop WhatsApp** requires both host and attendee access. A free registration may include a voluntarily entered Indian mobile number with explicit permission for that workshop only. No messages are sent. The number and consent timestamp are stored on the seat. Withdrawal removes the seat. Turning off the switch hides the contact without deleting the record. Keep this disabled unless the retention policy is suitable.
- **Workshop emails** and **Workshop reminders** are independent. Configure AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_SES_REGION and EMAIL_FROM on the API. Set OPENBEE_WEB_ORIGIN to a trusted HTTPS site for links. Confirm SES sending access and verify delivery to a tester inbox before opening to everyone. The API refuses to enable delivery without credentials and sender. Edits supersede old queued notices, schedule future reminder windows and send an update to eligible registrants. Check actual inbox delivery separately from queue acceptance.

For a rehearsal, register a tester more than 24 hours ahead, review the confirmation, then change the external workshop to start in 30 minutes. Verify the updated notice and that the original reminders no longer deliver. Check in one person with a QR and another manually. Retry the same pass and check that the count stays unchanged. Switch each tool off and refresh. Registration, withdrawal for attendees who haven't checked in and the basic roster should still work. No CSV export or automated WhatsApp delivery is included.

## Performance checks

External venue forms skip confirmed booking queries until the host selects that option. Pending publication and registration show progress while the write is locked. After a response the same workshop can show its previous title while refreshing. A known host can refresh details and roster in parallel. Private passes, contacts and controls stay hidden until fresh data arrives. No workshop data is persisted to disk by this flow.

Run `npm test -- workshops.spec.ts` after building the browser test bundle. Delayed responses cover progress, duplicate submissions, roster privacy and the absence of extra venue reads.

### Arrival and workshop timing

The roster shows the IST check-in opening time and enables manual and camera check-in from one hour before the workshop until its end. The API verifies each arrival. Students can refresh their pass to see Checked in. After arrival the QR and Withdraw action disappear. During a live workshop, the status reads In progress unless the student has checked in. See [the isolated rehearsal](../integration/README.md#workshop-rehearsal) for the full browser journey.

## Workshop creation and registration

The cover previews the title, category and level. An uploaded poster takes precedence over the default illustration. Category and duration shortcuts only edit the local draft. Hosts can still enter custom values. The venue choice controls which date and address fields appear.

Registration shows the schedule in IST, venue, price and remaining availability before the main action. Register opens a separate confirmation. Sharing contact information stays optional. Existing hosting, registration and payment controls still apply.

For a free workshop, the registration action stays within reach while reading the invitation. Review shows one spot, the event time and venue, and any optional contact choice. Going back clears the contact choice. Confirmation is required before submitting the registration. A complete external or linked venue draft shows a summary before publishing.

### Student invitation and ticket

A host poster replaces the default cover artwork. The host badge uses an initial from the public name. Free registration opens a slide-up confirmation sheet. Dismissing the sheet clears the optional contact choice and leaves the invitation open. While submitting, dismissal and repeated confirmation are blocked.

The private ticket requires a confirmed attendee with a pass returned by the API. Draft, cancelled, host and checked-in views omit it. Directions open Google Maps with the venue as the destination. The QR and pass code stay out of the map and calendar links.

Share workshop copies the public URL without query parameters, fragments or ticket details. If clipboard access fails, the selectable URL appears instead. A visible ticket rechecks the workshop when the browser tab becomes visible online, except during review or submission. Students can also reload the page. Withdrawal still requires confirmation.

The invitation, confirmation sheet and pass show a single day/month tile with weekday, duration and the start–end range in IST. The end time is derived from the workshop duration. Ranges crossing noon or midnight show both AM and PM. Overnight workshops explicitly indicate the next day. Calendar links retain the full dates.
