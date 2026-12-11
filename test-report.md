# Test report

## Backend — pytest

Command: `.venv\Scripts\python.exe -m pytest api/tests -q`  
Runtime: Python 3.14.7  
Result: **17 passed, 0 failed**

Coverage includes registration, legacy password hashes, protected routes, unique event codes, price snapshots, invalid ticket counts, inventory updates, booking and cancellation rules, event search, and admin deletion. The suite also covers two requests competing for one seat, inclusive date boundaries, and the public error envelope for invalid requests and internal failures.

The run reports one Starlette deprecation warning: its current `TestClient` integration recommends `httpx2` in place of `httpx`. It does not affect the passing results.

## Frontend — production build

Command: `node ../node_modules/vite/bin/vite.js build` from `web/`  
Result: **passed**

Vite used the locally cached package because the earlier npm install did not finish creating command links. The repository still documents the standard `npm install` and `npm run build` flow for a complete install.

## Frontend — browser smoke check

The local preview was checked with the development proxy and the existing demo account in an isolated browser profile. Sign-in, the carousel, theme switching, event filtering, booking history, the independent admin catalog, opening the event edit form, and recovery from an expired session all worked.
