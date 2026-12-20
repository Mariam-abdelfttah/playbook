# Firebase setup (do this once, about 10 minutes)

PlayBook uses Firebase **only for sign-in** (Authentication). All data lives in the SQLite database.
You need a free Firebase project, a web config for the frontend and a service-account key for the backend.

## 1. Create the project
1. Open https://console.firebase.google.com and sign in with a Google account.
2. **Add project** -> name it `playbook` -> you can turn Google Analytics off -> **Create project**.

## 2. Turn on Email/Password sign-in
1. Left menu: **Build -> Authentication -> Get started**.
2. **Sign-in method** tab -> **Email/Password** -> enable the first switch -> **Save**.

## 3. Frontend config (public identifiers, safe to keep in the frontend)
1. Click the gear icon -> **Project settings** -> **General**.
2. Under **Your apps** press the web icon `</>` -> name it `playbook-web` -> **Register app**.
3. Copy the values of `firebaseConfig` into `frontend/js/firebase-config.js`:
```js
window.PLAYBOOK_FIREBASE_CONFIG = {
  apiKey: '...',
  authDomain: '...firebaseapp.com',
  projectId: '...',
  appId: '...'
};
```

## 4. Backend key (SECRET - never commit it or send it to anyone)
1. **Project settings -> Service accounts -> Generate new private key**.
2. Save the downloaded file as `backend/secrets/firebase-service-account.json`.
3. `backend/.env` already points to it (`GOOGLE_APPLICATION_CREDENTIALS=./secrets/firebase-service-account.json`).

## 5. Run
```powershell
cd backend
Copy-Item .env.example .env        # first time only
npm install
npm run dev                        # API on http://localhost:5000
```
Open the `frontend` folder in VS Code and click **Go Live** (Live Server).

## 6. Create the first admin
1. In the app press **Login / Sign up** -> **Create account** with the email you want to be admin.
2. In Firebase Console: **Authentication -> Users** -> copy that user's **User UID**.
3. In the backend folder:
```powershell
npm run set-admin -- PASTE_THE_UID_HERE
```
4. Sign out of the app and sign in again. The **Admin** link now appears in the navbar.

## Troubleshooting
| Message / symptom | Fix |
|---|---|
| "Firebase is not configured yet" | `frontend/js/firebase-config.js` still has the `YOUR_...` placeholders (step 3). |
| "Cannot load Firebase" | No internet, or the page cannot load the Firebase scripts. |
| `auth/unauthorized-domain` | Firebase Console -> Authentication -> Settings -> **Authorized domains** -> add `127.0.0.1`. |
| "Cannot reach the server" | The backend is not running (`npm run dev`) or is not on port 5000. |
| CORS error in the browser console | `CLIENT_ORIGIN` in `backend/.env` must include the exact address of the page, e.g. `http://127.0.0.1:5500`. Restart the backend after editing. |
| Admin link missing after `set-admin` | Sign out and sign in again so the browser gets a new token. |
| "Admin access only." | That account has no admin claim yet (step 6). |
| 503 "Authentication service is temporarily unavailable" | The service-account file is missing or wrong (step 4). |
