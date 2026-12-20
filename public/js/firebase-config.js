/**
 * Firebase Configuration — IPL Auction Arena (Spark Free Plan)
 *
 * Uses ONLY Firebase Realtime Database & Firebase Hosting.
 * No Firebase Authentication, Storage, or Cloud Functions required.
 *
 * Credentials loaded from your Firebase project: ipl-auction-f5f70
 * (You may also fill in messagingSenderId and appId from Project Settings → Web App.)
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyCXwyMVzWg5ztsZYOJ1ZAKwXLjh9Lkzg_0',
  authDomain: 'ipl-auction-f5f70.firebaseapp.com',
  databaseURL: 'https://ipl-auction-f5f70-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'ipl-auction-f5f70',
  messagingSenderId: 'REPLACE_WITH_MESSAGING_SENDER_ID',
  appId: 'REPLACE_WITH_APP_ID',
};

/**
 * Set to true to connect to local Realtime Database Emulator (`firebase emulators:start`).
 * Or append `?emulators=1` to any localhost URL.
 */
export const USE_EMULATORS = false;

export function isFirebaseConfigured() {
  return (
    typeof firebaseConfig.apiKey === 'string' &&
    firebaseConfig.apiKey.length > 0 &&
    !firebaseConfig.apiKey.startsWith('REPLACE_WITH_') &&
    typeof firebaseConfig.projectId === 'string' &&
    firebaseConfig.projectId.length > 0 &&
    !firebaseConfig.projectId.startsWith('REPLACE_WITH_') &&
    typeof firebaseConfig.databaseURL === 'string' &&
    firebaseConfig.databaseURL.startsWith('https://') &&
    !firebaseConfig.databaseURL.includes('REPLACE_WITH_')
  );
}
