const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const router = express.Router();

// Example protected route: any authenticated player or admin.
router.get('/profile-check', requireAuth, (req, res) => {
  res.json({ success: true, message: 'Authenticated request accepted.', user: req.user });
});

// Example admin-only route. Other team members can reuse these middlewares
// on their venue/booking/admin endpoints.
router.get('/admin-check', requireAuth, requireAdmin, (req, res) => {
  res.json({ success: true, message: 'Admin authorization accepted.' });
});

module.exports = router;
