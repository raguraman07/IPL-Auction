import { Router } from 'express';
import { isDatabaseHealthy } from '../config/database.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const dbName = process.env.DB_NAME || 'ipl_auction';
  const dbOk = await isDatabaseHealthy();
  if (!dbOk) {
    return res.status(503).json({
      status: 'error',
      server: 'ok',
      database: 'disconnected',
      dbName,
      socketio: 'ready',
    });
  }
  return res.status(200).json({
    status: 'ok',
    server: 'ok',
    database: 'connected',
    dbName,
    socketio: 'ready',
  });
});

export default router;
