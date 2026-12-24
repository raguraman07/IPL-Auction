# IPL Auction Arena

A real-time multiplayer IPL cricket auction web application where friends create private rooms, select IPL franchises, and compete in an automated live auction.

## Tech Stack

### Frontend (`frontend/`)
- **HTML5** & **CSS3** (responsive mobile-first layout, two-colour `#000000` & `#F2F2F2` design system)
- **JavaScript (ES Modules)**
- **Socket.IO Client** (`4.8.1`) for real-time room, bidding, and countdown synchronization
- **Hosted on:** Vercel

### Backend (`backend/`)
- **Node.js** & **Express** (`^4.21.2`)
- **Socket.IO** (`^4.8.1`) for authoritative real-time auction events & 12-second server timer
- **MongoDB Atlas** (`mongodb` official Node.js driver `^6.12.0`)
- **Security & Config:** `helmet`, `cors` (origin allowlist), `dotenv`, HMAC-SHA256 signed guest session tokens
- **Hosted on:** Render

## Key Features
- **Anonymous Guest Rooms:** Create or join private rooms with a 6-character Room ID (2–10 participants, no login required).
- **Self-Service Team Selection:** All 10 IPL franchises available; atomic team claiming prevents duplicate ownership.
- **210 Verified IPL Players (2015–2026):** Categorized into Batters, Wicketkeepers, Batting All-rounders, Bowling All-rounders, Fast Bowlers, Spin Bowlers, and Emerging IPL Players.
- **Automated Live Auction:** 12-second synchronized countdown timer, atomic bid validation, ₹100 Cr starting purse, ₹25 L bid increment, max 11 players per squad, max 4 overseas players, and an Upcoming 10 Players queue.
- **Automatic Room Cleanup:** Completed rooms expire 30 minutes after auction completion via MongoDB TTL index.

## Project Structure

```text
IPL Auction/
├── frontend/          # Static HTML, CSS, ES Modules, local JSON datasets & SVG assets
│   ├── index.html
│   ├── lobby.html
│   ├── arena.html
│   ├── results.html
│   ├── css/
│   ├── js/
│   └── data/          # players.json (210 players) & teams.json (10 IPL teams)
└── backend/           # Node.js + Express + Socket.IO + MongoDB Atlas server
    ├── src/
    │   ├── config/    # database.js, indexes.js
    │   ├── routes/    # health.js, rooms.js
    │   ├── services/  # roomService.js, auctionService.js
    │   ├── sockets/   # index.js
    │   ├── utils/     # session.js
    │   └── server.js
    └── scripts/       # test-atlas-connection.js, run-integration-tests.js
```

## Local Development

### 1. Backend (`http://localhost:5000`)
```bash
cd backend
cp .env.example .env   # Fill in MONGODB_URI, DB_NAME=ipl_auction, SESSION_SECRET, CLIENT_ORIGINS
npm install
npm start
```

### 2. Frontend (`http://localhost:5500`)
```bash
npx --yes serve frontend -l 5500
```
Open `http://localhost:5500/index.html` in two browser windows to test multiplayer locally.

## Production Deployment
- **Backend (Render):** Root directory `backend`, build `npm install`, start `npm start`. Set `MONGODB_URI`, `DB_NAME`, `SESSION_SECRET`, `NODE_ENV=production`, and `CLIENT_ORIGINS`.
- **Frontend (Vercel):** Output directory `frontend`. Set `PRODUCTION_BACKEND_URL` in `frontend/js/config.js` to your Render backend URL.
- **Database (MongoDB Atlas):** Ensure your Render outbound IPs (or `0.0.0.0/0`) are allowed in **Atlas → Network Access → IP Access List**.
