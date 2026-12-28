// Eşle: komşu iki taşı yer değiştir, aynı türden 3+ taş patlasın, üstten yenileri dökülsün.
// Özel taşlar: 4'lü → çizgi (ok), L/T → bomba, 5'li → Altılı küre. İki özel taş birleşince süper etki.
// Buz: altındaki taş patlayınca kırılır (bazı seviyelerde görev). Hedef tamamlanınca kalan hamleler
// özel taşa dönüşüp patlar ("Renk Şöleni").
import {tileFace} from './minigames.mjs';
import {COLORS} from './ui.mjs';
import {t} from './i18n.mjs';

const W=7,H=8;
// Her tür bir renk + kendi şekli: kırmızı kalp, mavi daire, sarı yıldız, yeşil yonca, mor üçgen, siyah kare
const KIND=[{c:0,s:2},{c:4,s:0},{c:2,s:3},{c:3,s:4},{c:5,s:5},{c:1,s:1}];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// Seviye tasarımı: sayıdan üretilir, aynı seviye herkes için aynı
function levelSpec(n){
 const kinds=n<4?4:n<12?5:6;
 const moves=Math.max(14,24-Math.floor(n/5));
 const target=Math.round((900+n*260)/50)*50;
 const goals=[];
 if(n%3===2)goals.push({k:n%kinds,need:12+Math.floor(n*1.2)});
 if(n%5===4)goals.push({k:(n+2)%kinds,need:10+n});
 // buz: 5. seviyeden sonra her 3 seviyeden biri
 let ice=null;
 if(n>=5&&n%3===0){const pat=(n/3)%3;ice=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const on=pat===0?(y>=H-3):pat===1?(Math.abs(x-3)+Math.abs(y-4)<=3):((x+y)%2===0&&y>=3);if(on)ice.push([x,y])}}
 return{n,kinds,moves,target,goals,ice,stars:[target,Math.round(target*1.5),target*2]};
}
// Özel taş yüzleri
const ARROW='<svg class="es-arrows" viewBox="0 0 40 40" aria-hidden="true"><path d="M3 20 10 13v4h20v-4l7 7-7 7v-4H10v4Z"/></svg>';
function specialFace(c){
 const col=COLORS[KIND[c.k].c];
 if(c.sp==='altili')return `<span class="es-orb"><i></i><svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#fff" d="M20 6 23.5 16.5 34 20 23.5 23.5 20 34 16.5 23.5 6 20 16.5 16.5Z"/></svg></span>`;
 if(c.sp==='bomb')return `<span class="es-bomb-body" style="--k:${col}"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="23" r="15.5" fill="#1d1530"/><circle cx="20" cy="23" r="14" fill="${col}"/><circle cx="20" cy="23" r="14" fill="url(#esBombHi)"/><path d="M11 27a10 10 0 0 0 17 0" stroke="#0003" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="23.5" y="4.5" width="8" height="7" rx="2" transform="rotate(30 27 8)" fill="#5d5470" stroke="#1d1530" stroke-width="1.5"/><path d="M30 6c3-4 6-3 7-1" stroke="#e8c98a" stroke-width="2" fill="none" stroke-linecap="round"/></svg><b class="es-fuse"></b></span>`;
 return tileFace(KIND[c.k])+`<span class="es-stripe es-${c.sp}">${ARROW}</span>`;
}

export function mount(api){
 const root=document.createElement('div');root.className='es-root';
 root.innerHTML=`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><radialGradient id="esBombHi" cx=".35" cy=".3" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></radialGradient></defs></svg><div class="es-hud"><div class="es-moves"><b id="esMoves">0</b><small>${t('hamle')}</small></div><div class="es-goals" id="esGoals"></div><div class="es-stars" id="esStars"><i></i><i></i><i></i><span id="esBar"></span></div></div><div class="es-board" id="esBoard"><div class="es-ice-layer" id="esIce"></div></div><p class="mg-hint">${t('İki komşu taşı kaydır. 4 taş: ok, L/T: bomba, 5 taş: Altılı küre. İki özel taşı birleştir!')}</p>`;
 api.stage.append(root);
 const boardEl=root.querySelector('#esBoard'),iceEl=root.querySelector('#esIce');
 let alive=true,busy=false,L,grid,ice,score,moves,collected,iceLeft,cascade,sel=null,start=null,uid=0,hintTimer=0,ended=false;
 const progress=()=>({level:1,stars:{},best:0,...api.load()});
 const kindOf=c=>c?.k;
 function make(k,sp=null){return{id:++uid,k,sp}}
 function randKind(){return Math.floor(Math.random()*L.kinds)}
 function fill(){
  grid=Array.from({length:H},()=>Array(W).fill(null));
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let k;do k=randKind();while((x>1&&grid[y][x-1].k===k&&grid[y][x-2].k===k)||(y>1&&grid[y-1][x].k===k&&grid[y-2][x].k===k));grid[y][x]=make(k)}
  if(!findMove())fill();
 }
 // --- Görünüm ---
 let cell=40;
 function geo(){const r=boardEl.clientWidth;cell=(r-12)/W;boardEl.style.height=cell*H+12+'px'}
 const px=(x,y)=>`translate(${6+x*cell}px,${6+y*cell}px)`;
 function el(c){let e=boardEl.querySelector(`.es-tile[data-id="${c.id}"]`);if(!e){e=document.createElement('div');e.className='es-tile';e.dataset.id=c.id;boardEl.append(e)}return e}
 function paint(c,x,y,from){
  const e=el(c);e.style.width=e.style.height=cell-4+'px';
  const key=c.k+(c.sp||'');
  if(e.dataset.face!==key){e.innerHTML=c.sp?specialFace(c):tileFace(KIND[c.k]);e.dataset.face=key;e.className='es-tile'+(c.sp?' es-special es-is-'+c.sp:'');e.style.setProperty('--k',COLORS[KIND[c.k].c])}
  if(from){e.style.transition='none';e.style.transform=px(from[0],from[1]);e.getBoundingClientRect();e.style.transition=''}
  e.style.transform=px(x,y);e.dataset.x=x;e.dataset.y=y;
 }
 function paintIce(){
  iceEl.innerHTML='';if(!ice)return;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(ice[y][x]){const d=document.createElement('i');d.className='es-ice'+(ice[y][x]>1?' thick':'');d.style.cssText=`width:${cell-2}px;height:${cell-2}px;transform:translate(${5+x*cell}px,${5+y*cell}px)`;iceEl.append(d)}
 }
 function drawAll(){geo();for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x])paint(grid[y][x],x,y);paintIce()}
 function hud(){
  root.querySelector('#esMoves').textContent=moves;api.setScore(score);
  const goals=L.goals.map(g=>{const left=Math.max(0,g.need-(collected[g.k]||0));return `<div class="es-goal${left?'':' done'}"><span class="mg-tile">${tileFace(KIND[g.k])}</span><b>${left||'✓'}</b></div>`});
  if(L.ice)goals.push(`<div class="es-goal es-goal-ice${iceLeft?'':' done'}"><span class="es-ice-icon"></span><b>${iceLeft||'✓'}</b></div>`);
  root.querySelector('#esGoals').innerHTML=goals.join('')||`<div class="es-goal es-target"><small>${t('Hedef')}</small><b>${L.target}</b></div>`;
  const pct=Math.min(100,score/L.stars[2]*100);root.querySelector('#esBar').style.width=pct+'%';
  root.querySelectorAll('#esStars i').forEach((s,i)=>{s.style.left=(L.stars[i]/L.stars[2]*100)+'%';const on=score>=L.stars[i];if(on&&!s.classList.contains('on')){const r=s.getBoundingClientRect();api.fx.explode(r.left+r.width/2,r.top+r.height/2,{count:12,power:3.5,ring:false,size:3});api.fx.sfx.star(i)}s.classList.toggle('on',on)});
 }
 const tileColor=k=>COLORS[KIND[k]?.c??0];
 const cellCenter=(x,y)=>{const r=boardEl.getBoundingClientRect();return{x:r.left+6+(x+.5)*cell,y:r.top+6+(y+.5)*cell}};
 // --- Kurallar ---
 function runs(){
  const out=[];
  for(let y=0;y<H;y++){let x=0;while(x<W){const k=kindOf(grid[y][x]);let e=x+1;while(e<W&&k!=null&&grid[y][x].sp!=='altili'&&kindOf(grid[y][e])===k&&grid[y][e].sp!=='altili')e++;if(e-x>=3)out.push({dir:'h',cells:[...Array(e-x).keys()].map(i=>[x+i,y])});x=e}}
  for(let x=0;x<W;x++){let y=0;while(y<H){const k=kindOf(grid[y][x]);let e=y+1;while(e<H&&k!=null&&grid[y][x].sp!=='altili'&&kindOf(grid[e][x])===k&&grid[e][x].sp!=='altili')e++;if(e-y>=3)out.push({dir:'v',cells:[...Array(e-y).keys()].map(i=>[x,y+i])});y=e}}
  return out;
 }
 function findMove(){
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(const [dx,dy] of [[1,0],[0,1]]){const x2=x+dx,y2=y+dy;if(x2>=W||y2>=H)continue;
   const a=grid[y][x],b=grid[y2][x2];if(a.sp&&b.sp||a.sp==='altili'||b.sp==='altili')return[[x,y],[x2,y2]];
   swapCells(x,y,x2,y2);const ok=runs().length>0;swapCells(x,y,x2,y2);if(ok)return[[x,y],[x2,y2]]}
  return null;
 }
 function swapCells(x1,y1,x2,y2){const a=grid[y1][x1];grid[y1][x1]=grid[y2][x2];grid[y2][x2]=a}
 // İpucu: 5 sn dokunulmazsa geçerli bir hamleyi salla
 function armHint(){clearTimeout(hintTimer);boardEl.querySelectorAll('.hint').forEach(e=>e.classList.remove('hint'));hintTimer=setTimeout(()=>{if(!alive||busy||ended||document.querySelector('#mgDialog[open]'))return armHint();const m=findMove();if(m)m.forEach(([x,y])=>el(grid[y][x]).classList.add('hint'))},5000)}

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
 function fireTrig(tr,cells){
  const p=cellCenter(tr.x,tr.y),r=boardEl.getBoundingClientRect();
  if(tr.sp==='row'){api.fx.beam({left:r.left,top:p.y-cell/2,width:r.width,height:cell},{dir:'h',color:tileColor(tr.k),life:20});api.fx.sfx.zap();return 90}
  if(tr.sp==='col'){api.fx.beam({left:p.x-cell/2,top:r.top,width:cell,height:r.height},{dir:'v',color:tileColor(tr.k),life:20});api.fx.sfx.zap();return 90}
  if(tr.sp==='bomb'){api.fx.blast(p.x,p.y,{color:tileColor(tr.k),power:.75,shakeEl:boardEl});return 110}
  if(tr.sp==='altili'){for(const o of cells)if(o.c.k===tr.k){const q=cellCenter(o.x,o.y);api.fx.bolt(p.x,p.y,q.x,q.y,{color:tileColor(tr.k),life:22})}api.fx.sfx.rainbow();api.fx.glow(p.x,p.y,{color:'#ffe27a',size:cell*2.2,life:24});return 260}
  return 0;
 }
 async function blast(set,created=[],trig=[]){
  cascade++;const keep=new Set(created.map(c=>c.x+','+c.y));let n=0;
  const cells=[];for(const key of set){if(keep.has(key))continue;const [x,y]=key.split(',').map(Number),c=grid[y][x];if(c)cells.push({x,y,c})}
  if(!cells.length&&!created.length)return;
  const cx=cells.reduce((a,o)=>a+o.x,0)/(cells.length||1),cy=cells.reduce((a,o)=>a+o.y,0)/(cells.length||1);
  let delay=0;for(const tr of trig)delay=Math.max(delay,fireTrig(tr,cells));
  cells.forEach(o=>el(o.c).classList.add('charge'));api.fx.go();
  await sleep(delay||90);
  const size=cell-4;
  cells.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
  let iceBroke=0;
  cells.forEach((o,i)=>{n++;collected[o.c.k]=(collected[o.c.k]||0)+1;const e=el(o.c),p=cellCenter(o.x,o.y);grid[o.y][o.x]=null;
   if(ice?.[o.y][o.x]){ice[o.y][o.x]--;if(!ice[o.y][o.x])iceLeft--;iceBroke++;setTimeout(()=>{api.fx.shatter(p.x,p.y,{size:size*1.05,color:'#9fe3ff',ivory:'#e8f8ff',power:.7,dust:false})},i*14+40)}
   setTimeout(()=>{if(!alive)return;e.remove();api.fx.shatter(p.x,p.y,{size,color:tileColor(o.c.k),power:.85+.1*Math.min(4,cascade),dust:i%4===0})},i*14)});
  if(iceBroke){setTimeout(()=>{paintIce();api.fx.sfx.crack()},80);api.fx.sfx.shatter(3)}
  api.fx.sfx.shatter(Math.min(5,Math.ceil(n/3)));api.fx.sfx.combo(Math.min(11,cascade+(n>4?1:0)));
  for(const c of created){const old=grid[c.y][c.x];grid[c.y][c.x]=make(old?.k??c.k,c.sp);if(old)el(old).remove();paint(grid[c.y][c.x],c.x,c.y);el(grid[c.y][c.x]).classList.add('born');
   const p=cellCenter(c.x,c.y);api.fx.ring(p.x,p.y,{r1:cell*1.4,color:c.sp==='altili'?'#ffe27a':tileColor(c.k),width:5,life:22});api.fx.glow(p.x,p.y,{color:'#ffffff',size:cell*1.2,life:16});api.fx.sfx.sparkle(c.sp==='altili'?6:3,c.sp==='altili'?2093:1568);
   if(c.sp==='altili')api.fx.text(p.x,p.y-cell*.6,t('Altılı küre!'),{size:20,color:'#ffe27a',rise:30});else if(c.sp==='bomb')api.fx.text(p.x,p.y-cell*.6,t('Bomba!'),{size:20,color:'#ff9ad0',rise:30})}
  const gain=n*10*cascade+created.length*50+iceBroke*30;score+=gain;
  if(n){const p=cellCenter(cx,cy);api.fx.text(p.x,p.y,'+'+gain,{size:n>5?36:28,color:cascade>1?'#ffe27a':'#fff'});
   if(n>=6)api.fx.shake(boardEl,2+Math.min(6,n/3),240);
   if(cascade===2)api.fx.text(cellCenter(W/2-.5,H/2).x,cellCenter(0,1).y,`${t('Zincir')} ×2`,{size:26,color:'#7fd3ff',rise:30});
   if(!ended){if(cascade===3)api.fx.banner(t('Harika!'),{tone:'blue',ms:950});if(cascade===4)api.fx.banner(t('Süper!'),{tone:'green',ms:950});if(cascade>=5)api.fx.banner(t('Muhteşem!'),{tone:'rainbow',ms:1000})}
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
 // İki özel taş birleşimi
 async function combo(a,b,x1,y1,x2,y2){
  const p=cellCenter(x2,y2),set=new Set([x1+','+y1,x2+','+y2]),add=(x,y)=>{if(x>=0&&y>=0&&x<W&&y<H)set.add(x+','+y)};
  const sps=[a.sp,b.sp].sort().join('+'),trig=[];
  api.fx.glow(p.x,p.y,{color:'#ffffff',size:cell*3,life:20});api.fx.sfx.whoosh();api.fx.shake(boardEl,4,240);
  const strip=()=>{a.sp=null;b.sp=null};
  if(sps==='altili+altili'){api.fx.banner(t('Tahta temizliği!'),{tone:'rainbow'});for(let y=0;y<H;y++)for(let x=0;x<W;x++)add(x,y);api.fx.flash({color:'#ffffff',a:.5,life:16});api.fx.sfx.boom(1.3);strip();await blast(set,[],[]);return}
  if(a.sp==='altili'||b.sp==='altili'){
   const other=a.sp==='altili'?b:a,orb=a.sp==='altili'?[x1,y1]:[x2,y2],kind=other.k,into=other.sp;
   api.fx.banner(into==='bomb'?t('Bomba yağmuru!'):t('Ok fırtınası!'),{tone:'rainbow'});
   const targets=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++){const c=grid[y][x];if(c&&c.k===kind&&c!==other){targets.push([x,y]);c.sp=into==='bomb'?'bomb':(Math.random()<.5?'row':'col');paint(c,x,y);const q=cellCenter(x,y),o=cellCenter(orb[0],orb[1]);api.fx.bolt(o.x,o.y,q.x,q.y,{color:tileColor(kind),life:26})}}
   api.fx.sfx.rainbow();await sleep(450);
   const s=new Set([orb.join(','),(other===a?[x1,y1]:[x2,y2]).join(','),...targets.map(q=>q.join(','))]);grid[orb[1]][orb[0]].sp=null;
   await blast(expand(s,trig),[],trig);return;
  }
  if(sps==='bomb+bomb'){api.fx.banner(t('Dev patlama!'),{tone:'gold'});for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)add(x2+dx,y2+dy);api.fx.blast(p.x,p.y,{color:'#ff4fa3',power:1.3,shakeEl:boardEl});strip();await blast(expand(set,trig),[],trig);return}
  if(a.sp==='bomb'||b.sp==='bomb'){api.fx.banner(t('Dev ok!'),{tone:'gold'});for(let d=-1;d<=1;d++){for(let x=0;x<W;x++)add(x,y2+d);for(let y=0;y<H;y++)add(x2+d,y)}
   const r=boardEl.getBoundingClientRect();for(let d=-1;d<=1;d++){api.fx.beam({left:r.left,top:p.y+d*cell-cell/2,width:r.width,height:cell},{dir:'h',color:'#ffb347',life:24});api.fx.beam({left:p.x+d*cell-cell/2,top:r.top,width:cell,height:r.height},{dir:'v',color:'#ffb347',life:24})}api.fx.sfx.zap();api.fx.sfx.boom(1);strip();await blast(expand(set,trig),[],trig);return}
  // ok + ok: artı şeklinde
  api.fx.banner(t('Çapraz ok!'),{tone:'blue',ms:950});for(let x=0;x<W;x++)add(x,y2);for(let y=0;y<H;y++)add(x2,y);
  const r=boardEl.getBoundingClientRect();api.fx.beam({left:r.left,top:p.y-cell/2,width:r.width,height:cell},{dir:'h',color:'#7fd3ff',life:22});api.fx.beam({left:p.x-cell/2,top:r.top,width:cell,height:r.height},{dir:'v',color:'#7fd3ff',life:22});api.fx.sfx.zap();
  strip();await blast(expand(set,trig),[],trig);
 }
 async function trySwap(x1,y1,x2,y2){
  if(busy||moves<=0||ended)return;busy=true;sel=null;armHint();boardEl.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'));
  const a=grid[y1][x1],b=grid[y2][x2];swapCells(x1,y1,x2,y2);paint(a,x2,y2);paint(b,x1,y1);api.fx.sfx.swap();await sleep(170);
  cascade=0;
  if(a.sp&&b.sp){moves--;hud();await combo(a,b,x2,y2,x1,y1);await resolve()}
  else if(a.sp==='altili'||b.sp==='altili'){
   moves--;const other=a.sp==='altili'?b:a,set=new Set(),ox=a.sp==='altili'?x2:x1,oy=a.sp==='altili'?y2:y1;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x].k===other.k)set.add(x+','+y);set.add(ox+','+oy);
   api.fx.banner(t('Altılı!'),{tone:'rainbow'});api.fx.flash({color:'#ffe27a',a:.25,life:14});api.fx.confetti({count:50});api.fx.shake(boardEl,6,320);
   const orb=grid[oy][ox];orb.sp=null;const trig=[{sp:'altili',x:ox,y:oy,k:other.k}];const all=expand(set,trig);await blast(all,[],trig);await resolve();
  }else if(runs().length){moves--;await resolve([x2,y2],[x1,y1])}
  else{swapCells(x1,y1,x2,y2);paint(a,x1,y1);paint(b,x2,y2);api.haptic(10);api.fx.sfx.invalid();[a,b].forEach(c=>{const e=el(c);e.classList.remove('nope');void e.offsetWidth;e.classList.add('nope')});await sleep(220)}
  hud();
  if(!findMove()){api.fx.banner(t('Karıştırılıyor'),{tone:'blue',ms:900});api.fx.sfx.whoosh();await sleep(500);shuffle()}
  busy=false;check();
 }
 function shuffle(){const all=grid.flat();do{for(let i=all.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[all[i],all[j]]=[all[j],all[i]]}for(let y=0;y<H;y++)for(let x=0;x<W;x++)grid[y][x]=all[y*W+x]}while(runs().length||!findMove());drawAll()}
 const goalsDone=()=>L.goals.every(g=>(collected[g.k]||0)>=g.need)&&(!L.ice||iceLeft<=0);
 function check(){
  if(ended)return;
  const won=score>=L.target&&goalsDone();
  if(won)return celebrateRest();
  if(moves<=0)finish(false);
 }
 // Renk Şöleni: kalan her hamle bir özel taşa dönüşür, sonra hepsi patlar
 async function celebrateRest(){
  ended=true;busy=true;clearTimeout(hintTimer);
  if(moves>0){
   api.fx.banner(t('Renk Şöleni!'),{tone:'rainbow',sub:`${moves} ${t('hamle')} → ${t('bonus')}`});api.fx.sfx.levelUp();await sleep(900);
   while(moves>0&&alive){
    const pool=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x]&&!grid[y][x].sp)pool.push([x,y]);if(!pool.length)break;
    const [x,y]=pool[Math.floor(Math.random()*pool.length)],c=grid[y][x];c.sp=Math.random()<.5?'row':'col';paint(c,x,y);el(c).classList.add('born');
    const q=cellCenter(x,y),m=root.querySelector('#esMoves').getBoundingClientRect();api.fx.bolt(m.left+m.width/2,m.top+m.height/2,q.x,q.y,{color:'#ffe27a',life:14});api.fx.sfx.pop(1+(L.moves-moves)*.03);
    moves--;score+=60;hud();await sleep(110);
   }
   await sleep(250);
   for(;;){const sp=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(grid[y][x]?.sp)sp.push(x+','+y);if(!sp.length||!alive)break;cascade=0;const trig=[];await blast(expand(new Set(sp),trig),[],trig);await resolve()}
  }
  finish(true);
 }
 function finish(won){
  if(!alive)return;ended=true;busy=true;clearTimeout(hintTimer);const pr=progress(),stars=L.stars.filter(s=>score>=s).length;
  if(won){pr.stars[L.n]=Math.max(pr.stars[L.n]||0,stars);pr.level=Math.max(pr.level,L.n+1)}pr.best=Math.max(pr.best,score);api.save(pr);api.setBest(pr.best);
  if(won){api.fx.sfx.win();api.fx.confetti({count:110});setTimeout(()=>{if(!alive)return;[...document.querySelectorAll('#mgDialog .mg-stars i.on')].forEach((s,i)=>setTimeout(()=>{const r=s.getBoundingClientRect();api.fx.explode(r.left+r.width/2,r.top+r.height/2,{count:18,power:5});api.fx.sfx.star(i)},i*260))},350);
   api.dialog(`<h2>${t('Seviye')} ${L.n} ${t('tamam!')}</h2><div class="mg-stars">${[0,1,2].map(i=>`<i class="${i<Math.max(1,stars)?'on':''}"></i>`).join('')}</div><div class="mg-big">${score}</div>`,[{label:t('Sonraki seviye'),primary:true,run:()=>start(L.n+1)},{label:t('Tekrar'),run:()=>start(L.n)}]);
  }else{api.fx.sfx.lose();
   const why=score<L.target?`${t('Hedef')}: ${L.target}`:t('Görevler tamamlanmadı');
   api.dialog(`<h2>${t('Hamleler bitti')}</h2><p>${why}</p><div class="mg-big">${score}</div>`,[{label:t('Tekrar dene'),primary:true,run:()=>start(L.n)},{label:t('Çık'),run:api.exit}]);
  }
 }
 start=n=>{
  L=levelSpec(n);score=0;moves=L.moves;collected={};ended=false;
  ice=L.ice?Array.from({length:H},()=>Array(W).fill(0)):null;iceLeft=0;if(ice)for(const [x,y] of L.ice){ice[y][x]=n>=15&&(x+y)%3===0?2:1;iceLeft++}
  boardEl.querySelectorAll('.es-tile').forEach(e=>e.remove());fill();drawAll();hud();busy=false;armHint();
  api.setSub(`${t('Seviye')} ${n}`);
  const parts=L.goals.map(g=>`<span class="mg-tile mg-inline">${tileFace(KIND[g.k])}</span>×${g.need}`);if(L.ice)parts.push(`<span class="es-ice-icon mg-inline"></span>×${iceLeft} ${t('buz')}`);
  const goalText=(parts.length?parts.join(' · ')+` · ${t('ve')} `:'')+`${L.target} ${t('puan')}`;
  api.dialog(`<h2>${t('Seviye')} ${n}</h2><p class="mg-goal-line">${goalText}</p><p>${L.moves} ${t('hamle')}</p>${L.ice?`<p class="mg-note">${t('Buzlu karelerdeki taşları patlat, buz kırılsın.')}</p>`:''}`,[{label:t('Başla'),primary:true}]);
 };
 // --- Girdi: kaydır ya da iki taşa sırayla dokun ---
 const at=e=>{const r=boardEl.getBoundingClientRect();return[Math.floor((e.clientX-r.left-6)/cell),Math.floor((e.clientY-r.top-6)/cell)]};
 let down=null;
 boardEl.addEventListener('pointerdown',e=>{if(busy||ended)return;const [x,y]=at(e);if(x<0||y<0||x>=W||y>=H)return;down={x,y,cx:e.clientX,cy:e.clientY};boardEl.setPointerCapture?.(e.pointerId);armHint()});
 boardEl.addEventListener('pointermove',e=>{if(!down||busy)return;const dx=e.clientX-down.cx,dy=e.clientY-down.cy;if(Math.max(Math.abs(dx),Math.abs(dy))<cell*.35)return;
  const [tx,ty]=Math.abs(dx)>Math.abs(dy)?[down.x+Math.sign(dx),down.y]:[down.x,down.y+Math.sign(dy)];const d=down;down=null;if(tx>=0&&ty>=0&&tx<W&&ty<H)trySwap(d.x,d.y,tx,ty)});
 boardEl.addEventListener('pointerup',()=>{if(!down)return;const {x,y}=down;down=null;
  if(sel&&Math.abs(sel[0]-x)+Math.abs(sel[1]-y)===1){trySwap(sel[0],sel[1],x,y);return}
  boardEl.querySelectorAll('.sel').forEach(e=>e.classList.remove('sel'));sel=[x,y];el(grid[y][x]).classList.add('sel');api.fx.sfx.tick(1.2)});
 const onResize=()=>grid&&drawAll();addEventListener('resize',onResize);
 const pr=progress();api.setBest(pr.best);start(pr.level);
 return{destroy(){alive=false;clearTimeout(hintTimer);removeEventListener('resize',onResize);root.remove()},_dbg:{get grid(){return grid},paint,get L(){return L},trySwap,start,get ice(){return ice}}};
}
