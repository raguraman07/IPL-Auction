import 'dotenv/config';
import assert from 'node:assert/strict';
import { connectDatabase, closeDatabase, getDb } from '../src/config/database.js';
import { ensureRoomIndexes } from '../src/config/indexes.js';
import { createRoom, joinRoom, getRoomState, selectTeam, setReady } from '../src/services/roomService.js';
import { startAuction, placeBid, finalizeCurrentPlayer, pickNextPlayer, clearRoomTimer } from '../src/services/auctionService.js';

async function main() {
  const db = await connectDatabase();
  if (!db) throw new Error('MongoDB connection failed');
  await ensureRoomIndexes();

  const created = await createRoom({ displayName: 'HostUser', roomName: 'IntTestRoom' });
  const rid = created.roomId;
  assert.equal(rid.length, 6, 'Room ID must be 6 characters');
  console.log('PASS: Create room', rid);

  try {
    // Join 9 more participants (total 10)
    const joins = [];
    for (let i = 2; i <= 10; i++) {
      joins.push(await joinRoom({ roomId: rid, displayName: `Player${i}` }));
    }
    console.log('PASS: 10 participants joined');

    // Reject 11th participant
    await assert.rejects(() => joinRoom({ roomId: rid, displayName: 'Player11' }), /Maximum 10 participants/);
    console.log('PASS: 11th participant rejected');

    // Simultaneous team claim for CSK
    const [t1, t2] = await Promise.allSettled([
      selectTeam({ roomId: rid, participantId: created.participantId, teamId: 'csk' }),
      selectTeam({ roomId: rid, participantId: joins[0].participantId, teamId: 'csk' }),
    ]);
    assert.equal([t1.status, t2.status].filter((s) => s === 'fulfilled').length, 1);
    console.log('PASS: Simultaneous team claim prevented duplicate');

    await selectTeam({ roomId: rid, participantId: created.participantId, teamId: 'csk' });
    await selectTeam({ roomId: rid, participantId: joins[0].participantId, teamId: 'mi' });
    await setReady({ roomId: rid, participantId: created.participantId, ready: true });
    await setReady({ roomId: rid, participantId: joins[0].participantId, ready: true });

    // Non-host cannot start
    await assert.rejects(() => startAuction({ roomId: rid, participantId: joins[0].participantId, isOwner: false }), /Only the room host/);
    console.log('PASS: Non-host start rejected');

    // Remove p3..p10 so all joined participants are ready, then host starts
    await db.collection('participants').deleteMany({ roomId: rid, participantId: { $nin: [created.participantId, joins[0].participantId] } });
    const started = await startAuction({ roomId: rid, participantId: created.participantId, isOwner: true });
    assert.equal(started.currentAuction.status, 'LIVE');
    assert.ok(started.auctionQueue.length >= 200);
    console.log('PASS: Host started auction, queue size:', started.auctionQueue.length);

    // Simultaneous bids
    const [b1, b2] = await Promise.allSettled([
      placeBid({ roomId: rid, participantId: created.participantId }),
      placeBid({ roomId: rid, participantId: joins[0].participantId }),
    ]);
    assert.equal([b1.status, b2.status].filter((s) => s === 'fulfilled').length, 1);
    console.log('PASS: Simultaneous bids atomic');

    // Finalize SOLD + idempotent second call
    const fin1 = await finalizeCurrentPlayer(rid, started.currentAuction.playerId);
    const fin2 = await finalizeCurrentPlayer(rid, started.currentAuction.playerId);
    assert.equal(fin1.outcome, 'SOLD');
    assert.equal(fin2, null);
    console.log('PASS: SOLD finalized once, idempotent second call returned null');

    // Next player + UNSOLD
    const next = await pickNextPlayer(rid);
    assert.equal(next.currentAuction.status, 'LIVE');
    const unsold = await finalizeCurrentPlayer(rid, next.currentAuction.playerId);
    assert.equal(unsold.outcome, 'UNSOLD');
    console.log('PASS: Next player progression + UNSOLD');

    // Verify purse & squad consistency
    const state = await getRoomState(rid);
    const winner = state.teams[fin1.teamId];
    assert.equal(winner.remainingPurse, winner.initialPurse - fin1.soldPrice);
    assert.equal(Object.keys(winner.players).length, 1);
    console.log('PASS: Purse & squad consistency verified');
  } finally {
    clearRoomTimer(rid);
    await db.collection('rooms').deleteOne({ roomId: rid });
    await db.collection('participants').deleteMany({ roomId: rid });
    await db.collection('room_teams').deleteMany({ roomId: rid });
    await db.collection('room_players').deleteMany({ roomId: rid });
    await db.collection('bids').deleteMany({ roomId: rid });
    await db.collection('auction_history').deleteMany({ roomId: rid });
    await closeDatabase();
  }
}

main().catch((err) => {
  console.error('INTEGRATION TEST FAILED:', err);
  process.exit(1);
});
