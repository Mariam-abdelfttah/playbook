const admin = require('../config/firebaseAdmin');

const INVALID_TOKEN_CODES = new Set([
  'auth/argument-error',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/invalid-id-token',
  'auth/user-disabled',
  'auth/user-not-found'
]);

/** Verify Firebase ID token sent as: Authorization: Bearer <ID_TOKEN>. */
async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }

  try {
    // The second argument checks whether the token has been revoked and whether
    // the Firebase user has been disabled.
    const decoded = await admin.auth().verifyIdToken(match[1], true);

    req.user = {
      uid: decoded.uid,
      email: decoded.email || null,
      name: decoded.name || null,
      // Custom claims are signed by Firebase. Never read roles from request data.
      role: decoded.role === 'admin' ? 'admin' : 'user'
    };

    return next();
  } catch (error) {
    if (INVALID_TOKEN_CODES.has(error.code)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid, expired, or revoked authentication token.'
      });
    }

    // A Firebase outage/configuration problem is a server-side failure, not
    // proof that the caller supplied bad credentials.
    console.error('Firebase token verification failed:', error.code || error.message);
    return res.status(503).json({
      success: false,
      message: 'Authentication service is temporarily unavailable.'
    });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Admin access only.' });
  }
  return next();
}

module.exports = { requireAuth, requireAdmin };
