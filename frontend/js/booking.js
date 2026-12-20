/* booking.js - venue details, date + slot selection, booking confirmation (API-backed) */
UI.renderHeader("venues");
UI.renderFooter();

const id = new URLSearchParams(window.location.search).get("id");
const page = document.getElementById("page");

async function init() {
  let venue;
  try {
    venue = await API.getVenue(id);
  } catch (e) {
    const notFound = e.status === 404 || e.status === 400;
    page.innerHTML = notFound
      ? `<div class="empty"><h2>Venue not found</h2><p><a href="venues.html">Back to all venues</a></p></div>`
      : `<div class="empty"><h2>Could not load this venue</h2><p class="muted">${UI.esc(e.message)}</p><p><a href="venues.html">Back to all venues</a></p></div>`;
    return;
  }

  const $ = sel => document.getElementById(sel);
  let selectedHour = null;
  let taken = new Set();      // hours already booked for the chosen date (from the API)
  let loadSeq = 0;            // ignore out-of-date responses when the date changes quickly

  // static venue info
  $("vHero").style.background = venue.color;
  $("vHero").textContent = venue.icon;
  $("vType").textContent = venue.type;
  $("vRating").textContent = "★ " + Number(venue.rating).toFixed(1);
  $("vName").textContent = venue.name;
  $("vMeta").textContent = "📍 " + venue.city + " · " + venue.capacity;
  $("vDesc").textContent = venue.desc;
  $("sVenue").textContent = venue.name;
  $("sPrice").textContent = UI.money(venue.price);
  document.title = "Book " + venue.name + " – PlayBook";

  const dateInput = $("bDate");
  dateInput.min = UI.todayISO();
  dateInput.value = new URLSearchParams(window.location.search).get("date") || UI.todayISO();
  if (dateInput.value < dateInput.min) dateInput.value = dateInput.min;

  function isPast(date, hour) {
    // a slot that already started today cannot be booked
    if (date !== UI.todayISO()) return false;
    return hour <= new Date().getHours();
  }

  async function loadTaken() {
    const seq = ++loadSeq;
    try {
      const hours = await API.getTakenHours(venue.id, dateInput.value);
      if (seq === loadSeq) taken = new Set(hours);
    } catch (e) {
      if (seq === loadSeq) { taken = new Set(); $("bError").textContent = e.message; }
    }
  }

  function renderSlots() {
    const date = dateInput.value;
    $("slots").innerHTML = HOURS.map(h => {
      const unavailable = taken.has(h) || isPast(date, h);
      const cls = "slot" + (unavailable ? " taken" : "") + (h === selectedHour ? " selected" : "");
      return `<button type="button" class="${cls}" data-hour="${h}" ${unavailable ? "disabled" : ""}
              aria-pressed="${h === selectedHour}">${UI.hourLabel(h)}</button>`;
    }).join("");
    updateSummary();
  }

  function updateSummary() {
    $("sDate").textContent = dateInput.value ? UI.prettyDate(dateInput.value) : "–";
    $("sTime").textContent = selectedHour === null ? "Not selected" : UI.hourLabel(selectedHour);
    $("sTotal").textContent = selectedHour === null ? "–" : UI.money(venue.price);
    $("confirmBtn").disabled = selectedHour === null;
  }

  $("slots").addEventListener("click", e => {
    const btn = e.target.closest(".slot");
    if (!btn || btn.disabled) return;
    selectedHour = Number(btn.dataset.hour);
    $("bError").textContent = "";
    renderSlots();
  });

  dateInput.addEventListener("change", async () => {
    if (!dateInput.value || dateInput.value < dateInput.min) { dateInput.value = dateInput.min; }
    selectedHour = null;
    $("bError").textContent = "";
    $("slots").innerHTML = '<p class="muted">Loading available times…</p>';
    await loadTaken();
    renderSlots();
  });

  $("confirmBtn").addEventListener("click", async () => {
    if (!UI.requireLogin()) return;
    if (selectedHour === null) { $("bError").textContent = "Please choose a time slot."; return; }

    $("confirmBtn").disabled = true;
    $("bError").textContent = "";
    try {
      const booking = await API.createBooking({
        venueId: venue.id,
        date: dateInput.value,
        hour: selectedHour,
        notes: $("bNotes").value.trim()
      });
      $("okText").textContent = venue.name + " · " + UI.prettyDate(booking.date) + " · " + UI.hourLabel(booking.hour);
      $("successModal").classList.add("open");
      $("bNotes").value = "";
    } catch (e) {
      $("bError").textContent = API.explain(e);     // e.g. "Sorry, this slot was just booked."
    }
    selectedHour = null;
    await loadTaken();                               // refresh which hours are taken
    renderSlots();
  });

  await loadTaken();
  renderSlots();
}

init();
