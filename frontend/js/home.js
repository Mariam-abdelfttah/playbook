/* home.js – landing page logic */
UI.renderHeader("home");
UI.renderFooter();

async function init() {
  let venues = [];
  try {
    venues = await API.getVenues();
  } catch (e) {
    document.getElementById("featured").innerHTML = `<p class="muted">${UI.esc(e.message)}</p>`;
  }
  const sports = [...new Set(venues.map(v => v.type))].sort();
  const cities = [...new Set(venues.map(v => v.city))].sort();

  // fill the quick-search dropdowns
  const sportSel = document.getElementById("qSport");
  const citySel = document.getElementById("qCity");
  sports.forEach(s => sportSel.add(new Option(s, s)));
  cities.forEach(c => citySel.add(new Option(c, c)));

  const dateInput = document.getElementById("qDate");
  dateInput.min = UI.todayISO();
  dateInput.value = UI.todayISO();

  // sport chips link to the venues page with a filter
  const icons = { Football: "⚽", Tennis: "🎾", Basketball: "🏀", Padel: "🏓", Swimming: "🏊", Volleyball: "🏐" };
  document.getElementById("sportChips").innerHTML = sports
    .map(s => `<a class="chip" href="venues.html?sport=${encodeURIComponent(s)}" style="text-decoration:none">${icons[s] || "🏟️"} ${UI.esc(s)}</a>`)
    .join("");

  // top 4 rated venues
  const topRated = venues.slice().sort((a, b) => b.rating - a.rating).slice(0, 4);
  document.getElementById("featured").innerHTML = topRated.map(UI.venueCard).join("");

  // quick search -> redirect with query string
  document.getElementById("quickSearch").addEventListener("submit", e => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (sportSel.value) params.set("sport", sportSel.value);
    if (citySel.value) params.set("city", citySel.value);
    const max = document.getElementById("qMax").value;
    if (max) params.set("max", max);
    if (dateInput.value) params.set("date", dateInput.value);
    window.location.href = "venues.html?" + params.toString();
  });
}

init();
