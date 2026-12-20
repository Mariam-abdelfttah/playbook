const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');
const { addDaysISO } = require('../src/lib/dates');
const call = setup(test);

const tomorrow = addDaysISO(1);
const inTwoDays = addDaysISO(2);
const yesterday = addDaysISO(-1);
const book = (token, over = {}) =>
  call('/bookings', { method: 'POST', token, body: { venueId: 1, date: tomorrow, hour: 10, ...over } });
let bookingId;

/* ---------- availability (public) ---------- */
test('availability is public and starts empty', async () => {
  const { status, json } = await call(`/venues/1/availability?date=${tomorrow}`);
  assert.equal(status, 200);
  assert.deepEqual(json.takenHours, []);
});
test('availability: bad date -> 400, unknown venue -> 404', async () => {
  assert.equal((await call('/venues/1/availability?date=nope')).status, 400);
  assert.equal((await call('/venues/1/availability')).status, 400);
  assert.equal((await call(`/venues/999/availability?date=${tomorrow}`)).status, 404);
});

/* ---------- creating bookings ---------- */
test('POST /bookings without token -> 401', async () => {
  assert.equal((await book(undefined)).status, 401);
});
test('POST /bookings creates a confirmed booking; price comes from the venue', async () => {
  const { status, json } = await book('user-token', { price: 1, status: 'cancelled', userId: 'hacker', notes: ' bring balls ' });
  assert.equal(status, 201);
  const b = json.booking;
  const venuePrice = (await call('/venues/1')).json.venue.price;
  bookingId = b.id;
  assert.equal(b.status, 'confirmed');
  assert.equal(b.price, venuePrice);             // the venue's price, not the 1 sent by the client
  assert.equal(b.userId, 'u1');                  // from the token, not from the body
  assert.equal(b.userName, 'Sara Ali');
  assert.equal(b.venueName, 'Green Arena');
  assert.equal(b.notes, 'bring balls');
});
test('double booking the same slot -> 409 (even for another user)', async () => {
  assert.equal((await book('user-token')).status, 409);
  const other = await book('user2-token');
  assert.equal(other.status, 409);
  assert.match(other.json.message, /just booked/i);
});
test('a different hour, date or venue is fine', async () => {
  assert.equal((await book('user2-token', { hour: 11 })).status, 201);
  assert.equal((await book('user2-token', { date: inTwoDays })).status, 201);
  assert.equal((await book('user2-token', { venueId: 2 })).status, 201);
});
test('availability now lists the booked hours', async () => {
  const { json } = await call(`/venues/1/availability?date=${tomorrow}`);
  assert.deepEqual(json.takenHours, [10, 11]);
});
test('validation: bad hour / date / venue / notes -> 400 with field errors', async () => {
  const cases = [
    [{ hour: 7 }, 'hour'], [{ hour: 24 }, 'hour'], [{ hour: '10' }, 'hour'], [{ hour: 10.5 }, 'hour'],
    [{ date: yesterday }, 'date'], [{ date: '2026-02-30' }, 'date'], [{ date: 'abc' }, 'date'],
    [{ date: addDaysISO(400) }, 'date'],
    [{ venueId: 'x' }, 'venueId'], [{ venueId: 0 }, 'venueId'],
    [{ notes: 'n'.repeat(141) }, 'notes']
  ];
  for (const [over, field] of cases) {
    const { status, json } = await book('user-token', over);
    assert.equal(status, 400, JSON.stringify(over));
    assert.ok(json.errors[field], `expected an error on ${field} for ${JSON.stringify(over)}`);
  }
});
test('unknown venue -> 404', async () => {
  assert.equal((await book('user-token', { venueId: 999 })).status, 404);
});
test('a slot that already started today -> 400', async () => {
  const h = new Date().getHours();
  if (h < 8 || h > 23) return;                    // outside booking hours there is nothing to test
  const today = addDaysISO(0);
  const { status, json } = await book('user-token', { date: today, hour: h });
  assert.equal(status, 400);
  assert.ok(json.errors.hour);
});

/* ---------- my bookings & cancelling ---------- */
test('GET /bookings/mine shows only my bookings', async () => {
  assert.equal((await call('/bookings/mine')).status, 401);
  const mine = (await call('/bookings/mine', { token: 'user-token' })).json.bookings;
  assert.equal(mine.length, 1);
  assert.equal(mine[0].id, bookingId);
  const omar = (await call('/bookings/mine', { token: 'user2-token' })).json.bookings;
  assert.equal(omar.length, 3);
  assert.ok(omar.every(b => b.userName === 'Omar Hassan'));
});
test('another user cannot cancel my booking (403); unknown id 404; bad id 400', async () => {
  assert.equal((await call(`/bookings/${bookingId}/cancel`, { method: 'PATCH', token: 'user2-token' })).status, 403);
  assert.equal((await call('/bookings/9999/cancel', { method: 'PATCH', token: 'user-token' })).status, 404);
  assert.equal((await call('/bookings/abc/cancel', { method: 'PATCH', token: 'user-token' })).status, 400);
  assert.equal((await call(`/bookings/${bookingId}/cancel`, { method: 'PATCH' })).status, 401);
});
test('owner cancels -> slot is freed and can be booked again', async () => {
  const c = await call(`/bookings/${bookingId}/cancel`, { method: 'PATCH', token: 'user-token' });
  assert.equal(c.status, 200);
  assert.equal(c.json.booking.status, 'cancelled');
  assert.equal((await call(`/bookings/${bookingId}/cancel`, { method: 'PATCH', token: 'user-token' })).status, 409);
  assert.deepEqual((await call(`/venues/1/availability?date=${tomorrow}`)).json.takenHours, [11]);
  const again = await book('user2-token');                 // slot 10 is free again
  assert.equal(again.status, 201);
});

/* ---------- admin ---------- */
test('admin list: 401 / 403 / 200 with user and venue names', async () => {
  assert.equal((await call('/bookings')).status, 401);
  assert.equal((await call('/bookings', { token: 'user-token' })).status, 403);
  const { status, json } = await call('/bookings', { token: 'admin-token' });
  assert.equal(status, 200);
  assert.equal(json.bookings.length, 5);
  assert.ok(json.bookings[0].userName && json.bookings[0].venueName);
  assert.ok(json.bookings[0].id > json.bookings[4].id);     // newest first
});
test('admin can cancel anyone\'s booking', async () => {
  const id = (await call('/bookings/mine', { token: 'user2-token' })).json.bookings[0].id;
  const r = await call(`/bookings/${id}/cancel`, { method: 'PATCH', token: 'admin-token' });
  assert.equal(r.status, 200);
  assert.equal(r.json.booking.status, 'cancelled');
});
test('stats: admin only; numbers come from the database', async () => {
  assert.equal((await call('/admin/stats')).status, 401);
  assert.equal((await call('/admin/stats', { token: 'user-token' })).status, 403);
  const { status, json } = await call('/admin/stats', { token: 'admin-token' });
  assert.equal(status, 200);
  const all = (await call('/bookings', { token: 'admin-token' })).json.bookings;
  const confirmed = all.filter(b => b.status === 'confirmed');
  assert.equal(json.stats.venues, 8);
  assert.equal(json.stats.bookings, all.length);
  assert.equal(json.stats.confirmed, confirmed.length);
  assert.equal(json.stats.revenue, confirmed.reduce((s, b) => s + b.price, 0));
});
test('admin deletes a booking record; user cannot', async () => {
  const id = (await call('/bookings', { token: 'admin-token' })).json.bookings[0].id;
  assert.equal((await call(`/bookings/${id}`, { method: 'DELETE', token: 'user-token' })).status, 403);
  assert.equal((await call(`/bookings/${id}`, { method: 'DELETE', token: 'admin-token' })).status, 200);
  assert.equal((await call(`/bookings/${id}`, { method: 'DELETE', token: 'admin-token' })).status, 404);
});
test('deleting a venue removes its bookings (ON DELETE CASCADE)', async () => {
  const before = (await call('/bookings', { token: 'admin-token' })).json.bookings;
  assert.ok(before.some(b => b.venueId === 2));
  assert.equal((await call('/venues/2', { method: 'DELETE', token: 'admin-token' })).status, 200);
  const after = (await call('/bookings', { token: 'admin-token' })).json.bookings;
  assert.ok(!after.some(b => b.venueId === 2));
});
