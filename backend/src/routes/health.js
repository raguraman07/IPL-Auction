import { Router } from 'express';
import { isDatabaseHealthy } from '../config/database.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const dbOk = await isDatabaseHealthy();
  if (!dbOk) {
    return res.status(503).json({
      status: 'error',
      server: 'ok',
      database: 'disconnected',
    });
  }
  return res.status(200).json({
    status: 'ok',
    server: 'ok',
    database: 'connected',
  });
});

export default router;
