// Eşle: komşu iki taşı yer değiştir, aynı türden 3+ taş patlasın, üstten yenileri dökülsün.
// 4'lü çizgi taşı, L/T bomba, 5'li Altılı taşı yapar. Hamle sınırlı, hedefli seviyeler.
import {tileFace} from './minigames.mjs';
import {COLORS} from './ui.mjs';
import {t} from './i18n.mjs';

const W=7,H=8;
// Her tür bir renk + kendi şekli (okunabilirlik): kırmızı kalp, siyah kare, sarı yıldız, yeşil yonca, mavi daire, mor üçgen
const KIND=[{c:0,s:2},{c:4,s:0},{c:2,s:3},{c:3,s:4},{c:5,s:5},{c:1,s:1}];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const center=el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}};

// Seviye tasarımı: sayıdan üretilir, aynı seviye herkes için aynı
function levelSpec(n){
 const kinds=n<4?4:n<12?5:6;
 const moves=Math.max(14,24-Math.floor(n/5));
 const target=Math.round((900+n*260)/50)*50;
 const goals=[];
 if(n%3===2)goals.push({k:n%kinds,need:12+Math.floor(n*1.2)});
 if(n%5===4)goals.push({k:(n+2)%kinds,need:10+n});
 return{n,kinds,moves,target,goals,stars:[target,Math.round(target*1.5),target*2]};
}

export function mount(api){
 const root=document.createElement('div');root.className='es-root';
 root.innerHTML=`<div class="es-hud"><div class="es-moves"><b id="esMoves">0</b><small>${t('hamle')}</small></div><div class="es-goals" id="esGoals"></div><div class="es-stars" id="esStars"><i></i><i></i><i></i><span id="esBar"></span></div></div><div class="es-board" id="esBoard"></div><p class="mg-hint">${t('İki komşu taşı kaydır. Aynı türden 3 taş patlar; 4 ve 5 taş özel taş yapar.')}</p>`;
 api.stage.append(root);
 const boardEl=root.querySelector('#esBoard');
 let alive=true,busy=false,L,grid,score,moves,collected,cascade,sel=null,start=null,uid=0;
 const progress=()=>({level:1,stars:{},best:0,...api.load()});

 const kindOf=c=>c?.k;
 function make(k,sp=null){return{id:++uid,k,sp}}
 function randKind(){return Math.floor(Math.random()*L.kinds)}
 function fill(){
  grid=Array.from({length:H},()=>Array(W).fill(null));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let k;do k=randKind();while((x>1&&grid[y][x-1].k===k&&grid[y][x-2].k===k)||(y>1&&grid[y-1][x].k===k&&grid[y-2][x].k===k));grid[y][x]=make(k)}
  if(!hasMove())fill();
 }
 // --- Görünüm ---
 let cell=40;
 function geo(){const r=boardEl.clientWidth;cell=(r-12)/W;boardEl.style.height=cell*H+12+'px'}
 const px=(x,y)=>`translate(${6+x*cell}px,${6+y*cell}px)`;
 function el(c){let e=boardEl.querySelector(`[data-id="${c.id}"]`);if(!e){e=document.createElement('div');e.className='es-tile';e.dataset.id=c.id;boardEl.append(e)}return e}
 function paint(c,x,y,from){
  const e=el(c);e.style.width=e.style.height=cell-4+'px';
  const sp=c.sp?`<span class="es-sp es-${c.sp}"></span>`:'';
  const face=c.sp==='altili'?'<svg viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="esRb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e33d2e"/><stop offset=".35" stop-color="#e9bd00"/><stop offset=".65" stop-color="#008c4b"/><stop offset="1" stop-color="#006bce"/></linearGradient></defs><path fill="url(#esRb)" d="M20 2 25 14 38 20 25 26 20 38 15 26 2 20 15 14Z"/></svg>':tileFace(KIND[c.k]);
  if(e.dataset.face!==c.k+(c.sp||'')){e.innerHTML=face+sp;e.dataset.face=c.k+(c.sp||'')}
  if(from){e.style.transition='none';e.style.transform=px(from[0],from[1]);e.getBoundingClientRect();e.style.transition=''}
  e.style.transform=px(x,y);e.dataset.x=x;e.dataset.y=y;
 }
 function drawAll(){geo();for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x])paint(grid[y][x],x,y)}
 function hud(){
  root.querySelector('#esMoves').textContent=moves;api.setScore(score);
  root.querySelector('#esGoals').innerHTML=L.goals.map(g=>{const left=Math.max(0,g.need-(collected[g.k]||0));return `<div class="es-goal${left?'':' done'}"><span class="mg-tile">${tileFace(KIND[g.k])}</span><b>${left||'✓'}</b></div>`}).join('')||`<div class="es-goal es-target"><small>${t('Hedef')}</small><b>${L.target}</b></div>`;
  const pct=Math.min(100,score/L.stars[2]*100);root.querySelector('#esBar').style.width=pct+'%';
  root.querySelectorAll('#esStars i').forEach((s,i)=>{s.style.left=(L.stars[i]/L.stars[2]*100)+'%';s.classList.toggle('on',score>=L.stars[i])});
 }
 // --- Kurallar ---
 function runs(){
  const out=[];
  for(let y=0;y<H;y++){let x=0;while(x<W){const k=kindOf(grid[y][x]);let e=x+1;while(e<W&&k!=null&&grid[y][x].sp!=='altili'&&kindOf(grid[y][e])===k&&grid[y][e].sp!=='altili')e++;if(e-x>=3)out.push({dir:'h',cells:[...Array(e-x).keys()].map(i=>[x+i,y])});x=e}}
  for(let x=0;x<W;x++){let y=0;while(y<H){const k=kindOf(grid[y][x]);let e=y+1;while(e<H&&k!=null&&grid[y][x].sp!=='altili'&&kindOf(grid[e][x])===k&&grid[e][x].sp!=='altili')e++;if(e-y>=3)out.push({dir:'v',cells:[...Array(e-y).keys()].map(i=>[x,y+i])});y=e}}
  return out;
 }
 function hasMove(){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(const [dx,dy] of [[1,0],[0,1]]){const x2=x+dx,y2=y+dy;if(x2>=W||y2>=H)continue;
   if(grid[y][x].sp==='altili'||grid[y2][x2].sp==='altili')return true;
   swapCells(x,y,x2,y2);const ok=runs().length>0;swapCells(x,y,x2,y2);if(ok)return true}
  return false;
 }
 function swapCells(x1,y1,x2,y2){const a=grid[y1][x1];grid[y1][x1]=grid[y2][x2];grid[y2][x2]=a}

 // Patlayacak hücreleri topla; özel taşların etkisini zincirle ekle
 function expand(set,trig=[]){
  const q=[...set];
  while(q.length){const key=q.pop(),[x,y]=key.split(',').map(Number),c=grid[y]?.[x];if(!c||!c.sp)continue;
   const add=(a,b)=>{if(a<0||b<0||a>=W||b>=H)return;const k=a+','+b;if(!set.has(k)){set.add(k);q.push(k)}};trig.push({sp:c.sp,x,y,k:c.k});
   if(c.sp==='row')for(let i=0;i<W;i++)add(i,y);
   if(c.sp==='col')for(let i=0;i<H;i++)add(x,i);
   if(c.sp==='bomb')for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)add(x+a,y+b);
   if(c.sp==='altili'){const k=c.k;for(let b=0;b<H;b++)for(let a=0;a<W;a++)if(grid[b][a]?.k===k)add(a,b)}
  }
  return set;
 }
 const tileColor=k=>COLORS[KIND[k]?.c??0];
 const cellCenter=(x,y)=>{const r=boardEl.getBoundingClientRect();return{x:r.left+6+(x+.5)*cell,y:r.top+6+(y+.5)*cell}};
 async function blast(set,created=[],trig=[]){
  cascade++;const keep=new Set(created.map(c=>c.x+','+c.y));let n=0;
  const cells=[];for(const key of set){if(keep.has(key))continue;const [x,y]=key.split(',').map(Number),c=grid[y][x];if(c)cells.push({x,y,c})}
  if(!cells.length&&!created.length)return;
  const cx=cells.reduce((a,o)=>a+o.x,0)/(cells.length||1),cy=cells.reduce((a,o)=>a+o.y,0)/(cells.length||1);
  // özel taş tetiklemeleri: ışın / bomba / gökkuşağı
  let delay=0;
  for(const tr of trig){const p=cellCenter(tr.x,tr.y),r=boardEl.getBoundingClientRect();
   if(tr.sp==='row'){api.fx.beam({left:r.left,top:p.y-cell/2,width:r.width,height:cell},{dir:'h',color:'#ff9a4d',life:20});api.fx.sfx.zap();delay=Math.max(delay,90)}
   if(tr.sp==='col'){api.fx.beam({left:p.x-cell/2,top:r.top,width:cell,height:r.height},{dir:'v',color:'#4fe0c8',life:20});api.fx.sfx.zap();delay=Math.max(delay,90)}
   if(tr.sp==='bomb'){api.fx.blast(p.x,p.y,{color:'#ff4fa3',power:.75,shakeEl:boardEl});delay=Math.max(delay,110)}
   if(tr.sp==='altili'){for(const o of cells)if(o.c.k===tr.k){const q=cellCenter(o.x,o.y);api.fx.bolt(p.x,p.y,q.x,q.y,{color:tileColor(tr.k),life:22})}api.fx.sfx.rainbow();api.fx.glow(p.x,p.y,{color:'#ffe27a',size:cell*2.2,life:24});delay=Math.max(delay,260)}
  }
  cells.forEach(o=>el(o.c).classList.add('charge'));api.fx.go();
  if(delay)await sleep(delay);else await sleep(90);
  const size=cell-4;
  cells.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
  cells.forEach((o,i)=>{n++;collected[o.c.k]=(collected[o.c.k]||0)+1;const e=el(o.c),p=cellCenter(o.x,o.y);grid[o.y][o.x]=null;
   setTimeout(()=>{if(!alive)return;e.remove();api.fx.shatter(p.x,p.y,{size,color:tileColor(o.c.k),power:.85+.1*Math.min(4,cascade),dust:i%4===0})},i*14)});
  api.fx.sfx.shatter(Math.min(5,Math.ceil(n/3)));api.fx.sfx.combo(Math.min(11,cascade+(n>4?1:0)));
  for(const c of created){const old=grid[c.y][c.x];grid[c.y][c.x]=make(old?.k??c.k,c.sp);if(old)el(old).remove();paint(grid[c.y][c.x],c.x,c.y);el(grid[c.y][c.x]).classList.add('born');
   const p=cellCenter(c.x,c.y);api.fx.ring(p.x,p.y,{r1:cell*1.4,color:c.sp==='altili'?'#ffe27a':c.sp==='bomb'?'#ff4fa3':'#ffffff',width:5,life:22});api.fx.glow(p.x,p.y,{color:'#ffffff',size:cell*1.2,life:16});api.fx.sfx.sparkle(c.sp==='altili'?6:3,c.sp==='altili'?2093:1568)}
  const gain=n*10*cascade+created.length*50;score+=gain;
  if(n){const p=cellCenter(cx,cy);api.fx.text(p.x,p.y,'+'+gain,{size:n>5?36:28,color:cascade>1?'#ffe27a':'#fff'});
   if(n>=6)api.fx.shake(boardEl,2+Math.min(6,n/3),240);
   if(cascade===2)api.fx.text(cellCenter(W/2-.5,H/2).x,cellCenter(0,1).y,`${t('Zincir')} ×2`,{size:26,color:'#7fd3ff',rise:30});
   if(cascade===3)api.fx.banner(t('Harika!'),{tone:'blue',ms:950});
   if(cascade===4)api.fx.banner(t('Süper!'),{tone:'green',ms:950});
   if(cascade>=5)api.fx.banner(t('Muhteşem!'),{tone:'rainbow',ms:1000});
   api.haptic(cascade>2?[20,30,40]:15)}
  hud();await sleep(180+Math.min(cells.length,20)*10);await drop();
 }
 async function drop(){
  for(let x=0;x<W;x++){let w=H-1;for(let y=H-1;y>=0;y--)if(grid[y][x]){if(w!==y){grid[w][x]=grid[y][x];grid[y][x]=null;paint(grid[w][x],x,w)}w--}
   for(let y=w,i=1;y>=0;y--,i++){grid[y][x]=make(randKind());paint(grid[y][x],x,y,[x,-i])}}
  setTimeout(()=>api.fx.sfx.land(1.4),200);await sleep(300);
 }
 async function resolve(swapA,swapB){
  for(;;){
   const rs=runs();if(!rs.length)break;
   const set=new Set(),created=[];const count=new Map();
   rs.forEach(r=>r.cells.forEach(([x,y])=>{const k=x+','+y;set.add(k);count.set(k,(count.get(k)||0)+1)}));
   // Özel taş doğumu: kesişim → bomba; 5'li → Altılı; 4'lü → çizgi
   const pref=[swapA,swapB].filter(Boolean).map(p=>p.join(','));
   for(const r of rs){const keys=r.cells.map(([x,y])=>x+','+y),k=grid[r.cells[0][1]][r.cells[0][0]].k;
    const cross=keys.find(q=>count.get(q)>1),at=(cross||keys.find(q=>pref.includes(q))||keys[r.cells.length>>1]).split(',').map(Number);
    if(created.some(c=>c.x===at[0]&&c.y===at[1]))continue;
    if(r.cells.length>=5)created.push({x:at[0],y:at[1],k,sp:'altili'});
    else if(cross)created.push({x:at[0],y:at[1],k,sp:'bomb'});
    else if(r.cells.length===4)created.push({x:at[0],y:at[1],k,sp:r.dir==='h'?'col':'row'});
   }
   const trig=[];const all=expand(set,trig);await blast(all,created,trig);swapA=swapB=null;
  }
 }
 async function trySwap(x1,y1,x2,y2){
  if(busy||moves<=0)return;busy=true;sel=null;boardEl.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'));
  const a=grid[y1][x1],b=grid[y2][x2];swapCells(x1,y1,x2,y2);paint(a,x2,y2);paint(b,x1,y1);api.fx.sfx.swap();await sleep(170);
  cascade=0;
  if(a.sp==='altili'||b.sp==='altili'){
   moves--;const other=a.sp==='altili'?b:a,set=new Set();
   if(a.sp==='altili'&&b.sp==='altili')for(let y=0;y<H;y++)for(let x=0;x<W;x++)set.add(x+','+y);
   else{for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x].k===other.k)set.add(x+','+y);set.add((a.sp==='altili'?x2:x1)+','+(a.sp==='altili'?y2:y1))}
   api.fx.banner(t('Altılı!'),{tone:'rainbow'});api.fx.flash({color:'#ffe27a',a:.25,life:14});api.fx.confetti({count:50});api.fx.shake(boardEl,6,320);
   const trig=[{sp:'altili',x:a.sp==='altili'?x2:x1,y:a.sp==='altili'?y2:y1,k:other.k}];const all=expand(set,trig);await blast(all,[],trig);await resolve();
  }else if(runs().length){moves--;await resolve([x2,y2],[x1,y1])}
  else{swapCells(x1,y1,x2,y2);paint(a,x1,y1);paint(b,x2,y2);api.haptic(10);api.fx.sfx.invalid();[a,b].forEach(c=>{const e=el(c);e.classList.remove('nope');void e.offsetWidth;e.classList.add('nope')});await sleep(220)}
  hud();
  if(!hasMove()){api.fx.banner(t('Karıştırılıyor'),{tone:'blue',ms:900});api.fx.sfx.whoosh();await sleep(500);shuffle()}
  busy=false;check();
 }
 function shuffle(){const all=grid.flat();do{for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}for(let y=0;y<H;y++)for(let x=0;x<W;x++)grid[y][x]=all[y*W+x]}while(runs().length||!hasMove());drawAll()}
 const goalsDone=()=>L.goals.every(g=>(collected[g.k]||0)>=g.need);
 function check(){
  const won=score>=L.target&&goalsDone();
  if(won&&(moves===0||score>=L.stars[2]))return finish(true);
  if(moves<=0)finish(won);
 }
 function finish(won){
  if(!alive)return;busy=true;const pr=progress(),stars=L.stars.filter(s=>score>=s).length;
  if(won){pr.stars[L.n]=Math.max(pr.stars[L.n]||0,stars);pr.level=Math.max(pr.level,L.n+1)}pr.best=Math.max(pr.best,score);api.save(pr);api.setBest(pr.best);
  if(won){api.fx.sfx.win();api.fx.confetti({count:110});setTimeout(()=>{if(!alive)return;[...document.querySelectorAll('#mgDialog .mg-stars i.on')].forEach((s,i)=>setTimeout(()=>{const r=s.getBoundingClientRect();api.fx.explode(r.left+r.width/2,r.top+r.height/2,{count:18,power:5});api.fx.sfx.star(i)},i*260))},350);
   api.dialog(`<h2>${t('Seviye')} ${L.n} ${t('tamam!')}</h2><div class="mg-stars">${[0,1,2].map(i=>`<i class="${i<stars?'on':''}"></i>`).join('')}</div><div class="mg-big">${score}</div>`,[{label:t('Sonraki seviye'),primary:true,run:()=>start(L.n+1)},{label:t('Tekrar'),run:()=>start(L.n)}]);
  }else{api.fx.sfx.lose();
   const why=score<L.target?`${t('Hedef')}: ${L.target}`:t('Görevler tamamlanmadı');
   api.dialog(`<h2>${t('Hamleler bitti')}</h2><p>${why}</p><div class="mg-big">${score}</div>`,[{label:t('Tekrar dene'),primary:true,run:()=>start(L.n)},{label:t('Çık'),run:api.exit}]);
  }
 }
 start=n=>{
  L=levelSpec(n);score=0;moves=L.moves;collected={};boardEl.replaceChildren();fill();drawAll();hud();busy=false;
  api.setSub(`${t('Seviye')} ${n}`);
  const goalText=L.goals.length?L.goals.map(g=>`<span class="mg-tile mg-inline">${tileFace(KIND[g.k])}</span>×${g.need}`).join(' · ')+` · ${t('ve')} ${L.target} ${t('puan')}`:`${L.target} ${t('puan')}`;
  api.dialog(`<h2>${t('Seviye')} ${n}</h2><p class="mg-goal-line">${goalText}</p><p>${L.moves} ${t('hamle')}</p>`,[{label:t('Başla'),primary:true}]);
 };
 // --- Girdi: kaydır ya da iki taşa sırayla dokun ---
 const at=e=>{const r=boardEl.getBoundingClientRect();return[Math.floor((e.clientX-r.left-6)/cell),Math.floor((e.clientY-r.top-6)/cell)]};
 let down=null;
 boardEl.addEventListener('pointerdown',e=>{if(busy)return;const [x,y]=at(e);if(x<0||y<0||x>=W||y>=H)return;down={x,y,cx:e.clientX,cy:e.clientY};boardEl.setPointerCapture?.(e.pointerId)});
 boardEl.addEventListener('pointermove',e=>{if(!down||busy)return;const dx=e.clientX-down.cx,dy=e.clientY-down.cy;if(Math.max(Math.abs(dx),Math.abs(dy))<cell*.35)return;
  const [tx,ty]=Math.abs(dx)>Math.abs(dy)?[down.x+Math.sign(dx),down.y]:[down.x,down.y+Math.sign(dy)];const d=down;down=null;if(tx>=0&&ty>=0&&tx<W&&ty<H)trySwap(d.x,d.y,tx,ty)});
 boardEl.addEventListener('pointerup',()=>{if(!down)return;const {x,y}=down;down=null;
  if(sel&&Math.abs(sel[0]-x)+Math.abs(sel[1]-y)===1){trySwap(sel[0],sel[1],x,y);return}
  boardEl.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'));sel=[x,y];el(grid[y][x]).classList.add('sel')});
 const onResize=()=>grid&&drawAll();addEventListener('resize',onResize);
 const pr=progress();api.setBest(pr.best);start(pr.level);
 return{destroy(){alive=false;removeEventListener('resize',onResize);root.remove()}};
}
