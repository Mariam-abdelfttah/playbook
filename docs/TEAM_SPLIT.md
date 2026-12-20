# Team split (3 parts)

| | Part 1: Auth | Part 2: Venues | Part 3: Bookings |
|---|---|---|---|
| Store / API | register, login, logout, currentUser; `/api/auth/me` | venues CRUD API (`GET` public, write = admin) | bookings API, double-booking prevention, cancel/delete |
| Frontend pages | `login.html`, `auth.js` | `index.html`, `venues.html`, `home.js`, `venues.js` | `booking.html`, `my-bookings.html`, `booking.js`, `my-bookings.js` |
| `app.js` | `requireLogin`, `requireAdmin`, navbar | | |
| `admin.js` | access guard | venue form + venues table + venues stat | bookings table + bookings/confirmed/revenue stats |
| Database | users link by Firebase `uid` | `venues` table | `bookings` table (incl. `price`, UNIQUE venue+date+hour) |
| Security | Firebase Auth + custom claims | `requireAuth`, `requireAdmin` on writes | `requireAuth`; users only touch their own bookings |
| Docs | Setup + Authentication | Venues | Bookings |

Data store: SQLite behind Express (zero install). Schema: `backend/db/schema.sql`. Sign-in: Firebase Authentication. All three parts are implemented; see `FINAL_DOCUMENTATION.md`.
