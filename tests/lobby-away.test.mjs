import test from 'node:test';
import assert from 'node:assert/strict';
import {sweepAwayLobby,LOBBY_AWAY_MS} from '../room-lifecycle.mjs';

const lobby=()=>({code:'ABC123',game:null,seats:[{name:'Host',token:'h'},{name:'B',token:'b'},{name:'C',token:'c'}],messages:[],updated:0});

test('a waiting player whose app is closed leaves the table only after the grace period',()=>{
 const room=lobby(),online=new Set(['h','c']),connected=s=>online.has(s.token);
 assert.deepEqual(sweepAwayLobby(room,connected,1000),[]);
 assert.equal(room.seats[1].awayAt,1000);
 assert.deepEqual(sweepAwayLobby(room,connected,1000+LOBBY_AWAY_MS-1),[]);
 const removed=sweepAwayLobby(room,connected,1000+LOBBY_AWAY_MS);
 assert.deepEqual(removed.map(s=>s.token),['b']);
 assert.deepEqual(room.seats.map(s=>s.token),['h','c']);
});

test('a short drop is forgiven when the player reconnects',()=>{
 const room=lobby(),online=new Set(['h','b','c']);
 online.delete('b');sweepAwayLobby(room,s=>online.has(s.token),0);
 online.add('b');sweepAwayLobby(room,s=>online.has(s.token),LOBBY_AWAY_MS/2);
 assert.equal(room.seats[1].awayAt,undefined);
 assert.deepEqual(sweepAwayLobby(room,s=>online.has(s.token),LOBBY_AWAY_MS*2),[]);
 assert.equal(room.seats.length,3);
});

test('a host who closes the app hands the table to the next player; the last one closes it',()=>{
 const room=lobby(),online=new Set(['b','c']);
 sweepAwayLobby(room,s=>online.has(s.token),0);
 sweepAwayLobby(room,s=>online.has(s.token),LOBBY_AWAY_MS);
 assert.deepEqual(room.seats.map(s=>s.token),['b','c']);
 const empty=lobby();empty.seats=[empty.seats[0]];
 sweepAwayLobby(empty,()=>false,0);sweepAwayLobby(empty,()=>false,LOBBY_AWAY_MS);
 assert.ok(empty.closedAt);
});

test('matches in progress, matchmaking tables and bots are never swept',()=>{
 const playing={...lobby(),game:{players:[]}};assert.deepEqual(sweepAwayLobby(playing,()=>false,0),[]);assert.deepEqual(sweepAwayLobby(playing,()=>false,LOBBY_AWAY_MS*3),[]);
 const queued={...lobby(),matchmaking:true};sweepAwayLobby(queued,()=>false,0);assert.deepEqual(sweepAwayLobby(queued,()=>false,LOBBY_AWAY_MS*3),[]);
 const bots=lobby();bots.seats[1].bot=true;sweepAwayLobby(bots,s=>s.token!=='b',0);assert.deepEqual(sweepAwayLobby(bots,s=>s.token!=='b',LOBBY_AWAY_MS),[]);
});
