// Seviye kalibrasyonu: her seviyeyi açgözlü botla oynatır, çözülemeyen düzenleri eler,
// hamle sayısını ve yıldız eşiklerini belirleyip public/levels-table.mjs dosyasına yazar.
// Kullanım: node scripts/level-calibrate.mjs [sonSeviye=100] [deneme=24]
import {writeFileSync} from 'node:fs';
import {LEVEL_TABLE} from '../public/levels-table.mjs';
import {buildLayout,simulate,rng,hashSeed,chapterOf} from '../public/levels.mjs';

const last=Number(process.argv[2]||100),runs=Number(process.argv[3]||24),only=process.argv[4]?new Set(process.argv[4].split(',').map(Number)):null;
const q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.max(0,Math.floor(p*(s.length-1))))]};
const table=only?{...LEVEL_TABLE}:{};const started=Date.now();
for(let n=1;n<=last;n++){if(only&&!only.has(n))continue;delete table[n];
 const ch=chapterOf(n),need=n<=CH_EASY()?0.85:0.75,f=Math.min(1,0.78+0.02*ch);
 let chosen=null,fallback=null;
 search:for(let v=0;v<14;v++)for(let extra=0;extra<=3;extra++){
  const level=buildLayout(n,v);
  if(level.type==='altili'&&level.goal.altili<1)continue;
  if(level.type==='cover'&&!level.goal.cover)continue;
  level.moves+=extra;
  if(level.type==='score')level.stars=[0,0,0],level.goal.score=0;
  else level.stars=[0,1e9,1e9];
  const random=rng(hashSeed('calibrate',n,v,extra));
  const res=Array.from({length:runs},()=>simulate(level,random));
  if(level.type==='score'){
   const sc=res.map(r=>r.score);const t1=Math.max(4,Math.floor(q(sc,0.12)*f)),t2=Math.max(t1+2,Math.round(q(sc,0.5)*f));
   chosen={v,m:level.moves,s:[t1,t2,Math.max(t2+2,Math.round(q(sc,0.85)*f))],rate:1};break search;
  }
  const won=res.filter(r=>r.won),rate=won.length/runs;
  if(level.type!=='score'&&(!fallback||rate>fallback.rate)){const sc=won.map(r=>r.score);const s2=Math.round(q(sc.length?sc:[0],0.45)*f);fallback={v,m:level.moves,s:[0,s2,Math.max(s2+3,Math.round(q(sc.length?sc:[0],0.85)*f))],rate}}
  if(rate>=need){const sc=won.map(r=>r.score);const s2=Math.round(q(sc,0.45)*f);chosen={v,m:level.moves,s:[0,s2,Math.max(s2+3,Math.round(q(sc,0.85)*f))],rate};break search}
 }
 if(!chosen&&fallback?.rate>=0.5)chosen=fallback;
 if(!chosen&&!LEVEL_TABLE[n]?.t){LEVEL_TABLE[n]={t:'score'};n--;console.log('seviye',n+1,'puan hedefine çevrildi');continue}
 if(!chosen){console.log('UYARI: seviye',n,'kalibre edilemedi');continue}
 if(LEVEL_TABLE[n]?.t)chosen.t=LEVEL_TABLE[n].t;
 table[n]={v:chosen.v,m:chosen.m,s:chosen.s,...(chosen.t?{t:chosen.t}:{})};
 console.log(n,buildLayout(n,chosen.v).type,JSON.stringify(table[n]),'başarı',chosen.rate.toFixed(2));
}
function CH_EASY(){return 25}
writeFileSync(new URL('../public/levels-table.mjs',import.meta.url),`// scripts/level-calibrate.mjs tarafından üretildi. Elle düzenleme.\nexport const LEVEL_TABLE=${JSON.stringify(table)};\n`);
console.log('bitti',((Date.now()-started)/1000).toFixed(1)+'s');
