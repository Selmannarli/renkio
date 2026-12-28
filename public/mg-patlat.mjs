// Patlat: 8×8 tahtaya taş parçalarını sürükle; dolan satır/sütun patlar.
// Satırın hepsi aynı renk ya da aynı şekilse "Altılı ×3".
import {tileFace} from './minigames.mjs';
import {COLORS} from './ui.mjs';
import {t} from './i18n.mjs';

const N=8;
const POLY=[[[0,0]],[[0,0],[1,0]],[[0,0],[0,1]],[[0,0],[1,0],[2,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[0,1]],[[0,0],[1,0],[1,1]],[[1,0],[0,1],[1,1]],[[0,0],[1,0],[0,1],[1,1]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[0,1],[0,2],[1,2]],[[1,0],[1,1],[1,2],[0,2]],[[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]];
const rnd=n=>Math.floor(Math.random()*n);
const spHTML=q=>q?.sp==='bomb'?'<span class="pt-bomb"></span>':q?.sp==='star'?'<span class="pt-star"></span>':'';
const tileCls=q=>'mg-tile'+(q?.sp?' pt-sp pt-sp-'+q.sp:'');
const center=el=>{const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}};

export function mount(api){
 const root=document.createElement('div');root.className='pt-root';
 root.innerHTML=`<div class="pt-combo" id="ptCombo"></div><div class="pt-board" id="ptBoard" aria-label="${t('Oyun tahtası')}"></div><div class="pt-tray" id="ptTray"></div><div class="pt-tools"><button class="pt-refresh" id="ptRefresh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg><span>${t('Yenile')}</span><b id="ptTokens">1</b></button></div><p class="mg-hint">${t('Satır ya da sütunu doldur, patlasın. Hepsi aynı renk ya da şekil: Altılı ×3! Bomba taşı etrafını da patlatır, yıldız puanı katlar.')}</p>`;
 api.stage.append(root);
 const boardEl=root.querySelector('#ptBoard'),trayEl=root.querySelector('#ptTray'),comboEl=root.querySelector('#ptCombo');
 const saved=api.load();let S,drag=null,hand=null,alive=true;

 function piece(easy){
  const cells=easy?POLY[1]:POLY[rnd(POLY.length)],byColor=Math.random()<.5,fixed=rnd(6);
  const tiles=cells.map(()=>byColor?{c:fixed,s:rnd(6)}:{c:rnd(6),s:fixed});
  if(!easy&&S&&S.score>120&&Math.random()<.16){const q=tiles[rnd(tiles.length)];q.sp=Math.random()<.5?'bomb':'star'}
  return{cells,tiles,used:false};
 }
 function newGame(){
  const board=Array.from({length:N},()=>Array(N).fill(null));
  const c=rnd(6);for(let x=0;x<N;x++)if(x<3||x>4)board[N-1][x]={c,s:rnd(6)};
  S={board,pieces:[],score:0,combo:0,best:api.load().best||0,tokens:1,linesTotal:0};paintTokens();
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
  boardEl.innerHTML=S.board.map((r,y)=>r.map((q,x)=>`<div class="pt-cell">${q?`<div class="${tileCls(q)}">${tileFace(q)}${spHTML(q)}</div>`:''}</div>`).join('')).join('');
  const cell=Math.min(36,(trayEl.clientWidth/3-22)/4);
  trayEl.innerHTML=S.pieces.map((p,i)=>{const w=Math.max(...p.cells.map(c=>c[0]))+1,h=Math.max(...p.cells.map(c=>c[1]))+1;
   return `<div class="pt-piece${p.used?' used':''}${!p.used&&!anyFit(p)?' nofit':''}" data-i="${i}" style="--s:${cell}px;grid-template-columns:repeat(${w},${cell}px);grid-template-rows:repeat(${h},${cell}px)">${p.cells.map(([x,y],k)=>`<div class="${tileCls(p.tiles[k])}" style="grid-column:${x+1};grid-row:${y+1}">${tileFace(p.tiles[k])}${spHTML(p.tiles[k])}</div>`).join('')}</div>`}).join('');
 }
 function clearPreview(){boardEl.querySelectorAll('.ghost').forEach(n=>n.remove());boardEl.querySelectorAll('.hl,.clear').forEach(n=>n.classList.remove('hl','clear'))}
 function preview(){
  clearPreview();if(!drag.at)return;const [x0,y0]=drag.at;
  drag.p.cells.forEach(([dx,dy],k)=>{const c=cellAt(x0+dx,y0+dy);c.classList.add('hl');c.insertAdjacentHTML('beforeend',`<div class="${tileCls(drag.p.tiles[k])} ghost">${tileFace(drag.p.tiles[k])}${spHTML(drag.p.tiles[k])}</div>`)});
  const {rows,cols}=after(drag.p,x0,y0);rows.forEach(y=>{for(let x=0;x<N;x++)cellAt(x,y).classList.add('clear')});cols.forEach(x=>{for(let y=0;y<N;y++)cellAt(x,y).classList.add('clear')});
 }
 function down(e){
  const el=e.target.closest('.pt-piece');if(!el||el.classList.contains('used'))return;e.preventDefault();hideHand();
  const p=S.pieces[+el.dataset.i],size=boardEl.children[0].getBoundingClientRect().width;
  const w=Math.max(...p.cells.map(c=>c[0]))+1,h=Math.max(...p.cells.map(c=>c[1]))+1;
  const g=document.createElement('div');g.className='pt-drag';g.style.gridTemplateColumns=`repeat(${w},${size}px)`;g.style.gridTemplateRows=`repeat(${h},${size}px)`;
  g.innerHTML=p.cells.map(([x,y],k)=>`<div class="${tileCls(p.tiles[k])}" style="grid-column:${x+1};grid-row:${y+1}">${tileFace(p.tiles[k])}${spHTML(p.tiles[k])}</div>`).join('');
  document.body.append(g);el.classList.add('lifted');drag={i:+el.dataset.i,p,el,g,size,w,h,at:null};move(e);api.fx.sfx.lift();api.haptic(6);
 }
 function move(e){
  if(!drag)return;const {g,size,w,h}=drag,gap=3,pw=w*size+(w-1)*gap,ph=h*size+(h-1)*gap;
  const left=e.clientX-pw/2,top=e.clientY-ph-64;g.style.transform=`translate(${left}px,${top}px)`;
  const r=boardEl.getBoundingClientRect(),pad=parseFloat(getComputedStyle(boardEl).paddingLeft)||7,step=(r.width-pad*2)/N;
  const x0=Math.round((left+size/2-r.left-pad)/step-.5),y0=Math.round((top+size/2-r.top-pad)/step-.5);
  const at=fits(drag.p,x0,y0)?[x0,y0]:null;if(String(at)!==String(drag.at)){drag.at=at;preview();if(at)api.fx.sfx.tick(.9+.02*(x0+y0))}
 }
 function up(){
  if(!drag)return;const d=drag;drag=null;d.g.remove();d.el.classList.remove('lifted');
  if(!d.at){clearPreview();d.el.classList.remove('back');void d.el.offsetWidth;d.el.classList.add('back');api.fx.sfx.invalid();return}place(d.p,...d.at);
 }
 function place(p,x0,y0){
  const {b,rows,cols}=after(p,x0,y0);S.board=b;p.used=true;S.score+=p.cells.length;render();
  const placed=p.cells.map(([dx,dy])=>cellAt(x0+dx,y0+dy));placed.forEach((c,i)=>{const t=c.firstElementChild;if(t){t.style.setProperty('--d',i*18+'ms');t.classList.add('in')}});
  const pc=placed.map(center),mx=pc.reduce((a,q)=>a+q.x,0)/pc.length,my=pc.reduce((a,q)=>a+q.y,0)/pc.length;
  api.fx.sfx.land(1+.05*p.cells.length);api.haptic(10);api.fx.smoke(mx,my+10,{count:4,size:8,color:'#cdb8f5'});api.fx.go();api.fx.shake(boardEl,2,140);
  const lines=[...rows.map(y=>({dir:'h',tiles:b[y],cells:[...Array(N).keys()].map(x=>[x,y])})),...cols.map(x=>({dir:'v',tiles:b.map(r=>r[x]),cells:[...Array(N).keys()].map(y=>[x,y])}))];
  if(lines.length){
   S.combo++;let gain=0,big='';for(const L of lines){const bo=bonus(L.tiles);gain+=N*10*bo.mult;if(bo.label)big=bo.label}
   const kill=new Map();lines.forEach(L=>L.cells.forEach(([x,y])=>kill.set(y*N+x,[x,y])));
   // bomba taşları çevresini de patlatır (zincirleme), yıldızlar puanı katlar
   const bombs=[],q=[...kill.values()];while(q.length){const [x,y]=q.pop(),t0=b[y][x];if(t0?.sp!=='bomb'||bombs.some(o=>o[0]===x&&o[1]===y))continue;bombs.push([x,y]);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,c=y+dy;if(a<0||c<0||a>=N||c>=N||!b[c][a])continue;const k=c*N+a;if(!kill.has(k)){kill.set(k,[a,c]);q.push([a,c])}}}
   const stars=[...kill.values()].filter(([x,y])=>b[y][x]?.sp==='star').length;
   gain=Math.round(gain*lines.length*(1+.5*(S.combo-1)))+bombs.length*60;if(stars)gain*=Math.min(4,2**stars);
   const after2=b.map(r=>r.slice());kill.forEach(([x,y])=>{after2[y][x]=null});const perfect=after2.every(r=>r.every(v=>!v));if(perfect)gain+=600;
   S.score+=gain;S.linesTotal+=lines.length;const earned=Math.floor(S.linesTotal/6)-Math.floor((S.linesTotal-lines.length)/6);if(earned>0&&S.tokens<3){S.tokens=Math.min(3,S.tokens+earned);setTimeout(()=>{paintTokens(true)},700)}
   const order=[...kill.values()].map(([x,y])=>{const c=cellAt(x,y),q=center(c);return{x,y,c,q,d:Math.hypot(q.x-mx,q.y-my)}}).sort((a,b)=>a.d-b.d);
   // 1) şarj: taşlar parlar, satır boyunca ışın, çatlak sesi
   order.forEach(o=>o.c.firstElementChild?.classList.add('charge'));
   lines.forEach(L=>{const a=cellAt(...L.cells[0]).getBoundingClientRect(),z=cellAt(...L.cells[N-1]).getBoundingClientRect();api.fx.beam({left:a.left,top:a.top,width:z.right-a.left,height:z.bottom-a.top},{dir:L.dir,color:big?'#b388ff':'#ffe27a'})});
   api.fx.sfx.crack();api.fx.go();
   const size=order[0].c.getBoundingClientRect().width;
   setTimeout(()=>{if(!alive)return;
    order.forEach((o,i)=>setTimeout(()=>{if(!alive)return;const q=S.board[o.y][o.x];api.fx.crack(o.q.x,o.q.y,size*.9,{life:8});o.c.firstElementChild?.classList.add('gone');
     api.fx.shatter(o.q.x,o.q.y,{size:size*.9,color:q?COLORS[q.c]:'#ffd34d',power:1+.15*lines.length,dust:i%3===0});if(i%4===0)api.fx.sfx.pop(1+i*.04)},i*16));
    api.fx.sfx.shatter(lines.length+S.combo);api.fx.sfx.combo(Math.min(11,S.combo+lines.length-1));
    const mid=center(cellAt(...lines[0].cells[N>>1]));api.fx.text(mid.x,mid.y,'+'+gain,{size:big?40:32,color:big?'#ffe27a':'#fff'});
    api.fx.shake(boardEl,3+lines.length*2.5+(big?4:0),260+lines.length*60);api.haptic(big?[30,40,60]:lines.length>1?[20,30,30]:22);
    for(const [bx,by] of bombs){const bc=center(cellAt(bx,by));api.fx.blast(bc.x,bc.y,{color:'#ff6a3d',power:.7,shakeEl:boardEl})}
    if(stars){const c=center(boardEl);api.fx.text(c.x,c.y+40,'×'+Math.min(4,2**stars),{size:44,color:'#ffe27a',rise:40});api.fx.sfx.sparkle(7,2093)}
    if(perfect){setTimeout(()=>{if(!alive)return;const c=center(boardEl);api.fx.banner(t('Tertemiz!'),{tone:'green',sub:'+600'});api.fx.flash({color:'#ffffff',a:.45,life:16});api.fx.confetti({count:90});api.fx.sfx.levelUp();api.fx.blast(c.x,c.y,{color:'#7ae582',power:1.1,shakeEl:boardEl})},380)}
    if(big){const c=center(boardEl);api.fx.banner(big,{tone:'rainbow'});api.fx.sfx.rainbow();api.fx.flash({color:'#b388ff',a:.25,life:14});api.fx.blast(c.x,c.y,{color:'#b388ff',power:.8});api.fx.confetti({count:60})}
    else if(lines.length>1){api.fx.banner(lines.length===2?t('Çift!'):lines.length===3?t('Üçlü!'):t('Muhteşem!'),{tone:lines.length>2?'rainbow':'gold'})}
    else if(S.combo>1)api.fx.banner(`${t('Kombo')} ×${S.combo}`,{tone:'blue',ms:900});
    comboEl.textContent=S.combo>1?`${t('Kombo')} ×${S.combo}`:'';comboEl.classList.toggle('on',S.combo>1);
   },130);
   setTimeout(()=>{if(!alive)return;kill.forEach(([x,y])=>{S.board[y][x]=null});settle()},130+order.length*16+220);
  }else{S.combo=0;comboEl.classList.remove('on');settle()}
  api.setScore(S.score);
  if(S.best>0&&!S.recordShown&&S.score>S.best){S.recordShown=true;setTimeout(()=>{if(!alive)return;api.fx.banner(t('Yeni rekor!'),{tone:'green',ms:1000});api.fx.sfx.sparkle(6,1760)},600)}
 }
 function settle(){
  if(S.pieces.every(p=>p.used))deal(false);
  if(S.score>S.best){S.best=S.score;api.setBest(S.best)}api.save({best:S.best,seen:true});render();
  if(!S.pieces.some(p=>!p.used&&anyFit(p))){if(S.tokens>0){refreshBtn.classList.add('urge');api.fx.banner(t('Yer yok! Yenile'),{tone:'blue',ms:1200});api.fx.sfx.heartbeat()}else setTimeout(over,500)}
 }
 function over(){
  if(!alive)return;const rec=S.score>=S.best&&S.score>0;
  [...boardEl.querySelectorAll('.mg-tile')].forEach(n=>{const i=[...boardEl.children].indexOf(n.parentElement),y=Math.floor(i/N);n.style.setProperty('--dd',(N-1-y)*70+'ms');n.classList.add('dead')});api.fx.sfx.lose();api.fx.shake(boardEl,4,300);
  setTimeout(()=>{if(!alive)return;over2(rec)},900);
 }
 function over2(rec){
  api.dialog(`<h2>${t('Yer kalmadı')}</h2><p>${t('Skorun')}</p><div class="mg-big">${S.score}</div><p>${rec?t('Yeni rekor!'):t('En iyi')+': '+S.best}</p>`,[{label:t('Yeniden oyna'),primary:true,run:newGame},{label:t('Çık'),run:api.exit}]);
  if(rec){api.fx.fireworks(3);api.fx.sfx.win()}
 }
 function showHand(){
  const p=trayEl.querySelector('.pt-piece[data-i="0"]');if(!p)return;const a=p.getBoundingClientRect(),tg=cellAt(3,N-1).getBoundingClientRect();
  hand=document.createElement('div');hand.className='pt-hand';document.body.append(hand);
  const go=()=>{if(!hand)return;hand.style.transition='none';hand.style.transform=`translate(${a.left+a.width/2-22}px,${a.top+a.height/2-22}px)`;requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!hand)return;hand.style.transition='transform .9s ease-in-out';hand.style.transform=`translate(${tg.right-22}px,${tg.top+tg.height/2+30}px)`}))};
  go();hand.timer=setInterval(go,1500);
 }
 function hideHand(){if(hand){clearInterval(hand.timer);hand.remove();hand=null}}
 const refreshBtn=root.querySelector('#ptRefresh');
 function paintTokens(pop=false){root.querySelector('#ptTokens').textContent=S?S.tokens:1;refreshBtn.disabled=!S||!S.tokens;if(pop){refreshBtn.classList.remove('pop');void refreshBtn.offsetWidth;refreshBtn.classList.add('pop');const r=refreshBtn.getBoundingClientRect();api.fx.explode(r.left+r.width/2,r.top+r.height/2,{count:14,power:4,ring:true});api.fx.sfx.star(1);api.fx.text(r.left+r.width/2,r.top-6,'+1 '+t('Yenile'),{size:18,color:'#7fd3ff',rise:26})}}
 refreshBtn.addEventListener('click',()=>{if(!S||!S.tokens||drag)return;S.tokens--;refreshBtn.classList.remove('urge');
  S.pieces=S.pieces.map(p=>p.used?p:piece());api.fx.sfx.whoosh();trayEl.classList.remove('spin');void trayEl.offsetWidth;trayEl.classList.add('spin');paintTokens();render();
  setTimeout(()=>{if(alive&&!S.pieces.some(p=>!p.used&&anyFit(p))){if(S.tokens>0){refreshBtn.classList.add('urge')}else setTimeout(over,400)}},400)});
 trayEl.addEventListener('pointerdown',down);
 addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up);
 const onResize=()=>S&&render();addEventListener('resize',onResize);
 newGame();
 return{destroy(){alive=false;hideHand();drag?.g.remove();drag=null;removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);removeEventListener('resize',onResize);root.remove()}};
}
