/* Firebase Authentication adapter for PlayBook's existing login.html.
   Load Firebase compat scripts, firebase-config.js, then this file. */

if (!window.firebase || !window.PLAYBOOK_FIREBASE_CONFIG) {
  throw new Error('Firebase SDK/config is missing. Check login.html script order.');
}
if (!firebase.apps.length) firebase.initializeApp(window.PLAYBOOK_FIREBASE_CONFIG);

const playBookAuth = firebase.auth();

async function playBookRegister(name, email, password) {
  const credential = await playBookAuth.createUserWithEmailAndPassword(email, password);
  await credential.user.updateProfile({ displayName: name });
  await credential.user.getIdToken(true);
  return credential.user;
}

async function playBookLogin(email, password) {
  const credential = await playBookAuth.signInWithEmailAndPassword(email, password);
  return credential.user;
}

async function playBookLogout() {
  await playBookAuth.signOut();
}

async function playBookGetIdToken() {
  const user = playBookAuth.currentUser;
  return user ? user.getIdToken() : null;
}

async function playBookApiFetch(url, options = {}) {
  const token = await playBookGetIdToken();
  const headers = new Headers(options.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return fetch(url, { ...options, headers });
}

// Expose a small API for the existing non-module scripts.
window.PlayBookAuth = {
  auth: playBookAuth,
  register: playBookRegister,
  login: playBookLogin,
  logout: playBookLogout,
  getIdToken: playBookGetIdToken,
  apiFetch: playBookApiFetch
};
