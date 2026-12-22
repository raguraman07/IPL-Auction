import { Server } from 'socket.io';
import { verifyGuestToken } from '../utils/session.js';
import { getRoomState } from '../services/roomService.js';
import { startAuction, placeBid, scheduleRoomTick } from '../services/auctionService.js';

export function initSocketServer(httpServer, allowedOrigins) {
  const io = new Server(httpServer, {
    transports: ['websocket', 'polling'],
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by Socket.IO CORS policy'));
      },
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    console.info(`[Socket.IO] Client connected: ${socket.id}`);

    socket.on('room:join', async ({ roomId, token } = {}, ack) => {
      try {
        const cleanId = String(roomId || '').trim().toUpperCase();
        const session = verifyGuestToken(token);
        if (!session || session.roomId !== cleanId) {
          ack?.({ ok: false, error: 'Unauthorized room access.' });
          return;
        }
        const room = await getRoomState(cleanId);
        if (!room || !room.participants?.[session.participantId]) {
          ack?.({ ok: false, error: 'Room or participant not found.' });
          return;
        }
        socket.join(cleanId);
        socket.emit('room:state', room);
        ack?.({ ok: true, room });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('auction:start', async ({ roomId, token } = {}, ack) => {
      try {
        const cleanId = String(roomId || '').trim().toUpperCase();
        const session = verifyGuestToken(token);
        if (!session || session.roomId !== cleanId) {
          ack?.({ ok: false, error: 'Unauthorized.' });
          return;
        }
        const state = await startAuction(
          { roomId: cleanId, participantId: session.participantId, isOwner: session.isOwner },
          io
        );
        io.to(cleanId).emit('auction:state', state);
        io.to(cleanId).emit('auction:playerLive', {
          currentAuction: state.currentAuction,
          auctionQueue: state.auctionQueue,
        });
        ack?.({ ok: true, state });
      } catch (err) {
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('auction:placeBid', async ({ roomId, token } = {}, ack) => {
      try {
        const cleanId = String(roomId || '').trim().toUpperCase();
        const session = verifyGuestToken(token);
        if (!session || session.roomId !== cleanId) {
          socket.emit('auction:bidRejected', { error: 'Unauthorized.' });
          ack?.({ ok: false, error: 'Unauthorized.' });
          return;
        }
        const updatedAuction = await placeBid({ roomId: cleanId, participantId: session.participantId });
        scheduleRoomTick(cleanId, updatedAuction.countdownDeadline, io);
        io.to(cleanId).emit('auction:bidAccepted', updatedAuction);
        ack?.({ ok: true, currentAuction: updatedAuction });
      } catch (err) {
        socket.emit('auction:bidRejected', { error: err.message });
        ack?.({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', (reason) => {
      console.info(`[Socket.IO] Client disconnected: ${socket.id} (${reason})`);
    });
  });

  return io;
}
