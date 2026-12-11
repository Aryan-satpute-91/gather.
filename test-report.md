# Backend test report

Command: `npm test`  
Runtime: Node.js 24.19.0  
Result: **9 passed, 0 failed**

Covered cases:

- Unique event codes and duplicate-account rejection.
- Email normalization, password verification, and invalid login rejection.
- Admin-only inventory changes and protection against reducing inventory below confirmed bookings.
- Price snapshot at booking time and seat decrement.
- Invalid ticket counts do not affect inventory.
- Booking is rejected after event start.
- Cancellation owner checks, one-time status change, and seat restoration.
- Text, category, date, and price event search.
- End-to-end HTTP registration, role enforcement, event creation, booking, and booking-history flow.

Frontend build: `node ../node_modules/vite/bin/vite.js build` from `web/` — **passed**.

The normal `npm run build` shortcut could not run because npm did not finish creating its executable links. `npm install` stopped while resolving `rxjs` because this environment could not resolve `registry.npmjs.org` (`ENOTFOUND`). The app was built with the Vite package already present in the local cache.

Visual browser review and screenshot capture were blocked because Chrome could not reach the local Vite server (`ERR_CONNECTION_TIMED_OUT`), even though Vite reported that it was listening. No screenshot is included; capture the running app in a normal local development session before submission.
