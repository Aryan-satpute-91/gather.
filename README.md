# Gather — Event Ticket Booking

Gather is a responsive event discovery and ticket booking app built for the Incubyte Software Craftsperson assessment.

## Technology

- Frontend: React with JavaScript, HTML5, CSS3, and Tailwind CSS.
- Backend: Python with FastAPI.
- Database: file-backed SQLite.
- Authentication: signed HS256 JSON Web Tokens (JWT).
- Backend tests: pytest with FastAPI's TestClient.
- Version control: Git.

## Features

- Account registration and sign-in with Argon2id password hashes and expiring, revocable bearer tokens. Existing password hashes upgrade at sign-in.
- Upcoming event discovery with text, category, date, and price filters.
- Admin event creation, editing, deletion, and seat inventory updates.
- Ticket booking with whole-number and inventory checks, plus an order-time price snapshot.
- Booking history and owner-only cancellation before an event starts; cancelled seats return to inventory.
- Responsive layout for desktop and mobile.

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

Public signup creates a regular user. From the trusted server shell, run `python -m api.provision_admin admin@example.com --name "Gather administrator"` to create a new administrator. Enter the password at the prompt. The command rejects addresses that already have an account.
5. Register a regular account from the sign-up page. Use the provisioning command below to create an administrator.

The API creates its SQLite directory and schema on startup. Development seeds sample events by default. To run the API and frontend in separate terminals, run these commands from the root.

```sh
python -m uvicorn api.main:app --reload --reload-dir api --port 4000 --no-proxy-headers
npm run dev --workspace web
```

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

Run the backend tests with:

```sh
python -m pytest api/tests
```

See [`test-report.md`](test-report.md) for the latest recorded run.

## Screenshots

Add screenshots of the running application here before submission. Capture at least the event discovery page and the bookings or admin page after starting the application locally.

## My AI Usage

I used OpenAI Codex (ChatGPT) in this assessment session to help translate the brief into an implementation plan, write backend tests before the service code, implement the API and React interface, and draft the setup documentation. I reviewed the generated code and ran the backend test suite. AI help accelerated the initial implementation and made it easier to cover the assessment's business rules systematically; I still need to be ready to explain the design decisions and trade-offs in an interview.

The current Codex environment does not provide a complete raw conversation export. The `prompts/` folder records this limitation and the required submission step. Before submitting, add an unedited export of every assessment conversation (or a public share link) there, and personalize this reflection to match your own review and experience.

## Submission checklist

- [ ] Add screenshots from the running app.
- [ ] Add the complete, unchanged assessment chat history to `prompts/` (or public share links); redact credentials and local paths if needed.
- [ ] Review and personalize the AI usage reflection.
- [ ] Install backend and frontend dependencies, run `python -m pytest api/tests`, and run `npm run build` in the intended submission environment.
- [ ] Create a fresh repository and make its first commit after receiving the assessment, adding an AI co-author trailer to each AI-assisted commit.
