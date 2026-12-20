/* Venues API tests. Firebase token verification is replaced by a fake so the
   tests run offline: "admin-token" = admin, "user-token" = normal player. */
process.env.DB_FILE = ':memory:';

const test = require('node:test');
const assert = require('node:assert/strict');

const firebaseAdmin = require('../src/config/firebaseAdmin');
const fakeAuth = {
  verifyIdToken: async token => {
    if (token === 'admin-token') return { uid: 'a1', email: 'admin@test.com', role: 'admin' };
    if (token === 'user-token') return { uid: 'u1', email: 'user@test.com' };
    const err = new Error('bad token'); err.code = 'auth/invalid-id-token'; throw err;
  }
};
Object.defineProperty(firebaseAdmin, 'auth', { value: () => fakeAuth, configurable: true });

const app = require('../src/server');
let server, base;
test.before(async () => {
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api/venues`;
});
test.after(() => server.close());

const call = (path, { method = 'GET', token, body } = {}) =>
  fetch(base + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
  }).then(async r => ({ status: r.status, json: await r.json() }));

const good = { name: 'Test Arena', type: 'Football', city: 'Cairo', price: 275, desc: 'Nice pitch', capacity: '7-a-side' };
let newId;

/* ---------- public reads ---------- */
test('GET / returns the 8 seeded venues with "desc"', async () => {
  const { status, json } = await call('');
  assert.equal(status, 200);
  assert.equal(json.venues.length, 8);
  assert.ok(json.venues[0].desc && !('description' in json.venues[0]));
});
test('GET /:id returns one venue', async () => {
  const { status, json } = await call('/4');
  assert.equal(status, 200);
  assert.equal(json.venue.name, 'Padel Pro Club');
});
test('GET /:id unknown -> 404, malformed -> 400', async () => {
  assert.equal((await call('/999')).status, 404);
  assert.equal((await call('/abc')).status, 400);
  assert.equal((await call('/0')).status, 400);
});

/* ---------- auth rules on writes ---------- */
test('POST without token -> 401', async () => {
  assert.equal((await call('', { method: 'POST', body: good })).status, 401);
});
test('POST with invalid token -> 401', async () => {
  assert.equal((await call('', { method: 'POST', token: 'garbage', body: good })).status, 401);
});
test('POST as normal user -> 403', async () => {
  assert.equal((await call('', { method: 'POST', token: 'user-token', body: good })).status, 403);
});
test('PUT and DELETE as normal user -> 403', async () => {
  assert.equal((await call('/1', { method: 'PUT', token: 'user-token', body: good })).status, 403);
  assert.equal((await call('/1', { method: 'DELETE', token: 'user-token' })).status, 403);
});

/* ---------- admin CRUD ---------- */
test('POST as admin -> 201, server sets icon/colour/rating', async () => {
  const { status, json } = await call('', { method: 'POST', token: 'admin-token', body: good });
  assert.equal(status, 201);
  assert.equal(json.venue.name, 'Test Arena');
  assert.equal(json.venue.icon, '⚽');
  assert.equal(json.venue.rating, 0);
  assert.match(json.venue.color, /^linear-gradient/);
  newId = json.venue.id;
});
test('POST ignores client-supplied id, icon, colour and role', async () => {
  const evil = { ...good, name: 'Evil Venue', id: 1, icon: 'X', color: 'red;background:url(//evil)', role: 'admin' };
  const { status, json } = await call('', { method: 'POST', token: 'admin-token', body: evil });
  assert.equal(status, 201);
  assert.notEqual(json.venue.id, 1);
  assert.equal(json.venue.icon, '⚽');
  assert.match(json.venue.color, /^linear-gradient/);
  await call('/' + json.venue.id, { method: 'DELETE', token: 'admin-token' });
});
test('POST validation errors -> 400 with field messages', async () => {
  const bad = [
    [{ ...good, name: 'ab' }, 'name'],
    [{ ...good, type: 'Chess' }, 'type'],
    [{ ...good, city: '  ' }, 'city'],
    [{ ...good, price: 0 }, 'price'],
    [{ ...good, price: 'abc' }, 'price'],
    [{ ...good, price: 12.5 }, 'price'],
    [{ ...good, name: { $ne: 1 } }, 'name'],
    [{ ...good, desc: 'x'.repeat(301) }, 'desc'],
    [{}, 'name']
  ];
  for (const [body, field] of bad) {
    const { status, json } = await call('', { method: 'POST', token: 'admin-token', body });
    assert.equal(status, 400, JSON.stringify(body));
    assert.ok(json.errors[field], `expected error on ${field}`);
  }
});
test('Invalid JSON body -> 400', async () => {
  assert.equal((await call('', { method: 'POST', token: 'admin-token', body: '{bad json' })).status, 400);
});
test('PUT as admin updates the venue (and icon follows the sport)', async () => {
  const { status, json } = await call('/' + newId, { method: 'PUT', token: 'admin-token', body: { ...good, name: 'Renamed Arena', type: 'Tennis', price: 300 } });
  assert.equal(status, 200);
  assert.equal(json.venue.name, 'Renamed Arena');
  assert.equal(json.venue.price, 300);
  assert.equal(json.venue.icon, '🎾');
  assert.equal((await call('/' + newId)).json.venue.name, 'Renamed Arena');
});
test('PUT unknown -> 404, invalid body -> 400', async () => {
  assert.equal((await call('/999', { method: 'PUT', token: 'admin-token', body: good })).status, 404);
  assert.equal((await call('/' + newId, { method: 'PUT', token: 'admin-token', body: { ...good, price: -5 } })).status, 400);
});
test('DELETE as admin -> 200, then 404', async () => {
  assert.equal((await call('/' + newId, { method: 'DELETE', token: 'admin-token' })).status, 200);
  assert.equal((await call('/' + newId)).status, 404);
  assert.equal((await call('/' + newId, { method: 'DELETE', token: 'admin-token' })).status, 404);
});
