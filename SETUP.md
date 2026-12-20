# IPL Mega Live Auction — Firebase Spark (Free Plan) Setup Guide

This project is configured to run **100% on the Firebase Spark (Free) Plan** with **zero billing required**.

- **Uses:** Firebase Authentication (Email/Password), Firebase Realtime Database, Firebase Hosting, and local image assets (`public/assets/players/` and `public/assets/teams/`).
- **Removed:** Firebase Storage and Firebase Cloud Functions (both require or push toward billing/Blaze for deployment).

---

## 1. Enable Free Firebase Services

In the [Firebase Console](https://console.firebase.google.com/):

1. Create a Firebase project (stays on the free **Spark** plan).
2. **Authentication** → Sign-in method → Enable **Email/Password**.
3. **Realtime Database** → Create Database → Start in **locked mode** (replaced by `database.rules.json`).
4. **Project Settings → General → Your Apps → Web App** → Register an app and copy `firebaseConfig`.

---

## 2. Configure the Frontend

Edit [`public/js/firebase-config.js`](public/js/firebase-config.js) and replace all `REPLACE_WITH_*` placeholders with your Web App config:

```js
export const firebaseConfig = {
  apiKey: '...',
  authDomain: 'YOUR_PROJECT.firebaseapp.com',
  databaseURL: 'https://YOUR_PROJECT-default-rtdb.firebaseio.com',
  projectId: 'YOUR_PROJECT',
  messagingSenderId: '...',
  appId: '...',
};
```

---

## 3. Deploy Rules & Hosting (Spark Free Plan)

```bash
cp .firebaserc.example .firebaserc
# Edit .firebaserc and set YOUR_FIREBASE_PROJECT_ID

firebase login
firebase deploy --only database,hosting
```

> Notice only `database` and `hosting` are deployed — **no Storage, no Cloud Functions, no billing card required**.

---

## 4. Import Sample Seed Data (6 Teams & 150 Players)

`seed-data.json` is pre-generated with 6 franchises (using local SVG logos `./assets/teams/*.svg`) and 150 realistic players.

- **Console:** Realtime Database → Data → `⋮` → **Import JSON** → select `seed-data.json` at root (`/`).
- **CLI:**
  ```bash
  firebase database:set / seed-data.json --project YOUR_FIREBASE_PROJECT_ID
  ```

---

## 5. Create Admin & Team Accounts (Spark Flow)

Because Cloud Functions / Admin SDK are unavailable on Spark, create Email/Password users in **Firebase Console → Authentication → Users**:

1. Click **Add User** for your Admin email and copy the generated **UID**.
2. In **Realtime Database → Data**, create:
   ```json
   "iplAuction/users/YOUR_ADMIN_UID": {
     "uid": "YOUR_ADMIN_UID",
     "email": "admin@yourdomain.com",
     "displayName": "Chief Auctioneer",
     "role": "admin",
     "teamId": null
   }
   ```
3. Add each Team user in **Authentication → Users** and copy their UID.
4. Log into `/admin.html` as Admin → **Teams & Accounts** → paste each Team user's **UID**, email, role (`team`), and assigned team (`csk`, `mi`, etc.) and click **Assign Role in Database**.

---

## 6. Local Image Management (No Firebase Storage)

- **Team logos:** Drop `.svg`/`.png`/`.jpg`/`.webp` files into `public/assets/teams/`. Six crests (`csk.svg`, `mi.svg`, `rcb.svg`, `kkr.svg`, `srh.svg`, `gt.svg`) are already included.
- **Player photos:** Drop `.jpg`/`.png`/`.webp` files into `public/assets/players/` (e.g., `virat-kohli.jpg`).
- Store the relative path string (e.g. `./assets/players/virat-kohli.jpg`) in **Admin Console → Players → Add/Edit Player**. The **Auto-Fill** button generates the slug path automatically, and missing files fall back safely to `./assets/default-player.svg`.

---

## 7. Security Architecture & Honest Spark Limitations

On the Spark plan without Cloud Functions:

**What IS strictly enforced on Google's servers (`database.rules.json`):**
- Only authenticated **admins** can start players, pause/resume, finalize `SOLD`/`UNSOLD`, deduct purses, undo sales, edit players/teams/settings, or assign roles.
- Team members can **only** submit bids to `currentAuction` when `status === 'LIVE'`, `biddingEnabled === true`, and `now <= countdownDeadline`.
- A team **cannot** spoof another team's `teamId`, outbid itself, swap the live player, lower the bid, skip the `bidIncrement`, or exceed its real `remainingPurse` (read server-side from `iplAuction/teams/{teamId}/remainingPurse`).
- `bidHistory` and `activityLogs` records are immutable once written (`!data.exists()`).

**Known limitations compared to Blaze (Cloud Functions):**
1. **No dynamic array looping in RTDB rules:** Rules cannot iterate over a team's `players` map to enforce `maxSquadSize` (25) or `maxOverseas` (8) server-side; those two checks are validated in the client transaction before committing and double-checked by the Admin before declaring `SOLD`.
2. **No silent user creation:** Admins must create new Auth users in the Firebase Console and paste their UID in `/admin.html`.
3. **Optional upgrade path:** Reference Cloud Functions code remains in `functions/` if you ever upgrade to Blaze in the future.

---

## 8. Local Testing with Emulators (Free)

```bash
firebase emulators:start
```
Starts only `auth`, `database`, and `hosting` emulators. Append `?emulators=1` on localhost or set `USE_EMULATORS = true` in `public/js/firebase-config.js`.
