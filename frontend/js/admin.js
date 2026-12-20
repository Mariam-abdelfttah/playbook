/* admin.js – dashboard: manage venues (CRUD) and bookings */
if (UI.requireAdmin()) {
  UI.renderHeader("admin");
  UI.renderFooter();

  const $ = id => document.getElementById(id);
  /* ---------- venues state (loaded from the API) ---------- */
  let venues = [];
  let bookings = [];
  let stats = { venues: 0, bookings: 0, confirmed: 0, revenue: 0 };
  async function loadVenues()   { venues = await API.getVenues(); }
  async function loadBookings() { bookings = await API.adminBookings(); }
  async function loadStats()    { stats = await API.stats(); }

  function setError(input, msg) {
    const f = input.closest(".field");
    f.classList.toggle("invalid", !!msg);
    f.querySelector(".error-text").textContent = msg || "";
    return !msg;
  }

  /* ---------- stats ---------- */
  function renderStats() {
    const items = [
      ["Venues", stats.venues],
      ["Bookings", stats.bookings],
      ["Confirmed", stats.confirmed],
      ["Revenue", UI.money(stats.revenue)]
    ];
    $("stats").innerHTML = items.map(([l, n]) =>
      `<div class="card stat"><div class="muted">${l}</div><div class="num">${n}</div></div>`).join("");
  }

  /* ---------- venues table ---------- */
  function renderVenues() {
    $("venueRows").innerHTML = venues.map(v => `
      <tr>
        <td data-label="Name"><strong>${UI.esc(v.name)}</strong></td>
        <td data-label="Sport">${UI.esc(v.type)}</td>
        <td data-label="City">${UI.esc(v.city)}</td>
        <td data-label="Price">${UI.money(v.price)}</td>
        <td data-label="Actions">
          <div class="row-actions">
            <button class="btn btn-outline btn-sm" data-edit="${v.id}" type="button">Edit</button>
            <button class="btn btn-danger btn-sm" data-del="${v.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>`).join("");
  }

  /* ---------- bookings table ---------- */
  function renderBookings() {
    const list = bookings;
    $("noBookings").classList.toggle("hidden", list.length > 0);
    $("bookingRows").innerHTML = list.map(b => `
      <tr>
        <td data-label="User">${UI.esc(b.userName)}</td>
        <td data-label="Venue">${UI.esc(b.venueName)}</td>
        <td data-label="Date">${UI.prettyDate(b.date)}</td>
        <td data-label="Time">${UI.hourLabel(b.hour)}</td>
        <td data-label="Status"><span class="badge ${b.status}">${b.status}</span></td>
        <td data-label="Actions">
          <div class="row-actions">
            ${b.status === "confirmed" ? `<button class="btn btn-outline btn-sm" data-cancel="${b.id}" type="button">Cancel</button>` : ""}
            <button class="btn btn-danger btn-sm" data-rm="${b.id}" type="button">Delete</button>
          </div>
        </td>
      </tr>`).join("");
  }

  async function refresh() {
    const results = await Promise.allSettled([loadVenues(), loadBookings(), loadStats()]);
    const failed = results.find(r => r.status === "rejected");
    if (failed) UI.toast(API.explain(failed.reason), true);   // one message, e.g. "Please sign in to continue."
    renderStats(); renderVenues(); renderBookings();
  }

  /* ---------- form ---------- */
  function resetForm() {
    $("venueForm").reset();
    $("vId").value = "";
    $("formTitle").textContent = "Add venue";
    $("cancelEdit").classList.add("hidden");
    document.querySelectorAll("#venueForm .field").forEach(f => f.classList.remove("invalid"));
    document.querySelectorAll("#venueForm .error-text").forEach(e => e.textContent = "");
  }

  $("venueForm").addEventListener("submit", async e => {
    e.preventDefault();
    const name = $("vName"), city = $("vCity"), price = $("vPrice");
    const ok = [
      setError(name, name.value.trim().length >= 3 ? "" : "Name must be at least 3 characters."),
      setError(city, city.value.trim() ? "" : "City is required."),
      setError(price, Number.isInteger(Number(price.value)) && Number(price.value) > 0 ? "" : "Enter a whole number greater than 0.")
    ];
    if (ok.includes(false)) return;

    // icon and colour are chosen by the server
    const data = {
      name: name.value.trim(), type: $("vType").value, city: city.value.trim(),
      price: Number(price.value), desc: $("vDesc").value.trim() || "No description yet."
    };

    const id = $("vId").value;
    const saveBtn = $("saveBtn");
    saveBtn.disabled = true;
    try {
      if (id) {
        await API.updateVenue(id, data);
        UI.toast("Venue updated.");
      } else {
        data.capacity = "Standard";
        await API.createVenue(data);
        UI.toast("Venue added.");
      }
      resetForm();
      await refresh();
    } catch (err) {
      UI.toast(API.explain(err), true);
    } finally {
      saveBtn.disabled = false;
    }
  });

  $("cancelEdit").addEventListener("click", resetForm);

  /* ---------- table actions ---------- */
  $("venueRows").addEventListener("click", async e => {
    const edit = e.target.closest("[data-edit]");
    const del = e.target.closest("[data-del]");
    if (edit) {
      const v = venues.find(x => x.id === Number(edit.dataset.edit));
      if (!v) return;
      $("vId").value = v.id; $("vName").value = v.name; $("vType").value = v.type;
      $("vCity").value = v.city; $("vPrice").value = v.price; $("vDesc").value = v.desc;
      $("formTitle").textContent = "Edit venue";
      $("cancelEdit").classList.remove("hidden");
      $("venueForm").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (del && confirm("Delete this venue and all of its bookings?")) {
      try {
        await API.deleteVenue(del.dataset.del);
        UI.toast("Venue deleted.");
        await refresh();
      } catch (err) {
        UI.toast(API.explain(err), true);
      }
    }
  });

  $("bookingRows").addEventListener("click", async e => {
    const cancel = e.target.closest("[data-cancel]");
    const rm = e.target.closest("[data-rm]");
    try {
      if (cancel) {
        await API.cancelBooking(cancel.dataset.cancel);
        UI.toast("Booking cancelled.");
        await refresh();
      } else if (rm && confirm("Delete this booking record?")) {
        await API.deleteBooking(rm.dataset.rm);
        UI.toast("Booking deleted.");
        await refresh();
      }
    } catch (err) {
      UI.toast(API.explain(err), true);
    }
  });

  refresh();
}
