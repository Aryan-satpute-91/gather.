# Gather — Event Ticket Booking

Gather is a responsive event discovery and ticket booking app built for the Incubyte Software Craftsperson assessment.

[Live Gather demo](https://gather-production-589c35d8.up.railway.app/) · [Create a live demo account](https://gather-production-589c35d8.up.railway.app/register)

[Technology](#technology) · [Run locally](#run-locally) · [Host account](#local-reviewer-host-account) · [Screenshots](#screenshots) · [Test report](test-report.md) · [AI usage](#my-ai-usage)

## Technology

| Area | Technologies and how Gather uses them |
| --- | --- |
| Frontend | React, JavaScript, HTML5, CSS3, and Tailwind CSS. Vite runs the development server and builds the site. |
| UI components | Base UI for the category combobox, Lucide React for icons, and `react-qr-code` for booking passes. |
| Backend | Python and FastAPI serve the REST API through Uvicorn. Pillow validates and converts uploaded event covers. |
| Database | File-backed SQLite stores accounts, events, and bookings. The live database sits on a persistent Railway volume. |
| Authentication | Argon2id hashes passwords, signed JWTs handle sessions, and Cloudflare Turnstile verifies live sign-ups. |
| Deployment | A Docker build uses Node.js to compile the frontend and Python to serve the app and API from one Railway service. |
| Testing | pytest and FastAPI's TestClient cover the backend, Node's built-in test runner covers frontend logic, and Chromium is used for browser flows and responsive checks. |
| Version control and delivery | Git tracks changes. GitHub hosts the repository, and pushes to `main` trigger Railway deployments. |

## Features

- Account registration with Cloudflare Turnstile on the live site, plus sign-in with Argon2id password hashing and expiring, revocable bearer tokens. Existing password hashes upgrade at sign-in.
- Upcoming event discovery with text, name, venue, category, date, and price filters.
- Admin event creation, editing, deletion, and seat inventory updates.
- Ticket booking with whole-number and inventory checks, plus an order-time price snapshot.
- Simulated checkout and downloadable booking passes with a QR code and booking reference.
- Booking history and owner-only cancellation before an event starts; cancelled seats return to inventory.
- Responsive light and dark layouts for phones, tablets, and desktops. The signup widget fills the form where it fits and uses a centered compact layout on narrower screens.

## Requirements

- Python 3.11 or newer.
- Node.js 20 or newer and npm.

## Run locally

1. Copy `.env.example` to `.env` in the repository root. Set a unique private `JWT_SECRET` if local sessions should survive API restarts. Generate one with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and put it in the server environment.
2. Create and activate a Python virtual environment, then install the backend packages.

   ```sh
   python -m venv .venv
   # Windows PowerShell: .\.venv\Scripts\Activate.ps1
   # macOS and Linux: source .venv/bin/activate
   python -m pip install -r api/requirements.txt
   ```

3. Install frontend packages from the repository root.

   ```sh
   npm ci
   ```

4. Start both apps from the repository root.

   ```sh
   npm run dev
   ```

   Open [the app](http://localhost:5173). The API runs on port 4000 and its [interactive documentation](http://localhost:4000/docs) shows the request and response schemas.

5. Register a regular account from the sign-up page to try booking. Follow the host setup below to try **Manage events**.

The API creates its SQLite directory and schema on startup. Development seeds sample events by default. To run the API and frontend in separate terminals, run these commands from the root.

```sh
python -m uvicorn api.main:app --reload --reload-dir api --port 4000 --no-proxy-headers
npm run dev --workspace web
```

### Local reviewer host account

| Sign-in field | Demo value |
| --- | --- |
| Email | `host@example.com` |
| Password | `Gather-Local-Demo-2026!` |

1. In a fresh local checkout, set `APP_ENV=development` and `DATABASE_PATH=api/data/reviewer.sqlite` in `.env`. The separate SQLite file is for disposable reviewer data.
2. With the Python virtual environment active, run this command once and enter the demo password above at both prompts.

   ```sh
   python -m api.provision_admin host@example.com --name "Gather Demo Host"
   ```

3. Start or restart the app with `npm run dev`. Sign in with the demo credentials to open **Manage events**. If the CLI reports that the email already exists in your reviewer database, use the account you previously created there.

Use this published password only for the local reviewer checkout. For a deployed app, provision an administrator with a separate email and a private password.

### Configuration

| Setting | Purpose |
| --- | --- |
| `APP_ENV` | `development` or `production`. Production requires a private JWT secret and disables demo seeding by default. |
| `DATABASE_PATH` | SQLite file. Relative paths resolve from the repository root. Default `api/data/events.sqlite`. |
| `JWT_SECRET` | Token signing key. Changing it invalidates existing sessions. |
| `SEED_DEMO_EVENTS` | `true` adds the sample catalog at startup. `false` skips it. |
| `WEB_ORIGIN` | Comma-separated list of allowed browser origins for cross-origin API requests. |
| `VITE_API_URL` | Public API base URL, set when building the frontend. Default `/api`. |
| `VITE_DEMO_MODE` | Set to `true` before starting or building the frontend to preview the signed-in app in read-only mode. Sign in with an existing account. Default `false`. |
| `API_PROXY_TARGET` | Backend address used by the Vite development proxy. Default `http://127.0.0.1:4000`. |
| `TURNSTILE_SECRET_KEY` | Server-only key used to verify signup challenges. Production public registration requires this key. |
| `TURNSTILE_HOSTNAMES` | Comma-separated exact hostnames allowed in successful signup challenges. |
| `VITE_TURNSTILE_SITE_KEY` | Public key for the signup widget. Set it in the frontend build environment. |
| `VITE_SUPPORT_EMAIL`, `VITE_SUPPORT_PHONE` | Optional public contact details for the footer. Set real contact details before building or restart Vite after editing `.env`. |

Environment variables override values in `.env`. Keep private settings out of `VITE_*` variables, which are visible to the browser. In production, set `APP_ENV=production`, set a unique `JWT_SECRET`, and serve only `web/dist` over HTTPS. Proxy `/api` to FastAPI or configure `VITE_API_URL` and set `WEB_ORIGIN` to the exact HTTPS frontend origins. Run Uvicorn without reload. Use `--no-proxy-headers` for a direct connection or `--forwarded-allow-ips` with only the trusted reverse proxies that normalize forwarding headers. Keep the SQLite file and backups outside the public directory. Production has no demo seed or interactive API docs.

Serve the app’s `index.html` for `/`, `/sign-in`, `/register`, `/bookings`, `/manage`, `/account`, `/privacy`, and `/terms`. To preserve the HTTP status for unknown page URLs, serve the same shell as the host's HTTP 404 error document. Vite handles these page routes and statuses in development and preview.

### Deploy on Railway Free

The repository's Dockerfile builds React and serves it alongside FastAPI at one HTTPS origin. Use one service from the repository's `main` branch. Before deploying, attach the workspace's free volume at `/data` and configure the following service variables.

| Variable | Value |
| --- | --- |
| `APP_ENV` | `production` |
| `DATABASE_PATH` | `/data/events.sqlite` |
| `JWT_SECRET` | A unique secret stored in Railway. Generate it with `python -c "import secrets; print(secrets.token_urlsafe(48))"`. |
| `TURNSTILE_HOSTNAMES` | The hostname from the service's Railway HTTPS domain, without the scheme. |
| `TURNSTILE_SECRET_KEY` | The private key from a Cloudflare Turnstile Free widget configured for that hostname. |
| `VITE_TURNSTILE_SITE_KEY` | The corresponding public site key. Redeploy after setting it so Vite includes it in the build. |

Set the service's health check path to `/api/health` and enable serverless sleep to conserve free usage. Startup checks that the SQLite path is inside the attached volume. Run `python -m api.provision_admin` with a private email and password from the service shell, then add a future event through **Manage events**. Verify registration, booking, and cancellation over HTTPS, and restart the service to confirm that booked seats and booking records persist.

The local reviewer account remains separate. [Railway Free plan](https://docs.railway.com/pricing/free-plan) · [Volume setup](https://docs.railway.com/volumes) · [Cloudflare Turnstile Free](https://developers.cloudflare.com/turnstile/plans/)

## Project structure

| Folder | Responsibility |
| --- | --- |
| `api/core/` | Environment settings, UTC parsing, JWTs, and domain errors |
| `api/http/` | FastAPI routers, schemas, authentication dependencies, and error mapping |
| `api/services/` | Account, event, inventory, and booking rules |
| `api/storage/` | SQLite setup, demo data, and persistence queries |
| `web/src/app/` | Session, theme, navigation, and shared server state |
| `web/src/features/` | Sign-in, discovery, bookings, and event management |
| `web/src/components/` | UI shared across features |
| `web/src/services/` and `web/src/config/` | API client, endpoint methods, and frontend configuration |

See [architecture and extension guide](docs/architecture.md) for request flow, state ownership, error handling, and where to add a feature.

### Shared UI components

Gather uses React JavaScript and Tailwind CSS through Vite. Shared React components live in `web/src/components`, reusable controls live in `web/src/components/ui`, and styles are imported from `web/src/styles` through `web/src/main.jsx`. Keeping reusable controls in `components/ui` gives shadcn-generated components and feature code a consistent import location.

To enable TypeScript, run `npm install -D --workspace web typescript @types/react @types/react-dom` from the repository root. In `web/tsconfig.json`, set `jsx` to `react-jsx`, `module` to `ESNext`, `moduleResolution` to `Bundler`, and turn on `allowJs` and `noEmit`. Map `@/*` to `./src/*` in the TypeScript config and `@` to `web/src` in Vite. Run `npx shadcn@latest init` from `web`, point it at `src/styles/base.css`, and use `@/components/ui` for `aliases.ui`. Review the generated CSS against Gather’s existing theme tokens. [shadcn Vite setup](https://ui.shadcn.com/docs/installation/vite) and [component aliases](https://ui.shadcn.com/docs/components-json#aliasesui).

## API

Event and booking data endpoints require `Authorization: Bearer <token>`. Published event covers use short-lived signed access from those responses. Admin-only operations check the authenticated database role.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create an account and return a session |
| `POST` | `/api/auth/login` | Public | Sign in and return a session |
| `POST` | `/api/auth/logout` | Signed in | Revoke the current session |
| `DELETE` | `/api/auth/account` | Signed in | Delete the current account after password confirmation |
| `GET` | `/api/events` | Signed in | List upcoming events |
| `GET` | `/api/events/search` | Signed in | Filter with `q`, `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `GET` | `/api/events/:id` | Signed in | Read current event details and available seats, including when an event has started |
| `GET` | `/api/events/images/:imageKey` | Signed image access | Read a WebP cover using the event’s `imageAccess` as the `access` query parameter |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event without booking history |
| `POST` | `/api/events/:id/book` | Signed in | Book `{ "tickets": 2 }` |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` |
| `GET` | `/api/bookings/me` | Signed in | List the current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel before the event starts |

Manage events accepts an optional JPG, PNG, or WebP cover up to 5 MB and 24 megapixels. The upload editor lets hosts drag and zoom within a fixed 16:9 frame and preview the crop before saving. The API stores the resulting cover as WebP in SQLite. Event creation and updates accept a base64 string in the `image` field. Omit the field on update to preserve the cover, or send `null` to remove it. The event response includes `imageKey` for the uploaded cover.

Successful JSON responses use a `{ "data": ... }` envelope. List endpoints accept `limit` up to 100 and `offset` and return `nextOffset` for the next page. Image responses return WebP bytes. Successful deletes and logout return `204` with no body. Errors use `{ "error": "..." }` and the corresponding HTTP status. `/api/health` reports liveness. Interactive API documentation is available in development.

## Design and business rules

- SQLite enforces unique event codes, non-negative event inventory and price, foreign keys, positive booking ticket counts, and valid booking statuses.
- Passwords use Argon2id. Existing PBKDF2 hashes upgrade after a successful sign-in. HS256 tokens expire within 12 hours and are revoked on sign-out.
- Booking performs a guarded inventory decrement and booking insert in one SQLite transaction. The booking keeps the ticket price at purchase time.
- Cancellation is restricted to the booking owner and to events that have not started. It changes status once and restores the booked seats.
- Admin edits cannot set available inventory below confirmed tickets already booked. Events with booking history cannot be deleted, preserving the booking record.
- Set a high-entropy JWT secret in shared or deployed environments and serve the app over HTTPS.

## Tests and test report

Run the tests and build from the repository root with the virtual environment active. Pytest discovers the backend files in `api/tests`.

```sh
pytest
npm test --workspace web
npm run build
```

Run one backend test file with `pytest api/tests/test_api.py`. In VS Code, use the Testing panel with pytest or run either command in the terminal.

See [the test report](test-report.md) for the latest recorded run and the [responsive browser audit](test-report.md#responsive-browser-audit) for tested screen sizes and flows.

## Reviewer walkthrough

1. Sign up, sign out, then sign in again. In Discover, open **More filters** to search by event name and venue separately.
2. Select an upcoming event, choose a ticket quantity, and complete the demo payment to confirm the booking. Open **My bookings** to view or download the pass and try cancelling before the event starts.
3. Sign in with the [local reviewer host account](#local-reviewer-host-account), then open **Manage events** to create, edit, or delete an event without booking history, or add seats. Try a duplicate event code to see the inline error.

## Screenshots

Captured from the running application with disposable test data.

### Discover

![Gather Discover screen](docs/screenshots/discover.png)

### Booking confirmation

![Gather booking confirmation after demo payment](docs/screenshots/booking-confirmation.png)

### My bookings

![Gather booking wallet with ticket passes](docs/screenshots/my-bookings.png)

### Manage events

![Gather host event management screen](docs/screenshots/manage-events.png)

## My AI Usage

ChatGPT helped interpret the brief and plan the assessment and its evidence. OpenAI Codex helped implement the FastAPI and React app, write tests, run the browser walkthrough, and prepare the setup instructions. AI-assisted tests exercised the booking price snapshot and the inventory transaction, including two simultaneous requests for the last seat.

Applicant reflection pending. Add what you learned from using AI, which suggestions you changed after reviewing them, and what you verified yourself.

See the [assessment chat history](prompts/README.md) for examples of how I gave context, requested test-first work, and refined the interface through feedback.

## Submission checklist

See [the submission checklist](docs/submission-checklist.md) for the verified local evidence and items to complete before uploading.
