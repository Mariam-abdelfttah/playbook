const express = require('express');
const db = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { ensureUser } = require('../middleware/ensureUser');
const { todayISO, isValidISODate, addDaysISO } = require('../lib/dates');
const router = express.Router();

const MIN_HOUR = 8, MAX_HOUR = 23, MAX_DAYS_AHEAD = 365;

/* One query shape for every response, so the frontend gets the same fields
   it used in Phase 1 (userName, venueName, ...). */
const SELECT = `
  SELECT b.id,
         b.user_uid                                         AS userId,
         COALESCE(NULLIF(u.name, ''), u.email, 'Player')    AS userName,
         b.venue_id                                         AS venueId,
         v.name                                             AS venueName,
         b.date, b.hour, b.price, b.status, b.notes,
         b.created_at                                       AS createdAt
  FROM bookings b
  JOIN users  u ON u.uid = b.user_uid
  JOIN venues v ON v.id  = b.venue_id`;

const findOne = id => db.prepare(`${SELECT} WHERE b.id = ?`).get(id);

function parseId(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ success: false, message: 'Invalid booking id.' });
    return null;
  }
  return id;
}

/** Validate a booking request; returns { errors, value }. */
function validate(body) {
  const b = body && typeof body === 'object' ? body : {};
  const errors = {};

  const venueId = Number(b.venueId);
  if (!Number.isInteger(venueId) || venueId < 1) errors.venueId = 'Choose a venue.';

  const date = b.date;
  const today = todayISO();
  if (!isValidISODate(date)) errors.date = 'Enter a valid date (YYYY-MM-DD).';
  else if (date < today) errors.date = 'You cannot book a date in the past.';
  else if (date > addDaysISO(MAX_DAYS_AHEAD)) errors.date = `You can book at most ${MAX_DAYS_AHEAD} days ahead.`;

  const hour = typeof b.hour === 'number' ? b.hour : NaN;
  if (!Number.isInteger(hour) || hour < MIN_HOUR || hour > MAX_HOUR) {
    errors.hour = `Hour must be a whole number from ${MIN_HOUR} to ${MAX_HOUR}.`;
  } else if (!errors.date && date === today && hour <= new Date().getHours()) {
    errors.hour = 'This time slot has already started.';
  }

  const notes = typeof b.notes === 'string' ? b.notes.trim() : '';
  if (notes.length > 140) errors.notes = 'Notes must be at most 140 characters.';

  return { errors, value: { venueId, date, hour, notes } };
}

/* ---------------- player ---------------- */

// POST /api/bookings   body: { venueId, date, hour, notes? }
router.post('/', requireAuth, ensureUser, (req, res) => {
  const { errors, value } = validate(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ success: false, message: 'Validation failed.', errors });
  }

  const venue = db.prepare('SELECT id, price FROM venues WHERE id = ?').get(value.venueId);
  if (!venue) return res.status(404).json({ success: false, message: 'Venue not found.' });

  try {
    // The price comes from the venue, never from the request.
    const info = db.prepare(`
      INSERT INTO bookings (user_uid, venue_id, date, hour, price, notes)
      VALUES (?, ?, ?, ?, ?, ?)`).run(req.user.uid, venue.id, value.date, value.hour, venue.price, value.notes);
    return res.status(201).json({ success: true, booking: findOne(info.lastInsertRowid) });
  } catch (err) {
    // The unique index is the real guard against double booking (race-safe).
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ success: false, message: 'Sorry, this slot was just booked.' });
    }
    throw err;
  }
});

// GET /api/bookings/mine
router.get('/mine', requireAuth, (req, res) => {
  const rows = db.prepare(`${SELECT} WHERE b.user_uid = ? ORDER BY b.date DESC, b.hour DESC`).all(req.user.uid);
  res.json({ success: true, bookings: rows });
});

// PATCH /api/bookings/:id/cancel   (owner or admin)
router.patch('/:id/cancel', requireAuth, (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const booking = findOne(id);
  if (!booking) return res.status(404).json({ success: false, message: 'Booking not found.' });
  if (booking.userId !== req.user.uid && req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'You can only cancel your own bookings.' });
  }
  if (booking.status === 'cancelled') {
    return res.status(409).json({ success: false, message: 'This booking is already cancelled.' });
  }
  db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(id);
  res.json({ success: true, booking: findOne(id) });
});

/* ---------------- admin ---------------- */

// GET /api/bookings   (all bookings, newest first)
router.get('/', requireAuth, requireAdmin, (_req, res) => {
  res.json({ success: true, bookings: db.prepare(`${SELECT} ORDER BY b.id DESC`).all() });
});

// DELETE /api/bookings/:id   (remove the record permanently)
router.delete('/:id', requireAuth, requireAdmin, (req, res) => {
  const id = parseId(req, res); if (id === null) return;
  const info = db.prepare('DELETE FROM bookings WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ success: false, message: 'Booking not found.' });
  res.json({ success: true, message: 'Booking deleted.' });
});

module.exports = router;
