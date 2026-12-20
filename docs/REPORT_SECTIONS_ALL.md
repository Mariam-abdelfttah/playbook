# Report sections - Part 1 (Authentication) and Part 3 (Bookings and Admin)

Part 2 (Venues) is in `REPORT_SECTIONS_VENUES.md`. Edit the wording to your own style.

---

# PART 1 - AUTHENTICATION AND USERS

## Design Report

### 1.1 Purpose
Identify who is using the system and decide what they may do: visitors browse, players book, administrators manage.

### 1.2 Roles
| Role | Can do |
|---|---|
| Visitor | browse venues, see availability |
| Player (`user`) | book, view and cancel own bookings |
| Administrator (`admin`) | everything above + manage venues, all bookings and statistics |

### 1.3 Design decisions
| Decision | Why |
|---|---|
| Firebase Authentication instead of storing passwords ourselves | Passwords are hashed and protected by Google; we get tokens, reset flows and revocation for free |
| Admin role as a **signed custom claim** on the ID token | The server can trust it; it cannot be changed from the browser, unlike a field sent by a form |
| Server verifies the token on every protected request | Hiding buttons in the UI is not security |
| Small local session in the browser | Only to draw the navbar and guard pages quickly; rebuilt from Firebase and cleared when Firebase signs out |
| `users` table keyed by Firebase `uid` | Bookings need a foreign key to a player; filled automatically on the first booking |

### 1.4 Flow
Sign up/login (Firebase SDK) -> ID token -> page stores name and role -> each API call sends `Authorization: Bearer <token>` ->
`requireAuth` verifies the token -> `requireAdmin` checks `role === 'admin'` for admin routes.

## Implementation Report

| Area | Files |
|---|---|
| Server middleware | `backend/src/middleware/auth.js` (`requireAuth`, `requireAdmin`), `ensureUser.js` |
| Server config | `backend/src/config/firebaseAdmin.js`, `backend/scripts/set-admin.js` |
| Frontend | `frontend/js/firebase-auth.js` (adapter), `auth.js` (login/sign-up), `app.js` (navbar, guards, session sync), `api.js` (attaches the token) |

Notes: friendly messages for Firebase error codes; the submit button is disabled while a request is running; the session is cleaned
automatically when Firebase reports that nobody is signed in or when the role claim changes; a 401 from the API clears the local session.
Testing: token rules are covered by the API tests (401 for missing/invalid token, 403 for non-admin) and the browser tests (login, admin claim, sign up, logout, stale session).
Not automated: real Firebase sign-in - see `FIREBASE_SETUP.md`.

---

# PART 3 - BOOKINGS AND ADMIN DASHBOARD

## Design Report

### 3.1 Purpose
Let players reserve one-hour slots without conflicts and give administrators full control and visibility.

### 3.2 Data design
`bookings(id, user_uid, venue_id, date, hour, price, status, notes, created_at)`; foreign keys to `users` and `venues` with `ON DELETE CASCADE`.
- **Double booking** is prevented by a *partial unique index* on `(venue_id, date, hour)` for confirmed bookings. The database accepts only the first of two simultaneous requests, which application code alone cannot guarantee.
- **Cancel** changes `status` to `cancelled`; because the index ignores cancelled rows, the slot is free again.
- **Price snapshot:** `price` is copied from the venue when booking, so revenue figures never change if the venue price is edited.

### 3.3 Business rules (checked on the server)
Hours 8-23; date not in the past (and not an hour that already started today); at most 365 days ahead; notes up to 140 characters;
price comes from the venue, never from the request; a player can cancel only their own bookings (admins can cancel any).

### 3.4 API design
`POST /bookings` (409 if taken), `GET /bookings/mine`, `PATCH /bookings/:id/cancel`, `GET /venues/:id/availability?date=`,
admin: `GET /bookings`, `DELETE /bookings/:id`, `GET /admin/stats`.

### 3.5 Admin dashboard design
Statistic cards (venues, bookings, confirmed, revenue) calculated by SQL; venue form with Add/Edit; venues table; all-bookings table with Cancel and Delete.

## Implementation Report

| Area | Files |
|---|---|
| Database | `backend/db/schema.sql` (users, bookings, unique index) |
| API | `backend/src/routes/bookings.js`, `admin.js`, availability route in `venues.js`, `lib/dates.js` |
| Frontend | `booking.js` (slots loaded from the API), `my-bookings.js`, bookings and statistics part of `admin.js` |
| Tests | `backend/tests/bookings.test.js` (18 tests), `backend/tests/e2e/run.js` |

Notes: all booking queries share one `SELECT` with joins, so every response includes player and venue names; the booking page refreshes the taken
hours after every attempt, so a lost race simply shows "Sorry, this slot was just booked."; deleting a venue or user removes their bookings by cascade.

### Testing summary
18 API tests cover creation, the price rule, double booking (even between two users), validation, past slots, ownership, cancel-and-rebook,
admin lists, statistics, deletion and cascade; the browser-level test books, cancels and administers through the real pages.

### Challenges
- Keeping double-booking prevention correct under simultaneous requests -> solved in the database, not in JavaScript.
- Moving the pages from an instant `localStorage` to network calls -> every action became asynchronous with loading and error handling.
- Keeping the browser session consistent with Firebase -> the session is synchronised on every page load.

### Future work
Payments, e-mail/SMS reminders, recurring bookings, venue photos and reviews, an admin screen to grant roles.
