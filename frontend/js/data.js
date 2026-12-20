/* ==========================================================
   data.js – mock data + localStorage "database" layer
   Phase 1 has no back-end, so we simulate it in the browser.
   In Phase 2 every function in the Store object will be
   replaced by a fetch() call to the real REST API.
   ========================================================== */

const VENUE_SEED = [
  { id: 1, name: "Green Arena",        type: "Football",   city: "Alamein",   price: 300, rating: 4.7, capacity: "5-a-side", icon: "⚽", color: "linear-gradient(135deg,#0b6b3a,#1aa35e)", desc: "Floodlit 5-a-side artificial turf pitch with changing rooms and parking." },
  { id: 2, name: "Smash Court",        type: "Tennis",     city: "Alamein",   price: 220, rating: 4.5, capacity: "Singles / Doubles", icon: "🎾", color: "linear-gradient(135deg,#c26a10,#f2a900)", desc: "Hard court with night lighting and a small spectator area." },
  { id: 3, name: "Hoops Hall",         type: "Basketball", city: "Cairo",     price: 260, rating: 4.4, capacity: "Full court", icon: "🏀", color: "linear-gradient(135deg,#a8321f,#e5622f)", desc: "Indoor air-conditioned court with wooden floor and scoreboard." },
  { id: 4, name: "Padel Pro Club",     type: "Padel",      city: "Alexandria",price: 350, rating: 4.9, capacity: "Doubles", icon: "🏓", color: "linear-gradient(135deg,#1e4fa3,#2f6fdb)", desc: "Panoramic glass padel court. Rackets and balls available for rent." },
  { id: 5, name: "Champions Pitch",    type: "Football",   city: "Cairo",     price: 450, rating: 4.8, capacity: "7-a-side", icon: "⚽", color: "linear-gradient(135deg,#0a5a47,#13a27f)", desc: "Large 7-a-side pitch with FIFA-quality turf and a cafe next door." },
  { id: 6, name: "Aqua Lane",          type: "Swimming",   city: "Alamein",   price: 150, rating: 4.2, capacity: "25m pool", icon: "🏊", color: "linear-gradient(135deg,#0b6fa8,#32b7e6)", desc: "Heated 25m pool with 6 lanes. Private lane booking per hour." },
  { id: 7, name: "Volley Beach",       type: "Volleyball", city: "Alamein",   price: 180, rating: 4.3, capacity: "Beach court", icon: "🏐", color: "linear-gradient(135deg,#d99a1a,#f6cf57)", desc: "Sand volleyball court steps from the beach." },
  { id: 8, name: "Ace Padel Zone",     type: "Padel",      city: "Cairo",     price: 320, rating: 4.6, capacity: "Doubles", icon: "🏓", color: "linear-gradient(135deg,#3b3fa8,#6a6cf0)", desc: "Two outdoor courts, evening discounts and a lounge area." }
];

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

const Store = {
  /* ---------- helpers ---------- */
  _get(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v === null ? fallback : v; }
    catch (e) { return fallback; }
  },
  _set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full / blocked */ }
  },

  /* ---------- seed ---------- */
  init() {
    if (!this._get("pb_venues")) this._set("pb_venues", VENUE_SEED);
    if (!this._get("pb_users")) {
      this._set("pb_users", [
        { id: 1, name: "Admin",       email: "admin@playbook.com", password: "admin123", role: "admin" },
        { id: 2, name: "Demo Player", email: "demo@playbook.com",  password: "demo123",  role: "user" }
      ]);
    }
    if (!this._get("pb_bookings")) this._set("pb_bookings", []);
  },

  /* ---------- venues (CRUD) ---------- */
  getVenues()      { return this._get("pb_venues", []); },
  getVenue(id)     { return this.getVenues().find(v => v.id === Number(id)); },
  addVenue(v) {
    const list = this.getVenues();
    v.id = list.length ? Math.max(...list.map(x => x.id)) + 1 : 1;
    v.rating = v.rating || 4.0;
    list.push(v); this._set("pb_venues", list); return v;
  },
  updateVenue(id, data) {
    const list = this.getVenues().map(v => v.id === Number(id) ? Object.assign({}, v, data) : v);
    this._set("pb_venues", list);
  },
  deleteVenue(id) {
    this._set("pb_venues", this.getVenues().filter(v => v.id !== Number(id)));
    this._set("pb_bookings", this.getBookings().filter(b => b.venueId !== Number(id)));
  },

  /* ---------- users / auth ---------- */
  getUsers() { return this._get("pb_users", []); },
  register(name, email, password) {
    const users = this.getUsers();
    if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) return { ok: false, msg: "This email is already registered." };
    const user = { id: users.length + 1, name, email, password, role: "user" };
    users.push(user); this._set("pb_users", users);
    return { ok: true, user };
  },
  login(email, password) {
    const u = this.getUsers().find(x => x.email.toLowerCase() === email.toLowerCase() && x.password === password);
    if (!u) return { ok: false, msg: "Wrong email or password." };
    this._set("pb_session", { id: u.id, name: u.name, email: u.email, role: u.role });
    return { ok: true, user: u };
  },
  logout()      { localStorage.removeItem("pb_session"); },
  currentUser() { return this._get("pb_session", null); },

  /* ---------- bookings (CRUD) ---------- */
  getBookings() { return this._get("pb_bookings", []); },
  getUserBookings(userId) { return this.getBookings().filter(b => b.userId === userId); },
  isTaken(venueId, date, hour) {
    return this.getBookings().some(b => b.venueId === Number(venueId) && b.date === date && b.hour === hour && b.status !== "cancelled");
  },
  addBooking(b) {
    if (this.isTaken(b.venueId, b.date, b.hour)) return { ok: false, msg: "Sorry, this slot was just booked." };
    const list = this.getBookings();
    b.id = list.length ? Math.max(...list.map(x => x.id)) + 1 : 1;
    b.status = "confirmed";
    b.createdAt = new Date().toISOString();
    list.push(b); this._set("pb_bookings", list);
    return { ok: true, booking: b };
  },
  setBookingStatus(id, status) {
    this._set("pb_bookings", this.getBookings().map(b => b.id === Number(id) ? Object.assign({}, b, { status }) : b));
  },
  deleteBooking(id) {
    this._set("pb_bookings", this.getBookings().filter(b => b.id !== Number(id)));
  }
};

Store.init();
