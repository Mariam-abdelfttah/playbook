# Person 1 – Authentication & Data Protection Test Checklist

| # | Scenario | Expected result |
|---|---|---|
| 1 | Register with valid name/email/password | Firebase account created; user receives signed-in state |
| 2 | Register with an email already used | Friendly duplicate-email error; no duplicate account |
| 3 | Register with invalid email or weak password | Firebase validation error; account not created |
| 4 | Login with correct credentials | User signs in successfully |
| 5 | Login with incorrect password | Request rejected; no authenticated session |
| 6 | Logout | Firebase session cleared; protected API returns 401 |
| 7 | Call `/api/auth/me` without token | 401 Unauthorized |
| 8 | Call `/api/auth/me` with valid token | 200 and verified UID/email/role |
| 9 | Call protected route with expired/invalid token | 401 Unauthorized |
| 10 | Normal user calls admin route | 403 Forbidden |
| 11 | Admin with server-assigned custom claim calls admin route | 200 OK |
| 12 | User sends `{ role: "admin" }` in request body | No privilege escalation; server ignores client-supplied role |

Record actual results after Firebase project credentials and local environment are configured. No test is claimed as passed until run in that environment.
