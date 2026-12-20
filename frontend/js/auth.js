/* auth.js – login / sign-up with client-side validation */
UI.renderHeader("");

const loginForm = document.getElementById("loginForm");
const signupForm = document.getElementById("signupForm");
const tabLogin = document.getElementById("tabLogin");
const tabSignup = document.getElementById("tabSignup");

function showTab(which) {
  const isLogin = which === "login";
  loginForm.classList.toggle("hidden", !isLogin);
  signupForm.classList.toggle("hidden", isLogin);
  tabLogin.classList.toggle("active", isLogin);
  tabSignup.classList.toggle("active", !isLogin);
}
tabLogin.addEventListener("click", () => showTab("login"));
tabSignup.addEventListener("click", () => showTab("signup"));
if (window.location.hash === "#signup") showTab("signup");

/* ---- validation helpers ---- */
function setError(input, msg) {
  const field = input.closest(".field");
  field.classList.toggle("invalid", !!msg);
  field.querySelector(".error-text").textContent = msg || "";
  return !msg;
}
const emailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/* ---- Firebase helpers ---- */
const FB_ERRORS = {
  "auth/invalid-credential": "Wrong email or password.",
  "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "Wrong email or password.",
  "auth/invalid-email": "Enter a valid email.",
  "auth/email-already-in-use": "This email is already registered.",
  "auth/weak-password": "Password must be at least 6 characters.",
  "auth/too-many-requests": "Too many attempts. Please try again later.",
  "auth/user-disabled": "This account has been disabled.",
  "auth/network-request-failed": "Network error. Check your internet connection."
};
function fbMessage(err) {
  if (/api-key/.test(err.code || "")) return "Firebase is not configured yet. Edit js/firebase-config.js (see docs/FIREBASE_SETUP.md).";
  return FB_ERRORS[err.code] || "Something went wrong. Please try again.";
}
const NO_FIREBASE = "Cannot load Firebase. Check your internet connection and js/firebase-config.js.";

/* The page guards read the local session, so build it from the Firebase user.
   The admin role comes from a signed custom claim on the ID token. */
async function openSession(fbUser) {
  const { claims } = await fbUser.getIdTokenResult(true);
  const user = {
    id: fbUser.uid,
    name: fbUser.displayName || (fbUser.email || "").split("@")[0],
    email: fbUser.email,
    role: claims.role === "admin" ? "admin" : "user"
  };
  Store._set("pb_session", user);
  return user;
}

function afterLogin(user) {
  const redirect = sessionStorage.getItem("pb_redirect");
  sessionStorage.removeItem("pb_redirect");
  if (redirect) window.location.href = redirect;
  else window.location.href = user.role === "admin" ? "admin.html" : "venues.html";
}

function busy(form, on) {
  const btn = form.querySelector('button[type="submit"]');
  if (btn) btn.disabled = on;
}

/* ---- login ---- */
loginForm.addEventListener("submit", async e => {
  e.preventDefault();
  const email = document.getElementById("lEmail");
  const pass = document.getElementById("lPass");
  const a = setError(email, emailOk(email.value.trim()) ? "" : "Enter a valid email.");
  const b = setError(pass, pass.value ? "" : "Enter your password.");
  if (!a || !b) return;
  if (!window.PlayBookAuth) { setError(pass, NO_FIREBASE); return; }

  busy(loginForm, true);
  try {
    const fbUser = await PlayBookAuth.login(email.value.trim(), pass.value);
    const user = await openSession(fbUser);
    UI.toast("Welcome back, " + user.name + "!");
    setTimeout(() => afterLogin(user), 500);
  } catch (err) {
    setError(pass, fbMessage(err));
    busy(loginForm, false);
  }
});

/* ---- sign up ---- */
signupForm.addEventListener("submit", async e => {
  e.preventDefault();
  const name = document.getElementById("sName");
  const email = document.getElementById("sEmail");
  const pass = document.getElementById("sPass");
  const pass2 = document.getElementById("sPass2");

  const checks = [
    setError(name, name.value.trim().length >= 2 ? "" : "Please enter your name."),
    setError(email, emailOk(email.value.trim()) ? "" : "Enter a valid email."),
    setError(pass, pass.value.length >= 6 ? "" : "Password must be at least 6 characters."),
    setError(pass2, pass2.value === pass.value ? "" : "Passwords do not match.")
  ];
  if (checks.includes(false)) return;
  if (!window.PlayBookAuth) { setError(email, NO_FIREBASE); return; }

  busy(signupForm, true);
  try {
    const fbUser = await PlayBookAuth.register(name.value.trim(), email.value.trim(), pass.value);
    const user = await openSession(fbUser);
    UI.toast("Account created!");
    setTimeout(() => afterLogin(user), 500);
  } catch (err) {
    setError(err.code === "auth/email-already-in-use" || err.code === "auth/invalid-email" ? email : pass, fbMessage(err));
    busy(signupForm, false);
  }
});
