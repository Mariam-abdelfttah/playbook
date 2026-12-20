/* venues.js – list, search, filter and sort venues */
UI.renderHeader("venues");
UI.renderFooter();

const els = {
  search: document.getElementById("fSearch"),
  sport: document.getElementById("fSport"),
  city: document.getElementById("fCity"),
  sort: document.getElementById("fSort"),
  list: document.getElementById("list"),
  count: document.getElementById("count"),
  empty: document.getElementById("empty")
};

async function init() {
  let all = [];
  try {
    all = await API.getVenues();
  } catch (e) {
    els.count.textContent = "Could not load venues";
    els.list.innerHTML = `<p class="muted">${UI.esc(e.message)}</p>`;
    return;
  }

  [...new Set(all.map(v => v.type))].sort().forEach(s => els.sport.add(new Option(s, s)));
  [...new Set(all.map(v => v.city))].sort().forEach(c => els.city.add(new Option(c, c)));

  // values coming from the home-page quick search
  const params = new URLSearchParams(window.location.search);
  if (params.get("sport")) els.sport.value = params.get("sport");
  if (params.get("city")) els.city.value = params.get("city");
  const maxPrice = Number(params.get("max")) || 0;

  function render() {
    const q = els.search.value.trim().toLowerCase();
    let result = all.filter(v =>
      (!q || v.name.toLowerCase().includes(q)) &&
      (!els.sport.value || v.type === els.sport.value) &&
      (!els.city.value || v.city === els.city.value) &&
      (!maxPrice || v.price <= maxPrice)
    );

    const sorters = {
      rating: (a, b) => b.rating - a.rating,
      low: (a, b) => a.price - b.price,
      high: (a, b) => b.price - a.price,
      name: (a, b) => a.name.localeCompare(b.name)
    };
    result.sort(sorters[els.sort.value]);

    els.list.innerHTML = result.map(UI.venueCard).join("");
    els.count.textContent = result.length + (result.length === 1 ? " venue found" : " venues found") +
      (maxPrice ? " (up to " + UI.money(maxPrice) + ")" : "");
    els.empty.classList.toggle("hidden", result.length > 0);
  }

  ["input", "change"].forEach(evt => document.getElementById("filters").addEventListener(evt, render));
  document.getElementById("filters").addEventListener("submit", e => e.preventDefault());
  document.getElementById("resetBtn").addEventListener("click", () => {
    els.search.value = ""; els.sport.value = ""; els.city.value = ""; els.sort.value = "rating";
    history.replaceState(null, "", "venues.html");
    window.location.reload();
  });

  render();
}

init();
