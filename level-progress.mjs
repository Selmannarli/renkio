// Seviye ilerlemesinin hesaba bağlı kaydı, seviye ödülleri ve günün seviyesi sıralaması.
// Veriler oyuncu profilinde (renkio_profiles) durur; ayrı bir koleksiyon gerekmez.
import {rewardView,rewardDay} from './rewards.mjs';

export const LEVEL_CHAPTER_SIZE=25;
export const MAX_LEVEL=5000;
export const MAX_LEVEL_SCORE=2000;
export const MAX_DAILY_SCORE=1000;
export const LEVEL_STAR_DIAMONDS=1;
export const LEVEL_BOSS_DIAMONDS=10;
export const DAILY_WIN_DIAMONDS=5;
// Tek günde seviyelerden kazanılabilecek en fazla elmas; kalan yıldızlar sonraki günlere devreder.
export const LEVEL_DAILY_DIAMOND_CAP=60;
const DAY=/^\d{4}-\d{2}-\d{2}$/;
const int=(v,lo,hi)=>{const n=Math.trunc(Number(v));return Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):lo};
const dayMs=d=>Date.parse(d+'T12:00:00Z');

export function emptyLevels(){return {unlocked:1,stars:{},best:{},daily:{last:null,streak:0,stars:{}},dailyScores:{},rewardedStars:0,rewardedBosses:[],rewardedDaily:[],reward:{day:null,given:0},updatedAt:0}}

// İstemciden gelen ilerlemeyi sınırlar içinde temizler. Geçersiz değerler sessizce atılır.
export function cleanProgress(raw,now=Date.now()){
 const out={unlocked:1,stars:{},best:{},daily:{last:null,streak:0,stars:{}}};
 if(!raw||typeof raw!=='object')return out;
 let top=0;
 for(const [k,v]of Object.entries(raw.stars||{}).slice(0,MAX_LEVEL)){const n=Number(k);if(!Number.isInteger(n)||n<1||n>MAX_LEVEL)continue;const s=int(v,0,3);if(s>0){out.stars[n]=s;top=Math.max(top,n)}}
 for(const [k,v]of Object.entries(raw.best||{}).slice(0,MAX_LEVEL)){const n=Number(k);if(!Number.isInteger(n)||n<1||n>MAX_LEVEL||!out.stars[n])continue;out.best[n]=int(v,0,MAX_LEVEL_SCORE)}
 // Açık seviye, kazanılmış en yüksek seviyenin bir fazlasını geçemez.
 out.unlocked=Math.max(1,Math.min(int(raw.unlocked,1,MAX_LEVEL),top+1));
 const today=rewardDay(now),d=raw.daily||{};
 for(const [k,v]of Object.entries(d.stars||{}).slice(-400)){if(!DAY.test(k)||k>today||dayMs(today)-dayMs(k)>400*864e5)continue;const s=int(v,0,3);if(s>0)out.daily.stars[k]=s}
 if(typeof d.last==='string'&&DAY.test(d.last)&&d.last<=today&&out.daily.stars[d.last]){out.daily.last=d.last;out.daily.streak=int(d.streak,0,400)}
 return out;
}

// İki ilerlemeyi birleştirir: her seviye için en iyi yıldız/puan, en ileri açık seviye.
export function mergeProgress(a,b){
 const out={unlocked:Math.max(a.unlocked||1,b.unlocked||1),stars:{...a.stars},best:{...a.best},daily:{last:a.daily?.last||null,streak:a.daily?.streak||0,stars:{...(a.daily?.stars||{})}}};
 for(const [k,v]of Object.entries(b.stars||{}))out.stars[k]=Math.max(out.stars[k]||0,v);
 for(const [k,v]of Object.entries(b.best||{}))out.best[k]=Math.max(out.best[k]||0,v);
 for(const [k,v]of Object.entries(b.daily?.stars||{}))out.daily.stars[k]=Math.max(out.daily.stars[k]||0,v);
 const bl=b.daily?.last||null;
 if(bl&&(!out.daily.last||bl>out.daily.last)){out.daily.last=bl;out.daily.streak=b.daily.streak||0}
 else if(bl&&bl===out.daily.last)out.daily.streak=Math.max(out.daily.streak,b.daily.streak||0);
 // Yalnızca son 400 günün günlük yıldızları tutulur.
 const keys=Object.keys(out.daily.stars).sort();for(const k of keys.slice(0,Math.max(0,keys.length-400)))delete out.daily.stars[k];
 return out;
}

const totalStars=p=>Object.values(p.stars||{}).reduce((n,s)=>n+s,0);

// Yeni kazanılan yıldız, patron ve günlük galibiyetleri için elmas verir (günlük üst sınırla).
export function grantLevelRewards(levels,profile,now=Date.now(),{economy=true}={}){
 const day=rewardDay(now);if(levels.reward?.day!==day)levels.reward={day,given:0};
 let room=Math.max(0,LEVEL_DAILY_DIAMOND_CAP-levels.reward.given),gained=0;const items=[];
 const give=(n,kind)=>{const x=Math.min(n,room);if(x<=0)return 0;room-=x;gained+=x;items.push({kind,amount:x});return x};
 levels.rewardedBosses??=[];levels.rewardedDaily??=[];
 for(const n of Object.keys(levels.stars).map(Number).filter(n=>n%LEVEL_CHAPTER_SIZE===0).sort((a,b)=>a-b)){if(levels.rewardedBosses.includes(n))continue;if(room<LEVEL_BOSS_DIAMONDS)break;give(LEVEL_BOSS_DIAMONDS,'boss');levels.rewardedBosses.push(n)}
 const yesterday=rewardDay(now-864e5);
 for(const k of [yesterday,day]){if(!levels.daily.stars[k]||levels.rewardedDaily.includes(k))continue;if(room<DAILY_WIN_DIAMONDS)break;give(DAILY_WIN_DIAMONDS,'daily');levels.rewardedDaily.push(k)}
 levels.rewardedDaily=levels.rewardedDaily.filter(k=>dayMs(day)-dayMs(k)<=3*864e5);
 const pending=Math.max(0,totalStars(levels)-(levels.rewardedStars||0));
 const starGain=Math.min(pending,Math.floor(room/LEVEL_STAR_DIAMONDS));
 if(starGain>0){give(starGain*LEVEL_STAR_DIAMONDS,'stars');levels.rewardedStars=(levels.rewardedStars||0)+starGain}
 levels.reward.given+=gained;
 if(gained&&economy){rewardView(profile,now);/* cüzdanı hazırlar */if(!profile.economy.unlimited)profile.economy.diamonds=(profile.economy.diamonds||0)+gained}
 return {gained,items,pendingStars:Math.max(0,totalStars(levels)-(levels.rewardedStars||0))};
}

// İstemci ilerlemesini hesaptakiyle birleştirir, ödülleri verir ve birleşik ilerlemeyi döndürür.
export function syncLevels(profile,body={},now=Date.now(),options={}){
 const levels={...emptyLevels(),...(profile.levels||{})};
 const incoming=cleanProgress(body.progress,now);
 const merged=mergeProgress(levels,incoming);
 Object.assign(levels,merged,{updatedAt:now});
 if(body.daily&&typeof body.daily==='object')recordDailyScore(levels,body.daily,now);
 const reward=options.rewards===false?{gained:0,items:[],pendingStars:0}:grantLevelRewards(levels,profile,now,options);
 profile.levels=levels;
 return {progress:{unlocked:levels.unlocked,stars:levels.stars,best:levels.best,daily:levels.daily,updatedAt:levels.updatedAt},reward,...(reward.gained&&options.rewards!==false?{diamonds:profile.economy?.diamonds??null}:{})};
}

// Günün seviyesi skoru: yalnızca bugünün ya da dünün anahtarı, yalnızca kazanılmış oyun.
export function recordDailyScore(levels,daily,now=Date.now()){
 const k=String(daily.key||''),today=rewardDay(now),yesterday=rewardDay(now-864e5);
 if(k!==today&&k!==yesterday)return false;
 const stars=int(daily.stars,0,3),score=int(daily.score,0,MAX_DAILY_SCORE);if(!stars)return false;
 levels.dailyScores??={};const prev=levels.dailyScores[k];
 if(!prev||score>prev.score||score===prev.score&&stars>prev.stars)levels.dailyScores[k]={score,stars,at:now};
 levels.daily.stars[k]=Math.max(levels.daily.stars[k]||0,stars);
 for(const key of Object.keys(levels.dailyScores))if(dayMs(today)-dayMs(key)>7*864e5)delete levels.dailyScores[key];
 return true;
}

// Bir günün sıralaması: en yüksek puan, eşitlikte daha çok yıldız, sonra daha erken.
export function dailyBoard(profiles,key,me,limit=20){
 const rows=[];
 for(const [id,p]of Object.entries(profiles||{})){const e=p?.levels?.dailyScores?.[key];if(!e)continue;rows.push({id,name:String(p.name||p.nickname||'Oyuncu').slice(0,24),avatar:p.avatar||null,score:e.score,stars:e.stars,at:e.at||0})}
 rows.sort((a,b)=>b.score-a.score||b.stars-a.stars||a.at-b.at);
 const view=(r,i)=>({rank:i+1,name:r.name,avatar:r.avatar,score:r.score,stars:r.stars,me:r.id===me});
 const mine=rows.findIndex(r=>r.id===me);
 return {key,total:rows.length,top:rows.slice(0,limit).map(view),me:mine<0?null:view(rows[mine],mine)};
}
