require('dotenv').config();
const admin = require('../src/config/firebaseAdmin');

async function main() {
  const uid = (process.argv[2] || '').trim();
  if (!uid) {
    console.error('Usage: npm run set-admin -- <FIREBASE_USER_UID>');
    process.exitCode = 1;
    return;
  }

  // Preserve any other custom claims already assigned to this user.
  const user = await admin.auth().getUser(uid);
  const existingClaims = user.customClaims || {};
  await admin.auth().setCustomUserClaims(uid, { ...existingClaims, role: 'admin' });

  console.log(`Admin role assigned to Firebase user UID: ${uid}`);
  console.log('The user must sign out and sign in again, or force-refresh the ID token.');
}

main()
  .catch((error) => {
    console.error('Could not assign admin role:', error.code || error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    // Avoid keeping the Node process alive because of open Firebase handles.
    if (admin.apps.length) await admin.app().delete();
  });
