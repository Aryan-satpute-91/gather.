# Test report

## Clean checkout

Tested on December 13, 2026 in a fresh checkout of `a663589` on Windows, with Python 3.14.7, Node.js 24.19.0, and npm 11.17.0. Setup used `.env.example`, a new virtual environment, and an empty SQLite database. Dependencies installed with `python -m pip install --disable-pip-version-check -r api/requirements.txt` and `npm ci --no-audit --no-fund`.

| Check | Command | Result |
| --- | --- | --- |
| Backend | `python -m pytest api/tests -q` | 43 passed, 0 failed, 0 skipped |
| Frontend | `npm test --workspace web` | 3 passed, 0 failed, 0 skipped |
| Production build | `npm run build` | Passed |

Pytest reported one Starlette deprecation warning about its HTTPX-backed TestClient.

## Acceptance coverage

- Verified all 11 required endpoints, rejected missing and invalid tokens on protected routes, and rejected regular users on all four admin actions.
- Checked each search filter independently, duplicate-code rejection on create and edit, deletion of an unbooked event, and adding 50 seats to an event with five.
- Checked booking ownership and cancellation eligibility, exact inventory limits, invalid quantities, order-time prices, and two simultaneous requests for the last seat or the same cancellation.
- Recreated the app against the same SQLite file and verified that both users' bookings, the stored total, and seat availability survived. A two-ticket booking at 200 per ticket retained its total of 400.
- Tested that the UI sends independent name and venue filters and displays inline code feedback only for duplicate-code errors.

The assessment test commit `d8f8fc7` produced 12 passes and two expected failures. Duplicate codes lacked a stable error identifier and a three-ticket booking at 0.10 returned a floating-point artifact. Both tests passed after the implementation in `a663589`.

## Local browser flow

Registered a user, signed out, signed in, filtered Discover by event name and venue, and checked the no-results state. Booked two tickets using demo payment and viewed the confirmed booking. Availability dropped from five seats to three. Cancelling from My bookings returned availability to five, and the server rejected a repeat cancellation. A separately provisioned admin submitted a duplicate event code and received an inline error with focus on the code field. My bookings and Manage events fit at 375, 768, and 1440 pixels.

See [the README screenshots](README.md#screenshots) for Discover, booking confirmation, My bookings, and Manage events. The browser flow used disposable local test data.

## Reviewer host setup

Verified the [README host credentials](README.md#local-reviewer-host-account) against a disposable SQLite database. Sign-in was rejected before provisioning. After running the admin provisioning command, the same credentials signed in as an admin and successfully created an event.

## Production deployment checks

- Re-ran the backend suite after adding the production entry point. **45 passed**, including the same-origin frontend and API routes and the Railway volume startup checks.
- Re-ran the frontend suite and production build. **3 frontend tests passed** and the build succeeded.
- Started the production app locally with the built frontend and a disposable SQLite volume. Booked two seats, recreated the service against the same database, confirmed the booking and three remaining seats, and cancelled to restore five seats.
- Deployed the app on Railway with SQLite stored at `/data/events.sqlite`. Signed in over HTTPS with a temporary reviewer account, booked two tickets, and verified availability fell from 48 to 46. Restarted the deployed container and confirmed the booking and count both persisted. Cancelled the test booking and confirmed availability returned to 48.
- Configured a free Cloudflare Turnstile widget for Gather's live hostname, redeployed, and created a new account through the public signup form. Confirmed that the new user received a signed-in session and could open My bookings.

## Responsive browser audit

Tested in Chromium with emulated device viewports and disposable local accounts and bookings. Used both light and dark mode at each viewport.

| Device profile | Viewport |
| --- | --- |
| Small phone | 320 × 568 |
| Phone | 390 × 844 |
| Tablet | 768 × 1024 |
| Landscape phone | 844 × 390 |
| Small laptop | 1024 × 768 |
| Desktop | 1440 × 900 |

Checked Discover, Sign in, Sign up, My bookings, Manage events, Account, Privacy, Terms, and the restricted and missing-page screens. Also checked the mobile menu, expanded filters, booking review, demo checkout, ticket pass, booking cancellation, event selection, and image cropping.

The initial audit found that long email addresses could overflow the Account page at phone widths. After wrapping long addresses, all **210 layout checks and 174 control reachability checks** passed. The layout checks looked for horizontal overflow and clipped text, and the reachability checks scrolled to key controls and checked that they could be reached. The signup widget also switches between full-width and compact layouts based on the form's available space.

The backend suite returned **45 passed** with one Starlette deprecation warning. All **3 frontend tests passed**, and the production build succeeded.
