// Renkio offline seviye modu: tohumlu üretici, hedefler, yıldızlar.
// Aynı seviye numarası herkes için aynı masa düzenini üretir; çekilişler her denemede rastgeledir.
import {validate,play,exchange,bestMove} from './engine.mjs';
import {LEVEL_TABLE} from './levels-table.mjs';

export const CHAPTER_SIZE=25;
export const BOSSES=['Pof','Robot','Kedi','Tepegöz','Ejder','Denizanası'];
// Patronlar oyundaki karakterlerdir: yüz numarası AVATAR_NAMES sırasıyla aynı.
export const bossAvatar=name=>{const face=Math.max(0,BOSSES.indexOf(name));return {face,color:[3,5,1,0,4,6][face]??face}};
export const LEFTOVER_MOVE_BONUS=5;
const key=(x,y)=>`${x},${y}`;
const NEAR=[[1,0],[-1,0],[0,1],[0,-1]];
const legalRun=a=>a.length<=6&&new Set(a.map(t=>`${t.c}:${t.s}`)).size===a.length&&(a.every(t=>t.c===a[0].c)||a.every(t=>t.s===a[0].s));
function runAt(board,x,y,dx,dy){while(board[key(x-dx,y-dy)]){x-=dx;y-=dy}const a=[];while(board[key(x,y)]){a.push(board[key(x,y)]);x+=dx;y+=dy}return a}
const boardLegal=(board,cells)=>cells.every(([x,y])=>legalRun(runAt(board,x,y,1,0))&&legalRun(runAt(board,x,y,0,1)));

export function rng(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
export function hashSeed(...parts){let h=2166136261>>>0;for(const ch of parts.join('|')){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return h}
const orderedTiles=()=>{const a=[];for(let c=0;c<6;c++)for(let s=0;s<6;s++)for(let n=0;n<3;n++)a.push({id:`${c}${s}${n}`,c,s});return a};
const pick=(r,a)=>a[Math.floor(r()*a.length)];
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}

export const chapterOf=n=>Math.floor((n-1)/CHAPTER_SIZE)+1;
export const isBossLevel=n=>n%CHAPTER_SIZE===0;
export const bossOf=n=>BOSSES[(chapterOf(n)-1)%BOSSES.length];

// Bölüm 1 eğitim akışı: her seviyenin türü ve engelleri elle seçildi; yerleşim tohumdan gelir.
const CH1=[
 {type:'score',half:3,preset:3,moves:3},
 {type:'score',half:3,preset:4,moves:3},
 {type:'score',half:3,preset:4,moves:3,bonus:['2x','2x']},
 {type:'cover',half:3,preset:4,moves:3,goals:1},
 {type:'score',half:3,preset:5,moves:4,bonus:['2x','+5','+5']},
 {type:'altili',half:3,preset:5,moves:3,altili:1,line:5,gift:true},
 {type:'cover',half:3,preset:5,moves:4,goals:2},
 {type:'score',half:3,preset:5,moves:4,rocks:3},
 {type:'altili',half:3,preset:6,moves:4,altili:1,line:5},
 {type:'cover',half:3,preset:5,moves:4,goals:2,rocks:2,bonus:['+5']},
 {type:'score',half:3,preset:6,moves:4,locks:2,bonus:['2x']},
 {type:'cover',half:3,preset:6,moves:5,goals:3},
 {type:'altili',half:3,preset:6,moves:4,altili:1,line:4,gift:true},
 {type:'score',half:4,preset:6,moves:5,rocks:3,bonus:['3x']},
 {type:'cover',half:3,preset:6,moves:5,goals:3,locks:1},
 {type:'score',half:3,preset:7,moves:5,locks:2,rocks:2,bonus:['2x','+8']},
 {type:'altili',half:4,preset:7,moves:5,altili:1,line:4},
 {type:'cover',half:4,preset:7,moves:5,goals:3,rocks:3,bonus:['+5']},
 {type:'score',half:4,preset:7,moves:5,locks:3,bonus:['2x','3x']},
 {type:'altili',half:4,preset:7,moves:5,altili:2,line:5},
 {type:'cover',half:4,preset:7,moves:5,goals:4,locks:2},
 {type:'score',half:3,preset:7,moves:5,rocks:4,locks:2,bonus:['3x']},
 {type:'altili',half:4,preset:8,moves:5,altili:1,line:4,rocks:2},
 {type:'cover',half:4,preset:8,moves:6,goals:4,rocks:3,locks:2,bonus:['2x']},
 {type:'boss',half:4,preset:6,moves:5,bonus:['2x','+5','+5']}
];

// Bölüm 1 sonrası: tohuma bağlı, bölüm ilerledikçe zorlaşan tarif.
function recipe(n){
 const forced=LEVEL_TABLE[n]?.t;
 return forced?forcedRecipe(n,forced):recipeBase(n);
}
function forcedRecipe(n,type){const o=recipeBase(n);if(o.type!==type){o.type=type;delete o.goals;delete o.altili}return o}
function recipeBase(n){
 if(n<=CHAPTER_SIZE)return {...CH1[n-1]};
 const r=rng(hashSeed('recipe',n)),ch=chapterOf(n),i=(n-1)%CHAPTER_SIZE+1,d=Math.min(1,(ch-1)/12+i/CHAPTER_SIZE/12);
 const half=r()<.55?4:3,preset=6+Math.floor(r()*3)+Math.min(4,ch>>1);
 const obstacles=()=>({rocks:Math.floor(r()*(2+5*d)),locks:Math.floor(r()*(1+4*d)),bonus:Array.from({length:Math.floor(r()*3)},()=>pick(r,['2x','2x','3x','+2','+5','+5','+8']))});
 if(isBossLevel(n))return {type:'boss',half:4,preset:6+Math.min(4,ch),moves:5+Math.min(3,ch>>2),bonus:['2x','+5'],...obstacles(),bossStrength:Math.min(1,.55+.07*ch)};
 const roll=r(),type=roll<.38?'score':roll<.68?'cover':'altili';
 const o={type,half,preset,moves:4+Math.floor(r()*3)+Math.floor(d*2),...obstacles()};
 if(type==='cover'){o.goals=2+Math.floor(r()*(2+3*d));o.far=r()<.3+d*.4}
 if(type==='altili'){o.altili=r()<.25+d*.35?2:1;o.line=r()<.5-d*.3?5:4}
 return o;
}

function areaOf(half){return {x0:-half,y0:-half,x1:half,y1:half}}
const inside=(a,x,y)=>x>=a.x0&&x<=a.x1&&y>=a.y0&&y<=a.y1;
function frontier(board,area,taken){const out=new Map();for(const pos of Object.keys(board)){const [x,y]=pos.split(',').map(Number);for(const [dx,dy]of NEAR){const k=key(x+dx,y+dy);if(!board[k]&&!taken[k]&&inside(area,x+dx,y+dy))out.set(k,[x+dx,y+dy])}}return [...out.values()]}

// Seviye düzeni: masadaki hazır taşlar, kayalar, kilitler, bonus ve hedef kareleri, sabit başlangıç eli.
export function buildLayout(n,variant=0,spec=recipe(n),seed=n){
 const r=rng(hashSeed('layout',seed,variant)),area=areaOf(spec.half),pool=shuffle(orderedTiles(),r),board={},taken={};
 const takeTile=(c,s)=>{const i=pool.findIndex(t=>t.c===c&&t.s===s);return i<0?null:pool.splice(i,1)[0]};
 const lines=[];
 if(spec.type==='altili'){
  for(let l=0;l<spec.altili;l++){
   const byColor=r()<.5,base=Math.floor(r()*6),others=shuffle([0,1,2,3,4,5],r).slice(0,spec.line),len=spec.line;
   const horizontal=l===0?r()<.5:!lines[0].horizontal;
   for(let tries=0;tries<80;tries++){
    const off=l===0?Math.floor(r()*3)-1:pick(r,[-3,-2,2,3]),start=Math.floor(r()*(area.x1-area.x0+2-len))+area.x0;
    const at=i=>horizontal?[start+i,off]:[off,start+i];
    const cells=Array.from({length:len},(_,i)=>at(i));
    if(!cells.every(([x,y])=>inside(area,x,y)&&!board[key(x,y)]))continue;
    const windows=[];for(let w=-(6-len);w<=0;w++){const win=Array.from({length:6},(_,i)=>at(w+i));if(win.every(([x,y])=>inside(area,x,y)&&(cells.some(c=>c[0]===x&&c[1]===y)||!board[key(x,y)])))windows.push(win)}
    if(!windows.length)continue;
    const tiles=others.map(v=>byColor?takeTile(base,v):takeTile(v,base));if(tiles.some(t=>!t)){tiles.forEach(t=>t&&pool.unshift(t));continue}
    const trial={...board};cells.forEach(([x,y],i)=>trial[key(x,y)]=tiles[i]);
    if(!boardLegal(trial,cells)||runAt(trial,cells[0][0],cells[0][1],horizontal?1:0,horizontal?0:1).length!==len){tiles.forEach(t=>pool.unshift(t));continue}
    Object.assign(board,trial);
    const missing=[0,1,2,3,4,5].filter(v=>!others.includes(v)).map(v=>byColor?{c:base,s:v}:{c:v,s:base});
    lines.push({cells,horizontal,missing,span:windows.flat()});break;
   }
  }
 }else{const t=pool.pop();board[key(0,0)]=t}
 // Hazır taşları tek tek, kurallara uygun şekilde büyüt.
 for(let guard=0;Object.keys(board).length<spec.preset&&guard<400;guard++){
  const cells=frontier(board,area,taken);if(!cells.length)break;const [x,y]=pick(r,cells);
  if(lines.some(l=>l.span.some(([sx,sy])=>sx===x&&sy===y)))continue;
  const ti=Math.floor(r()*Math.min(18,pool.length)),t=pool[ti];
  const res=validate(board,[t],[{id:t.id,x,y}],{area});if(res.error)continue;
  board[key(x,y)]=t;pool.splice(ti,1);
 }
 const empty=[];for(let y=area.y0;y<=area.y1;y++)for(let x=area.x0;x<=area.x1;x++)if(!board[key(x,y)])empty.push([x,y]);
 const near=([x,y],d)=>Object.keys(board).some(p=>{const [bx,by]=p.split(',').map(Number);return Math.abs(bx-x)+Math.abs(by-y)<=d});
 const reserved=new Set(lines.flatMap(l=>l.span.map(([x,y])=>key(x,y))));
 const free=()=>shuffle(empty.filter(([x,y])=>!taken[key(x,y)]&&!reserved.has(key(x,y))),r);
 const legalTypes=(x,y)=>{const out=[];for(let c=0;c<6;c++)for(let s=0;s<6;s++){const t={id:'probe',c,s};if(!validate(board,[t],[{id:'probe',x,y}],{area}).error)out.push({c,s})}return out};
 const goalCells=[];
 if(spec.type==='cover'){for(const [x,y]of free().filter(c=>near(c,spec.far?2:1)&&!near(c,0)&&(!near(c,1)||legalTypes(c[0],c[1]).length>=4))){if(goalCells.length>=spec.goals)break;if(goalCells.some(g=>Math.max(Math.abs(g.x-x),Math.abs(g.y-y))<2))continue;taken[key(x,y)]='goal';goalCells.push({x,y})}}
 const blocked={};for(const [x,y]of free().filter(c=>near(c,2)).slice(0,spec.rocks||0)){blocked[key(x,y)]=true;taken[key(x,y)]='rock'}
 const locks={};for(const [x,y]of free().filter(c=>near(c,1)&&legalTypes(c[0],c[1]).length).slice(0,spec.locks||0)){const t=pick(r,legalTypes(x,y));locks[key(x,y)]=r()<.5?{c:t.c}:{s:t.s};taken[key(x,y)]='lock'}
 const bonusCells={};const bonusFree=free().filter(c=>near(c,2));(spec.bonus||[]).forEach((type,i)=>{const c=bonusFree[i];if(c){bonusCells[key(c[0],c[1])]={type};taken[key(c[0],c[1])]='bonus'}});
 // Sabit başlangıç eli; "hediye" seviyelerde eksik altılı taşı elde gelir.
 const hand=[];
 for(const l of lines)for(const m of l.missing.slice(0,spec.gift?6:6-l.cells.length)){const t=takeTile(m.c,m.s);if(t&&hand.length<5)hand.push(t)}
 shuffle(hand,r);
 while(hand.length<6&&pool.length)hand.push(pool.pop());
 return {n,variant,chapter:spec.daily?0:chapterOf(n),index:spec.daily?0:(n-1)%CHAPTER_SIZE+1,daily:spec.daily||null,type:spec.type,goal:{score:0,altili:spec.type==='altili'?Math.max(1,lines.length):0,cover:goalCells.length},moves:spec.moves,area,board,blocked,locks,bonusCells,goalCells,keepTypes:Object.fromEntries(lines.flatMap(l=>l.missing.map(m=>[m.c+','+m.s,15]))),hand,boss:spec.type==='boss'?(spec.boss||bossOf(n)):null,bossStrength:spec.bossStrength??.5};
}

// Kalibrasyon tablosu: varyant, hamle sayısı, yıldız eşikleri (scripts/level-calibrate.mjs üretir).
const TUNE_KEY='renkio-level-tuning';
// Zorluk taraması (Aralık 2026): hedef-bilen botun %60'tan az kazandığı patron dışı seviyeler yeniden ayarlandı (tuneLevel, 24 oyun, hedef %80).
export const LEVEL_RETUNE={"43":{"v":0,"m":4,"s":[16,19,21],"t":"score"},"123":{"v":5,"m":6,"s":[0,33,36]},"128":{"v":3,"m":8,"s":[0,32,35]},"129":{"v":0,"m":5,"s":[18,20,23],"t":"score"},"156":{"v":0,"m":6,"s":[27,31,34],"t":"score"},"163":{"v":3,"m":8,"s":[0,33,40]},"168":{"v":0,"m":9,"s":[0,38,41]},"186":{"v":0,"m":6,"s":[42,45,48],"t":"score"},"202":{"v":0,"m":7,"s":[33,42,46],"t":"score"},"356":{"v":0,"m":8,"s":[36,42,44],"t":"score"},"371":{"v":0,"m":8,"s":[39,42,47],"t":"score"},"27":{"v":2,"m":6,"s":[0,25,34]},"53":{"v":3,"m":9,"s":[0,33,37]},"161":{"v":0,"m":5,"s":[33,35,39],"t":"score"},"365":{"v":7,"m":10,"s":[0,45,48]}};
export function tunedFor(id){if(typeof id==='number'&&LEVEL_RETUNE[id])return LEVEL_RETUNE[id];if(typeof id==='number'&&LEVEL_TABLE[id])return LEVEL_TABLE[id];try{return JSON.parse(globalThis.localStorage?.getItem(TUNE_KEY)||'{}')[id]||null}catch{return null}}
export function saveTuning(id,t){try{const all=JSON.parse(localStorage.getItem(TUNE_KEY)||'{}');all[id]=t;const keys=Object.keys(all);for(const k of keys.slice(0,Math.max(0,keys.length-400)))delete all[k];localStorage.setItem(TUNE_KEY,JSON.stringify(all))}catch{}}
export const needsTuning=id=>!tunedFor(id);
export function makeLevel(n){
 if(typeof n==='string')return makeDaily(n.replace(/^daily:/,''));
 n=Math.max(1,Math.floor(n));const tuned=tunedFor(n);
 const level=tuned?.t&&(!LEVEL_TABLE[n]||LEVEL_RETUNE[n])?buildLayout(n,tuned.v||0,forcedRecipe(n,tuned.t)):buildLayout(n,tuned?.v||0);
 if(tuned){level.moves=tuned.m;level.stars=tuned.s}else{level.moves+=2;level.stars=estimateStars(level)}
 if(level.type==='score')level.goal.score=level.stars[0];
 return level;
}
function estimateStars(level){const base=Math.round(level.moves*(7+Math.min(6,level.chapter)*.6));return level.type==='score'?[base,Math.round(base*1.25),Math.round(base*1.5)]:[0,Math.round(base*1.05),Math.round(base*1.3)]}

const clone=o=>JSON.parse(JSON.stringify(o));
// Oyun nesnesi motorla uyumlu: experimental bonus puanı, alan/kaya/kilit validate'e g üzerinden gider.
export function createLevelGame(level,name='Sen',random=Math.random){
 const used=new Set([...Object.values(level.board),...level.hand].map(t=>t.id));
 const rest=orderedTiles().filter(t=>!used.has(t.id));for(let i=rest.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
 const players=[{name,hand:clone(level.hand),score:0}];
 if(level.boss)players.push({name:level.boss,hand:rest.splice(-6),score:0,bot:true});
 return {board:clone(level.board),bag:rest,players,turn:0,started:true,over:false,experimental:true,rulesVersion:'bonus-v1',bonusCells:clone(level.bonusCells),blocked:clone(level.blocked),locks:clone(level.locks),area:{...level.area},opening:0,history:[],timeoutCounts:players.map(()=>0),passes:0,revision:1,lastMoves:{},turnStartedAt:Date.now(),turnSeconds:0,turnDeadline:null,
  level:{n:level.n,type:level.type,keepTypes:{...(level.keepTypes||{})},goal:{...level.goal},goalCells:clone(level.goalCells),moves:level.moves,stars:[...level.stars],boss:level.boss,bossStrength:level.bossStrength,used:players.map(()=>0),altili:0,result:null}};
}

export const goalCovered=g=>g.level.goalCells.filter(({x,y})=>g.board[key(x,y)]).length;
export function levelProgress(g){
 const L=g.level,me=g.players[0];
 const left=L.moves-L.used[0];
 const done=L.type==='score'?me.score>=L.goal.score:L.type==='altili'?L.altili>=L.goal.altili:L.type==='cover'?goalCovered(g)>=L.goal.cover:false;
 return {left,done,score:me.score,altili:L.altili,covered:L.type==='cover'?goalCovered(g):0};
}
export function starsFor(L,score,won){if(!won)return 0;return 1+(score>=L.stars[1])+(score>=L.stars[2])}

// Seviyede oynanacak hamle yoksa el ücretsiz yenilenir (hamle harcamaz).
export function hasLevelMove(g,actor=0){return !!bestMove(g.board,g.players[actor].hand,0,levelOptions(g))}
export function refreshIfStuck(g,actor=0,random=Math.random){
 if(g.over||g.level?.result||g.turn!==actor||!g.bag.length||hasLevelMove(g,actor))return false;
 for(let tries=0;tries<4;tries++){
  const p=g.players[actor],old=p.hand.filter(t=>!t.joker);p.hand=p.hand.filter(t=>t.joker);g.bag.push(...old);
  for(let i=g.bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[g.bag[i],g.bag[j]]=[g.bag[j],g.bag[i]]}
  while(p.hand.filter(t=>!t.joker).length<6&&g.bag.length)p.hand.push(g.bag.pop());
  if(hasLevelMove(g,actor))break;
 }
 g.history.unshift({actor,name:g.players[actor].name,score:0,text:'Hamle yoktu · el yenilendi'});g.revision++;return true;
}
// Her hamleden (oyna/değiştir) sonra çağrılır. Bittiyse g.level.result doldurulur.
export function afterLevelMove(g,actor,record){
 const L=g.level;if(L.result)return L.result;
 L.used[actor]++;if(actor===0&&record?.renkios)L.altili+=record.renkios;
 const p=levelProgress(g);let finished=false,won=false,bonus=0;
 if(L.type==='boss'){const allUsed=L.used.every(u=>u>=L.moves);if(allUsed||g.over){finished=true;won=g.players[0].score>g.players[1].score}}
 else if(L.type!=='score'&&p.done){finished=true;won=true;bonus=Math.max(0,p.left)*LEFTOVER_MOVE_BONUS;if(bonus){g.players[0].score+=bonus;g.history.unshift({actor:0,name:g.players[0].name,score:bonus,text:`Kalan ${p.left} hamle bonusu`})}}
 else if(p.left<=0||g.over){finished=true;won=p.done}
 if(finished){g.over=true;g.turn=0;const score=g.players[0].score;L.result={won,score,stars:starsFor(L,score,won),boss:L.type==='boss'?g.players[1].score:null,bonus,left:Math.max(0,p.left)}}
 return L.result;
}

export const levelOptions=g=>({experimental:true,bonusCells:g.bonusCells,blocked:g.blocked,locks:g.locks,area:g.area});
// Hedefe yönelik bot: hedef karelere ve altılı açıklıklarına sahte bonus koyarak hamle seçer.
export const POLICIES=[{near:6,cost:0},{near:0,cost:4},{near:3,cost:2}];
export function goalOptions(g,policy=POLICIES[0]){
 const o=levelOptions(g),L=g.level;
 if(L.type==='cover'){const goalCells={};for(const {x,y}of L.goalCells)if(!g.board[key(x,y)]){goalCells[key(x,y)]=30;if(policy.near)for(const [dx,dy]of NEAR){const k=key(x+dx,y+dy);if(!goalCells[k])goalCells[k]=policy.near}}return {...o,goalCells,tileCost:policy.cost}}
 if(L.type==='altili')return {...o,renkioWeight:40,keepTypes:L.keepTypes};
 return o;
}
const cellOpen=(g,board,x,y)=>{for(let c=0;c<6;c++)for(let s=0;s<6;s++){const t={id:'probe',c,s};if(!validate(board,[t],[{id:'probe',x,y}],{...levelOptions(g)}).error)return true}return false};
// Hedef karesini kapatmaya çalışan, hedefleri ölü bırakan hamlelerden kaçınan seçim.
export function policyMove(g,actor=0,policy=POLICIES[0]){
 const p=g.players[actor],L=g.level;let o=goalOptions(g,policy);
 for(let attempt=0;attempt<4;attempt++){
  const m=bestMove(g.board,p.hand,0,o);if(!m||L.type!=='cover')return m;
  const board={...g.board};for(const a of m.placements)board[key(a.x,a.y)]=p.hand.find(t=>t.id===a.id);
  const dead=L.goalCells.filter(({x,y})=>!board[key(x,y)]&&!cellOpen(g,board,x,y));
  if(!dead.length)return m;
  const goalCells={...o.goalCells};for(const a of m.placements)if(!L.goalCells.some(q=>q.x===a.x&&q.y===a.y))goalCells[key(a.x,a.y)]=-200;o={...o,goalCells};
 }
 return bestMove(g.board,p.hand,0,goalOptions(g,policy));
}
// Patron: güce göre bazen elin bir kısmıyla oynar (insan gibi hata yapar).
export function bossMove(g,random=Math.random){
 const L=g.level,p=g.players[1];let hand=p.hand;
 if(random()>L.bossStrength){hand=[...hand].sort(()=>random()-.5).slice(0,3)}
 return bestMove(g.board,hand,0,levelOptions(g))||bestMove(g.board,p.hand,0,levelOptions(g));
}

// Simülasyon: açgözlü oyuncu ile seviyeyi baştan sona oynar (doğrulama ve kalibrasyon için).
// Aynı çekiliş birkaç farklı oyun tarzıyla oynanır; en iyisi "planlı oyuncu" sonucunu verir.
function playout(level,seed,policy){
 const random=rng(seed),g=createLevelGame(level,'Sim',random);
 for(let guard=0;guard<40&&!g.level.result;guard++){
  const actor=g.turn,p=g.players[actor];
  if(actor===0)refreshIfStuck(g,0,random);
  const move=actor===0?policyMove(g,0,policy):bossMove(g,random);
  try{
   if(move){const r=play(g,actor,move.placements);delete g.celebration;afterLevelMove(g,actor,r)}
   else if(g.bag.length){exchange(g,actor,p.hand.filter(t=>!t.joker).slice(0,Math.min(p.hand.length,g.bag.length)).map(t=>t.id));afterLevelMove(g,actor,null)}
   else{g.over=true;afterLevelMove(g,actor,null)}
  }catch(e){g.over=true;afterLevelMove(g,actor,null)}
 }
 return {won:!!g.level.result?.won,score:g.players[0].score,used:g.level.used[0],boss:g.players[1]?.score??null};
}
export function simulate(level,random=Math.random){
 const seed=Math.floor(random()*4294967296),policies=level.type==='cover'?POLICIES:[POLICIES[0]];
 let best=null;for(const policy of policies){const r=playout(level,seed,policy);if(!best||r.won>best.won||r.won===best.won&&r.score>best.score)best=r}
 return best;
}

// Yerel ilerleme (çevrimdışı). Çevrimiçiyken hesapla eşitlenebilecek sade bir nesne.
export const PROGRESS_KEY='renkio-levels';
export function loadProgress(storage=globalThis.localStorage){try{const p=JSON.parse(storage?.getItem(PROGRESS_KEY)||'null');if(p&&typeof p==='object'&&p.stars)return {unlocked:Math.max(1,p.unlocked|0),stars:p.stars,best:p.best||{},daily:p.daily||{last:null,streak:0,stars:{}},updatedAt:p.updatedAt||0}}catch{}return {unlocked:1,stars:{},best:{},daily:{last:null,streak:0,stars:{}},updatedAt:0}}
// Hesaptaki ilerlemeyi yerel ilerlemeyle birleştirir (her seviyede en iyisi; ilerleme geri gitmez).
export function mergeRemoteProgress(remote,storage=globalThis.localStorage){
 const local=loadProgress(storage);if(!remote||typeof remote!=='object')return local;
 const out={...local,unlocked:Math.max(local.unlocked,remote.unlocked|0||1),stars:{...local.stars},best:{...local.best},daily:{...local.daily,stars:{...(local.daily?.stars||{})}}};
 for(const [k,v]of Object.entries(remote.stars||{}))out.stars[k]=Math.max(out.stars[k]||0,v|0);
 for(const [k,v]of Object.entries(remote.best||{}))out.best[k]=Math.max(out.best[k]||0,v|0);
 const rd=remote.daily||{};for(const [k,v]of Object.entries(rd.stars||{}))out.daily.stars[k]=Math.max(out.daily.stars[k]||0,v|0);
 if(rd.last&&(!out.daily.last||rd.last>out.daily.last)){out.daily.last=rd.last;out.daily.streak=rd.streak|0}else if(rd.last&&rd.last===out.daily.last)out.daily.streak=Math.max(out.daily.streak|0,rd.streak|0);
 const changed=JSON.stringify([out.unlocked,out.stars,out.best,out.daily])!==JSON.stringify([local.unlocked,local.stars,local.best,local.daily]);
 if(changed){out.updatedAt=Date.now();try{storage?.setItem(PROGRESS_KEY,JSON.stringify(out))}catch{}}
 return out;
}
export function recordResult(progress,n,result,storage=globalThis.localStorage){
 const p={...progress,stars:{...progress.stars},best:{...progress.best},daily:{...(progress.daily||{}),stars:{...(progress.daily?.stars||{})}}};
 if(typeof n==='string'&&n.startsWith('daily:')){const key=n.slice(6);if(result.won){const prevKey=dailyKey(new Date(new Date(key+'T12:00:00').getTime()-864e5));if(p.daily.last!==key)p.daily.streak=p.daily.last===prevKey?(p.daily.streak||0)+1:1;p.daily.last=key;p.daily.stars[key]=Math.max(p.daily.stars[key]||0,result.stars);const keys=Object.keys(p.daily.stars).sort();for(const k of keys.slice(0,Math.max(0,keys.length-60)))delete p.daily.stars[k]}}
 else if(result.won){p.stars[n]=Math.max(p.stars[n]||0,result.stars);p.best[n]=Math.max(p.best[n]||0,result.score);p.unlocked=Math.max(p.unlocked,n+1)}
 p.updatedAt=Date.now();try{storage?.setItem(PROGRESS_KEY,JSON.stringify(p))}catch{}return p;
}
export const totalStars=p=>Object.values(p.stars).reduce((a,b)=>a+b,0);

// Günün seviyesi: tarihe bağlı tohum, herkes için aynı masa. Hafta içi zorluk artar, pazar patron günüdür.
export const dailyKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export function dailyRecipe(key){
 const r=rng(hashSeed('daily',key)),day=new Date(key+'T12:00:00').getDay(),d=[.75,.2,.3,.4,.5,.6,.7][day];
 const obstacles={rocks:Math.floor(r()*(2+4*d)),locks:Math.floor(r()*(1+3*d)),bonus:Array.from({length:1+Math.floor(r()*3)},()=>pick(r,['2x','3x','+5','+5','+8']))};
 if(day===0)return {daily:key,type:'boss',half:4,preset:8,moves:6,boss:pick(r,BOSSES),bossStrength:.75,...obstacles};
 const type=pick(r,['score','cover','altili','score','cover']),o={daily:key,type,half:r()<.5?3:4,preset:6+Math.floor(r()*4),moves:5+Math.floor(r()*2),...obstacles};
 if(type==='cover'){o.goals=3+Math.floor(r()*2);o.far=d>.5&&r()<.5}
 if(type==='altili'){o.altili=d>.55&&r()<.5?2:1;o.line=r()<.5?5:4}
 return o;
}
export function buildDaily(key,variant=0){const spec=dailyRecipe(key);return buildLayout(1e6+hashSeed(key)%1e6,variant,spec,'daily:'+key)}
export function makeDaily(key){
 const tuned=tunedFor('daily:'+key),level=buildDaily(key,tuned?.v||0);level.n='daily:'+key;
 if(tuned){level.moves=tuned.m;level.stars=tuned.s}else{level.moves+=2;level.stars=estimateStars(level)}
 if(level.type==='score')level.goal.score=level.stars[0];
 return level;
}
const quant=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.max(0,Math.floor(p*(s.length-1))))]};
// Çalışma anında kalibrasyon (tablo dışındaki seviyeler ve günün seviyesi için): botla oynatır,
// çözülemeyen düzeni eler, hamle ve yıldız eşiklerini belirler. Sonuç önbelleğe yazılır.
export function tuneLevel(id,{runs=12,variants=6,maxExtra=3,need=.75,budgetMs=6000}={}){
 const started=Date.now();
 const daily=typeof id==='string'&&id.startsWith('daily:'),key=daily?id.slice(6):null;
 const build=(v,forced)=>daily?buildDaily(key,v):forced?buildLayout(id,v,forcedRecipe(id,forced)):buildLayout(id,v);
 const ch=daily?3:chapterOf(id),f=Math.min(1,.78+.02*ch);let fallback=null;
 for(const forced of [null,'score'])for(let v=0;v<variants;v++)for(let extra=0;extra<=maxExtra;extra++){
  if(!forced&&Date.now()-started>budgetMs){if(fallback?.rate>=.6)return {v:fallback.v,m:fallback.m,s:fallback.s};break}
  const level=build(v,forced);
  if(level.type==='altili'&&level.goal.altili<1||level.type==='cover'&&!level.goal.cover)break;
  level.moves+=extra;if(level.type==='score'){level.stars=[0,0,0];level.goal.score=0}else level.stars=[0,1e9,1e9];
  const random=rng(hashSeed('tune',id,v,extra)),res=Array.from({length:runs},()=>simulate(level,random));
  if(level.type==='score'){const sc=res.map(r=>r.score),t1=Math.max(4,Math.floor(quant(sc,.12)*f)),t2=Math.max(t1+2,Math.round(quant(sc,.5)*f));return {v,m:level.moves,s:[t1,t2,Math.max(t2+2,Math.round(quant(sc,.85)*f))],...(forced?{t:forced}:{})}}
  const won=res.filter(r=>r.won),rate=won.length/runs,sc=won.length?won.map(r=>r.score):[0],s2=Math.round(quant(sc,.45)*f),t={v,m:level.moves,s:[0,s2,Math.max(s2+3,Math.round(quant(sc,.85)*f))]};
  if(rate>=need)return t;if(!fallback||rate>fallback.rate)fallback={...t,rate};
 }
 return fallback?.rate>=.5?{v:fallback.v,m:fallback.m,s:fallback.s}:null;
}
export function dailyStreak(progress,today=dailyKey()){const d=progress.daily||{};if(!d.last)return 0;const yesterday=dailyKey(new Date(new Date(today+'T12:00:00').getTime()-864e5));return d.last===today||d.last===yesterday?d.streak||0:0}
export const chapterDone=(progress,ch)=>(progress.stars[ch*CHAPTER_SIZE]||0)>0;
