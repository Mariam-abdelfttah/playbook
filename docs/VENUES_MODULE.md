# Part 2: Venues Module - Technical Documentation

Covers the venue data model, the Venues REST API (public reads, admin writes), the
frontend pages that use it (`index.html`, `venues.html`, the venue section of
`admin.html`) and how to run and test everything.

## 1. Architecture

```
Browser (frontend/)                Express API (backend/)              Storage
index.html  / home.js    ─┐
venues.html / venues.js  ─┼─ js/api.js ──fetch──►  /api/venues  ──►  SQLite (backend/db/playbook.db)
admin.html  / admin.js   ─┘   (adds Firebase ID token)   │
                                                          └─ requireAuth + requireAdmin (Firebase Admin SDK)
```
- **Reads are public.** Anyone can list venues.
- **Writes are admin-only.** The API verifies the Firebase ID token and the `role: admin`
  custom claim on every write. Hiding buttons in the UI is only for convenience; the server is
  the security boundary.

## 2. Data model (`backend/db/schema.sql`)

| Column | Type | Rules |
|---|---|---|
| `id` | INTEGER PK AUTOINCREMENT | |
| `name` | TEXT NOT NULL | 3-40 chars |
| `type` | TEXT NOT NULL | Football, Tennis, Basketball, Padel, Swimming, Volleyball |
| `city` | TEXT NOT NULL | 1-40 chars |
| `price` | INTEGER NOT NULL | `CHECK (price > 0)`, whole number, max 100000 |
| `rating` | REAL NOT NULL DEFAULT 0 | set by the system (not editable by admin) |
| `capacity` | TEXT NOT NULL DEFAULT 'Standard' | max 30 chars |
| `icon` | TEXT | chosen by the server from the sport |
| `color` | TEXT | chosen by the server from a fixed palette |
| `description` | TEXT NOT NULL DEFAULT '' | max 300 chars; exposed as `desc` in the API |

The database file is created and seeded with 8 venues automatically on first start
(`src/config/db.js`, seed in `db/seed/venues.json`). `foreign_keys` is ON.

## 3. API reference (base: `http://localhost:5000/api`)

| Method | Path | Auth | Success | Errors |
|---|---|---|---|---|
| GET | `/venues` | public | 200 `{ success, venues[] }` | |
| GET | `/venues/:id` | public | 200 `{ success, venue }` | 400 bad id, 404 |
| POST | `/venues` | admin | 201 `{ success, venue }` | 400 validation, 401, 403 |
| PUT | `/venues/:id` | admin | 200 `{ success, venue }` | 400, 401, 403, 404 |
| DELETE | `/venues/:id` | admin | 200 `{ success, message }` | 400, 401, 403, 404 |

Request body for POST/PUT: `{ name, type, city, price, desc?, capacity? }`.
Validation failure example:
```json
{ "success": false, "message": "Validation failed.", "errors": { "price": "Price must be a whole number between 1 and 100000." } }
```
Status codes: 401 = missing/invalid/expired token, 403 = signed in but not admin.

## 4. Security decisions
- **Token verification on every write** (`requireAuth`, `requireAdmin` from Part 1).
- **Whitelist validation:** only `name, type, city, price, desc, capacity` are read. `id`, `role`,
  `icon`, `color`, `rating` sent by a client are ignored (covered by a test).
- **Icon and colour are server-side** because the colour is inserted into a `style` attribute on
  the frontend; accepting it from the client would allow CSS injection.
- **Parameterised SQL** (`better-sqlite3` prepared statements) - no string-built queries.
- **Output escaping** in the UI through `UI.esc()` (XSS).
- Body size limit 10 KB, rate limit 500 requests / 15 min, CORS limited to the frontend origin(s).

## 5. Frontend integration
- `js/api.js` is the single place that talks to the API: `getVenues`, `getVenue`, `createVenue`,
  `updateVenue`, `deleteVenue`. It attaches `Authorization: Bearer <Firebase ID token>` when
  `window.PlayBookAuth` (Part 1 adapter) is present and signed in.
- `venues.js` and `home.js` load data with `await API.getVenues()` and show an error message in
  the page if the server is unreachable.
- `admin.js` (venue part): add / edit / delete call the API, buttons are disabled while saving,
  and errors are shown as toasts ("Please sign in with an admin account first.", "Admin access only.",
  or the server's validation message).
- API address can be changed without editing code: define `window.PLAYBOOK_API_BASE` before `api.js`.

## 6. How to run
```powershell
cd backend
Copy-Item .env.example .env          # first time only
npm install
npm run dev                          # API on http://localhost:5000
```
Then open `frontend/` with VS Code **Live Server** (http://127.0.0.1:5500 or http://localhost:5500; both are allowed by CORS).
Quick check: http://localhost:5000/api/venues

## 7. Tests
```powershell
cd backend
npm test            # API tests (this module: venues.test.js, 14 tests; all suites: 32)
npm run test:e2e    # 35 browser-level checks of the whole app (venues, login, booking, admin)
```
Both run offline: Firebase token verification is replaced by a fake (`admin-token`, `user-token`).

| # | Scenario | Expected | Result |
|---|---|---|---|
| 1 | GET /venues | 200, 8 venues, field `desc` | Pass |
| 2 | GET /venues/4 | 200, Padel Pro Club | Pass |
| 3 | GET unknown / malformed id | 404 / 400 | Pass |
| 4 | POST without token | 401 | Pass |
| 5 | POST with invalid token | 401 | Pass |
| 6 | POST / PUT / DELETE as normal user | 403 | Pass |
| 7 | POST as admin | 201; icon, colour, rating set by server | Pass |
| 8 | POST with extra `id`, `icon`, `color`, `role` | ignored by server | Pass |
| 9 | POST with bad name / type / city / price / desc | 400 with field message | Pass |
| 10 | POST with invalid JSON | 400 | Pass |
| 11 | PUT as admin (changes sport) | 200; icon follows sport | Pass |
| 12 | PUT unknown id / invalid body | 404 / 400 | Pass |
| 13 | DELETE as admin, then again | 200, then 404 | Pass |
| 14 | UI: venues page lists and filters | 8 cards; Padel filter shows 2 | Pass |
| 15 | UI: home page featured venues | 4 cards | Pass |
| 16 | UI: admin add / edit / delete | table updates, toasts shown | Pass |
| 17 | UI: admin without token | refused with sign-in message | Pass |
| 18 | UI: non-admin token | refused with "Admin access only." | Pass |

**Not automated:** a real Firebase sign-in. That needs a Firebase project (see `FIREBASE_SETUP.md`).

## 8. How this part connects to the others
- **Authentication:** admin writes need the Firebase admin sign-in (`FIREBASE_SETUP.md`). The login page now signs in with Firebase and the admin role comes from a signed claim.
- **Bookings:** `bookings.venue_id` has `ON DELETE CASCADE`, so deleting a venue removes its bookings. `booking.js` reads the venue and the booked hours from the API (`API.getVenue`, `API.getTakenHours`).

## 9. Known limitations / future work
- Ratings are fixed seed values (no reviews feature yet).
- No image upload for venues (an emoji icon and gradient are used).
- No pagination (8 venues); `GET /venues` returns everything.
- SQLite is single-file and fine for this project; moving to MySQL/PostgreSQL only needs `db.js` and `schema.sql` changes.
