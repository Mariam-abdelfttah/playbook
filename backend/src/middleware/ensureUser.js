const db = require('../config/db');

const upsert = db.prepare(`
  INSERT INTO users (uid, email, name) VALUES (@uid, @email, @name)
  ON CONFLICT(uid) DO UPDATE SET
    email = COALESCE(excluded.email, users.email),
    name  = COALESCE(excluded.name,  users.name)`);

/** Make sure the signed-in Firebase user has a row in `users` (needed by the
    bookings foreign key). Run after requireAuth. */
function ensureUser(req, _res, next) {
  const { uid, email, name } = req.user;
  upsert.run({ uid, email: email || null, name: name || (email ? email.split('@')[0] : null) });
  next();
}

module.exports = { ensureUser };
