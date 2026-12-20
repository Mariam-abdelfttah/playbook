/* End-to-end test: loads the real frontend pages in a simulated browser (jsdom)
   against the real Express API + an in-memory SQLite database.
   Firebase is replaced by a fake (same people as tests/helpers.js), so no Firebase
   project or internet is needed.   Run:  npm run test:e2e   */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole, ResourceLoader } = require('jsdom');
const { app } = require('../helpers');                 // sets DB_FILE=:memory: and fakes token verification
const { addDaysISO } = require('../../src/lib/dates');

const FRONT = path.join(__dirname, '..', '..', '..', 'frontend');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let failed = 0, total = 0;
const check = (label, cond, extra = '') => {
  total++; console.log((cond ? 'PASS ' : 'FAIL ') + label + (cond ? '' : '  -> ' + extra));
  if (!cond) failed++;
};

const PEOPLE = {
  admin: { uid: 'a1', email: 'admin@test.com', displayName: 'Admin', role: 'admin', token: 'admin-token' },
  sara: { uid: 'u1', email: 'sara@test.com', displayName: 'Sara Ali', token: 'user-token' },
  omar: { uid: 'u2', email: 'omar@test.com', displayName: 'Omar Hassan', token: 'user2-token' },
  // The browser believes this person is an admin, but the token the server receives is a normal player's.
  sneaky: { uid: 'u1', email: 'sneaky@test.com', displayName: 'Sneaky', role: 'admin', token: 'user-token' }
};
const sessionOf = p => ({ id: p.uid, name: p.displayName, email: p.email, role: p.role === 'admin' ? 'admin' : 'user' });

function installFakeFirebase(w, who) {
  let current = who ? PEOPLE[who] : null;
  const wrap = p => ({
    uid: p.uid, email: p.email, displayName: p.displayName,
    getIdTokenResult: async () => ({ claims: p.role ? { role: p.role } : {} }),
    getIdToken: async () => p.token
  });
  w.__loggedOut = false;
  w.PlayBookAuth = {
    auth: { onAuthStateChanged: cb => { setTimeout(() => cb(current ? wrap(current) : null), 0); return () => {}; } },
    login: async (email, pass) => {
      const p = Object.values(PEOPLE).find(x => x.email === email);
      if (!p || pass !== 'secret12') { const e = new Error('bad'); e.code = 'auth/invalid-credential'; throw e; }
      current = p; return wrap(p);
    },
    register: async (name, email) => { current = { uid: 'new1', email, displayName: name, token: 'new-token' }; return wrap(current); },
    logout: async () => { current = null; w.__loggedOut = true; },
    getIdToken: async () => (current ? current.token : null)
  };
}

async function open(base, apiBase, page, { who = null, session = who } = {}) {
  // Block every non-local resource (the Firebase CDN) so the fake stays in charge, even when online.
  const loader = new (class extends ResourceLoader {
    fetch(url, opts) { return url.startsWith(base) ? super.fetch(url, opts) : Promise.resolve(Buffer.from('')); }
  })();
  const dom = await JSDOM.fromURL(base + '/' + page, {
    runScripts: 'dangerously', resources: loader, pretendToBeVisual: true,
    virtualConsole: new VirtualConsole(),
    beforeParse(w) {
      w.fetch = fetch; w.confirm = () => true; w.scrollTo = () => {};
      w.Element.prototype.scrollIntoView = () => {};
      w.PLAYBOOK_API_BASE = apiBase;
      installFakeFirebase(w, who);
      if (session) w.localStorage.setItem('pb_session', JSON.stringify(sessionOf(PEOPLE[session])));
    }
  });
  await new Promise(r => dom.window.addEventListener('load', r));
  await sleep(600);
  return { w: dom.window, d: dom.window.document };
}

const $ = (p, id) => p.d.getElementById(id);
const click = (p, el) => el.dispatchEvent(new p.w.MouseEvent('click', { bubbles: true }));
const submitEl = async (p, form) => { form.dispatchEvent(new p.w.Event('submit', { cancelable: true, bubbles: true })); await sleep(700); };
const fill = (p, vals) => Object.entries(vals).forEach(([id, v]) => { $(p, id).value = v; });
const toast = p => ($(p, 'toast') || {}).textContent || '';
const session = p => JSON.parse(p.w.localStorage.getItem('pb_session') || 'null');
const rowsOf = (p, id) => [...p.d.querySelectorAll(`#${id} tr`)];
const slot = (p, h) => p.d.querySelector(`#slots [data-hour="${h}"]`);
const tomorrow = addDaysISO(1);

(async () => {
  const statics = http.createServer((req, res) => {
    const file = path.join(FRONT, decodeURIComponent(req.url.split('?')[0]));
    if (!file.startsWith(FRONT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  const api = app.listen(0);
  await new Promise(r => statics.listen(0, r));
  const base = `http://127.0.0.1:${statics.address().port}`;
  const apiBase = `http://127.0.0.1:${api.address().port}/api`;
  const O = (page, opts) => open(base, apiBase, page, opts);
  let p;

  /* ---------- venues (public) ---------- */
  p = await O('venues.html');
  check('venues.html shows 8 venue cards from the API', p.d.querySelectorAll('#list .card').length === 8);
  $(p, 'fSport').value = 'Padel'; $(p, 'fSport').dispatchEvent(new p.w.Event('change', { bubbles: true }));
  check('venues.html: filter by Padel shows 2', p.d.querySelectorAll('#list .card').length === 2);
  p.w.close();
  p = await O('index.html');
  check('index.html shows 4 featured venues', p.d.querySelectorAll('#featured .card').length === 4);
  p.w.close();

  /* ---------- login / sign up / logout ---------- */
  p = await O('login.html');
  fill(p, { lEmail: 'sara@test.com', lPass: 'wrong-pass' });
  await submitEl(p, $(p, 'loginForm'));
  check('login: wrong password shows an error', /wrong email or password/i.test($(p, 'lPass').closest('.field').textContent));
  check('login: no session after a failed login', session(p) === null);
  fill(p, { lEmail: 'sara@test.com', lPass: 'secret12' });
  await submitEl(p, $(p, 'loginForm'));
  check('login: player session (name, role user, Firebase uid)', session(p) && session(p).role === 'user' && session(p).name === 'Sara Ali' && session(p).id === 'u1');
  p.w.close();

  p = await O('login.html');
  fill(p, { lEmail: 'admin@test.com', lPass: 'secret12' });
  await submitEl(p, $(p, 'loginForm'));
  check('login: admin custom claim gives role admin', session(p) && session(p).role === 'admin');
  p.w.close();

  p = await O('login.html');
  fill(p, { sName: 'Nour Samir', sEmail: 'nour@test.com', sPass: 'abcdef', sPass2: 'abcdef' });
  await submitEl(p, $(p, 'signupForm'));
  check('sign up: creates a session for the new player', session(p) && session(p).name === 'Nour Samir' && session(p).role === 'user');
  fill(p, { sName: 'N', sEmail: 'bad', sPass: '123', sPass2: '1' });
  p.w.localStorage.removeItem('pb_session');
  await submitEl(p, $(p, 'signupForm'));
  check('sign up: client validation blocks bad input', session(p) === null);
  p.w.close();

  p = await O('index.html', { who: 'sara' });
  check('navbar shows the signed-in player', /Hi, Sara/.test($(p, 'header').textContent) && /My Bookings/.test($(p, 'header').textContent));
  click(p, $(p, 'logoutBtn')); await sleep(300);
  check('logout clears the session and signs out of Firebase', session(p) === null && p.w.__loggedOut === true);
  p.w.close();

  p = await O('index.html', { who: null, session: 'sara' });   // local session but Firebase says signed out
  check('stale local session is cleared when Firebase has no user', session(p) === null);
  p.w.close();

  /* ---------- booking ---------- */
  p = await O(`booking.html?id=1&date=${tomorrow}`, { who: 'sara' });
  check('booking page: venue loaded and 16 slots shown', p.d.querySelectorAll('#slots .slot').length === 16 && p.d.querySelectorAll('#slots .slot.taken').length === 0);
  click(p, slot(p, 10));
  check('booking page: choosing a slot updates the summary', /10/.test($(p, 'sTime').textContent) && !$(p, 'confirmBtn').disabled);
  click(p, $(p, 'confirmBtn')); await sleep(800);
  check('booking: confirmation modal appears', $(p, 'successModal').classList.contains('open'));
  check('booking: the booked slot becomes unavailable', slot(p, 10).disabled === true);
  p.w.close();

  p = await O(`booking.html?id=1&date=${tomorrow}`, { who: 'omar' });
  check('another player sees that slot as booked', slot(p, 10).disabled === true && slot(p, 11).disabled === false);
  p.w.close();

  p = await O(`booking.html?id=1&date=${tomorrow}`);           // not signed in
  click(p, slot(p, 12)); click(p, $(p, 'confirmBtn')); await sleep(300);
  check('not signed in: confirm sends the visitor to login (and remembers the page)', /booking\.html/.test(p.w.sessionStorage.getItem('pb_redirect') || ''));
  p.w.close();

  p = await O('booking.html?id=999', { who: 'sara' });
  check('unknown venue shows "Venue not found"', /Venue not found/.test($(p, 'page').textContent));
  p.w.close();

  /* ---------- my bookings ---------- */
  p = await O('my-bookings.html', { who: 'sara' });
  check('my bookings lists the player\'s booking as confirmed', rowsOf(p, 'rows').length === 1 && /confirmed/.test(rowsOf(p, 'rows')[0].textContent));
  p.w.close();
  p = await O('my-bookings.html', { who: 'omar' });
  check('another player does not see it', rowsOf(p, 'rows').length === 0);
  p.w.close();

  p = await O('my-bookings.html', { who: 'sara' });
  click(p, p.d.querySelector('[data-cancel]')); await sleep(800);
  check('cancelling a booking updates the row', /cancelled/.test(rowsOf(p, 'rows')[0].textContent) && !p.d.querySelector('[data-cancel]'));
  p.w.close();
  p = await O(`booking.html?id=1&date=${tomorrow}`, { who: 'omar' });
  check('cancelling frees the slot for others', slot(p, 10).disabled === false);
  click(p, slot(p, 10)); click(p, $(p, 'confirmBtn')); await sleep(800);          // Omar books it
  p.w.close();

  /* ---------- admin: venues ---------- */
  p = await O('admin.html', { who: 'admin' });
  check('admin: venues table lists 8 venues', rowsOf(p, 'venueRows').length === 8);
  check('admin: stat cards come from the server', /Venues\s*8/.test($(p, 'stats').textContent.replace(/\s+/g, ' ')) && /Bookings\s*2/.test($(p, 'stats').textContent.replace(/\s+/g, ' ')));
  fill(p, { vName: 'Night Arena', vType: 'Football', vCity: 'Cairo', vPrice: '200', vDesc: 'Lights on' });
  await submitEl(p, $(p, 'venueForm'));
  check('admin: add venue', /added/i.test(toast(p)) && rowsOf(p, 'venueRows').length === 9, toast(p));
  const row = rowsOf(p, 'venueRows').find(r => r.textContent.includes('Night Arena'));
  click(p, row.querySelector('[data-edit]'));
  check('admin: Edit fills the form', $(p, 'vName').value === 'Night Arena' && $(p, 'formTitle').textContent === 'Edit venue');
  fill(p, { vName: 'Night Arena 2', vPrice: '250' });
  await submitEl(p, $(p, 'venueForm'));
  check('admin: edit venue', /updated/i.test(toast(p)) && rowsOf(p, 'venueRows').some(r => r.textContent.includes('Night Arena 2')), toast(p));
  fill(p, { vId: '', vName: 'ab', vCity: 'Cairo', vPrice: '10' });
  await submitEl(p, $(p, 'venueForm'));
  check('admin: client validation blocks a 2-letter name', rowsOf(p, 'venueRows').length === 9);
  click(p, rowsOf(p, 'venueRows').find(r => r.textContent.includes('Night Arena 2')).querySelector('[data-del]')); await sleep(800);
  check('admin: delete venue', /deleted/i.test(toast(p)) && rowsOf(p, 'venueRows').length === 8, toast(p));

  /* ---------- admin: bookings ---------- */
  check('admin: bookings table shows player and venue names', rowsOf(p, 'bookingRows').length === 2 && /Omar Hassan/.test(rowsOf(p, 'bookingRows')[0].textContent) && /Green Arena/.test(rowsOf(p, 'bookingRows')[0].textContent), rowsOf(p, 'bookingRows').map(r => r.textContent.replace(/\s+/g, ' ')).join(' | '));
  click(p, rowsOf(p, 'bookingRows')[0].querySelector('[data-cancel]')); await sleep(800);
  check('admin: cancel any booking', /cancelled/i.test(toast(p)) && /cancelled/.test(rowsOf(p, 'bookingRows')[0].textContent), toast(p));
  check('admin: stats follow (Confirmed 0)', /Confirmed\s*0/.test($(p, 'stats').textContent.replace(/\s+/g, ' ')));
  click(p, rowsOf(p, 'bookingRows')[0].querySelector('[data-rm]')); await sleep(800);
  check('admin: delete a booking record', /deleted/i.test(toast(p)) && rowsOf(p, 'bookingRows').length === 1, toast(p));
  p.w.close();

  /* ---------- permissions ---------- */
  p = await O('admin.html', { who: 'sneaky' });   // UI looks like an admin, the token is a player's
  fill(p, { vName: 'Sneaky Court', vType: 'Tennis', vCity: 'Cairo', vPrice: '100' });
  await submitEl(p, $(p, 'venueForm'));
  check('server refuses admin writes from a normal player (403 message)', /admin access only/i.test(toast(p)), toast(p));
  p.w.close();

  console.log(failed ? `\n${failed}/${total} FAILED` : `\nALL ${total} E2E CHECKS PASSED`);
  api.close(); statics.close();
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
