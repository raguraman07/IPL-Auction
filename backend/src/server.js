import 'dotenv/config';
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { connectDatabase, closeDatabase } from './config/database.js';
import { ensureRoomIndexes } from './config/indexes.js';
import healthRouter from './routes/health.js';
import { createRoomsRouter } from './routes/rooms.js';
import { initSocketServer } from './sockets/index.js';
import { recoverActiveAuctions } from './services/auctionService.js';

const PORT = Number(process.env.PORT || 5000);
const CLIENT_ORIGINS = (
  process.env.CLIENT_ORIGINS ||
  'https://iplatti.vercel.app,http://localhost:5500,http://127.0.0.1:5500'
)
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const app = express();
app.use(helmet());
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || CLIENT_ORIGINS.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS policy'));
    },
  })
);
app.use(express.json());
app.use('/api', healthRouter);

const httpServer = http.createServer(app);
const io = initSocketServer(httpServer, CLIENT_ORIGINS);
app.use('/api', createRoomsRouter(io));

await connectDatabase();
await ensureRoomIndexes();
await recoverActiveAuctions(io);

httpServer.listen(PORT, '0.0.0.0', () => {
  console.info(`[Server] Listening on 0.0.0.0:${PORT}`);
});

async function shutdown(signal) {
  console.info(`[Server] ${signal} received, shutting down gracefully...`);
  httpServer.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
