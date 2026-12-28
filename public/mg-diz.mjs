// Diz: düşen taş blokları. Satırı doldur, satır kırılsın. Dört satır birden "Dörtlü!".
// Tuval üzerinde çizilir; dokunma (kaydır/dokun), düğmeler ve klavye ile oynanır.
import {SHAPE_PATHS} from './ui.mjs';
import {TILE_COLORS} from './fx-engine.mjs';
import {t} from './i18n.mjs';

const COLS=10,ROWS=20,HIDDEN=2;
// SRS şekilleri (4×4 içinde, saat yönünde dört durum)
const SHAPES={
 I:[[[0,1],[1,1],[2,1],[3,1]],[[2,0],[2,1],[2,2],[2,3]],[[0,2],[1,2],[2,2],[3,2]],[[1,0],[1,1],[1,2],[1,3]]],
 O:[[[1,0],[2,0],[1,1],[2,1]],[[1,0],[2,0],[1,1],[2,1]],[[1,0],[2,0],[1,1],[2,1]],[[1,0],[2,0],[1,1],[2,1]]],
 T:[[[1,0],[0,1],[1,1],[2,1]],[[1,0],[1,1],[2,1],[1,2]],[[0,1],[1,1],[2,1],[1,2]],[[1,0],[0,1],[1,1],[1,2]]],
 S:[[[1,0],[2,0],[0,1],[1,1]],[[1,0],[1,1],[2,1],[2,2]],[[1,1],[2,1],[0,2],[1,2]],[[0,0],[0,1],[1,1],[1,2]]],
 Z:[[[0,0],[1,0],[1,1],[2,1]],[[2,0],[1,1],[2,1],[1,2]],[[0,1],[1,1],[1,2],[2,2]],[[1,0],[0,1],[1,1],[0,2]]],
 J:[[[0,0],[0,1],[1,1],[2,1]],[[1,0],[2,0],[1,1],[1,2]],[[0,1],[1,1],[2,1],[2,2]],[[1,0],[1,1],[0,2],[1,2]]],
 L:[[[2,0],[0,1],[1,1],[2,1]],[[1,0],[1,1],[1,2],[2,2]],[[0,1],[1,1],[2,1],[0,2]],[[0,0],[1,0],[1,1],[1,2]]]
};
const KIND={I:{c:4,s:0},O:{c:2,s:3},T:{c:5,s:5},S:{c:3,s:4},Z:{c:0,s:2},J:{c:1,s:1},L:{c:6,s:0}};
const KICK_JLSTZ={'0>1':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],'1>0':[[0,0],[1,0],[1,1],[0,-2],[1,-2]],'1>2':[[0,0],[1,0],[1,1],[0,-2],[1,-2]],'2>1':[[0,0],[-1,0],[-1,-1],[0,2],[-1,2]],'2>3':[[0,0],[1,0],[1,-1],[0,2],[1,2]],'3>2':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],'3>0':[[0,0],[-1,0],[-1,1],[0,-2],[-1,-2]],'0>3':[[0,0],[1,0],[1,-1],[0,2],[1,2]]};
const KICK_I={'0>1':[[0,0],[-2,0],[1,0],[-2,1],[1,-2]],'1>0':[[0,0],[2,0],[-1,0],[2,-1],[-1,2]],'1>2':[[0,0],[-1,0],[2,0],[-1,-2],[2,1]],'2>1':[[0,0],[1,0],[-2,0],[1,2],[-2,-1]],'2>3':[[0,0],[2,0],[-1,0],[2,-1],[-1,2]],'3>2':[[0,0],[-2,0],[1,0],[-2,1],[1,-2]],'3>0':[[0,0],[1,0],[-2,0],[1,2],[-2,-1]],'0>3':[[0,0],[-1,0],[2,0],[-1,-2],[2,1]]};
const LINE_SCORE=[0,100,300,500,800];
const gravityMs=l=>Math.max(28,1000*Math.pow(.8-(l-1)*.007,l-1));
const paths=SHAPE_PATHS.map(d=>typeof Path2D==='function'?new Path2D(d):null);
const lighten=(hex,k)=>{const n=parseInt(hex.slice(1),16),f=v=>Math.round(v+(255-v)*k);return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`};
const darken=(hex,k)=>{const n=parseInt(hex.slice(1),16),f=v=>Math.round(v*(1-k));return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`};

// Bir hücre: renkli gövde + beyaz şekil (marka taşının ters hâli)
function drawTile(g,x,y,s,kind,{alpha=1,ghost=false,glow=0,gray=false,bomb=false}={}){
 const col=gray?'#6d6480':TILE_COLORS[KIND[kind].c],r=s*.2,p=s*.04;
 g.save();g.globalAlpha=alpha;g.translate(x,y);
 const rr=(x0,y0,w,h,rad)=>{g.beginPath();g.moveTo(x0+rad,y0);g.arcTo(x0+w,y0,x0+w,y0+h,rad);g.arcTo(x0+w,y0+h,x0,y0+h,rad);g.arcTo(x0,y0+h,x0,y0,rad);g.arcTo(x0,y0,x0+w,y0,rad);g.closePath()};
 if(ghost){rr(p+1,p+1,s-2*p-2,s-2*p-2,r);g.fillStyle=col+'2e';g.fill();g.lineWidth=2;g.strokeStyle=lighten(col,.35);g.globalAlpha=alpha*.85;g.stroke();g.restore();return}
 rr(p,p,s-2*p,s-2*p,r);g.fillStyle=darken(col,.35);g.fill();
 rr(p,p,s-2*p,s-2*p-s*.08,r);const gr=g.createLinearGradient(0,0,0,s);gr.addColorStop(0,lighten(col,.28));gr.addColorStop(1,col);g.fillStyle=gr;g.fill();
 g.globalAlpha=alpha*.35;rr(p+s*.1,p+s*.07,s-2*p-s*.2,s*.18,s*.09);g.fillStyle='#fff';g.fill();g.globalAlpha=alpha;
 const path=paths[KIND[kind].s];if(path){g.save();const k=s*.5/40;g.translate(s*.25,s*.22);g.scale(k,k);g.fillStyle='rgba(0,0,0,.18)';g.translate(0,2.2);g.fill(path);g.translate(0,-2.2);g.fillStyle='#fffaf0';g.fill(path);g.restore()}
 if(bomb&&!gray){const cx=s*.5,cy=s*.54,R=s*.3,ph=performance.now()/90;g.globalAlpha=alpha;g.beginPath();g.arc(cx,cy,R+s*.04,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);const bg=g.createRadialGradient(cx-R*.35,cy-R*.4,R*.1,cx,cy,R);bg.addColorStop(0,'#7a6d8f');bg.addColorStop(1,'#1d1530');g.fillStyle=bg;g.fill();
  const fx=cx+R*.75,fy=cy-R*.85,sp=s*.09*(1+.35*Math.sin(ph));const fg=g.createRadialGradient(fx,fy,0,fx,fy,sp*1.8);fg.addColorStop(0,'#fff');fg.addColorStop(.35,'#ffe27a');fg.addColorStop(.7,'#ff7a1a');fg.addColorStop(1,'rgba(255,122,26,0)');g.fillStyle=fg;g.fillRect(fx-sp*2,fy-sp*2,sp*4,sp*4)}
 if(glow>0){g.globalAlpha=glow;rr(p,p,s-2*p,s-2*p,r);g.fillStyle='#fff';g.fill()}
 g.restore();
}

export function mount(api){
 const root=document.createElement('div');root.className='dz-root';
 root.innerHTML=`<div class="dz-hud"><button class="dz-hold" id="dzHold" aria-label="${t('Sakla')}"><small>${t('Sakla')}</small><canvas width="80" height="56"></canvas></button><div class="dz-stats"><div><small>${t('Seviye')}</small><b id="dzLevel">1</b></div><div><small>${t('Satır')}</small><b id="dzLines">0</b></div></div><div class="dz-next"><small>${t('Sıradaki')}</small><canvas id="dzNext" width="150" height="56"></canvas></div></div>
 <div class="dz-well" id="dzWell"><canvas id="dzBoard"></canvas></div>
 <div class="dz-pad" id="dzPad"><button data-k="left" aria-label="${t('Sola')}"><svg viewBox="0 0 24 24"><path d="M15 5 8 12l7 7"/></svg></button><button data-k="down" aria-label="${t('Aşağı')}"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button><button data-k="right" aria-label="${t('Sağa')}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><button data-k="rot" aria-label="${t('Döndür')}"><svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4v4h-4"/></svg></button><button data-k="drop" class="dz-drop" aria-label="${t('Bırak')}"><svg viewBox="0 0 24 24"><path d="M6 6l6 6 6-6M6 12l6 6 6-6"/></svg></button></div>`;
 api.stage.append(root);
 const well=root.querySelector('#dzWell'),cv=root.querySelector('#dzBoard'),g=cv.getContext('2d');
 const holdCv=root.querySelector('#dzHold canvas'),nextCv=root.querySelector('#dzNext');
 let alive=true,S=null,cell=28,dpr=1,raf=0,last=0,paused=false;

 // ---------- yerleşim ----------
 function layout(){
  const st=api.stage.getBoundingClientRect(),hud=root.querySelector('.dz-hud').getBoundingClientRect().height,pad=root.querySelector('.dz-pad').getBoundingClientRect().height;
  const availH=st.height-hud-pad-40,availW=Math.min(st.width-28,460);
  cell=Math.max(14,Math.floor(Math.min(availH/ROWS,availW/COLS)));dpr=Math.min(devicePixelRatio||1,2);
  cv.width=COLS*cell*dpr;cv.height=ROWS*cell*dpr;cv.style.width=COLS*cell+'px';cv.style.height=ROWS*cell+'px';
  for(const c of [holdCv,nextCv]){const w=c===holdCv?80:150,h=56;c.width=w*dpr;c.height=h*dpr;c.style.width=w+'px';c.style.height=h+'px'}
  draw();drawSide();
 }
 // ---------- kurallar ----------
 const bag=()=>{const b=Object.keys(SHAPES);for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}return b};
 function nextKind(){if(S.queue.length<5)S.queue.push(...bag());return S.queue.shift()}
 const cellsOf=(p,r=p.r,x=p.x,y=p.y)=>SHAPES[p.k][r].map(([dx,dy])=>[x+dx,y+dy]);
 const free=(p,r=p.r,x=p.x,y=p.y)=>cellsOf(p,r,x,y).every(([cx,cy])=>cx>=0&&cx<COLS&&cy<ROWS+HIDDEN&&(cy<0||!S.grid[cy][cx]));
 function spawn(k){
  const p={k,r:0,x:3,y:0,ry:0,bomb:S.lines>=4&&Math.random()<.12?Math.floor(Math.random()*4):-1};
  if(!free(p)){p.y=-1;if(!free(p))return gameOver()}
  S.cur=p;p.ry=p.y;S.lockT=0;S.resets=0;S.canHold=true;S.fall=0;
  drawSide();return true;
 }
 function newGame(){
  S={grid:Array.from({length:ROWS+HIDDEN},()=>Array(COLS).fill(null)),queue:[],cur:null,hold:null,canHold:true,score:0,lines:0,level:1,combo:-1,b2b:false,fall:0,lockT:0,resets:0,over:false,clearing:null,flashes:new Map(),dropAnim:null,best:api.load().best||0,recordShown:false,danger:0,bombs:new Set(),lastRot:false};
  api.setScore(0);api.setBest(S.best);api.setSub(`${t('Seviye')} 1`);
  spawn(nextKind());hudUpdate();draw();
 }
 function hudUpdate(){root.querySelector('#dzLevel').textContent=S.level;root.querySelector('#dzLines').textContent=S.lines;api.setScore(S.score);api.setSub(`${t('Seviye')} ${S.level}`)}
 function tryMove(dx,dy){const p=S.cur;if(!p||S.clearing)return false;if(free(p,p.r,p.x+dx,p.y+dy)){p.x+=dx;p.y+=dy;S.lastRot=false;if(dy===0&&onGround())bumpLock();return true}return false}
 const onGround=()=>!free(S.cur,S.cur.r,S.cur.x,S.cur.y+1);
 function bumpLock(){if(S.resets<15){S.lockT=0;S.resets++}}
 function rotate(dir=1){
  const p=S.cur;if(!p||S.clearing||p.k==='O'){if(p&&p.k==='O')api.fx.sfx.rotate();return}
  const to=(p.r+dir+4)%4,tab=(p.k==='I'?KICK_I:KICK_JLSTZ)[p.r+'>'+to];
  for(const [kx,ky] of tab){if(free(p,to,p.x+kx,p.y-ky)){p.r=to;p.x+=kx;p.y-=ky;S.lastRot=true;if(onGround())bumpLock();api.fx.sfx.rotate();api.haptic(5);draw();return}}
  api.fx.sfx.invalid();
 }
 function ghostY(){const p=S.cur;let y=p.y;while(free(p,p.r,p.x,y+1))y++;return y}
 function hardDrop(){
  const p=S.cur;if(!p||S.clearing)return;const gy=ghostY(),dist=gy-p.y;
  // iz: her sütun için ışık şeridi
  const r=cv.getBoundingClientRect(),cols=[...new Set(cellsOf(p).map(c=>c[0]))];
  for(const cx of cols){const top=Math.min(...cellsOf(p).filter(c=>c[0]===cx).map(c=>c[1])),bot=Math.max(...cellsOf(p,p.r,p.x,gy).filter(c=>c[0]===cx).map(c=>c[1]));
   const y1=r.top+(top-HIDDEN)*cell,y2=r.top+(bot-HIDDEN+1)*cell;if(y2-y1>cell*1.5)api.fx.beam({left:r.left+cx*cell+cell*.15,top:Math.max(r.top,y1),width:cell*.7,height:y2-Math.max(r.top,y1)},{dir:'v',color:TILE_COLORS[KIND[p.k].c],life:14})}
  p.y=gy;p.ry=gy;S.score+=dist*2;api.fx.sfx.whoosh(false);
  lock(true);
 }
 function hold(){
  if(!S.cur||!S.canHold||S.clearing)return;const k=S.cur.k;
  if(S.hold){const h=S.hold;S.hold=k;spawn(h)}else{S.hold=k;spawn(nextKind())}
  S.canHold=false;api.fx.sfx.lift();drawSide();draw();
 }
 function lock(hard=false){
  const p=S.cur;
  // T-dönüş: son hareket döndürme ve T'nin 4 köşesinden 3'ü dolu
  let tspin=false;if(p.k==='T'&&S.lastRot){const cx=p.x+1,cy=p.y+1;let n=0;for(const [dx,dy] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const x=cx+dx,y=cy+dy;if(x<0||x>=COLS||y>=ROWS+HIDDEN||(y>=0&&S.grid[y][x]))n++}tspin=n>=3}
  cellsOf(p).forEach(([x,y],i)=>{if(y>=0){S.grid[y][x]=p.k;if(i===p.bomb)S.bombs.add(y*COLS+x)}S.flashes.set(y*COLS+x,1)});
  const r=cv.getBoundingClientRect(),cs=cellsOf(p),mx=cs.reduce((a,c)=>a+c[0],0)/4,my=Math.max(...cs.map(c=>c[1]));
  const sx=r.left+(mx+.5)*cell,sy=r.top+(my-HIDDEN+1)*cell;
  if(hard){api.fx.sfx.thump(.9);api.fx.shake(well,5,220);api.fx.smoke(sx,sy,{count:7,size:cell*.35,color:'#cdb8f5',power:2.4});api.fx.sparks(sx,sy,{count:10,colors:['#ffffff',TILE_COLORS[KIND[p.k].c]],power:5,size:3});api.haptic(18)}
  else{api.fx.sfx.land();api.fx.smoke(sx,sy,{count:3,size:cell*.28,color:'#cdb8f5'});api.haptic(8)}
  api.fx.go();S.cur=null;
  const full=[];for(let y=0;y<ROWS+HIDDEN;y++)if(S.grid[y].every(Boolean))full.push(y);
  if(tspin){const bonus=[400,800,1200,1600][full.length]*S.level;S.score+=bonus;api.fx.banner(t('T-Dönüş!'),{tone:'rainbow',sub:'+'+bonus});api.fx.sfx.rainbow();api.fx.text(sx,sy-cell,'+'+bonus,{size:28,color:'#c9a6ff'})}
  if(full.length)clearRows(full);
  else{S.combo=-1;if(!spawn(nextKind()))return}
  hudUpdate();checkRecord();
 }
 function clearRows(rows){
  const n=rows.length;S.combo++;
  let altili=false;for(const y of rows){const cnt={};for(const k of S.grid[y])cnt[k]=(cnt[k]||0)+1;if(Math.max(...Object.values(cnt))>=6)altili=true}
  const tetris=n===4,b2b=tetris&&S.b2b;let gain=LINE_SCORE[n]*S.level;if(b2b)gain=Math.round(gain*1.5);gain+=Math.max(0,S.combo)*50*S.level;if(altili)gain+=200*S.level;
  // bombalar: temizlenen satırdaki bomba 3×3 alanı da yok eder
  const extra=new Map(),blew=[];for(const y of rows)for(let x=0;x<COLS;x++)if(S.bombs.has(y*COLS+x)){blew.push([x,y]);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy;if(a<0||a>=COLS||b<0||b>=ROWS+HIDDEN||rows.includes(b)||!S.grid[b][a])continue;extra.set(b*COLS+a,[a,b])}}
  gain+=extra.size*40*S.level;
  // tertemiz: kalan hiçbir taş yoksa
  const perfect=S.grid.every((row,y)=>rows.includes(y)||row.every((v,x)=>!v||extra.has(y*COLS+x)));if(perfect)gain+=1000*S.level;
  S.score+=gain;S.b2b=tetris;S.lines+=n;
  S.clearing={rows,t:0};
  const r=cv.getBoundingClientRect();
  // ışın + çatlak sesi
  for(const y of rows)api.fx.beam({left:r.left,top:r.top+(y-HIDDEN)*cell,width:COLS*cell,height:cell},{dir:'h',color:altili?'#b388ff':tetris?'#7fd3ff':'#ffe27a',life:22});
  api.fx.sfx.crack();api.fx.go();
  setTimeout(()=>{if(!alive)return;
   // kırılma süpürmesi: ortadan dışa
   const order=[];for(const y of rows)for(let x=0;x<COLS;x++)order.push({x,y,k:S.grid[y][x],d:Math.abs(x-4.5)});order.sort((a,b)=>a.d-b.d);
   order.forEach((o,i)=>setTimeout(()=>{if(!alive)return;S.grid[o.y][o.x]=null;const cx=r.left+(o.x+.5)*cell,cy=r.top+(o.y-HIDDEN+.5)*cell;api.fx.shatter(cx,cy,{size:cell*.95,color:TILE_COLORS[KIND[o.k]?.c??0],power:.9+n*.15,dust:i%5===0});if(i%6===0)api.fx.sfx.pop(1+i*.02);draw()},Math.floor(i/n)*18));
   for(const [bx,by] of blew){const cx=r.left+(bx+.5)*cell,cy=r.top+(by-HIDDEN+.5)*cell;api.fx.blast(cx,cy,{color:'#ff6a3d',power:.8,shakeEl:well})}
   [...extra.values()].forEach(([x,y],i)=>setTimeout(()=>{if(!alive)return;const k=S.grid[y][x];S.grid[y][x]=null;S.bombs.delete(y*COLS+x);const cx=r.left+(x+.5)*cell,cy=r.top+(y-HIDDEN+.5)*cell;api.fx.shatter(cx,cy,{size:cell*.95,color:TILE_COLORS[KIND[k]?.c??0],power:1.2});draw()},60+i*20));
   if(perfect)setTimeout(()=>{if(!alive)return;api.fx.banner(t('Tertemiz!'),{tone:'green',sub:'+'+1000*S.level});api.fx.flash({color:'#ffffff',a:.45,life:16});api.fx.confetti({count:90});api.fx.sfx.levelUp()},420);
   api.fx.sfx.clear(n);api.fx.sfx.combo(Math.min(11,Math.max(1,S.combo+n)));
   const midY=r.top+(rows.reduce((a,b)=>a+b,0)/n-HIDDEN+.5)*cell;api.fx.text(r.left+COLS*cell/2,midY,'+'+gain,{size:tetris?42:32,color:tetris?'#7fd3ff':'#ffffff'});
   api.fx.shake(well,3+n*2.5,240+n*70);api.haptic(tetris?[30,40,70]:n>1?[20,30,30]:20);
   if(tetris){api.fx.banner(b2b?t('Dörtlü!')+' ×2':t('Dörtlü!'),{tone:'blue'});api.fx.blast(r.left+COLS*cell/2,midY,{color:'#7fd3ff',power:.9});api.fx.flash({color:'#7fd3ff',a:.22,life:14})}
   else if(altili){api.fx.banner(t('Altılı!'),{tone:'rainbow'});api.fx.sfx.rainbow()}
   else if(n===3)api.fx.banner(t('Üçlü!'),{tone:'gold',ms:950});
   else if(n===2)api.fx.banner(t('Çift!'),{tone:'gold',ms:850});
   if(altili&&tetris)api.fx.sfx.rainbow();
   if(S.combo>=2&&!tetris&&n<2)api.fx.text(r.left+COLS*cell/2,midY-cell*1.4,`${t('Kombo')} ×${S.combo}`,{size:24,color:'#ffe27a',rise:34});
  },110);
  const total=110+Math.ceil(COLS/1)*18+160;
  setTimeout(()=>{if(!alive)return;
   // satırları sil, üsttekileri kaydır (yumuşak düşüş animasyonu)
   const keep=S.grid.filter((row,y)=>!rows.includes(y));const shift=new Array(ROWS+HIDDEN).fill(0);
   let removed=0;for(let y=ROWS+HIDDEN-1;y>=0;y--){if(rows.includes(y)){removed++;continue}shift[y]=removed}
   while(keep.length<ROWS+HIDDEN)keep.unshift(Array(COLS).fill(null));S.grid=keep;
   const nb=new Set();for(const k of S.bombs){const y=Math.floor(k/COLS),x=k%COLS;if(rows.includes(y))continue;nb.add((y+shift[y])*COLS+x)}S.bombs=nb;
   S.dropAnim={t:0,dur:150,map:shift.reduce((m,s,y)=>{if(s&&!rows.includes(y))m[y+s]=s;return m},{})};
   S.clearing=null;
   const lv=1+Math.floor(S.lines/10);if(lv>S.level){S.level=lv;levelUp()}
   hudUpdate();if(alive&&!S.over)spawn(nextKind());
   setTimeout(()=>api.fx.sfx.land(1.3),120);
  },total);
 }
 function levelUp(){
  api.fx.banner(`${t('Seviye')} ${S.level}`,{tone:'green',sub:t('Daha hızlı!')});api.fx.sfx.levelUp();
  const r=cv.getBoundingClientRect();api.fx.ring(r.left+r.width/2,r.top+r.height/2,{r1:r.width,color:'#7ae582',width:8,life:30});api.fx.go();well.classList.remove('lvl');void well.offsetWidth;well.classList.add('lvl');
 }
 function checkRecord(){if(S.best>0&&!S.recordShown&&S.score>S.best){S.recordShown=true;api.fx.banner(t('Yeni rekor!'),{tone:'green',ms:1000});api.fx.sfx.sparkle(6,1760)}}
 function gameOver(){
  if(S.over)return false;S.over=true;S.cur=null;api.fx.sfx.lose();api.fx.shake(well,6,320);
  S.grayFrom=performance.now();
  const best=Math.max(S.best,S.score),rec=S.best>0&&S.score>S.best;api.save({best,seen:true});api.setBest(best);
  setTimeout(()=>{if(!alive)return;
   api.dialog(`<h2>${t('Kule doldu')}</h2><p>${t('Skorun')}</p><div class="mg-big">${S.score}</div><p>${S.lines} ${t('satır')} · ${t('Seviye')} ${S.level}</p><p>${rec?t('Yeni rekor!'):t('En iyi')+': '+best}</p>`,[{label:t('Yeniden oyna'),primary:true,run:newGame},{label:t('Çık'),run:api.exit}]);
   if(rec){api.fx.fireworks(3);api.fx.sfx.win()}
  },1100);
  return false;
 }
 // ---------- döngü ----------
 function loop(now){
  raf=requestAnimationFrame(loop);const dt=Math.min(50,now-(last||now));last=now;
  if(paused||!S)return;
  if(S.dropAnim){S.dropAnim.t+=dt;if(S.dropAnim.t>=S.dropAnim.dur)S.dropAnim=null}
  for(const [k,v] of S.flashes){const nv=v-dt/180;if(nv<=0)S.flashes.delete(k);else S.flashes.set(k,nv)}
  const p=S.cur;
  if(p&&!S.over&&!S.clearing&&!dialogOpen()){
   const soft=input.soft;const g=soft?Math.min(gravityMs(S.level),40):gravityMs(S.level);
   S.fall+=dt;
   while(S.fall>=g){S.fall-=g;if(free(p,p.r,p.x,p.y+1)){p.y++;if(soft){S.score+=1;api.setScore(S.score)}}else break}
   if(onGround()){S.lockT+=dt;if(S.lockT>=500)lock(false)}else S.lockT=0;
   if(S.cur){const target=S.cur.y;S.cur.ry+= (target-S.cur.ry)*Math.min(1,dt/40);if(Math.abs(target-S.cur.ry)<.02||target<S.cur.ry)S.cur.ry=target}
   repeatInput(dt);
  }
  // tehlike: yığın üst 5 satırda
  let topRow=ROWS+HIDDEN;for(let y=0;y<ROWS+HIDDEN;y++)if(S.grid[y].some(Boolean)){topRow=y;break}
  S.danger=topRow<HIDDEN+5&&!S.over?1:0;if(S.danger&&!S.clearing)api.fx.sfx.heartbeat();
  draw();
 }
 const dialogOpen=()=>!!document.querySelector('#mgDialog[open]');
 function draw(){
  if(!S)return;const W=COLS*cell,H=ROWS*cell;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  // zemin ızgarası
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){g.fillStyle=(x+y)%2?'rgba(255,255,255,.035)':'rgba(255,255,255,.055)';g.fillRect(x*cell+1,y*cell+1,cell-2,cell-2)}
  if(S.danger){const a=.18+.12*Math.sin(performance.now()/160);const gr=g.createLinearGradient(0,0,0,cell*6);gr.addColorStop(0,`rgba(255,70,90,${a})`);gr.addColorStop(1,'rgba(255,70,90,0)');g.fillStyle=gr;g.fillRect(0,0,W,cell*6)}
  const gray=S.over?Math.min(ROWS+HIDDEN,Math.floor((performance.now()-S.grayFrom)/45)):0;
  const da=S.dropAnim,ease=da?1-Math.pow(1-da.t/da.dur,3):1;
  for(let y=HIDDEN;y<ROWS+HIDDEN;y++)for(let x=0;x<COLS;x++){const k=S.grid[y][x];if(!k)continue;
   const off=da&&da.map[y]?-da.map[y]*cell*(1-ease):0;const isGray=S.over&&(ROWS+HIDDEN-1-y)<gray;
   const clearing=S.clearing&&S.clearing.rows.includes(y);
   drawTile(g,x*cell,(y-HIDDEN)*cell+off,cell,k,{glow:clearing?.55:(S.flashes.get(y*COLS+x)||0)*.6,gray:isGray,bomb:S.bombs.has(y*COLS+x)})}
  const p=S.cur;
  if(p&&!S.over){const gy=ghostY();for(const [x,y] of cellsOf(p,p.r,p.x,gy))if(y>=HIDDEN)drawTile(g,x*cell,(y-HIDDEN)*cell,cell,p.k,{ghost:true});
   const dy=(p.ry-p.y);cellsOf(p).forEach(([x,y],i)=>{if(y+dy>=HIDDEN-1)drawTile(g,x*cell,(y+dy-HIDDEN)*cell,cell,p.k,{bomb:i===p.bomb,glow:S.lockT>0?Math.min(.25,S.lockT/2000):0})})}
 }
 function mini(c,kinds,slot){
  const x=c.getContext('2d'),w=c.width/dpr,h=c.height/dpr;x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,w,h);
  kinds.forEach((k,i)=>{if(!k)return;const cs=SHAPES[k][0],minx=Math.min(...cs.map(q=>q[0])),maxx=Math.max(...cs.map(q=>q[0])),miny=Math.min(...cs.map(q=>q[1])),maxy=Math.max(...cs.map(q=>q[1]));
   const s=i===0?13:10.5,bw=(maxx-minx+1)*s,bh=(maxy-miny+1)*s,ox=slot(i)-bw/2,oy=h/2-bh/2;
   for(const [qx,qy] of cs)drawTile(x,ox+(qx-minx)*s,oy+(qy-miny)*s,s,k,{alpha:i===0||c===holdCv?1:.8,gray:c===holdCv&&S&&!S.canHold})});
 }
 function drawSide(){if(!S)return;mini(holdCv,[S.hold],()=>40);mini(nextCv,S.queue.slice(0,3),i=>[30,82,124][i])}
 // ---------- girdi ----------
 const input={soft:false,dir:0,das:0,arr:0};
 function press(k){
  if(!S||S.over||paused||dialogOpen())return;
  if(k==='left'||k==='right'){const d=k==='left'?-1:1;if(tryMove(d,0))api.fx.sfx.move();input.dir=d;input.das=0;input.arr=0}
  if(k==='down'){input.soft=true}
  if(k==='rot')rotate(1);if(k==='rotl')rotate(-1);
  if(k==='drop')hardDrop();if(k==='hold')hold();
  draw();
 }
 function release(k){if(k==='left'&&input.dir<0||k==='right'&&input.dir>0)input.dir=0;if(k==='down')input.soft=false}
 function repeatInput(dt){if(!input.dir)return;input.das+=dt;if(input.das<170)return;input.arr+=dt;while(input.arr>=45){input.arr-=45;if(tryMove(input.dir,0))api.fx.sfx.move();else break}}
 const pad=root.querySelector('#dzPad');
 pad.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;e.preventDefault();b.classList.add('on');b.setPointerCapture?.(e.pointerId);press(b.dataset.k)});
 const padUp=e=>{const b=e.target.closest('button');if(!b)return;b.classList.remove('on');release(b.dataset.k)};
 pad.addEventListener('pointerup',padUp);pad.addEventListener('pointercancel',padUp);pad.addEventListener('lostpointercapture',padUp);
 root.querySelector('#dzHold').addEventListener('click',()=>press('hold'));
 // tahtada hareketler: yatay sürükle = kaydır, dokun = döndür, hızlı aşağı = bırak, yavaş aşağı = hızlı in, yukarı = sakla
 let touch=null;
 well.addEventListener('pointerdown',e=>{if(!S||S.over)return;e.preventDefault();touch={x:e.clientX,y:e.clientY,t:performance.now(),mx:0,my:0,moved:false,soft:false};well.setPointerCapture?.(e.pointerId)});
 well.addEventListener('pointermove',e=>{if(!touch||!S?.cur)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y,step=Math.max(18,cell*.9);
  while(dx-touch.mx*step>=step){if(tryMove(1,0))api.fx.sfx.move();touch.mx++;touch.moved=true}
  while(dx-touch.mx*step<=-step){if(tryMove(-1,0))api.fx.sfx.move();touch.mx--;touch.moved=true}
  if(dy>cell*1.2&&Math.abs(dy)>Math.abs(dx)*1.2){input.soft=true;touch.soft=true;touch.moved=true}draw()});
 const wellUp=e=>{if(!touch)return;const dx=e.clientX-touch.x,dy=e.clientY-touch.y,dt=performance.now()-touch.t,v=dy/Math.max(1,dt);
  input.soft=false;
  if(dy>cell*2&&v>.9&&Math.abs(dy)>Math.abs(dx)*1.5)press('drop');
  else if(dy<-cell*1.6&&Math.abs(dy)>Math.abs(dx)*1.5)press('hold');
  else if(!touch.moved&&Math.hypot(dx,dy)<12&&dt<300){const r=well.getBoundingClientRect();press(e.clientX<r.left+r.width*.3?'rotl':'rot')}
  touch=null};
 well.addEventListener('pointerup',wellUp);well.addEventListener('pointercancel',()=>{touch=null;input.soft=false});
 const keys={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'rot',x:'rot',X:'rot',z:'rotl',Z:'rotl',' ':'drop',c:'hold',C:'hold',Shift:'hold'};
 const kd=e=>{const k=keys[e.key];if(!k)return;e.preventDefault();if(e.repeat&&(k==='left'||k==='right'))return;press(k)};
 const ku=e=>{const k=keys[e.key];if(k)release(k)};
 addEventListener('keydown',kd);addEventListener('keyup',ku);
 const vis=()=>{if(document.hidden&&S&&!S.over&&!paused){paused=true;api.dialog(`<h2>${t('Duraklatıldı')}</h2>`,[{label:t('Devam et'),primary:true,run:()=>{paused=false;last=0}},{label:t('Çık'),run:api.exit}])}};
 document.addEventListener('visibilitychange',vis);
 const onResize=()=>layout();addEventListener('resize',onResize);

 newGame();requestAnimationFrame(()=>{layout();raf=requestAnimationFrame(loop)});
 if(!api.load().seen){paused=true;api.dialog(`<h2>${t('Diz')}</h2><p>${t('Taşları yerleştir, satırı doldur. Dört satır birden: Dörtlü!')}</p><ul class="dz-howto"><li>${t('Sağa sola kaydır: taşı taşı')}</li><li>${t('Dokun: döndür')}</li><li>${t('Hızla aşağı çek: bırak')}</li><li>${t('Yukarı çek: sakla')}</li></ul>`,[{label:t('Başla'),primary:true,run:()=>{paused=false;last=0;api.save({seen:true})}}])}
 return{destroy(){alive=false;cancelAnimationFrame(raf);removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('resize',onResize);document.removeEventListener('visibilitychange',vis);root.remove()},_state:()=>S,_press:press,_release:release};
}
