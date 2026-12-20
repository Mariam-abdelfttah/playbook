/* my-bookings.js - the signed-in user's reservations (read + cancel), loaded from the API */
if (UI.requireLogin()) {
  UI.renderHeader("bookings");
  UI.renderFooter();

  const rows = document.getElementById("rows");
  const empty = document.getElementById("empty");
  let bookings = [];
  let filter = "all";

  const sortKey = b => b.date + String(b.hour).padStart(2, "0");

  function render() {
    let list = bookings.slice().sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
    if (filter !== "all") list = list.filter(b => b.status === filter);

    rows.innerHTML = list.map(b => `
      <tr>
        <td data-label="Venue"><strong>${UI.esc(b.venueName)}</strong></td>
        <td data-label="Date">${UI.prettyDate(b.date)}</td>
        <td data-label="Time">${UI.hourLabel(b.hour)}</td>
        <td data-label="Price">${UI.money(b.price)}</td>
        <td data-label="Status"><span class="badge ${b.status}">${b.status}</span></td>
        <td data-label="Action">
          ${b.status === "confirmed"
            ? `<button class="btn btn-danger btn-sm" data-cancel="${b.id}" type="button">Cancel</button>` : "–"}
        </td>
      </tr>`).join("");

    const none = list.length === 0;
    empty.classList.toggle("hidden", !none);
    document.querySelector(".table-wrap").classList.toggle("hidden", none);
  }

  async function load() {
    try {
      bookings = await API.myBookings();
    } catch (e) {
      if (e.status === 401) { UI.requireLogin(); return; }   // session expired -> back to login
      UI.toast(API.explain(e), true);
    }
    render();
  }

  rows.addEventListener("click", async e => {
    const btn = e.target.closest("[data-cancel]");
    if (!btn) return;
    if (!confirm("Cancel this booking?")) return;
    btn.disabled = true;
    try {
      await API.cancelBooking(btn.dataset.cancel);
      UI.toast("Booking cancelled.");
    } catch (err) {
      UI.toast(API.explain(err), true);
    }
    await load();
  });

  document.querySelectorAll("[data-filter]").forEach(chip => {
    chip.addEventListener("click", () => {
      filter = chip.dataset.filter;
      document.querySelectorAll("[data-filter]").forEach(c => c.classList.toggle("active", c === chip));
      render();
    });
  });

  load();
}
