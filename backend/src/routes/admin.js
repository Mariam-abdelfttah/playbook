const express = require('express');
const db = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// GET /api/admin/stats  - numbers for the dashboard cards (computed in SQL)
router.get('/stats', requireAuth, requireAdmin, (_req, res) => {
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM venues)                                            AS venues,
      (SELECT COUNT(*) FROM bookings)                                          AS bookings,
      (SELECT COUNT(*) FROM bookings WHERE status = 'confirmed')               AS confirmed,
      (SELECT COALESCE(SUM(price), 0) FROM bookings WHERE status = 'confirmed') AS revenue`).get();
  res.json({ success: true, stats });
});

module.exports = router;
