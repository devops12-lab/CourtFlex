# Security

No route let an unrelated account read or change another venue's or player's private records. Method and totals: [04](04-role-workflow-matrix.md).

## A-02: staff job not checked on older routes (P0)

- **Where:** `Api/V1/Staff/BookingController`, `CheckInController`, `GuestBookingController`.
- **Steps:** sign in as a scorer and call `POST /staff/guest-bookings/{id}/cancel`.
- **Expected:** refused, as on `/clubs/{club}/bookings`. **Actual:** the booking is cancelled. It works on any booking at the venue, not only guest bookings.
- **Cause:** these controllers check the venue but not the job. `Staff/PaymentController::verify` does check it.
- **Limits:** only staff the owner added, only at their own venue, only through the API. The apps don't call these routes.
- **Fix:** the same front desk check the newer routes use, plus tests per job.
- **Status:** fixed. Cancel, check-in, status change and walk-ins need the owner, a manager or the front desk. They also stop while a venue is suspended or declined, as the newer routes already did. Scorers can still read bookings, as on the newer routes.

## A-06: venue contact details in public tournament data (P1)

- **Where:** `GET /public/tournaments` and `/public/tournaments/{id}`.
- **Actual:** `business_email`, `business_phone`, plan number and status of the venue, for anyone.
- **Cause:** a resource written for the admin is reused in a public one.
- **Status:** fixed. Only the ID, name, slug, address and logo are returned, also in the older organizer tournament routes that share this data.
- **Still open:** `GET /public/facilities` shows a facility's email and phone. Confirm these are meant to be public.

## A-01 and A-03: crashes on invalid input

Not a data leak: production shows a plain message. Every class in `app/` (640) was checked for calls to missing methods; these nine calls were the only ones. Fixed: each now names the field to correct.

## Checked and fine

| Area | Result |
|---|---|
| Rate limits | On every public API route and every signed-in API route |
| Documentation pages | Off in production by default |
| Secrets in responses | None. Sysadmin settings return only whether a password is set |
| Event discussions | Readable by anyone who can open the event, as designed |
| Database errors in replies | One leak found and fixed in the previous task, with a test |
| Sign-in, tokens, reset, Google | Audited separately in [AUTH_AUDIT](../AUTH_AUDIT.md) |

## Not covered

No attack tool was run. Production headers, HTTPS, cookies and proxy settings need a look at the live site. Package vulnerability checks were not run because they send the package list to an outside service.
