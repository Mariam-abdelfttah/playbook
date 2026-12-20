/* api.js - thin client for the PlayBook Express API.
   Public calls need nothing. Admin calls send the Firebase ID token
   (from the Part 1 adapter, js/firebase-auth.js) when a user is signed in. */
const API = {
  // Override by defining window.PLAYBOOK_API_BASE before this script (e.g. when deploying).
  BASE: window.PLAYBOOK_API_BASE || "http://localhost:5000/api",
  _authReady: null,

  /* Firebase restores the signed-in user asynchronously after a page load,
     so wait for the first auth state before reading the token. */
  async _token() {
    if (!window.PlayBookAuth) return null;
    if (!this._authReady) {
      this._authReady = new Promise(resolve => {
        let off = null, fired = false;
        off = PlayBookAuth.auth.onAuthStateChanged(() => {
          fired = true;
          if (off) off();
          resolve();
        });
        if (fired && off) off();
      });
    }
    await this._authReady;
    return PlayBookAuth.getIdToken();
  },

  async request(path, options = {}) {
    const headers = Object.assign({}, options.headers);
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    const token = await this._token();
    if (token) headers.Authorization = "Bearer " + token;

    let res;
    try {
      res = await fetch(this.BASE + path, Object.assign({}, options, {
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
      }));
    } catch (e) {
      throw new Error("Cannot reach the server. Is the backend running?");
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      // The Firebase session is gone or expired: forget the local session so the page guards ask for a new login.
      if (res.status === 401 && window.PlayBookAuth) localStorage.removeItem("pb_session");
      const err = new Error(data.message || "Request failed (" + res.status + ").");
      err.status = res.status;
      err.errors = data.errors || null;
      throw err;
    }
    return data;
  },

  /* ---------- venues ---------- */
  async getVenues()       { return (await this.request("/venues")).venues; },
  async getVenue(id)      { return (await this.request("/venues/" + encodeURIComponent(id))).venue; },
  async createVenue(v)    { return (await this.request("/venues", { method: "POST", body: v })).venue; },
  async updateVenue(id, v){ return (await this.request("/venues/" + encodeURIComponent(id), { method: "PUT", body: v })).venue; },
  async deleteVenue(id)   { return this.request("/venues/" + encodeURIComponent(id), { method: "DELETE" }); },

  /* ---------- bookings ---------- */
  async getTakenHours(venueId, date) {
    return (await this.request("/venues/" + encodeURIComponent(venueId) + "/availability?date=" + encodeURIComponent(date))).takenHours;
  },
  async createBooking(b)  { return (await this.request("/bookings", { method: "POST", body: b })).booking; },
  async myBookings()      { return (await this.request("/bookings/mine")).bookings; },
  async cancelBooking(id) { return (await this.request("/bookings/" + encodeURIComponent(id) + "/cancel", { method: "PATCH" })).booking; },

  /* ---------- admin ---------- */
  async adminBookings()     { return (await this.request("/bookings")).bookings; },
  async deleteBooking(id)   { return this.request("/bookings/" + encodeURIComponent(id), { method: "DELETE" }); },
  async stats()             { return (await this.request("/admin/stats")).stats; },

  /* friendly one-line text for a failed request */
  explain(err) {
    if (err.status === 401) return "Please sign in to continue.";
    if (err.errors) return Object.values(err.errors)[0];
    return err.message;       // e.g. "Admin access only.", "Sorry, this slot was just booked."
  }
};
