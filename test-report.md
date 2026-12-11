# Test report

## Backend — pytest

Command: `.venv\Scripts\python.exe -m pytest api/tests -q`  
Runtime: Python 3.14.7  
Result: **14 passed, 0 failed**

Coverage includes registration and admin allowlisting, password verification and legacy hash migration, protected routes, unique event codes, price snapshots, inventory updates, invalid ticket counts, past-event booking rejection, owner-only cancellation, duplicate cancellation rejection, event search, and admin deletion rules.

The run reports one Starlette deprecation warning: its current `TestClient` integration recommends `httpx2` in place of `httpx`. It does not affect the passing results.

## Frontend — production build

Command: `node ../node_modules/vite/bin/vite.js build` from `web/`  
Result: **passed**

Vite used the locally cached package because the earlier npm install did not finish creating command links. The repository still documents the standard `npm install` and `npm run build` flow for a complete install.
