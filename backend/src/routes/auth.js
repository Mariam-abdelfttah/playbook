const express = require('express');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

// The Firebase client SDK performs registration, login and logout.
// This endpoint validates the signed-in user's ID token on the server.
router.get('/me', requireAuth, (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = router;
