/* ==========================================================
   app.js – shared UI helpers used by every page
   (navbar, toast, formatting, route guards, venue card)
   ========================================================== */

const UI = {
  /* ---- header / nav (injected so every page stays in sync) ---- */
  renderHeader(active) {
    const user = Store.currentUser();
    const link = (href, label, key) =>
      `<a href="${href}" class="${active === key ? "active" : ""}">${label}</a>`;

    let right = `<a class="btn btn-sm" href="login.html">Login / Sign up</a>`;
    if (user) {
      right = `<span class="user-chip">Hi, ${UI.esc(user.name.split(" ")[0])}</span>` +
              `<button class="btn btn-outline btn-sm" id="logoutBtn" type="button">Logout</button>`;
    }

    const html = `
      <header class="site-header">
        <div class="container nav">
          <a class="logo" href="index.html">Play<span>Book</span></a>
          <button class="nav-toggle" id="navToggle" aria-label="Toggle menu" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
          <nav class="nav-links" id="navLinks">
            ${link("index.html", "Home", "home")}
            ${link("venues.html", "Venues", "venues")}
            ${user ? link("my-bookings.html", "My Bookings", "bookings") : ""}
            ${user && user.role === "admin" ? link("admin.html", "Admin", "admin") : ""}
            ${right}
          </nav>
        </div>
      </header>`;
    document.getElementById("header").innerHTML = html;

    const toggle = document.getElementById("navToggle");
    const links = document.getElementById("navLinks");
    toggle.addEventListener("click", () => {
      const open = links.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
    const out = document.getElementById("logoutBtn");
    if (out) out.addEventListener("click", async () => {
      Store.logout();
      try { if (window.PlayBookAuth) await PlayBookAuth.logout(); } catch (e) { /* ignore */ }
      window.location.href = "index.html";
    });
  },

  renderFooter() {
    document.getElementById("footer").innerHTML = `
      <footer class="site-footer">
        <div class="container footer-grid">
          <div>
            <h3>PlayBook</h3>
            <p>Find and book sports venues in minutes. Web Programming (CSE211) – Alamein International University.</p>
          </div>
          <div>
            <h3>Explore</h3>
            <p><a href="venues.html">Browse venues</a><br><a href="my-bookings.html">My bookings</a><br><a href="login.html">Login</a></p>
          </div>
          <div>
            <h3>Sports</h3>
            <p>Football · Tennis · Padel<br>Basketball · Volleyball · Swimming</p>
          </div>
        </div>
      </footer>`;
  },

  /* ---- toast ---- */
  toast(msg, isError) {
    let t = document.getElementById("toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.toggle("error", !!isError);
    t.classList.add("show");
    clearTimeout(UI._tt);
    UI._tt = setTimeout(() => t.classList.remove("show"), 2800);
  },

  /* ---- safe text (prevents HTML injection from user input) ---- */
  esc(s) {
    return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  },

  /* ---- formatting ---- */
  money(n) { return Number(n).toLocaleString("en-US") + " EGP"; },
  hourLabel(h) { return String(h).padStart(2, "0") + ":00 – " + String((h + 1) % 24).padStart(2, "0") + ":00"; },
  todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  },
  prettyDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  },

  /* ---- route guards ---- */
  requireLogin() {
    if (!Store.currentUser()) {
      sessionStorage.setItem("pb_redirect", window.location.pathname.split("/").pop() + window.location.search);
      window.location.href = "login.html";
      return false;
    }
    return true;
  },
  requireAdmin() {
    const u = Store.currentUser();
    if (!u || u.role !== "admin") { window.location.href = "login.html"; return false; }
    return true;
  },

  /* ---- venue card html ---- */
  venueCard(v) {
    return `
      <article class="card venue-card">
        <div class="venue-thumb" style="background:${v.color}" aria-hidden="true">${v.icon}</div>
        <div class="venue-body">
          <div class="venue-meta"><span class="tag">${UI.esc(v.type)}</span><span class="rating">★ ${Number(v.rating).toFixed(1)}</span></div>
          <h3>${UI.esc(v.name)}</h3>
          <p class="muted">📍 ${UI.esc(v.city)} · ${UI.esc(v.capacity)}</p>
          <div class="venue-meta">
            <span class="price">${UI.money(v.price)} <small>/ hour</small></span>
            <a class="btn btn-sm" href="booking.html?id=${v.id}">Book now</a>
          </div>
        </div>
      </article>`;
  }
};

/* ----------------------------------------------------------
   Keep the local session (used by the navbar and page guards) in sync with
   Firebase, which is the real source of truth for who is signed in.
   ---------------------------------------------------------- */
if (window.PlayBookAuth) {
  PlayBookAuth.auth.onAuthStateChanged(async fbUser => {
    const session = Store.currentUser();
    if (!fbUser) {
      // Firebase says nobody is signed in, but the page still shows a user -> clean up.
      if (session) { Store.logout(); window.location.reload(); }
      return;
    }
    if (!session) return;
    try {
      const { claims } = await fbUser.getIdTokenResult();
      const role = claims.role === "admin" ? "admin" : "user";
      if (session.role !== role) {            // e.g. the account was just promoted to admin
        Store._set("pb_session", Object.assign({}, session, { role }));
        window.location.reload();
      }
    } catch (e) { /* offline: keep the current session */ }
  });
}
