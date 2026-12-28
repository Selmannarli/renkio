// Renkio efekt motoru: taş kırılması, çatlak, şok dalgası, parıltı, ışın, uçan yazı, afiş, sarsıntı
// ve WebAudio ile üretilen katmanlı sesler. Tek tuval; yalnızca efekt varken çalışır.
// Ses ayarına (sound.enabled) ve "hareketi azalt" tercihine uyar.

export const TILE_COLORS=['#e33d2e','#252936','#e9bd00','#008c4b','#006bce','#a32ac0','#ff7a1a'];
const GOLD=['#ffd34d','#ffb81c','#fff1a8','#ff9f1c'],PARTY=['#ff5d73','#ffd34d','#4cc9f0','#7ae582','#b388ff','#ff9f1c'];
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX=700,rand=(a,b)=>a+Math.random()*(b-a),TAU=Math.PI*2;
const hx=c=>{c=String(c||'#ffffff').trim();if(/^#[0-9a-f]{6}$/i.test(c))return c;if(/^#[0-9a-f]{3}$/i.test(c))return '#'+[...c.slice(1)].map(v=>v+v).join('');if(/^#[0-9a-f]{8}$/i.test(c))return c.slice(0,7);return '#ffffff'};
const glowCache=new Map();
function glowSprite(color){
 color=hx(color);let s=glowCache.get(color);if(s)return s;
 s=document.createElement('canvas');s.width=s.height=64;const g=s.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
 r.addColorStop(0,'#ffffff');r.addColorStop(.18,color);r.addColorStop(.5,color+'55');r.addColorStop(1,color+'00');g.fillStyle=r;g.fillRect(0,0,64,64);glowCache.set(color,s);return s;
}
const jag=(x1,y1,x2,y2)=>{const n=8,pts=[[x1,y1]],dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1,nx=-dy/l,ny=dx/l;for(let i=1;i<n;i++){const o=(Math.random()-.5)*Math.min(26,l*.18);pts.push([x1+dx*i/n+nx*o,y1+dy*i/n+ny*o])}pts.push([x2,y2]);return pts};
const shade=(hex,k)=>{const n=parseInt(hx(hex).slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(v*k)));return '#'+((f(n>>16)<<16)|(f(n>>8&255)<<8)|f(n&255)).toString(16).padStart(6,'0')};

// ---------------- Ses ----------------
class Sfx{
 constructor(sound){this.sound=sound;this.last={};this.voices=0}
 get ok(){return !!this.sound?.enabled}
 ctx(){
  const s=this.sound;if(!s?.enabled)return null;
  try{s.ctx??=new (window.AudioContext||window.webkitAudioContext)();if(s.ctx.state==='suspended')s.ctx.resume().catch(()=>{})}catch{return null}
  const c=s.ctx;if(this.c!==c){this.c=c;this.build(c)}return c;
 }
 build(c){
  this.master=c.createGain();this.master.gain.value=.9;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.knee.value=12;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.18;
  this.master.connect(comp);comp.connect(c.destination);
  // kısa oda yankısı
  const len=Math.floor(c.sampleRate*1.3),ir=c.createBuffer(2,len,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
  this.verb=c.createConvolver();this.verb.buffer=ir;this.wet=c.createGain();this.wet.gain.value=.22;this.verb.connect(this.wet);this.wet.connect(comp);
  const n=c.createBuffer(1,c.sampleRate,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.noiseBuf=n;
 }
 gate(kind,ms){const now=performance.now();if(now-(this.last[kind]||-1e9)<ms)return false;this.last[kind]=now;return true}
 out(node,verb=0){node.connect(this.master);if(verb){const g=this.c.createGain();g.gain.value=verb;node.connect(g);g.connect(this.verb)}}
 osc(type,f0,f1,at,dur,gain,{verb=0,attack=.004,curve='exp',detune=0}={}){
  const c=this.c,o=c.createOscillator(),g=c.createGain(),t=c.currentTime+at;o.type=type;o.detune.value=detune;
  o.frequency.setValueAtTime(f0,t);if(f1&&f1!==f0)(curve==='lin'?o.frequency.linearRampToValueAtTime(f1,t+dur):o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur));
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  o.connect(g);this.out(g,verb);o.start(t);o.stop(t+dur+.03);
 }
 noise(at,dur,gain,{type='bandpass',f0=2000,f1=null,q=1,verb=0,attack=.002}={}){
  const c=this.c,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+at;
  s.buffer=this.noiseBuf;s.loop=true;s.playbackRate.value=rand(.9,1.1);f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+dur);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f);f.connect(g);this.out(g,verb);s.start(t,Math.random()*.5);s.stop(t+dur+.03);
 }
 // --- tasarlanmış sesler ---
 pop(p=1){if(!this.ctx()||!this.gate('pop',18))return;this.osc('sine',700*p,260*p,0,.09,.22);this.noise(0,.03,.12,{type:'highpass',f0:2500})}
 tick(p=1){if(!this.ctx()||!this.gate('tick',35))return;this.osc('square',1300*p,1100*p,0,.025,.035)}
 move(){if(!this.ctx()||!this.gate('move',30))return;this.osc('triangle',900,820,0,.03,.06);this.noise(0,.02,.03,{type:'highpass',f0:4000})}
 rotate(){if(!this.ctx()||!this.gate('rot',40))return;this.osc('triangle',620,980,0,.06,.08);this.noise(0,.05,.04,{f0:3000,f1:6000,q:2})}
 lift(){if(!this.ctx()||!this.gate('lift',60))return;this.osc('sine',380,720,0,.08,.1);this.noise(0,.08,.04,{f0:900,f1:3000,q:1.5})}
 swap(){if(!this.ctx()||!this.gate('swap',50))return;this.noise(0,.11,.1,{f0:700,f1:2600,q:1.4});this.osc('sine',520,760,0,.07,.07)}
 invalid(){if(!this.ctx()||!this.gate('inv',120))return;this.osc('square',190,170,0,.07,.06);this.osc('square',160,140,.09,.09,.06)}
 land(p=1){if(!this.ctx()||!this.gate('land',40))return;this.osc('sine',190*p,70,0,.12,.32);this.noise(0,.06,.12,{type:'lowpass',f0:900})}
 thump(big=1){if(!this.ctx()||!this.gate('thump',60))return;this.osc('sine',150,42,0,.22+.1*big,.5*Math.min(1.4,big));this.noise(0,.12,.18*big,{type:'lowpass',f0:500,f1:120});this.osc('triangle',90,50,0,.15,.12)}
 crack(){if(!this.ctx()||!this.gate('crack',25))return;this.noise(0,.05,.35,{f0:3200,q:1.2});this.noise(.025,.04,.22,{f0:5200,q:2});this.osc('square',2400,900,0,.025,.05)}
 shatter(n=1){
  if(!this.ctx()||!this.gate('shatter',45))return;const k=Math.min(6,2+n);
  for(let i=0;i<k;i++){const f=rand(1900,4200),at=i*rand(.012,.03);this.osc('triangle',f,f*.97,at,rand(.12,.26),.07,{verb:.6});this.osc('sine',f*2.01,f*2,at,.08,.03,{verb:.4})}
  this.noise(0,.22,.2,{type:'highpass',f0:3500,verb:.3});this.noise(0,.07,.22,{f0:1600,q:.8});
 }
 sparkle(len=4,base=1568){if(!this.ctx()||!this.gate('sparkle',90))return;const sc=[1,1.25,1.5,2,2.5,3];for(let i=0;i<len;i++){const f=base*sc[i%sc.length];this.osc('sine',f,f,i*.045,.25,.06,{verb:.9})}}
 combo(n=1){if(!this.ctx())return;const pent=[0,2,4,7,9,12,14,16,19,21,24],b=523.25*Math.pow(2,pent[Math.min(pent.length-1,n-1)]/12);
  this.osc('triangle',b,b,0,.18,.13,{verb:.5});this.osc('sine',b*2,b*2,.03,.16,.05,{verb:.7});this.osc('triangle',b*1.5,b*1.5,.06,.2,.07,{verb:.5})}
 zap(){if(!this.ctx()||!this.gate('zap',60))return;this.osc('sawtooth',2200,180,0,.26,.09,{verb:.3});this.osc('square',1100,90,.01,.22,.05);this.noise(0,.2,.12,{f0:6000,f1:600,q:3})}
 boom(big=1){if(!this.ctx()||!this.gate('boom',80))return;this.thump(1.3*big);this.noise(0,.6*big,.4,{type:'lowpass',f0:1400,f1:80,verb:.4});this.noise(.01,.08,.3,{f0:2500,q:.7});this.crack()}
 whoosh(up=true){if(!this.ctx()||!this.gate('whoosh',80))return;this.noise(0,.32,.2,{f0:up?300:3000,f1:up?3500:250,q:1.6})}
 rainbow(){if(!this.ctx())return;this.whoosh(true);[1047,1319,1568,2093,2637,3136,4186].forEach((f,i)=>this.osc('sine',f,f,i*.05,.35,.07,{verb:1}));this.osc('sawtooth',220,880,0,.5,.05,{verb:.5,curve:'lin'})}
 clear(lines=1){if(!this.ctx())return;const roots=[[523,659,784],[587,740,880],[659,831,988],[784,988,1175,1568]][Math.min(3,lines-1)];
  roots.forEach((f,i)=>{this.osc('triangle',f,f,i*.035,.4,.09,{verb:.7});this.osc('sawtooth',f/2,f/2,i*.035,.25,.025,{verb:.3})});this.shatter(lines+1);if(lines>=4){this.boom(1.1);this.sparkle(7,2093)}}
 levelUp(){if(!this.ctx())return;[[523,0],[659,.08],[784,.16],[1047,.26],[1319,.36]].forEach(([f,t])=>{this.osc('triangle',f,f,t,.3,.1,{verb:.7});this.osc('sine',f*2,f*2,t,.18,.03,{verb:.8})});this.sparkle(5,2093)}
 win(){if(!this.ctx())return;[[523,0],[659,.12],[784,.24],[1047,.38],[784,.52],[1047,.62]].forEach(([f,t],i)=>{const d=i>4?.7:.22;this.osc('triangle',f,f,t,d,.11,{verb:.7});this.osc('sine',f*1.5,f*1.5,t,d,.04,{verb:.7})});this.osc('sine',131,131,.62,.8,.12)}
 lose(){if(!this.ctx())return;[[392,0],[349,.18],[311,.36],[262,.56]].forEach(([f,t],i)=>{this.osc('triangle',f,f*.98,t,i===3?.7:.24,.08,{verb:.6})})}
 star(i=0){if(!this.ctx())return;const f=[1047,1319,1568][i%3];this.osc('triangle',f,f,0,.3,.12,{verb:.8});this.osc('sine',f*2,f*2,.02,.25,.05,{verb:.9});this.noise(0,.15,.06,{type:'highpass',f0:6000,verb:.5})}
 heartbeat(){if(!this.ctx()||!this.gate('hb',700))return;this.osc('sine',70,45,0,.12,.25);this.osc('sine',65,40,.16,.14,.2)}
 count(){if(!this.ctx())return;this.osc('square',880,880,0,.06,.04);}
}

// ---------------- Görsel ----------------
export class Juice{
 constructor(sound,haptic=null){this.sound=sound;this.haptic=haptic;this.sfx=new Sfx(sound);this.parts=[];this.rings=[];this.beams=[];this.cracks=[];this.texts=[];this.flashes=[];this.bolts=[];this.frame=0;this.canvas=null;this.shakes=new Map()}
 host(){return [...document.querySelectorAll('dialog[open]')].pop()||document.body}
 ensure(){
  const host=this.host();
  if(!this.canvas){this.canvas=document.createElement('canvas');this.canvas.className='level-fx-canvas fx-canvas';this.canvas.setAttribute('aria-hidden','true');this.ctx=this.canvas.getContext('2d')}
  if(this.canvas.parentElement!==host)host.append(this.canvas);
  const d=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
  if(this.w!==w||this.h!==h||this.d!==d){this.w=w;this.h=h;this.d=d;this.canvas.width=Math.round(w*d);this.canvas.height=Math.round(h*d)}
 }
 busy(){return this.bolts.length||this.parts.length||this.rings.length||this.beams.length||this.cracks.length||this.texts.length||this.flashes.length}
 start(){if(this.frame)return;let last=performance.now();const tick=now=>{const dt=Math.max(0,Math.min(40,now-last))/16.67;last=now;this.step(dt);if(this.busy())this.frame=requestAnimationFrame(tick);else{this.frame=0;this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)}};this.frame=requestAnimationFrame(tick)}
 buzz(pattern){try{this.haptic?.(pattern)}catch{}}
 step(dt){
  const c=this.ctx;c.setTransform(this.d,0,0,this.d,0,0);c.clearRect(0,0,this.w,this.h);
  // ekran parlaması
  for(const f of this.flashes){f.t+=dt;const k=f.t/f.life;if(k>=1)continue;c.globalAlpha=(1-k)*f.a;
   if(f.r){const g=c.createRadialGradient(f.x,f.y,0,f.x,f.y,f.r);g.addColorStop(0,f.color);g.addColorStop(1,f.color+'00');c.fillStyle=g;c.fillRect(f.x-f.r,f.y-f.r,f.r*2,f.r*2)}else{c.fillStyle=f.color;c.fillRect(0,0,this.w,this.h)}}
  this.flashes=this.flashes.filter(f=>f.t<f.life);
  // çatlaklar
  c.lineCap='round';c.lineJoin='round';
  for(const k of this.cracks){k.t+=dt;const p=k.t/k.life;if(p>=1)continue;const grow=Math.min(1,k.t/4);c.globalAlpha=p>.6?(1-p)/.4:1;
   for(const line of k.lines){c.strokeStyle='#ffffff';c.lineWidth=k.w+1.4;c.beginPath();const n=Math.max(2,Math.ceil(line.length*grow));c.moveTo(line[0][0],line[0][1]);for(let i=1;i<n;i++)c.lineTo(line[i][0],line[i][1]);c.stroke();
    c.strokeStyle='#2a1946';c.lineWidth=k.w;c.stroke()}}
  this.cracks=this.cracks.filter(k=>k.t<k.life);
  // ışınlar (satır temizleme)
  c.globalCompositeOperation='lighter';
  for(const b of this.beams){b.t+=dt;const p=b.t/b.life;if(p>=1)continue;const e=1-Math.pow(1-p,2);c.globalAlpha=(1-p)*.95;
   if(b.dir==='h'){const th=b.h*(1.6-1.2*e),cy=b.y+b.h/2,g=c.createLinearGradient(0,cy-th,0,cy+th);g.addColorStop(0,b.color+'00');g.addColorStop(.5,'#ffffff');g.addColorStop(1,b.color+'00');c.fillStyle=g;c.fillRect(b.x-20,cy-th,b.w+40,th*2);
    const sx=b.x+b.w*e;c.drawImage(glowSprite(b.color),sx-b.h*1.6,cy-b.h*1.6,b.h*3.2,b.h*3.2)}
   else{const tw=b.w*(1.6-1.2*e),cx=b.x+b.w/2,g=c.createLinearGradient(cx-tw,0,cx+tw,0);g.addColorStop(0,b.color+'00');g.addColorStop(.5,'#ffffff');g.addColorStop(1,b.color+'00');c.fillStyle=g;c.fillRect(cx-tw,b.y-20,tw*2,b.h+40);
    const sy=b.y+b.h*e;c.drawImage(glowSprite(b.color),cx-b.w*1.6,sy-b.w*1.6,b.w*3.2,b.w*3.2)}}
  this.beams=this.beams.filter(b=>b.t<b.life);
  // halkalar
  for(const g of this.rings){g.t+=dt;const k=g.t/g.life;if(k>=1)continue;const r=Math.max(0,g.r0+(g.r1-g.r0)*(1-Math.pow(1-k,3)));c.globalAlpha=(1-k)*.9;c.strokeStyle=g.color;c.lineWidth=g.width*(1-k)+1;c.beginPath();c.arc(g.x,g.y,r,0,TAU);c.stroke();
   c.globalAlpha=(1-k)*.35;c.lineWidth=g.width*2.4*(1-k);c.beginPath();c.arc(g.x,g.y,r*.82,0,TAU);c.stroke()}
  this.rings=this.rings.filter(g=>g.t<g.life);
  for(const b of this.bolts){b.t+=dt;if(b.delay>0){b.delay-=dt;b.t=0;continue}const k=b.t/b.life;if(k>=1)continue;if(Math.floor(b.t)%3===0)b.pts=jag(b.x1,b.y1,b.x2,b.y2);
   c.globalAlpha=(1-k);for(const [w,col] of [[b.w*3.2,b.color],[b.w,'#ffffff']]){c.strokeStyle=col;c.lineWidth=w;c.globalAlpha=(1-k)*(w>b.w?.45:1);c.beginPath();c.moveTo(b.pts[0][0],b.pts[0][1]);for(const q of b.pts)c.lineTo(q[0],q[1]);c.stroke()}}
  this.bolts=this.bolts.filter(b=>b.t<b.life||b.delay>0);
  c.globalCompositeOperation='source-over';
  // parçacıklar
  for(const p of this.parts){
   p.t+=dt;if(p.delay>0){p.delay-=dt;p.t=0;continue}
   p.vx*=Math.pow(p.drag,dt);p.vy=p.vy*Math.pow(p.drag,dt)+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
   if(p.trail&&p.vy>-.5&&!p.popped&&p.burst){p.popped=true;p.t=p.life;this.explode(p.x,p.y,{colors:p.burst,count:40,power:6,shapes:['spark','glow','star']});this.sfx.crack()}
   const k=p.t/p.life;if(k>=1)continue;
   const a=k>p.fade?(1-k)/(1-p.fade):1;
   if(p.shape==='glow'||p.shape==='spark'){c.globalCompositeOperation='lighter';c.globalAlpha=a;
    if(p.shape==='glow'){const s=p.size*(p.grow?1+k*p.grow:1);c.drawImage(glowSprite(p.color),p.x-s,p.y-s,s*2,s*2)}
    else{const sp=Math.hypot(p.vx,p.vy),len=Math.max(p.size,sp*2.2);c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(p.vy,p.vx));c.drawImage(glowSprite(p.color),-len,-p.size*.9,len*1.6,p.size*1.8);c.restore()}
    c.globalCompositeOperation='source-over';continue}
   c.globalAlpha=a;c.save();c.translate(p.x,p.y);c.rotate(p.rot);
   if(p.shape==='shard'){const pts=p.pts;c.scale(p.sx||1,1);c.beginPath();c.moveTo(pts[0][0],pts[0][1]);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]);c.closePath();c.fillStyle=p.color;c.fill();c.strokeStyle=p.edge;c.lineWidth=1.2;c.stroke();
    if(p.chip){c.fillStyle=p.chip;c.beginPath();c.moveTo(pts[0][0]*.55,pts[0][1]*.55);for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0]*.55,pts[i][1]*.55);c.closePath();c.fill()}}
   else if(p.shape==='smoke'){c.fillStyle=p.color;c.globalAlpha=a*.5*(1-k);c.beginPath();c.arc(0,0,p.size*(1+k*1.6),0,TAU);c.fill()}
   else if(p.shape==='star'){c.fillStyle=p.color;c.beginPath();for(let i=0;i<10;i++){const an=-Math.PI/2+i*Math.PI/5,r=i%2?p.size*.45:p.size;c.lineTo(Math.cos(an)*r,Math.sin(an)*r)}c.closePath();c.fill()}
   else if(p.shape==='rect'){c.fillStyle=p.color;c.scale(1,Math.cos(p.t*.25+p.seed));c.fillRect(-p.size,-p.size*.5,p.size*2,p.size)}
   else{c.fillStyle=p.color;c.beginPath();c.arc(0,0,p.size*.6,0,TAU);c.fill()}
   c.restore();
  }
  this.parts=this.parts.filter(p=>p.t<p.life||p.delay>0);
  // uçan yazılar
  for(const tx of this.texts){tx.t+=dt;if(tx.delay>0){tx.delay-=dt;tx.t=0;continue}const k=tx.t/tx.life;if(k>=1)continue;
   const pop=k<.18?1.45-(.45*(k/.18))+Math.sin(k/.18*Math.PI)*.25:1,y=tx.y-tx.rise*Math.pow(k,.7);c.globalAlpha=k>.72?(1-k)/.28:1;
   c.save();c.translate(tx.x,y);c.scale(pop,pop);c.font=`900 ${tx.size}px Nunito,ui-rounded,system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';
   c.lineWidth=tx.size*.22;c.strokeStyle=tx.stroke;c.strokeText(tx.str,0,0);c.fillStyle=tx.color;c.fillText(tx.str,0,0);c.restore()}
  this.texts=this.texts.filter(tx=>tx.t<tx.life||tx.delay>0);
  c.globalAlpha=1;
 }
 add(p){if(this.parts.length<MAX)this.parts.push({t:0,rot:Math.random()*6,vr:(Math.random()-.5)*.3,drag:.96,g:.18,life:60,delay:0,fade:.7,seed:Math.random()*6,...p})}
 go(){this.ensure();this.start()}

 // ---- temel yapı taşları ----
 sparks(x,y,{count=18,colors=GOLD,power=7,size=4,life=26,delay=0}={}){for(let i=0;i<count;i++){const a=Math.random()*TAU,v=power*rand(.45,1.15);this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-power*.15,g:.12,drag:.92,color:colors[i%colors.length],shape:'spark',size:size*rand(.7,1.3),life:life*rand(.7,1.3),delay})}}
 glow(x,y,{color='#fff2b0',size=60,life=16,grow=.6,delay=0}={}){this.add({x,y,vx:0,vy:0,g:0,drag:1,color,shape:'glow',size,life,grow,fade:.2,delay})}
 smoke(x,y,{count=6,color='#d9cfee',size=10,power=1.6}={}){for(let i=0;i<count;i++){const a=Math.random()*TAU;this.add({x:x+rand(-6,6),y:y+rand(-6,6),vx:Math.cos(a)*power*rand(.3,1),vy:Math.sin(a)*power*rand(.3,1)-.4,g:-.01,drag:.93,color,shape:'smoke',size:size*rand(.7,1.3),life:rand(30,48),fade:0})}}
 ring(x,y,{color='#ffffff',r0=6,r1=80,width=6,life=24}={}){this.rings.push({x,y,r0,r1,width,t:0,life,color})}
 flash({color='#ffffff',a=.35,life=10,x=0,y=0,r=0}={}){this.flashes.push({color:hx(color),a,life,x,y,r,t:0})}
 beam(rect,{dir='h',color='#ffe27a',life=22}={}){this.beams.push({x:rect.left,y:rect.top,w:rect.width,h:rect.height,dir,color:hx(color),t:0,life})}
 crack(x,y,size=30,{life=14,w=1.6}={}){
  const lines=[],n=4+Math.floor(Math.random()*3);
  for(let i=0;i<n;i++){let a=(i/n)*TAU+rand(-.4,.4),px=x,py=y;const pts=[[px,py]],seg=3+Math.floor(Math.random()*2);for(let j=0;j<seg;j++){const l=size*.5/seg*rand(.8,1.3);a+=rand(-.5,.5);px+=Math.cos(a)*l;py+=Math.sin(a)*l;pts.push([px,py])}lines.push(pts)}
  this.cracks.push({lines,t:0,life,w});
 }
 // Taşı parçala: fildişi kırıklar + renkli çekirdek parçaları + toz + kıvılcım
 shatter(x,y,{size=34,color='#e33d2e',ivory='#fbf5ea',power=1,delay=0,dust=true}={}){
  if(reduced())return;this.ensure();
  const n=7,cx=rand(-.15,.15)*size,cy=rand(-.15,.15)*size,h=size/2;
  const corners=[[-h,-h],[0,-h],[h,-h],[h,0],[h,h],[0,h],[-h,h],[-h,0]];
  for(let i=0;i<corners.length;i++){const a=corners[i],b=corners[(i+1)%corners.length];
   const mx=(a[0]+b[0]+cx)/3,my=(a[1]+b[1]+cy)/3,pts=[[cx-mx,cy-my],[a[0]-mx,a[1]-my],[b[0]-mx,b[1]-my]];
   const dir=Math.atan2(my,mx)+rand(-.3,.3),v=rand(2.5,5.5)*power;
   this.add({x:x+mx,y:y+my,vx:Math.cos(dir)*v,vy:Math.sin(dir)*v-rand(2,4.5)*power,g:.32,drag:.985,shape:'shard',pts,color:i%3===0?color:ivory,edge:i%3===0?shade(color,.7):'#d6c7ad',chip:i%3===1?color:null,vr:rand(-.35,.35),life:rand(40,60),delay,fade:.65,sx:rand(.8,1.1)})}
  for(let i=0;i<n;i++){const a=Math.random()*TAU,v=rand(1.5,4)*power,s=rand(2.5,5);
   this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-2,g:.28,drag:.98,shape:'shard',pts:[[-s,-s*.6],[s,-s*.3],[0,s]],color,edge:shade(color,.7),vr:rand(-.5,.5),life:rand(34,50),delay})}
  this.sparks(x,y,{count:8,colors:[color,'#ffffff','#ffe9a3'],power:6*power,size:3.2,delay});
  this.glow(x,y,{color,size:size*1.3,life:14,delay});
  if(dust)this.smoke(x,y,{count:3,size:size*.25});
  this.start();
 }
 bolt(x1,y1,x2,y2,{color='#b388ff',w=2.4,life=18,delay=0}={}){if(reduced())return;this.ensure();this.bolts.push({x1,y1,x2,y2,color:hx(color),w,life,delay,t:0,pts:jag(x1,y1,x2,y2)});this.start()}
 text(x,y,str,{size=30,color='#fff',stroke='#2a1946',rise=56,life=62,delay=0}={}){this.ensure();this.texts.push({x,y,str:String(str),size,color,stroke,rise,life,t:0,delay});this.start()}
 // Büyük afiş (DOM): "Altılı!", "Kombo ×3", "Dörtlü!"
 banner(str,opts={}){
  if(typeof document==='undefined')return;const now=performance.now(),wait=Math.max(0,(this.bannerAt||0)-now);this.bannerAt=Math.max(now,this.bannerAt||0)+650;
  if(wait>0){setTimeout(()=>this.showBanner(str,opts),wait);return}this.showBanner(str,opts);
 }
 showBanner(str,{sub='',tone='gold',host=null,ms=1150}={}){const h=host||this.host(),n=document.createElement('div');n.className='fx-banner fx-'+tone;n.setAttribute('aria-hidden','true');
  n.innerHTML=`<b>${str}</b>${sub?`<small>${sub}</small>`:''}`;h.append(n);setTimeout(()=>n.remove(),ms);
 }
 // Sarsıntı: öğeye azalan rastgele kaydırma
 shake(el,power=6,ms=280){
  if(!el||reduced())return;const prev=this.shakes.get(el);if(prev)cancelAnimationFrame(prev);
  const t0=performance.now(),base=el.style.transform||'';
  const run=now=>{const k=(now-t0)/ms;if(k>=1){el.style.translate='';this.shakes.delete(el);return}const p=power*Math.pow(1-k,2);el.style.translate=`${rand(-p,p).toFixed(1)}px ${rand(-p,p).toFixed(1)}px`;this.shakes.set(el,requestAnimationFrame(run))};
  this.shakes.set(el,requestAnimationFrame(run));void base;
 }
 explode(x,y,{colors=GOLD,count=26,power=6,shapes=['star','glow','spark'],ring=true,size=5}={}){
  for(let i=0;i<count;i++){const a=Math.random()*TAU,v=power*(.35+Math.random()*.75),sh=shapes[i%shapes.length];this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-power*.25,color:colors[i%colors.length],shape:sh,size:sh==='glow'?size*2.2:sh==='spark'?size*.8:size*(.6+Math.random()*.8),g:sh==='glow'?.05:.18,life:38+Math.random()*30})}
  this.glow(x,y,{color:colors[0],size:power*12,life:14});
  if(ring)this.ring(x,y,{r1:power*12,color:colors[0],width:6});
 }
 // Büyük patlama: parlama + şok dalgası + kıvılcım + sarsıntı + ses
 blast(x,y,{color='#ffd34d',power=1,shakeEl=null}={}){
  if(!reduced()){this.ensure();this.flash({x,y,r:180*power,color:'#ffffff',a:.7,life:12});this.ring(x,y,{r1:150*power,color:'#ffffff',width:10,life:26});this.ring(x,y,{r1:100*power,color,width:6,life:32});
   this.sparks(x,y,{count:30,colors:[color,'#ffffff','#fff1a8'],power:11*power,size:5,life:30});this.smoke(x,y,{count:8,size:18*power,power:3});this.start()}
  this.shake(shakeEl,9*power,360);this.sfx.boom(power);this.buzz([30,30,60]);
 }
 confetti({count=110,colors=PARTY}={}){if(reduced())return;this.ensure();for(let i=0;i<count;i++)this.add({x:Math.random()*this.w,y:-20-Math.random()*this.h*.35,vx:(Math.random()-.5)*2.4,vy:2+Math.random()*3,g:.06,drag:.99,color:colors[i%colors.length],shape:i%5===0?'star':'rect',size:3+Math.random()*3.5,life:110+Math.random()*60,vr:(Math.random()-.5)*.25});this.start()}
 fireworks(n=4,colors=PARTY){this.buzz([20,60,20,60,30]);if(reduced())return;this.ensure();for(let i=0;i<n;i++){const x=this.w*(.18+.64*Math.random());this.add({x,y:this.h+10,vx:(Math.random()-.5)*1.2,vy:-(10.5+Math.random()*3.5),g:.2,drag:.995,color:'#fff4c2',shape:'spark',size:3,life:200,delay:i*14,trail:true,burst:[colors[i%colors.length],colors[(i+2)%colors.length],'#ffffff']})}this.start()}
 stop(){cancelAnimationFrame(this.frame);this.frame=0;this.parts=[];this.rings=[];this.beams=[];this.cracks=[];this.texts=[];this.flashes=[];this.bolts=[];this.ctx?.clearRect(0,0,this.canvas.width,this.canvas.height);document.querySelectorAll('.fx-banner').forEach(n=>n.remove())}
}
export const centerOf=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}};
