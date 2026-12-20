# PlayBook - Final Documentation

## 1. Overview
PlayBook is a web application for finding and booking sports venues (football, tennis, basketball,
padel, swimming, volleyball). Players search venues, pick a date and an hourly slot and manage their
bookings. Administrators manage venues and every booking from a dashboard.

## 2. Features
- Venue search with filters (name, sport, city, maximum price) and sorting.
- Hourly booking (08:00-23:00) with **double-booking prevention enforced by the database**.
- My Bookings: view and cancel; cancelling frees the slot.
- Sign up / login with Firebase Authentication; roles: `user` and `admin`.
- Admin dashboard: venue CRUD, all bookings (cancel / delete), live statistics (SQL).
- Responsive layout, validation on both client and server, clear error messages.

## 3. Technology
| Layer | Technology |
|---|---|
| Frontend | HTML, CSS, vanilla JavaScript (no build step) |
| Backend | Node.js 22 or newer, Express 4 |
| Database | SQLite (`better-sqlite3`) - a single file, created and seeded automatically |
| Authentication | Firebase Authentication (client SDK) + Firebase Admin SDK on the server |
| Security middleware | helmet, cors, express-rate-limit |
| Tests | Node test runner (API) and jsdom (browser-level) |

## 4. Architecture
```
Browser (frontend/)
  HTML pages + page scripts
  js/api.js  ──────────────  fetch + "Authorization: Bearer <Firebase ID token>"
  js/firebase-auth.js  ────  sign up / login / logout with Firebase
        │                                   │
        ▼                                   ▼
  Firebase Authentication            Express API (backend/, port 5000)
  (issues signed ID tokens)            requireAuth  -> verifies the token with the Admin SDK
                                       requireAdmin -> checks the signed `role: admin` claim
                                       routes: auth, venues, bookings, admin
                                                │
                                                ▼
                                       SQLite file  backend/db/playbook.db
                                       users · venues · bookings
```
**Example - booking a slot:** the page calls `API.createBooking()` -> `api.js` attaches the token ->
`POST /api/bookings` -> `requireAuth` verifies it -> `ensureUser` makes sure the player has a row in `users`
-> the route validates date/hour, takes the **price from the venue** -> `INSERT` -> the unique index accepts
the first request and rejects a simultaneous second one (HTTP 409).

## 5. Folder structure
```
PlayBook/
├── frontend/            pages (index, venues, booking, my-bookings, login, admin), css/, js/
│   └── js/              api.js, app.js, auth.js, booking.js, my-bookings.js, home.js, venues.js, admin.js,
│                        firebase-auth.js, firebase-config.js, data.js (constants + session helpers)
├── backend/
│   ├── src/             server.js, config/ (db, firebaseAdmin), middleware/ (auth, ensureUser),
│   │                    routes/ (auth, venues, bookings, admin), lib/dates.js
│   ├── db/              schema.sql, seed/venues.json (playbook.db is created at first start)
│   ├── scripts/         set-admin.js
│   ├── tests/           venues.test.js, bookings.test.js, helpers.js, e2e/run.js
│   └── secrets/         firebase-service-account.json (NOT in git)
├── wireframes/
└── docs/
```

## 6. How to run
**Requirements:** Node.js 22 or newer (check with `node -v`), VS Code with the Live Server extension, a free Firebase project.

1. Set up Firebase once - see `FIREBASE_SETUP.md` (about 10 minutes).
2. Backend (PowerShell):
```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```
   Check http://localhost:5000/api/health and http://localhost:5000/api/venues.
3. Frontend: open the `frontend` folder in VS Code -> **Go Live**.
4. Create the first admin: `npm run set-admin -- <FIREBASE_UID>` (see `FIREBASE_SETUP.md`, step 6).
5. Tests (no Firebase or internet needed): `npm test` and `npm run test:e2e`.

Environment variables (`backend/.env`): `PORT` (5000), `CLIENT_ORIGIN` (allowed frontend addresses, comma separated),
`GOOGLE_APPLICATION_CREDENTIALS` (path to the service-account key), `DB_FILE` (optional, overrides the database path).

## 7. Database
```
users (1) ──< bookings >── (1) venues
```
| Table | Columns | Rules |
|---|---|---|
| `users` | `uid` PK (Firebase uid), `email`, `name`, `created_at` | created automatically on a player's first booking |
| `venues` | `id` PK, `name`, `type`, `city`, `price`, `rating`, `capacity`, `icon`, `color`, `description` | `price > 0` |
| `bookings` | `id` PK, `user_uid` FK, `venue_id` FK, `date`, `hour`, `price`, `status`, `notes`, `created_at` | `hour` 8-23, `status` in (confirmed, cancelled), both foreign keys `ON DELETE CASCADE` |

Key constraint: `UNIQUE INDEX (venue_id, date, hour) WHERE status = 'confirmed'`. Only one confirmed booking can
exist per slot, cancelled ones do not count (so cancelling frees the slot). `bookings.price` is a snapshot of the
venue price at booking time, so revenue stays correct if the price changes later.

## 8. API reference (base `http://localhost:5000/api`)
| Method | Path | Who | Purpose | Main errors |
|---|---|---|---|---|
| GET | `/health` | public | service status | |
| GET | `/auth/me` | signed in | token check, returns uid/email/role | 401 |
| GET | `/venues` | public | list venues | |
| GET | `/venues/:id` | public | one venue | 400, 404 |
| GET | `/venues/:id/availability?date=` | public | booked hours of a day | 400, 404 |
| POST | `/venues` | admin | create venue | 400, 401, 403 |
| PUT | `/venues/:id` | admin | update venue | 400, 401, 403, 404 |
| DELETE | `/venues/:id` | admin | delete venue (+ its bookings) | 401, 403, 404 |
| POST | `/bookings` | signed in | book `{venueId, date, hour, notes?}` | 400, 401, 404, **409** slot taken |
| GET | `/bookings/mine` | signed in | my bookings | 401 |
| PATCH | `/bookings/:id/cancel` | owner or admin | cancel | 401, 403, 404, 409 already cancelled |
| GET | `/bookings` | admin | all bookings with player and venue names | 401, 403 |
| DELETE | `/bookings/:id` | admin | delete a booking record | 401, 403, 404 |
| GET | `/admin/stats` | admin | venues, bookings, confirmed, revenue | 401, 403 |

All responses are JSON `{ success, ... }`. Validation errors: `400 { message, errors: { field: text } }`.
401 = missing/invalid/expired token, 403 = signed in but not allowed.

## 9. Authentication and authorization
1. Sign up / login happens in the browser with the Firebase SDK; Firebase returns a signed **ID token**.
2. The page keeps a small local session (name, role) only to draw the navbar and guard pages. It is rebuilt from Firebase
   and is cleared automatically when Firebase says nobody is signed in. It is **not** a security boundary.
3. Every protected request carries the ID token. The server verifies it with the Firebase Admin SDK (also checking revocation).
4. The **admin role is a signed custom claim** (`role: admin`) set with `npm run set-admin`. The server reads the role only
   from the verified token, never from request data.

## 10. Security measures
Token verification on every protected route; role checks on the server; whitelist validation of all inputs (extra fields are
ignored); prepared SQL statements; price taken from the database; server-chosen venue icon/colour; escaping of all displayed text;
helmet security headers; CORS limited to the frontend origin(s); 10 KB body limit; rate limit (500 requests per 15 minutes per IP);
service-account key kept out of git (`.gitignore`).

## 11. Testing
| Suite | Command | Count | What it covers |
|---|---|---|---|
| API | `npm test` | 32 | venue CRUD and validation, booking rules (past dates, hours, notes), double booking (409), cancel frees the slot, ownership, admin-only routes, stats, cascade delete, injection attempts |
| Browser-level | `npm run test:e2e` | 35 | venues/home, login (wrong/right password, admin claim), sign up, logout, stale session cleanup, booking flow, slot availability between players, my bookings and cancel, admin venues and bookings, 403 handling |

Both suites run offline with a fake Firebase. **Not covered by automation:** a real Firebase sign-in (follow `FIREBASE_SETUP.md` and run
through `TESTING_CHECKLIST.md` once on your machine).

## 12. Known limitations and future work
- "Today" and the current hour use the server's time zone; run the server in the players' time zone.
- A player's `users` row is created on their first booking (not at sign-up).
- Bookings can be made up to 365 days ahead; one hour per booking.
- Ratings are fixed seed values; no photos, payments, e-mail notifications or pagination.
- Admin roles are granted with a command-line script; there is no admin screen for it.
- SQLite is a single-file database; moving to MySQL/PostgreSQL needs changes in `db.js` and `schema.sql` only.

## 13. Team
| Part | Responsibility | Member |
|---|---|---|
| 1 | Authentication and users | ______ |
| 2 | Venues and search | ______ |
| 3 | Bookings and admin | ______ |
