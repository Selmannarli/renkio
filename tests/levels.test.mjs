import test from 'node:test';import assert from 'node:assert/strict';
import {makeLevel,createLevelGame,afterLevelMove,levelProgress,recordResult,loadProgress,simulate,rng,refreshIfStuck,CHAPTER_SIZE,isBossLevel} from '../public/levels.mjs';
import {play,validate} from '../public/engine.mjs';
import {LEVEL_TABLE} from '../public/levels-table.mjs';

test('aynı seviye numarası herkes için aynı düzeni üretir',()=>{
 for(const n of [1,7,25,26,180,999]){const a=makeLevel(n),b=makeLevel(n);assert.deepEqual(a,b);assert.equal(a.n,n)}
 assert.notDeepEqual(makeLevel(3).board,makeLevel(4).board);
});

test('her bölümün sonu patron, ilk 200 seviye kalibre edilmiş',()=>{
 assert.equal(makeLevel(CHAPTER_SIZE).type,'boss');assert.ok(isBossLevel(50));assert.ok(!isBossLevel(49));
 for(let n=1;n<=200;n++)assert.ok(LEVEL_TABLE[n],'seviye '+n);
});

test('hazır masa kurallara uygun, engeller boş karelerde ve alan içinde',()=>{
 for(let n=1;n<=60;n++){const L=makeLevel(n);
  for(const pos of [...Object.keys(L.blocked),...Object.keys(L.locks),...L.goalCells.map(g=>g.x+','+g.y)]){assert.ok(!L.board[pos],`${n}: ${pos} dolu`);const [x,y]=pos.split(',').map(Number);assert.ok(x>=L.area.x0&&x<=L.area.x1&&y>=L.area.y0&&y<=L.area.y1)}
  assert.equal(L.hand.length,6);
  const ids=[...Object.values(L.board),...L.hand].map(t=>t.id);assert.equal(new Set(ids).size,ids.length);
 }
});

test('kaya, kilit ve alan dışı hamleleri reddeder',()=>{
 const board={'0,0':{id:'a',c:0,s:0}},hand=[{id:'h',c:0,s:1},{id:'k',c:1,s:0}];
 assert.match(validate(board,hand,[{id:'h',x:1,y:0}],{blocked:{'1,0':true}}).error,/konamaz/);
 assert.match(validate(board,hand,[{id:'h',x:1,y:0}],{locks:{'1,0':{c:2}}}).error,/renginde/);
 assert.ok(!validate(board,hand,[{id:'h',x:1,y:0}],{locks:{'1,0':{c:0}}}).error);
 assert.match(validate(board,hand,[{id:'k',x:0,y:1}],{locks:{'0,1':{s:3}}}).error,/şeklinde/);
 assert.match(validate(board,hand,[{id:'h',x:1,y:0}],{area:{x0:-1,y0:-1,x1:0,y1:0}}).error,/alanının dışında/);
});

test('hamle sayısı biter, sonuç ve yıldız hesaplanır, ilerleme kaydedilir',()=>{
 const L=makeLevel(1),g=createLevelGame(L,'Ben',rng(5));
 for(let i=0;i<L.moves&&!g.level.result;i++){const r=simulateOne(g);assert.ok(r)}
 assert.ok(g.level.result);assert.equal(g.over,true);assert.equal(levelProgress(g).left,0);
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 const p=recordResult(loadProgress(storage),1,{won:true,stars:2,score:20},storage);
 assert.equal(p.unlocked,2);assert.equal(loadProgress(storage).stars[1],2);
 const q=recordResult(p,1,{won:true,stars:1,score:9},storage);assert.equal(q.stars[1],2);assert.equal(q.best[1],20);
 const lost=recordResult(q,2,{won:false,stars:0,score:3},storage);assert.equal(lost.unlocked,2);
});
function simulateOne(g){const {bestMove}=globalThis.__engine;const m=bestMove(g.board,g.players[0].hand,0,{experimental:true,bonusCells:g.bonusCells,blocked:g.blocked,locks:g.locks,area:g.area});refreshIfStuck(g,0);if(!m)return afterLevelMove(g,0,null)||true;const r=play(g,0,m.placements);delete g.celebration;afterLevelMove(g,0,r);return true}
import * as engine from '../public/engine.mjs';globalThis.__engine=engine;

test('bölüm 1 seviyeleri bot tarafından çoğunlukla çözülür',()=>{
 const random=rng(42);
 for(const n of [4,6,7,12,25]){const L=makeLevel(n);const res=Array.from({length:8},()=>simulate(L,random));assert.ok(res.filter(r=>r.won).length>=5,`seviye ${n}`)}
});

test('günün seviyesi tarihe bağlı, seri ardışık günlerde artar',async()=>{
 const {makeLevel,dailyKey,dailyStreak,tuneLevel}=await import('../public/levels.mjs');
 assert.deepEqual(makeLevel('daily:2026-12-14'),makeLevel('daily:2026-12-14'));
 assert.equal(makeLevel('daily:2026-12-13').type,'boss');
 assert.equal(dailyKey(new Date(2026,0,5)),'2026-01-05');
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 let p=loadProgress(storage);
 p=recordResult(p,'daily:2026-12-12',{won:true,stars:2,score:9},storage);
 p=recordResult(p,'daily:2026-12-13',{won:true,stars:1,score:9},storage);
 assert.equal(dailyStreak(p,'2026-12-13'),2);assert.equal(dailyStreak(p,'2026-12-15'),0);assert.equal(p.unlocked,1);
 const t=tuneLevel(731);assert.ok(t&&t.m>=3&&t.s.length===3);
});
