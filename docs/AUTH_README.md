# PlayBook – Person 1: Authentication & Data Protection

## Chosen architecture
- **Firebase Authentication (Email/Password):** creates accounts, signs users in/out, and securely manages passwords. Passwords are never stored by PlayBook or sent to the Express API.
- **Node.js + Express:** backend API used by the other team members.
- **Firebase Admin SDK:** verifies Firebase ID tokens on every protected API request.
- **Custom claims:** admin privileges are assigned server-side only. A browser/localStorage value cannot grant admin access.
- **SQL database:** intentionally not selected/created in this module because the team member responsible for database design owns the shared SQL schema. Firebase Auth remains the identity provider; the SQL database can later store application profile data linked by Firebase `uid`.

## Included
- `backend/src/server.js`: Express API with Helmet, CORS, JSON size limit and rate limiting.
- `backend/src/middleware/auth.js`: reusable `requireAuth` and `requireAdmin` middleware.
- `backend/src/routes/auth.js`: `GET /api/auth/me` current authenticated user.
- `backend/src/routes/protected-example.js`: example player-protected and admin-only endpoints.
- `backend/scripts/set-admin.js`: safely assign an admin custom claim from the server.
- `frontend/js/firebase-auth.js`: browser Firebase Auth adapter (register/login/logout/token).
- `frontend/js/firebase-config.example.js`: web config template.

## Setup
1. Install Node.js 18 or newer.
2. In Firebase Console, create/open the PlayBook project and enable **Authentication → Sign-in method → Email/Password**.
3. Add a Firebase Web App. Copy its config into `frontend/js/firebase-config.js` (copy the example first).
4. In Firebase Console, create a service account for the server. Download its JSON key and place it at `backend/secrets/firebase-service-account.json`. Never upload this key to GitHub or the frontend.
5. In `backend`, copy `.env.example` to `.env`. Set `CLIENT_ORIGIN` to the actual frontend origin and `GOOGLE_APPLICATION_CREDENTIALS=./secrets/firebase-service-account.json`.
6. Run:
   ```bash
   npm install
   npm run dev
   ```
7. Check `GET http://localhost:5000/api/health`.

## Frontend script order
On `login.html`, after the existing `data.js` and `app.js` scripts (or replacing the old auth script during integration), load:
```html
<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"></script>
<script src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"></script>
<script src="js/firebase-config.js"></script>
<script src="js/firebase-auth.js"></script>
```
Then update the existing `auth.js` submit handlers to call `PlayBookAuth.login(email, password)` and `PlayBookAuth.register(name, email, password)` rather than `Store.login` / `Store.register`. This is deliberately kept as an adapter so the current UI can be preserved. Full page-level integration should be done together with the frontend owner to avoid conflicting edits.

## How other backend members protect routes
```js
const { requireAuth, requireAdmin } = require('./middleware/auth');
router.get('/my-resource', requireAuth, handler); // signed-in user
router.post('/admin-resource', requireAuth, requireAdmin, handler); // admin only
```
Frontend route guards are only for user experience. The backend middleware is the actual security boundary.

## Assign an admin
1. Register the intended admin account through the app.
2. Get that account's Firebase UID from Firebase Console → Authentication → Users.
3. From `backend`, run:
   ```bash
   npm run set-admin -- FIREBASE_UID_HERE
   ```
4. The admin must sign out and sign in again (or refresh their ID token) before the new role appears.

Never let users choose `role: admin` in the registration form or trust a role sent in request JSON/localStorage.

## API checks
- `GET /api/health` → public, should return 200.
- `GET /api/auth/me` → 401 without a valid `Authorization: Bearer <Firebase ID token>`.
- `GET /api/protected/profile-check` → 401 without token; 200 for signed-in user.
- `GET /api/protected/admin-check` → 403 for normal user; 200 for admin.

## Important integration note
The existing Phase 1 front end uses localStorage demo accounts and stores passwords in browser storage. That mechanism is only mock Phase 1 behavior and must not remain the real authentication mechanism in Phase 2. Remove demo credentials and never store passwords in localStorage. Firebase handles credentials; the Express API verifies ID tokens. The SQL schema and venue/booking data remain with their assigned team members.
