# Gather architecture

## Backend request flow

Uvicorn serves `api.main:app`. The app factory validates configuration, initializes SQLite in the FastAPI lifespan, and registers the routers under `/api`. HTTP dependencies resolve the authenticated user from the database and check the role for admin routes. The JWT represents the session. The persisted role determines access.

| Layer | Owns |
| --- | --- |
| HTTP | Path, query, and body schemas, authorization dependencies, response serialization |
| Services | Validation of event and booking rules, ownership, inventory changes, transaction boundaries |
| Storage | SQL and connection lifecycle |
| Core | Environment, date normalization, error types, passwords, and tokens |

Each API request uses its own SQLite connection. File databases use write-ahead logging. Transactions that read and then update inventory use `BEGIN IMMEDIATE` so concurrent requests cannot sell the same seat or return seats twice. A failed operation rolls back its writes. SQLite keeps the existing database file and creates indexes on startup.

Services raise `DomainError` for expected failures. The HTTP layer sends a single error shape, `{"error": "..."}`. It maps malformed input to `400`, authentication and authorization failures to `401` and `403`, unavailable resources to `404`, and business conflicts to `409`. Database lock contention returns `503` with a retry hint. Unexpected failures are logged on the server and return a generic `500` message. Response schemas keep internal data such as password hashes out of API responses.

Event timestamps are stored in UTC. The date-only search range is inclusive in UTC. The event editor displays the stored timestamp in the browser’s local time and converts it to UTC on save.

## Frontend state

The app owns the session and theme. It preserves the existing browser storage keys and uses in-memory state when storage is unavailable. The authenticated workspace owns navigation, filters, and data refreshes. Forms and ticket quantities stay with their components. Sign-out unmounts the workspace and clears its data. An authenticated `401` returns the user to the sign-in form.

`useResource` owns the loading, success, and failure states for lists. It cancels stale requests and provides a retry action. `useAction` prevents concurrent submissions from the workspace and reports the result. A successful booking, cancellation, or inventory change refreshes the affected lists. A failed action preserves the user's form input.

Components use `services/api.js` through feature or workspace handlers. The client handles the API base URL, JSON envelopes, bearer headers, timeouts, and network failures. It does not retry writes automatically.

## Extend a feature

1. Add request and response schemas in `api/http/schemas.py` and a route in the appropriate router.
2. Put reusable rules in `api/services/` and SQL in `api/storage/`. Add a transaction around writes that depend on a preceding read.
3. Add the endpoint method in `web/src/services/api.js`. Use the existing state hooks for requests and the feature folder for forms and display.
4. Cover changed rules through `api/tests/`. Run `npm run build` for frontend changes.

Python modules and functions use snake case. React components use PascalCase and hooks use camelCase with a `use` prefix. SQLite columns and Python records use snake case. Response schemas expose camelCase JSON fields for the browser.
