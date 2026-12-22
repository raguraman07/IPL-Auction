import { Router } from 'express';
import { createRoom, joinRoom, getRoomState, selectTeam, setReady } from '../services/roomService.js';
import { extractBearerToken, verifyGuestToken } from '../utils/session.js';

export function createRoomsRouter(io) {
  const router = Router();

  function requireRoomAuth(req, res, next) {
    const token = extractBearerToken(req);
    const session = verifyGuestToken(token);
    const cleanId = String(req.params.roomId || '').trim().toUpperCase();
    if (!session || session.roomId !== cleanId) {
      return res.status(401).json({ error: 'Unauthorized: invalid or missing guest session token.' });
    }
    req.guestSession = session;
    next();
  }

  router.post('/rooms', async (req, res) => {
    try {
      const result = await createRoom(req.body || {});
      return res.status(201).json(result);
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message });
    }
  });

  router.post('/rooms/:roomId/join', async (req, res) => {
    try {
      const result = await joinRoom({
        roomId: req.params.roomId,
        displayName: req.body?.displayName,
      });
      io?.to(result.roomId).emit('room:participantsUpdated', result.room.participants);
      return res.status(200).json(result);
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message });
    }
  });

  router.get('/rooms/:roomId', async (req, res) => {
    try {
      const room = await getRoomState(req.params.roomId);
      if (!room) return res.status(404).json({ error: 'Room not found or has expired.' });
      return res.status(200).json({ room });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message });
    }
  });

  router.post('/rooms/:roomId/select-team', requireRoomAuth, async (req, res) => {
    try {
      const room = await selectTeam({
        roomId: req.params.roomId,
        participantId: req.guestSession.participantId,
        teamId: req.body?.teamId,
      });
      const cleanId = String(req.params.roomId).trim().toUpperCase();
      io?.to(cleanId).emit('room:teamsUpdated', room.teams);
      io?.to(cleanId).emit('room:participantsUpdated', room.participants);
      return res.status(200).json({ room });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message });
    }
  });

  router.post('/rooms/:roomId/ready', requireRoomAuth, async (req, res) => {
    try {
      const room = await setReady({
        roomId: req.params.roomId,
        participantId: req.guestSession.participantId,
        ready: req.body?.ready,
      });
      const cleanId = String(req.params.roomId).trim().toUpperCase();
      io?.to(cleanId).emit('room:participantsUpdated', room.participants);
      return res.status(200).json({ room });
    } catch (err) {
      return res.status(err.statusCode || 500).json({ error: err.message });
    }
  });

  return router;
}
