# PlayBook - Sports Venue Booking

Search sports venues, book hourly slots and manage everything from an admin dashboard.
Frontend: HTML/CSS/JavaScript. Backend: Node.js + Express + SQLite. Sign-in: Firebase Authentication.

```
PlayBook/
├── frontend/     pages + scripts (open with VS Code Live Server)
├── backend/      Express API, SQLite database, tests
├── wireframes/   design wireframes (desktop + mobile)
└── docs/         documentation, guides, report sections, presentation
```

## Status
| Area | Status |
|---|---|
| Frontend (6 pages) | Done - every page talks to the API |
| Authentication (Firebase login, roles, guards) | Done - needs your Firebase project (`docs/FIREBASE_SETUP.md`) |
| Venues (public reads, admin CRUD) | Done |
| Bookings (double-booking prevention, my bookings, cancel) | Done |
| Admin dashboard (venues, all bookings, statistics) | Done |
| Automated tests | 32 API tests + 35 browser-level checks, passing (fake Firebase) |
| Real Firebase sign-in | Not automated - follow `docs/FIREBASE_SETUP.md`, then `docs/TESTING_CHECKLIST.md` |

## Quick start (PowerShell, Node.js 22+)
```powershell
# 1) Firebase, once: docs\FIREBASE_SETUP.md  (project, web config, service-account key)
# 2) Backend
cd backend
Copy-Item .env.example .env
npm install
npm run dev                  # http://localhost:5000/api/health
# 3) Frontend: open the "frontend" folder in VS Code -> Go Live
# 4) First admin: sign up in the app, then
npm run set-admin -- <FIREBASE_UID>
```
Tests (no Firebase or internet needed): `npm test` and `npm run test:e2e`.

## Documentation
| File | Content |
|---|---|
| `docs/FINAL_DOCUMENTATION.md` | How to run + technical overview (architecture, database, API, security, tests) |
| `docs/FIREBASE_SETUP.md` | Step-by-step Firebase setup and troubleshooting |
| `docs/USER_GUIDE.md` | Guide for players and administrators |
| `docs/VENUES_MODULE.md` | Venues module details |
| `docs/REPORT_SECTIONS_VENUES.md`, `docs/REPORT_SECTIONS_ALL.md` | Design / Implementation report sections for the three parts |
| `docs/PRESENTATION.md` | Slide outline, demo script and speaker notes |
| `docs/TEAM_SPLIT.md`, `docs/AUTH_README.md`, `docs/TESTING_CHECKLIST.md` | Team split, authentication notes, manual test checklist |
