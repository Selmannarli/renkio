// Seviye modu arayüzü: seviye haritası, seviye girişi, oyun içi hedef çubuğu ve sonuç penceresi.
import {makeLevel,loadProgress,recordResult,totalStars,levelProgress,CHAPTER_SIZE,chapterOf,bossOf,isBossLevel,needsTuning,saveTuning,tuneLevel,dailyKey,dailyStreak,chapterDone,bossAvatar} from './levels.mjs';
import {playerAvatar} from './profile-art.mjs';
import {t} from './i18n.mjs';
import {COLORS,COLOR_NAMES,SHAPE_NAMES,SHAPE_PATHS} from './ui.mjs';
import {LevelFx,centerOf} from './level-fx.mjs';

const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const span=(text,cls)=>el('span',cls,String(text));
const TYPE_LABEL={score:'Puan hedefi',altili:'Altılı yap',cover:'Yıldızları kapat',boss:'Patron maçı'};
const TYPE_ICON={score:'◎',altili:'6',cover:'★',boss:'♛'};
// İlk seviyelerde yeni bir şey öğreten kısa ipuçları.
const TIPS={1:'Taşları aynı renk ya da aynı şekil sırası olacak şekilde diz. Bir sırada aynı taş iki kez olamaz.',2:'Tek hamlede birden fazla taşı aynı sıraya koyabilirsin; uzun sıralar daha çok puan getirir.',3:'2× karesine taş koyarsan o hamlenin puanı ikiye katlanır.',4:'Yıldızlı kareye bir taş koy. Kareye uyan taşı bulmak için önce yanındaki sıralara bak.',6:'Altı taşlık bir sıra tamamlamak "altılı" sayılır ve iki kat puan getirir.',8:'Kayalara taş konamaz. Yolunu onların etrafından çiz.',11:'Kilitli karelere yalnızca kilidin rengi ya da şekli konabilir.',14:'Hamlen kalmadıysa elindeki taşları değiştirmek de bir hamle sayılır.',25:'Patron maçı: aynı sayıda hamlede rakibinden fazla puan topla.'};
// Yıldızlarla açılan tahta temaları (yalnızca görünüm; cihazda saklanır).
export const BOARD_THEMES=[{id:'classic',name:'Klasik',stars:0},{id:'ocean',name:'Okyanus',stars:15},{id:'sunset',name:'Gün batımı',stars:40},{id:'forest',name:'Orman',stars:80},{id:'gold',name:'Altın salon',stars:125},{id:'galaxy',name:'Galaksi',stars:200}];
const THEME_KEY='renkio-board-theme';
export function applyBoardTheme(id){const t=BOARD_THEMES.find(t=>t.id===id)?id:'classic';try{localStorage.setItem(THEME_KEY,t)}catch{}if(t==='classic')delete document.body.dataset.boardTheme;else document.body.dataset.boardTheme=t;return t}
const savedTheme=()=>{try{return localStorage.getItem(THEME_KEY)||'classic'}catch{return 'classic'}};
// Günün seviyesi hatırlatıcısı (yalnızca Android uygulamasında; telefonun kendi alarmıyla, internet gerekmez).
const REMINDER_KEY='renkio-daily-reminder';
const nativeReminder=()=>typeof window!=='undefined'&&typeof window.RenkioNative?.dailyReminder==='function';
const reminderOn=()=>{try{return localStorage.getItem(REMINDER_KEY)==='on'}catch{return false}};
function syncReminder(progress,enabled=reminderOn()){
 if(!nativeReminder())return;
 const streak=dailyStreak(progress);
 try{window.RenkioNative.dailyReminder(JSON.stringify({enabled,hour:19,doneDay:progress.daily?.last||'',streak,title:t('Günün seviyesi hazır'),body:t('Bugünün masası seni bekliyor. Birkaç hamlede bitir!'),streakTitle:t(`${streak} günlük serin var`),streakBody:t('Serini kaybetme: bugünün seviyesini oyna.')}))}catch{}
}
const isDaily=id=>typeof id==='string'&&id.startsWith('daily:');
export const levelTitle=id=>isDaily(id)?'Günün seviyesi':`Seviye ${id}`;
// Tablo dışındaki seviyeler arka planda bir kez kalibre edilir.
let worker=null;const waiting=new Map();
function tune(id){
 if(!needsTuning(id))return Promise.resolve(true);
 if(waiting.has(id))return waiting.get(id);
 const job=new Promise(resolve=>{
  const done=t=>{if(t)saveTuning(id,t);waiting.delete(id);resolve(!!t)};
  try{worker??=new Worker('/level-worker.mjs',{type:'module'});const onMessage=e=>{if(e.data?.id!==id)return;worker.removeEventListener('message',onMessage);done(e.data.tuning)};worker.addEventListener('message',onMessage);worker.postMessage({id,job:id})}
  catch{setTimeout(()=>done(tuneLevel(id)),30)}
 });
 waiting.set(id,job);return job;
}
export const pretune=id=>{if(needsTuning(id))tune(id)};

export function goalText(level){
 if(level.type==='score')return `${level.goal.score} puana ulaş`;
 if(level.type==='altili')return level.goal.altili>1?`${level.goal.altili} altılı yap`:'Bir altılı yap';
 if(level.type==='cover')return `${level.goal.cover} yıldızlı kareye taş koy`;
 return `${level.boss} ile ${level.moves} hamlelik maçı kazan`;
}
function starRow(count,total=3,cls='level-stars'){const row=el('span',cls);row.setAttribute('aria-label',`${count}/3 yıldız`);for(let i=0;i<total;i++)row.append(span('★',i<count?'on':'off'));return row}
function shapeSvg(s,color){const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 40 40');svg.setAttribute('aria-hidden','true');const p=document.createElementNS('http://www.w3.org/2000/svg','path');p.setAttribute('d',SHAPE_PATHS[s]);p.setAttribute('fill',color);svg.append(p);return svg}

export class LevelUI{
 constructor({onStart,sound,boardPoint,haptic,onProgress}){
  this.onStart=onStart;this.onProgress=onProgress||(()=>{});this.fx=new LevelFx(sound,haptic);this.boardPoint=boardPoint||(()=>null);this.seenUnlocked=loadProgress().unlocked;this.progress=loadProgress();this.chapter=chapterOf(Math.min(this.progress.unlocked,9999));
  $('levelMapClose').onclick=()=>$('levelMap').close();
  $('levelPrevChapter').onclick=()=>{this.chapter=Math.max(1,this.chapter-1);this.renderMap()};
  $('levelNextChapter').onclick=()=>{this.chapter=Math.min(chapterOf(this.progress.unlocked),this.chapter+1);this.renderMap()};
  $('levelIntroClose').onclick=()=>$('levelIntro').close();
  $('levelIntroStart').onclick=()=>{const n=this.introLevel;$('levelIntro').close();$('levelMap').close();this.onStart(n)};
  $('levelRetry').onclick=()=>{$('levelResult').close();this.onStart(this.lastLevel)};
  $('levelNext').onclick=()=>{$('levelResult').close();this.openIntro(this.lastLevel+1)};
  $('levelOpenMap').onclick=()=>{$('levelResult').close();this.openMap()};
  applyBoardTheme(savedTheme());$('levelRewardsOpen').onclick=()=>this.openRewards();$('levelRewardsClose').onclick=()=>$('levelRewards').close();
  $('dailyLevelButton').onclick=()=>this.openIntro('daily:'+dailyKey());$('levelMapDaily').onclick=()=>this.openIntro('daily:'+dailyKey());
  this.renderHome();syncReminder(this.progress);pretune('daily:'+dailyKey());for(let k=0;k<3;k++)pretune(this.progress.unlocked+k);
 }
 renderHome(){
  const p=this.progress,next=p.unlocked;$('levelHomeLevel').textContent=String(next);$('levelHomeStars').textContent=String(totalStars(p));
  $('levelsButton').classList.toggle('fresh',next===1&&!totalStars(p));
  const today=dailyKey(),stars=p.daily?.stars?.[today]||0,streak=dailyStreak(p,today);
  for(const id of ['dailyLevelButton','levelMapDaily']){const b=$(id);b.classList.toggle('done',stars>0);b.querySelector('.daily-state').replaceChildren(stars?starRow(stars,3,'level-stars'):span('Oyna'));b.querySelector('.daily-streak').textContent=streak?String(streak):'';b.querySelector('.daily-streak').classList.toggle('hidden',!streak)}
 }
 openMap(){this.progress=loadProgress();this.chapter=Math.min(this.chapter,chapterOf(this.progress.unlocked));this.renderMap();if(!$('levelMap').open)$('levelMap').showModal();$('levelMap').querySelector('.level-node.current')?.scrollIntoView({block:'center'})}
 renderMap(){
  const p=this.progress,ch=this.chapter,first=(ch-1)*CHAPTER_SIZE+1,boss=bossOf(first);
  $('levelChapterTitle').textContent=`Bölüm ${ch}`;$('levelChapterBoss').textContent=chapterDone(p,ch)?`${boss} yenildi · Bölüm tamamlandı`:`Patron: ${boss}`;$('levelMap').classList.toggle('chapter-done',chapterDone(p,ch));this.renderHome();
  let got=0;for(let n=first;n<first+CHAPTER_SIZE;n++)got+=p.stars[n]||0;$('levelChapterStars').textContent=`${got}/${CHAPTER_SIZE*3}`;
  $('levelPrevChapter').disabled=ch<=1;$('levelNextChapter').disabled=ch>=chapterOf(p.unlocked);
  const grid=$('levelGrid');grid.replaceChildren();
  for(let i=0;i<CHAPTER_SIZE;i++){
   const n=first+i,row=Math.floor(i/5),col=row%2?4-i%5:i%5,locked=n>p.unlocked,stars=p.stars[n]||0;
   const b=el('button','level-node'+(locked?' locked':'')+(n===p.unlocked?' current':'')+(isBossLevel(n)?' boss':'')+(stars?' cleared':''));
   b.style.gridRow=String(row+1);b.style.gridColumn=String(col+1);b.disabled=locked;
   b.append(span(isBossLevel(n)?'♛':n,'level-node-number'));
   if(isBossLevel(n))b.append(span(boss,'level-node-boss'));
   b.append(starRow(stars,3,'level-node-stars'));
   b.setAttribute('aria-label',locked?`Seviye ${n} kilitli`:`Seviye ${n} · ${stars} yıldız`);
   b.onclick=()=>this.openIntro(n);grid.append(b);
  }
  requestAnimationFrame(()=>this.drawPath(grid));
  const fresh=p.unlocked>this.seenUnlocked?grid.querySelector('.level-node.current'):null;this.seenUnlocked=Math.max(this.seenUnlocked,p.unlocked);
  if(fresh){fresh.classList.add('just-unlocked');setTimeout(()=>{const c=centerOf(fresh);this.fx.burst(c.x,c.y,{count:30,power:6});this.fx.chime(2)},420)}
 }
 // Ödüller: yıldız sayısına göre açılan tahta temaları ve bölüm kupaları.
 openRewards(){
  const p=loadProgress(),total=totalStars(p),current=savedTheme(),list=$('levelRewardsList');list.replaceChildren();
  $('levelRewardsStars').textContent=String(total);
  for(const t of BOARD_THEMES){
   const open=total>=t.stars,li=el('li','reward-theme'+(open?'':' locked')+(t.id===current?' active':''));li.dataset.theme=t.id;
   const swatch=el('span','reward-swatch');swatch.dataset.theme=t.id;
   const info=el('span','reward-info');info.append(el('b','',t.name),el('small','',open?(t.id===current?'Kullanılıyor':'Açık'):`${t.stars} ★ gerekli · ${t.stars-total} kaldı`));
   const b=el('button','button '+(t.id===current?'':'button-purple'),t.id===current?'✓':open?'Kullan':'🔒');b.disabled=!open||t.id===current;b.onclick=()=>{applyBoardTheme(t.id);this.fx.chime(2);this.openRewards()};
   li.append(swatch,info,b);list.append(li);
  }
  const trophies=$('levelTrophies');trophies.replaceChildren();
  for(let ch=1;ch<=Math.max(1,chapterOf(p.unlocked));ch++){const done=chapterDone(p,ch),boss=bossOf(ch*CHAPTER_SIZE);const t=el('span','trophy'+(done?' won':''),done?'🏆':'·');t.title=`Bölüm ${ch} · ${boss}`;t.append(el('small','',boss));trophies.append(t)}
  if(!$('levelRewards').open)$('levelRewards').showModal();
 }
 newThemeFor(before,after){return BOARD_THEMES.find(t=>t.stars>before&&t.stars<=after)||null}
 // Haritada düğümleri birleştiren yol: geçilen kısım altın, kalan kısım kesik çizgi.
 drawPath(grid){
  grid.querySelector('.level-path')?.remove();const nodes=[...grid.querySelectorAll('.level-node')];if(nodes.length<2)return;
  const g=grid.getBoundingClientRect(),pts=nodes.map(n=>{const r=n.getBoundingClientRect();return [r.left-g.left+grid.scrollLeft+r.width/2,r.top-g.top+grid.scrollTop+r.height/2]});
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg');svg.setAttribute('class','level-path');svg.setAttribute('aria-hidden','true');svg.setAttribute('width',grid.scrollWidth);svg.setAttribute('height',grid.scrollHeight);
  const done=nodes.findIndex(n=>!n.classList.contains('cleared'));const cut=done<0?nodes.length-1:Math.max(0,done);
  const line=(a,cls)=>{if(a.length<2)return;const l=document.createElementNS(NS,'polyline');l.setAttribute('points',a.map(p=>p.join(',')).join(' '));l.setAttribute('class',cls);svg.append(l)};
  line(pts.slice(0,cut+1),'done');line(pts.slice(cut),'todo');grid.prepend(svg);
 }
 async openIntro(n){
  this.progress=loadProgress();if(!isDaily(n)&&n>this.progress.unlocked)return this.openMap();
  this.introLevel=n;const d=$('levelIntro'),token=(this.introToken=(this.introToken||0)+1);
  if(needsTuning(n)){
   $('levelIntroTitle').textContent=levelTitle(n);d.dataset.loading='true';$('levelIntroStart').disabled=true;$('levelIntroGoal').textContent='Seviye hazırlanıyor…';$('levelIntroType').textContent='';$('levelIntroStars').replaceChildren();$('levelIntroLegend').replaceChildren();$('levelIntroBoss').replaceChildren();
   if(!d.open)d.showModal();const ok=await tune(n);if(token!==this.introToken||!d.open)return;
   if(!ok){$('levelIntroGoal').textContent='Bu seviye hazırlanamadı. Tekrar dene.';return}
  }
  d.dataset.loading='false';$('levelIntroStart').disabled=false;const level=makeLevel(n);
  $('levelIntroTitle').textContent=levelTitle(n);$('levelIntroType').textContent=TYPE_LABEL[level.type];$('levelIntroIcon').textContent=TYPE_ICON[level.type];$('levelIntro').dataset.type=level.type;
  $('levelIntroBoss').replaceChildren(...(level.boss?[playerAvatar(level.boss,1,'',false,bossAvatar(level.boss),'boss:'+level.boss)]:[]));
  $('levelIntroGoal').textContent=goalText(level);$('levelIntroMoves').textContent=String(level.moves);
  const stars=$('levelIntroStars');stars.replaceChildren();
  const first=level.type==='score'?`${level.stars[0]} puan`:level.type==='boss'?'Kazan':'Hedefi tamamla';
  [[1,first],[2,`${level.stars[1]} puan`],[3,`${level.stars[2]} puan`]].forEach(([k,text])=>{const li=el('li');li.append(starRow(k,k,'level-stars'),span(text));stars.append(li)});
  const legend=$('levelIntroLegend');legend.replaceChildren();
  const add=(cls,text,extra)=>{const li=el('li');const ic=el('span','legend-icon '+cls);if(extra)ic.append(extra);li.append(ic,span(text));legend.append(li)};
  if(Object.keys(level.blocked).length)add('rock','Kaya: bu karelere taş konamaz');
  const locks=Object.values(level.locks);
  if(locks.some(l=>l.c!=null)){const l=locks.find(l=>l.c!=null);const dot=span('','lock-dot');dot.style.background=COLORS[l.c];add('lock','Renk kilidi: yalnızca o renk',dot)}
  if(locks.some(l=>l.s!=null)){const l=locks.find(l=>l.s!=null);add('lock','Şekil kilidi: yalnızca o şekil',shapeSvg(l.s,'#6f5a8c'))}
  if(Object.keys(level.bonusCells).length)add('bonus','Bonus kareler puanını artırır');
  if(level.type==='cover')add('goal','Yıldızlı karelerin hepsini doldur');
  if(level.type!=='score'&&level.type!=='boss')add('spare','Erken bitirirsen kalan her hamle +5 puan');
  legend.classList.toggle('hidden',!legend.children.length);
  const tip=!isDaily(n)&&TIPS[n];$('levelIntroTip').textContent=tip||'';$('levelIntroTip').classList.toggle('hidden',!tip);
  const best=isDaily(n)?null:this.progress.best[n];$('levelIntroBest').textContent=best?`En iyi: ${best} puan`:'';
  if(!$('levelIntro').open)$('levelIntro').showModal();
 }
 // Oyun içi hedef çubuğu.
 renderGoal(game){
  const bar=$('levelGoal');if(!game?.level){bar.classList.add('hidden');document.body.classList.remove('level-play');return}
  document.body.classList.add('level-play');bar.classList.remove('hidden');
  const L=game.level,p=levelProgress(game),me=game.players[0];
  $('levelGoalTitle').textContent=levelTitle(L.n);
  let target='',now='';
  if(L.type==='score'){target=`${L.goal.score} puan`;now=`${me.score}/${L.goal.score}`}
  else if(L.type==='altili'){target=L.goal.altili>1?`${L.goal.altili} altılı`:'1 altılı';now=`${p.altili}/${L.goal.altili}`}
  else if(L.type==='cover'){target='Yıldızlı kareler';now=`${p.covered}/${L.goal.cover}`}
  else{target=bar.classList.contains('boss-thinking')&&game.turn===1?`${L.boss} düşünüyor…`:`Yen: ${L.boss}`;now=`${me.score} – ${game.players[1].score}`}
  $('levelGoalTarget').textContent=target;$('levelGoalNow').textContent=now;
  const left=Math.max(0,p.left);$('levelGoalMoves').textContent=String(left);bar.classList.toggle('last-move',left===1&&!L.result);
  const ratio=L.type==='score'?me.score/Math.max(1,L.goal.score):L.type==='altili'?p.altili/L.goal.altili:L.type==='cover'?p.covered/Math.max(1,L.goal.cover):me.score/Math.max(1,me.score+game.players[1].score);
  $('levelGoalFill').style.width=Math.round(Math.min(1,ratio)*100)+'%';
  const live=L.type==='boss'?(me.score>game.players[1].score?1:0):(p.done||L.type==='score'&&me.score>=L.goal.score)?1:0;
  const shown=live?1+(me.score>=L.stars[1])+(me.score>=L.stars[2]):0;if($('levelGoalStars').dataset.shown!==String(shown)||!$('levelGoalStars').firstChild){$('levelGoalStars').dataset.shown=String(shown);$('levelGoalStars').replaceChildren(starRow(shown,3,'level-stars'))}
  bar.classList.toggle('done',!!live&&L.type!=='boss');
  bar.classList.toggle('two-left',left===2&&!L.result);
  this.celebrateProgress(game,{shown,covered:p.covered,done:!!p.done,altili:p.altili,left,result:!!L.result});
 }
 // Hedefte ilerleme olunca: yıldız karesi patlaması, yıldız kazanma, hedef tamam.
 celebrateProgress(game,now){
  const id=game.matchId,prev=this.prev?.id===id?this.prev:null;this.prev={id,...now};const L=game.level,bar=$('levelGoal');
  if(!prev){this.splash(game);return}
  if(now.left<prev.left&&!now.result){if(now.left===1){const c=centerOf($('levelGoalMoves'));this.fx.float(c.x,c.y+26,'Son hamle!','warn');this.fx.tick()}else if(now.left===2)this.fx.tick()}
  if(now.result&&!prev.result&&L.result?.bonus){const c=centerOf($('levelGoalMoves'));for(let i=0;i<L.result.left;i++)setTimeout(()=>{this.fx.float(c.x,c.y,'+'+(L.result.bonus/L.result.left),'good');this.fx.burst(c.x,c.y,{count:10,power:3.5,ring:false,size:3,colors:['#7ae582','#ffd34d']});this.fx.chime(Math.min(3,i))},i*170)}
  if(now.covered>prev.covered){for(const {x,y}of L.goalCells){if(!game.board[x+','+y]||this.burstCells?.has(id+x+','+y))continue;(this.burstCells??=new Set).add(id+x+','+y);const pt=this.boardPoint(x,y);if(pt){this.fx.burst(pt.x,pt.y,{count:28,power:6.5});this.fx.float(pt.x,pt.y-10,'★')}}this.fx.chime(Math.min(3,now.covered-1))}
  if(now.altili>prev.altili){const c=centerOf($('levelGoalTarget'));this.fx.burst(c.x,c.y,{count:22,power:5,colors:['#7ae582','#ffd34d','#4cc9f0']})}
  if(now.shown>prev.shown){const stars=[...$('levelGoalStars').querySelectorAll('.on')];for(const st of stars.slice(prev.shown,now.shown)){st.classList.add('fresh');const c=centerOf(st);this.fx.burst(c.x,c.y,{count:16,power:4,ring:false,size:4})}this.fx.chime(now.shown)}
  if(now.done&&!prev.done&&L.type!=='boss'){bar.classList.remove('pulse');void bar.offsetWidth;bar.classList.add('pulse');if(L.type==='score'){const c=centerOf($('levelGoalNow'));this.fx.float(c.x,c.y,'Hedef tamam!','good')}}
 }
 // Patron sırası: hedef çubuğunda düşünme ve tepki.
 bossTurn(game,thinking){
  const L=game?.level;if(!L?.boss)return;const bar=$('levelGoal');bar.classList.toggle('boss-thinking',!!thinking);
  const t=$('levelGoalTarget');if(thinking){t.dataset.prev=t.textContent;t.textContent=`${L.boss} düşünüyor…`}
 }
 bossMoved(game,record){
  const L=game?.level;if(!L?.boss||!record)return;const pts=record.score||0;const c=centerOf($('levelGoalNow'));
  this.fx.float(c.x,c.y,`${L.boss} +${pts}`,pts>=12?'warn':'');if(pts>=12){this.fx.sad();$('levelGoal').classList.remove('pulse');void $('levelGoal').offsetWidth;$('levelGoal').classList.add('pulse')}
 }
 // Seviye başında hedefi tahtanın üstünde kısa bir kart olarak göster.
 splash(game){
  const L=game.level,area=document.querySelector('.board-area');if(!area||game.over)return;
  area.querySelector('.level-splash')?.remove();
  const card=el('div','level-splash');card.dataset.type=L.type;card.setAttribute('role','status');
  card.append(span(TYPE_ICON[L.type],'level-splash-icon'),span(levelTitle(L.n),'level-splash-title'),span(goalText(L),'level-splash-goal'),span(`${L.moves} hamle`,'level-splash-moves'));
  const close=()=>{card.classList.add('out');setTimeout(()=>card.remove(),320)};card.onclick=close;
  area.append(card);setTimeout(close,1700);
 }
 nearMiss(game){
  const L=game.level,me=game.players[0],p=levelProgress(game);
  if(L.type==='score'){const gap=L.goal.score-me.score;return gap>0&&gap<=Math.max(5,L.goal.score*.3)?`Çok yaklaştın! ${gap} puan eksik`:''}
  if(L.type==='cover'){const gap=L.goal.cover-p.covered;return gap===1?'Çok yaklaştın! 1 kare kaldı':''}
  if(L.type==='altili'){const gap=L.goal.altili-p.altili;return gap===1&&L.goal.altili>1?'Çok yaklaştın! 1 altılı kaldı':''}
  const gap=game.players[1].score-me.score;return gap>=0&&gap<=10?`Çok yaklaştın! ${gap+1} puan daha gerekiyordu`:'';
 }
 // Oyun bitti: sonucu kaydet ve pencereyi aç.
 showResult(game){
  const L=game.level,res=L.result||{won:false,score:game.players[0].score,stars:0};this.lastLevel=L.n;
  const before=this.progress.unlocked,starsBefore=totalStars(loadProgress());this.progress=recordResult(loadProgress(),L.n,res);this.renderHome();
  const unlockedTheme=this.newThemeFor(starsBefore,totalStars(this.progress));this.showUnlock(unlockedTheme);
  const d=$('levelResult');d.dataset.won=String(res.won);
  $('levelResultTitle').textContent=res.won?(L.type==='boss'?`${L.boss} yenildi!`:'Seviye geçildi!'):'Bu sefer olmadı';
  $('levelResultSub').textContent=res.won?levelTitle(L.n):this.nearMiss(game)||(L.type==='boss'?`${L.boss} kazandı · tekrar dene`:'Tekrar denemek bedava');
  $('levelResultStars').replaceChildren(starRow(res.stars,3,'level-stars big'));
  $('levelResultScore').textContent=String(res.score);
  $('levelResultBoss').textContent=L.type==='boss'?`${L.boss}: ${res.boss??game.players[1].score}`:'';
  const unlockedNow=this.progress.unlocked>before;
  const streak=dailyStreak(this.progress);
  $('levelResultNote').textContent=isDaily(L.n)?(res.won?(streak>1?`${streak} gündür seri!`:'Yarın yeni seviye seni bekliyor'):''):res.won&&isBossLevel(L.n)?`Bölüm ${chapterOf(L.n)} tamamlandı!`:unlockedNow?`Seviye ${L.n+1} açıldı`:'';
  const offer=$('levelReminderOffer'),canOffer=res.won&&isDaily(L.n)&&nativeReminder()&&!reminderOn();offer.classList.toggle('hidden',!canOffer);
  offer.onclick=()=>{try{localStorage.setItem(REMINDER_KEY,'on')}catch{}syncReminder(this.progress,true);offer.textContent=t('Tamam, her akşam 19:00’da hatırlatacağım');offer.disabled=true};offer.disabled=false;offer.textContent=t('Her akşam hatırlat');
  syncReminder(this.progress);
  $('levelDailyBoard').classList.add('hidden');try{this.onProgress({level:L.n,result:res,daily:isDaily(L.n)&&res.won?{key:String(L.n).slice(6),score:res.score,stars:res.stars}:null})}catch{}
  $('levelNext').classList.toggle('hidden',!res.won||isDaily(L.n));
  const nextLabel=$('levelNext').querySelector('.level-next-label')||$('levelNext');nextLabel.textContent=res.won&&!isDaily(L.n)&&isBossLevel(L.n)?`Bölüm ${chapterOf(L.n)+1}`:'Sonraki';if(res.won&&!isDaily(L.n))for(let k=1;k<=3;k++)pretune(L.n+k);$('levelRetry').classList.toggle('primary',!res.won);$('levelNext').classList.toggle('primary',res.won);
  if(!d.open)d.showModal();
  this.playResult(res,L);
 }
 // Hesap eşitlemesinden sonra ilerlemeyi yeniden oku (harita ve ana sayfa kartı).
 refresh(){this.progress=loadProgress();this.renderHome();if($('levelMap').open)this.renderMap()}
 // Günün seviyesi sıralaması (sonuç penceresinde).
 showDailyBoard(data){
  const box=$('levelDailyBoard');if(!data||!data.total){box.classList.add('hidden');return}
  const list=box.querySelector('ol');list.replaceChildren();
  for(const r of data.top.slice(0,5)){const li=document.createElement('li');li.classList.toggle('me',!!r.me);const rank=document.createElement('span');rank.className='rank';rank.textContent=String(r.rank);const name=document.createElement('span');name.className='name';name.textContent=r.name;const sc=document.createElement('b');sc.textContent=String(r.score);li.append(rank,name,sc);list.append(li)}
  const me=data.me;box.querySelector('.level-daily-me').textContent=me&&me.rank>5?t('Sen')+': '+me.rank+'. · '+me.score:data.total>1?data.total+' '+t('oyuncu bugün oynadı'):'';
  box.classList.remove('hidden');
 }
 showUnlock(theme){
  const box=$('levelResultUnlock');box.classList.toggle('hidden',!theme);if(!theme)return;
  box.querySelector('.unlock-name').textContent=theme.name;box.querySelector('.reward-swatch').dataset.theme=theme.id;
  box.querySelector('button').onclick=()=>{applyBoardTheme(theme.id);box.querySelector('button').textContent='✓';box.querySelector('button').disabled=true;this.fx.chime(3)};
  box.querySelector('button').disabled=false;box.querySelector('button').textContent='Kullan';
 }
 playResult(res,L){
  const d=$('levelResult'),title=$('levelResultTitle'),score=$('levelResultScore');clearTimeout(this.resultTimer);cancelAnimationFrame(this.countFrame);
  title.classList.remove('level-result-title-pop');void title.offsetWidth;title.classList.add('level-result-title-pop');
  const target=res.score,start=performance.now(),from=0;const count=now=>{const k=Math.min(1,(now-start)/750);score.textContent=String(Math.round(from+(target-from)*(1-Math.pow(1-k,3))));if(k<1&&d.open)this.countFrame=requestAnimationFrame(count)};this.countFrame=requestAnimationFrame(count);
  if(res.bonus)$('levelResultBoss').textContent=(L.type==='boss'?$('levelResultBoss').textContent+' · ':'')+`Kalan ${res.left} hamle +${res.bonus}`;
  if(!res.won){this.fx.sad();return}
  this.fx.fanfare();
  const stars=[...$('levelResultStars').querySelectorAll('.on')];let i=0;
  const next=()=>{if(!d.open)return;const st=stars[i];if(st){st.classList.add('shown');const c=centerOf(st);this.fx.burst(c.x,c.y,{count:34,power:7.5,size:6,buzz:30});this.fx.chime(i);this.fx.boom();i++;this.resultTimer=setTimeout(next,380)}else{this.fx.confetti({count:L.type==='boss'||res.stars===3?150:100});if(res.stars===3||L.type==='boss')this.fx.fireworks(L.type==='boss'?6:4)}};
  this.resultTimer=setTimeout(next,320);
 }
}
