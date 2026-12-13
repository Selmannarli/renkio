// Seviye modu efektleri: patlama, konfeti, havai fişek, uçan yazılar ve kısa melodiler.
// Tek bir tuval kullanır, yalnızca efekt varken çalışır, kendiliğinden durur.
const GOLD=['#ffd34d','#ffb81c','#fff1a8','#ff9f1c'],PARTY=['#ff5d73','#ffd34d','#4cc9f0','#7ae582','#b388ff','#ff9f1c'];
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const MAX=260;

export class LevelFx{
 constructor(sound,haptic=null){this.sound=sound;this.haptic=haptic;this.parts=[];this.rings=[];this.frame=0;this.canvas=null}
 host(){return [...document.querySelectorAll('dialog[open]')].pop()||document.body}
 ensure(){
  const host=this.host();
  if(!this.canvas){this.canvas=document.createElement('canvas');this.canvas.className='level-fx-canvas';this.canvas.setAttribute('aria-hidden','true');this.ctx=this.canvas.getContext('2d')}
  if(this.canvas.parentElement!==host)host.append(this.canvas);
  const d=Math.min(devicePixelRatio||1,1.5),w=innerWidth,h=innerHeight;
  if(this.w!==w||this.h!==h||this.d!==d){this.w=w;this.h=h;this.d=d;this.canvas.width=Math.round(w*d);this.canvas.height=Math.round(h*d)}
 }
 start(){if(this.frame)return;let last=performance.now();const tick=now=>{const dt=Math.max(0,Math.min(40,now-last))/16.67;last=now;this.step(dt);if(this.parts.length||this.rings.length)this.frame=requestAnimationFrame(tick);else{this.frame=0;this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height)}};this.frame=requestAnimationFrame(tick)}
 step(dt){
  const c=this.ctx;c.setTransform(this.d,0,0,this.d,0,0);c.clearRect(0,0,this.w,this.h);
  for(const g of this.rings){g.t+=dt;const k=g.t/g.life;if(k>=1)continue;c.globalAlpha=(1-k)*.85;c.strokeStyle=g.color;c.lineWidth=g.width*(1-k)+1;c.beginPath();c.arc(g.x,g.y,Math.max(0,g.r0+(g.r1-g.r0)*(1-Math.pow(1-k,3))),0,Math.PI*2);c.stroke()}
  this.rings=this.rings.filter(g=>g.t<g.life);
  for(const p of this.parts){
   p.t+=dt;if(p.delay>0){p.delay-=dt;continue}
   p.vx*=Math.pow(p.drag,dt);p.vy=p.vy*Math.pow(p.drag,dt)+p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;
   if(p.trail&&p.vy>-.5&&!p.popped&&p.burst){p.popped=true;p.t=p.life;this.explode(p.x,p.y,{colors:p.burst,count:34,power:5.5,shapes:['spark','dot','star']})}
   const k=p.t/p.life;if(k>=1)continue;
   c.globalAlpha=k>.7?(1-k)/.3:1;c.fillStyle=p.color;c.save();c.translate(p.x,p.y);c.rotate(p.rot);
   if(p.shape==='star'){c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?p.size*.45:p.size;c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.closePath();c.fill()}
   else if(p.shape==='rect'){c.scale(1,Math.cos(p.t*.25+p.seed));c.fillRect(-p.size,-p.size*.5,p.size*2,p.size)}
   else if(p.shape==='spark'){c.rotate(Math.atan2(p.vy,p.vx)-p.rot);c.fillRect(-p.size*2,-p.size*.3,p.size*4,p.size*.6)}
   else{c.beginPath();c.arc(0,0,p.size*.6,0,Math.PI*2);c.fill()}
   c.restore();
  }
  c.globalAlpha=1;this.parts=this.parts.filter(p=>p.t<p.life);
 }
 add(p){if(this.parts.length<MAX)this.parts.push({t:0,rot:Math.random()*6,vr:(Math.random()-.5)*.3,drag:.96,g:.18,life:60,delay:0,seed:Math.random()*6,...p})}
 explode(x,y,{colors=GOLD,count=26,power=6,shapes=['star','dot','spark'],ring=true,size=5}={}){
  for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,v=power*(.35+Math.random()*.75);this.add({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-power*.25,color:colors[i%colors.length],shape:shapes[i%shapes.length],size:size*(.6+Math.random()*.8),life:38+Math.random()*30})}
  if(ring)this.rings.push({x,y,r0:6,r1:power*11,t:0,life:26,color:colors[0],width:5});
 }
 // Tahtadaki bir kareden (ekran koordinatı) altın yıldız patlaması.
 buzz(pattern){try{this.haptic?.(pattern)}catch{}}
 burst(x,y,opts={}){this.buzz(opts.buzz??12);if(reduced())return;this.ensure();this.explode(x,y,opts);this.start()}
 confetti({count=110,colors=PARTY}={}){if(reduced())return;this.ensure();for(let i=0;i<count;i++)this.add({x:Math.random()*this.w,y:-20-Math.random()*this.h*.35,vx:(Math.random()-.5)*2.4,vy:2+Math.random()*3,g:.06,drag:.99,color:colors[i%colors.length],shape:i%5===0?'star':'rect',size:3+Math.random()*3.5,life:110+Math.random()*60,vr:(Math.random()-.5)*.25});this.start()}
 fireworks(n=4,colors=PARTY){this.buzz([20,60,20,60,30]);if(reduced())return;this.ensure();for(let i=0;i<n;i++){const x=this.w*(.18+.64*Math.random());this.add({x,y:this.h+10,vx:(Math.random()-.5)*1.2,vy:-(10.5+Math.random()*3.5),g:.2,drag:.995,color:'#fff4c2',shape:'spark',size:2.4,life:200,delay:i*14,trail:true,burst:[colors[i%colors.length],colors[(i+2)%colors.length],'#ffffff']})}this.start()}
 // Uçan yazı: "+1 ★", "+5" gibi.
 float(x,y,text,cls=''){if(typeof document==='undefined')return;const n=document.createElement('div');n.className='level-float '+cls;n.textContent=text;n.style.left=x+'px';n.style.top=y+'px';this.host().append(n);setTimeout(()=>n.remove(),1300)}
 // Kısa melodiler (mevcut ses ayarına uyar).
 chime(step=0){const s=this.sound;if(!s?.enabled)return;const base=[659,784,988,1175][Math.min(3,step)];s.tone(base,0,.12,'triangle',.07);s.tone(base*1.5,.06,.16,'sine',.05)}
 fanfare(){const s=this.sound;if(!s?.enabled)return;[[523,0],[659,.1],[784,.2],[1047,.32]].forEach(([f,t])=>{s.tone(f,t,.22,'triangle',.08);s.tone(f*2,t,.12,'sine',.025)})}
 tick(){const s=this.sound;if(!s?.enabled)return;s.tone(880,0,.05,'square',.03);s.tone(660,.07,.06,'square',.025)}
 sad(){const s=this.sound;if(!s?.enabled)return;s.tone(392,0,.18,'sine',.06);s.tone(330,.16,.28,'sine',.05)}
 boom(){const s=this.sound;if(!s?.enabled)return;s.tone(90,0,.25,'sine',.12);s.tone(180,.01,.12,'triangle',.05)}
 stop(){cancelAnimationFrame(this.frame);this.frame=0;this.parts=[];this.rings=[];this.ctx?.clearRect(0,0,this.canvas.width,this.canvas.height)}
}
export const centerOf=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}};
