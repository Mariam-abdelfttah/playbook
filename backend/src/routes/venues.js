const express = require('express');
const db = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { isValidISODate } = require('../lib/dates');
const router = express.Router();

/* The server decides icon and colour. Never trust client-supplied values for
   these: colour ends up inside a style attribute on the frontend. */
const SPORTS = {
  Football: '⚽', Tennis: '🎾', Basketball: '🏀',
  Padel: '🏓', Swimming: '🏊', Volleyball: '🏐'
};
const COLORS = [
  'linear-gradient(135deg,#0b6b3a,#1aa35e)', 'linear-gradient(135deg,#1e4fa3,#2f6fdb)',
  'linear-gradient(135deg,#a8321f,#e5622f)', 'linear-gradient(135deg,#3b3fa8,#6a6cf0)'
];

// DB column is "description" (desc is an SQL keyword); the frontend expects "desc".
const toApi = ({ description, ...v }) => ({ ...v, desc: description });

const str = v => (typeof v === 'string' ? v.trim() : '');

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ success: false, message: 'Invalid venue id.' });
    return null;
  }
  return id;
}

/** Validate a venue payload. Only whitelisted fields are read, so extra
    fields such as role, id, icon or color are ignored. */
function validate(body) {
  const b = body && typeof body === 'object' ? body : {};
  const errors = {};

  const name = str(b.name);
  if (name.length < 3 || name.length > 40) errors.name = 'Name must be 3-40 characters.';

  const type = str(b.type);
  if (!SPORTS[type]) errors.type = `Sport must be one of: ${Object.keys(SPORTS).join(', ')}.`;

  const city = str(b.city);
  if (city.length < 1 || city.length > 40) errors.city = 'City is required (max 40 characters).';

  const price = typeof b.price === 'number' || (typeof b.price === 'string' && b.price.trim() !== '')
    ? Number(b.price) : NaN;
  if (!Number.isInteger(price) || price < 1 || price > 100000) {
    errors.price = 'Price must be a whole number between 1 and 100000.';
  }

  const desc = str(b.desc);
  if (desc.length > 300) errors.desc = 'Description must be at most 300 characters.';

  const capacity = str(b.capacity);
  if (capacity.length > 30) errors.capacity = 'Capacity must be at most 30 characters.';

  return {
    errors,
    value: { name, type, city, price, description: desc || 'No description yet.', capacity: capacity || null }
  };
}

const invalid = (res, errors) =>
  res.status(400).json({ success: false, message: 'Validation failed.', errors });

/* ---------------- public ---------------- */

// GET /api/venues
router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM venues ORDER BY id').all();
  res.json({ success: true, venues: rows.map(toApi) });
});

// GET /api/venues/:id/availability?date=YYYY-MM-DD  -> hours that are already booked
router.get('/:id/availability', (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const date = req.query.date;
  if (!isValidISODate(date)) {
    return res.status(400).json({ success: false, message: 'Provide a valid date (YYYY-MM-DD).' });
  }
  if (!db.prepare('SELECT 1 FROM venues WHERE id = ?').get(id)) {
    return res.status(404).json({ success: false, message: 'Venue not found.' });
  }
  const rows = db.prepare(
    "SELECT hour FROM bookings WHERE venue_id = ? AND date = ? AND status = 'confirmed' ORDER BY hour").all(id, date);
  res.json({ success: true, date, takenHours: rows.map(r => r.hour) });
});

// GET /api/venues/:id
router.get('/:id', (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const row = db.prepare('SELECT * FROM venues WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ success: false, message: 'Venue not found.' });
  res.json({ success: true, venue: toApi(row) });
});

/* ---------------- admin only ---------------- */

// POST /api/venues
router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) return invalid(res, errors);

  const info = db.prepare(`
    INSERT INTO venues (name, type, city, price, rating, capacity, icon, color, description)
    VALUES (@name, @type, @city, @price, 0, @capacity, @icon, @color, @description)`).run({
    ...value,
    capacity: value.capacity || 'Standard',
    icon: SPORTS[value.type],
    color: COLORS[Math.floor(Math.random() * COLORS.length)]
  });
  const row = db.prepare('SELECT * FROM venues WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ success: true, venue: toApi(row) });
});

// PUT /api/venues/:id
router.put('/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const existing = db.prepare('SELECT * FROM venues WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ success: false, message: 'Venue not found.' });

  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) return invalid(res, errors);

  db.prepare(`
    UPDATE venues SET name = @name, type = @type, city = @city, price = @price,
      capacity = @capacity, icon = @icon, description = @description
    WHERE id = @id`).run({
    ...value,
    id,
    capacity: value.capacity || existing.capacity,
    icon: SPORTS[value.type]
  });
  const row = db.prepare('SELECT * FROM venues WHERE id = ?').get(id);
  res.json({ success: true, venue: toApi(row) });
});

// DELETE /api/venues/:id
// When the bookings table exists it must declare
//   venue_id INTEGER NOT NULL REFERENCES venues(id) ON DELETE CASCADE
// so the venue's bookings are removed with it (foreign_keys is ON in db.js).
router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const info = db.prepare('DELETE FROM venues WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ success: false, message: 'Venue not found.' });
  res.json({ success: true, message: 'Venue deleted.' });
});

module.exports = router;
