# PlayBook frontend

Static pages (no build step). Open this folder with VS Code **Live Server**.
It needs the backend running on http://localhost:5000 and your Firebase web config in `js/firebase-config.js`.
Full instructions: `../README.md` and `../docs/FIREBASE_SETUP.md`.

Scripts load in this order on every page: Firebase SDK + `firebase-config.js` + `firebase-auth.js`, then `data.js` (constants and the
small local session), `app.js` (navbar and guards), `api.js` (all API calls) and the page script.
