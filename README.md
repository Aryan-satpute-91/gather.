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

- Account registration and sign-in with salted PBKDF2-HMAC-SHA256 password hashes and expiring bearer tokens.
- Upcoming event discovery with text, category, date, and price filters.
- Admin event creation, editing, deletion, and seat inventory updates.
- Ticket booking with whole-number and inventory checks, plus an order-time price snapshot.
- Booking history and owner-only cancellation before an event starts; cancelled seats return to inventory.
- Responsive layout for desktop and mobile.

## Requirements

- Python 3.10 or newer.
- Node.js 20 or newer and npm.

## Run locally

1. Copy `.env.example` to `.env`. Set a private `JWT_SECRET`. Add the email address that should receive admin access to `ADMIN_EMAILS` before registering it. Admin access is never accepted from the public registration request body.
2. Install backend packages:

   ```sh
   python -m pip install -r api/requirements.txt
   ```

3. Install frontend packages:

   ```sh
   npm install
   ```

4. Start both apps from the repository root:

   ```sh
   npm run dev
   ```

   The frontend runs at `http://localhost:5173` and the API at `http://localhost:4000`.
5. Register an account. Use the allowlisted admin email to create the administrator account; all other registrations receive the user role.

The API creates the SQLite database and its parent directory on first start. To run only the API:

```sh
python -m uvicorn api.main:app --reload --host 0.0.0.0 --port 4000 --env-file .env
```

To run only the frontend, use `npm run dev --workspace web`.

## API

All event and booking endpoints require `Authorization: Bearer <token>`. Admin-only operations check the authenticated database role.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Create an account and return a session |
| `POST` | `/api/auth/login` | Public | Sign in and return a session |
| `GET` | `/api/events` | Signed in | List upcoming events |
| `GET` | `/api/events/search` | Signed in | Filter with `q`, `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` |
| `POST` | `/api/events` | Admin | Create an event |
| `PUT` | `/api/events/:id` | Admin | Update event details |
| `DELETE` | `/api/events/:id` | Admin | Delete an event without booking history |
| `POST` | `/api/events/:id/book` | Signed in | Book `{ "tickets": 2 }` |
| `POST` | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` |
| `GET` | `/api/bookings/me` | Signed in | List the current user's bookings |
| `POST` | `/api/bookings/:id/cancel` | Booking owner | Cancel before the event starts |

Successful responses use a `{ "data": ... }` envelope; errors use `{ "error": "..." }` with an appropriate HTTP status. `/api/health` is available for a basic liveness check. Interactive API docs are available at `/docs`.

## Design and business rules

- SQLite enforces unique event codes, non-negative event inventory and price, foreign keys, positive booking ticket counts, and valid booking statuses.
- Passwords use salted PBKDF2-HMAC-SHA256. Sessions are HS256 tokens with a 12-hour expiry.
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
