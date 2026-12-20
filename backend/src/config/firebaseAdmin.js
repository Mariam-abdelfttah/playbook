const admin = require('firebase-admin');

// Firebase Admin credentials stay on the server. Never expose this SDK or its
// service-account key to browser code.
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.applicationDefault() });
}

module.exports = admin;
