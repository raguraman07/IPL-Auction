import { initializeApp, getApps } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getDatabase, connectDatabaseEmulator } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js';
import { firebaseConfig, isFirebaseConfigured, USE_EMULATORS } from './firebase-config.js';

export const ROOMS_ROOT = 'iplArena/rooms';
export const configured = isFirebaseConfigured();

let app = null;
let db = null;

if (configured) {
  app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  db = getDatabase(app);

  const isLocal =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
  const queryEmulators = new URLSearchParams(window.location.search).get('emulators') === '1';

  if (isLocal && (USE_EMULATORS || queryEmulators)) {
    connectDatabaseEmulator(db, '127.0.0.1', 9000);
    console.info('[IPL Auction Arena] Connected to local RTDB Emulator.');
  }
} else {
  console.warn(
    '[IPL Auction Arena] Firebase is not configured yet. Update public/js/firebase-config.js and see README.md.'
  );
}

export { app, db };
