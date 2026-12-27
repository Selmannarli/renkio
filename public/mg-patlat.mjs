// Patlat: 8×8 tahtaya taş parçalarını sürükle; dolan satır/sütun patlar.
// Satırın hepsi aynı renk ya da aynı şekilse "Altılı ×3".
import {tileFace} from './minigames.mjs';
import {t} from './i18n.mjs';

const N=8;
const POLY=[[[0,0]],[[0,0],[1,0]],[[0,0],[0,1]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[0,1]],[[0,0],[1,0],[1,1]],[[1,0],[0,1],[1,1]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[0,1],[0,2],[1,2]],[[1,0],[1,1],[1,2],[0,2]],[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]];
const rnd=n=>Math.floor(Math.random()*n);
const center=el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}};

export function mount(api){
 const root=document.createElement('div');root.className='pt-root';
 root.innerHTML=`<div class="pt-combo" id="ptCombo"></div><div class="pt-board" id="ptBoard" aria-label="${t('Oyun tahtası')}"></div><div class="pt-tray" id="ptTray"></div><p class="mg-hint">${t('Satır ya da sütunu doldur, patlasın. Hepsi aynı renk ya da aynı şekilse Altılı ×3!')}</p>`;
 api.stage.append(root);
 const boardEl=root.querySelector('#ptBoard'),trayEl=root.querySelector('#ptTray'),comboEl=root.querySelector('#ptCombo');
 const saved=api.load();let S,drag=null,hand=null,alive=true;

 function piece(easy){
  const cells=easy?POLY[1]:POLY[rnd(POLY.length)],byColor=Math.random()<.5,fixed=rnd(6);
  return{cells,tiles:cells.map(()=>byColor?{c:fixed,s:rnd(6)}:{c:rnd(6),s:fixed}),used:false};
 }
 function newGame(){
  const board=Array.from({length:N},()=>Array(N).fill(null));
  const c=rnd(6);for(let x=0;x<N;x++)if(x<3||x>4)board[N-1][x]={c,s:rnd(6)};
  S={board,pieces:[],score:0,combo:0,best:api.load().best||0};
  deal(true);render();api.setScore(0);api.setBest(S.best);
  if(!saved.seen)setTimeout(showHand,700);
 }
 function deal(first){
  S.pieces=[piece(first),piece(),piece()];
  if(first){const c=S.board[N-1][0].c;S.pieces[0].tiles=S.pieces[0].tiles.map(()=>({c,s:rnd(6)}))}
 }
 const fits=(p,x0,y0)=>p.cells.every(([dx,dy])=>{const x=x0+dx,y=y0+dy;return x>=0&&y>=0&&x<N&&y<N&&!S.board[y][x]});
 const anyFit=p=>{for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(fits(p,x,y))return true;return false};
 function after(p,x0,y0){
  const b=S.board.map(r=>r.slice());p.cells.forEach(([dx,dy],i)=>b[y0+dy][x0+dx]=p.tiles[i]);
  const rows=[],cols=[];for(let y=0;y<N;y++)if(b[y].every(Boolean))rows.push(y);for(let x=0;x<N;x++)if(b.every(r=>r[x]))cols.push(x);
  return{b,rows,cols};
 }
 function bonus(tiles){
  const same=k=>tiles.every(q=>q[k]===tiles[0][k]);
  if(same('c'))return{mult:3,label:t('Renk altılısı!')};if(same('s'))return{mult:3,label:t('Şekil altılısı!')};
  const most=k=>Math.max(...[0,1,2,3,4,5].map(v=>tiles.filter(q=>q[k]===v).length));
  return Math.max(most('c'),most('s'))>=6?{mult:2,label:t('Altılı!')}:{mult:1,label:''};
 }
 const cellAt=(x,y)=>boardEl.children[y*N+x];
 function render(){
  boardEl.innerHTML=S.board.map((r,y)=>r.map((q,x)=>`<div class="pt-cell">${q?`<div class="mg-tile">${tileFace(q)}</div>`:''}</div>`).join('')).join('');
  const cell=Math.min(36,(trayEl.clientWidth/3-22)/4);
  trayEl.innerHTML=S.pieces.map((p,i)=>{const w=Math.max(...p.cells.map(c=>c[0]))+1,h=Math.max(...p.cells.map(c=>c[1]))+1;
   return `<div class="pt-piece${p.used?' used':''}${!p.used&&!anyFit(p)?' nofit':''}" data-i="${i}" style="--s:${cell}px;grid-template-columns:repeat(${w},${cell}px);grid-template-rows:repeat(${h},${cell}px)">${p.cells.map(([x,y],k)=>`<div class="mg-tile" style="grid-column:${x+1};grid-row:${y+1}">${tileFace(p.tiles[k])}</div>`).join('')}</div>`}).join('');
 }
 function clearPreview(){boardEl.querySelectorAll('.ghost').forEach(n=>n.remove());boardEl.querySelectorAll('.hl,.clear').forEach(n=>n.classList.remove('hl','clear'))}
 function preview(){
  clearPreview();if(!drag.at)return;const [x0,y0]=drag.at;
  drag.p.cells.forEach(([dx,dy],k)=>{const c=cellAt(x0+dx,y0+dy);c.classList.add('hl');c.insertAdjacentHTML('beforeend',`<div class="mg-tile ghost">${tileFace(drag.p.tiles[k])}</div>`)});
  const {rows,cols}=after(drag.p,x0,y0);rows.forEach(y=>{for(let x=0;x<N;x++)cellAt(x,y).classList.add('clear')});cols.forEach(x=>{for(let y=0;y<N;y++)cellAt(x,y).classList.add('clear')});
 }
 function down(e){
  const el=e.target.closest('.pt-piece');if(!el||el.classList.contains('used'))return;e.preventDefault();hideHand();
  const p=S.pieces[+el.dataset.i],size=boardEl.children[0].getBoundingClientRect().width;
  const w=Math.max(...p.cells.map(c=>c[0]))+1,h=Math.max(...p.cells.map(c=>c[1]))+1;
  const g=document.createElement('div');g.className='pt-drag';g.style.gridTemplateColumns=`repeat(${w},${size}px)`;g.style.gridTemplateRows=`repeat(${h},${size}px)`;
  g.innerHTML=p.cells.map(([x,y],k)=>`<div class="mg-tile" style="grid-column:${x+1};grid-row:${y+1}">${tileFace(p.tiles[k])}</div>`).join('');
  document.body.append(g);el.classList.add('lifted');drag={i:+el.dataset.i,p,el,g,size,w,h,at:null};move(e);api.tone(520,0,.04);
 }
 function move(e){
  if(!drag)return;const {g,size,w,h}=drag,gap=3,pw=w*size+(w-1)*gap,ph=h*size+(h-1)*gap;
  const left=e.clientX-pw/2,top=e.clientY-ph-64;g.style.transform=`translate(${left}px,${top}px)`;
  const r=boardEl.getBoundingClientRect(),pad=parseFloat(getComputedStyle(boardEl).paddingLeft)||7,step=(r.width-pad*2)/N;
  const x0=Math.round((left+size/2-r.left-pad)/step-.5),y0=Math.round((top+size/2-r.top-pad)/step-.5);
  const at=fits(drag.p,x0,y0)?[x0,y0]:null;if(String(at)!==String(drag.at)){drag.at=at;preview()}
 }
 function up(){
  if(!drag)return;const d=drag;drag=null;d.g.remove();d.el.classList.remove('lifted');
  if(!d.at){clearPreview();return}place(d.p,...d.at);
 }
 function place(p,x0,y0){
  const {b,rows,cols}=after(p,x0,y0);S.board=b;p.used=true;S.score+=p.cells.length;render();
  p.cells.forEach(([dx,dy])=>cellAt(x0+dx,y0+dy).firstElementChild?.classList.add('in'));api.tone(330,0,.06);api.haptic(8);
  const lines=[...rows.map(y=>({tiles:b[y],cells:[...Array(N).keys()].map(x=>[x,y])})),...cols.map(x=>({tiles:b.map(r=>r[x]),cells:[...Array(N).keys()].map(y=>[x,y])}))];
  if(lines.length){
   S.combo++;let gain=0,big='';for(const L of lines){const bo=bonus(L.tiles);gain+=N*10*bo.mult;if(bo.label)big=bo.label}
   gain=Math.round(gain*lines.length*(1+.5*(S.combo-1)));S.score+=gain;
   const kill=new Set();lines.forEach(L=>L.cells.forEach(([x,y])=>kill.add(y*N+x)));
   kill.forEach(k=>boardEl.children[k].firstElementChild?.classList.add('boom'));
   const mid=center(cellAt(...lines[0].cells[N>>1]));api.fx.explode(mid.x,mid.y,{count:big?40:24,power:big?8:6});api.fx.float(mid.x,mid.y-20,'+'+gain);
   if(big){const c=center(boardEl);api.fx.float(c.x,c.y-30,big,'level-float-big');api.fx.confetti({count:70})}
   else if(lines.length>1){const c=center(boardEl);api.fx.float(c.x,c.y-30,lines.length+' '+t('satır!'),'level-float-big')}
   comboEl.textContent=S.combo>1?`${t('Kombo')} ×${S.combo}`:'';comboEl.classList.toggle('on',S.combo>1);
   api.fx.chime(Math.min(3,lines.length-1+(big?1:0)));api.haptic(big?[30,40,60]:25);
   setTimeout(()=>{if(!alive)return;kill.forEach(k=>{S.board[Math.floor(k/N)][k%N]=null});settle()},430);
  }else{S.combo=0;comboEl.classList.remove('on');settle()}
  api.setScore(S.score);
 }
 function settle(){
  if(S.pieces.every(p=>p.used))deal(false);
  if(S.score>S.best){S.best=S.score;api.setBest(S.best)}api.save({best:S.best,seen:true});render();
  if(!S.pieces.some(p=>!p.used&&anyFit(p)))setTimeout(over,500);
 }
 function over(){
  if(!alive)return;const rec=S.score>=S.best&&S.score>0;api.fx.sad();
  api.dialog(`<h2>${t('Yer kalmadı')}</h2><p>${t('Skorun')}</p><div class="mg-big">${S.score}</div><p>${rec?t('Yeni rekor!'):t('En iyi')+': '+S.best}</p>`,[{label:t('Yeniden oyna'),primary:true,run:newGame},{label:t('Çık'),run:api.exit}]);
  if(rec)api.fx.fireworks(3);
 }
 function showHand(){
  const p=trayEl.querySelector('.pt-piece[data-i="0"]');if(!p)return;const a=p.getBoundingClientRect(),tg=cellAt(3,N-1).getBoundingClientRect();
  hand=document.createElement('div');hand.className='pt-hand';document.body.append(hand);
  const go=()=>{if(!hand)return;hand.style.transition='none';hand.style.transform=`translate(${a.left+a.width/2-22}px,${a.top+a.height/2-22}px)`;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!hand)return;hand.style.transition='transform .9s ease-in-out';hand.style.transform=`translate(${tg.right-22}px,${tg.top+tg.height/2+30}px)`}))};
  go();hand.timer=setInterval(go,1500);
 }
 function hideHand(){if(hand){clearInterval(hand.timer);hand.remove();hand=null}}
 trayEl.addEventListener('pointerdown',down);
 addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 const onResize=()=>S&&render();addEventListener('resize',onResize);
 newGame();
 return{destroy(){alive=false;hideHand();drag?.g.remove();drag=null;removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);removeEventListener('resize',onResize);root.remove()}};
}
