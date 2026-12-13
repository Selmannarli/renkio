import test from 'node:test';
import assert from 'node:assert/strict';
import {cleanProgress,mergeProgress,syncLevels,dailyBoard,LEVEL_DAILY_DIAMOND_CAP,LEVEL_BOSS_DIAMONDS} from '../level-progress.mjs';
import {rewardDay} from '../rewards.mjs';

const NOW=Date.parse('2026-12-14T12:00:00Z');
const today=rewardDay(NOW),yesterday=rewardDay(NOW-864e5);

test('temizleme: geçersiz değerleri atar, açık seviyeyi kazanılmış seviyeye bağlar',()=>{
 const p=cleanProgress({unlocked:999,stars:{1:3,2:9,x:2,0:1,'-4':2,3:'2'},best:{1:50,2:99999,7:40},daily:{last:'2099-01-01',streak:5,stars:{[today]:2,'bad':3}}},NOW);
 assert.deepEqual(p.stars,{1:3,2:3,3:2});
 assert.equal(p.unlocked,4);
 assert.deepEqual(p.best,{1:50,2:2000});
 assert.deepEqual(p.daily.stars,{[today]:2});
 assert.equal(p.daily.last,null);
});

test('birleştirme: her seviyede en iyisi kalır, ilerleme geri gitmez',()=>{
 const a={unlocked:5,stars:{1:3,2:1},best:{1:20},daily:{last:yesterday,streak:3,stars:{[yesterday]:2}}};
 const b={unlocked:3,stars:{2:3,3:1},best:{1:10,2:30},daily:{last:today,streak:4,stars:{[today]:1}}};
 const m=mergeProgress(a,b);
 assert.equal(m.unlocked,5);assert.deepEqual(m.stars,{1:3,2:3,3:1});assert.deepEqual(m.best,{1:20,2:30});
 assert.equal(m.daily.last,today);assert.equal(m.daily.streak,4);
});

test('senkron: iki cihazın ilerlemesi hesapta birleşir',()=>{
 const profile={name:'Ayşe'};
 syncLevels(profile,{progress:{unlocked:3,stars:{1:3,2:2}}},NOW);
 const r=syncLevels(profile,{progress:{unlocked:2,stars:{1:1}}},NOW+1000);
 assert.deepEqual(r.progress.stars,{1:3,2:2});assert.equal(r.progress.unlocked,3);
});

test('ödül: yıldız başına elmas, patron bonusu, günlük sınır ve devreden yıldızlar',()=>{
 const profile={name:'Ali'};
 const stars={};for(let n=1;n<=25;n++)stars[n]=3;// 75 yıldız + patron
 const r=syncLevels(profile,{progress:{unlocked:26,stars}},NOW);
 assert.equal(r.reward.gained,LEVEL_DAILY_DIAMOND_CAP);
 assert.ok(r.reward.items.some(i=>i.kind==='boss'&&i.amount===LEVEL_BOSS_DIAMONDS));
 assert.equal(profile.economy.diamonds,LEVEL_DAILY_DIAMOND_CAP);
 assert.equal(r.reward.pendingStars,75-(LEVEL_DAILY_DIAMOND_CAP-LEVEL_BOSS_DIAMONDS));
 // Aynı gün tekrar senkron ek elmas vermez
 assert.equal(syncLevels(profile,{progress:{stars}},NOW+5000).reward.gained,0);
 // Ertesi gün kalan yıldızlar verilir, patron ikinci kez verilmez
 const next=syncLevels(profile,{progress:{stars}},NOW+864e5);
 assert.equal(next.reward.gained,75-(LEVEL_DAILY_DIAMOND_CAP-LEVEL_BOSS_DIAMONDS));
 assert.ok(!next.reward.items.some(i=>i.kind==='boss'));
});

test('ödül kapalıyken (deneysel ekonomi yok) cüzdana dokunulmaz',()=>{
 const profile={name:'Can'};
 const r=syncLevels(profile,{progress:{stars:{1:3}}},NOW,{rewards:false});
 assert.equal(r.reward.gained,0);assert.equal(profile.economy,undefined);
});

test('günün seviyesi: yalnızca bugün/dün, sıralama ve kendi yerim',()=>{
 const profiles={a:{name:'A'},b:{name:'B'},c:{name:'C'}};
 syncLevels(profiles.a,{daily:{key:today,score:40,stars:2}},NOW,{rewards:false});
 syncLevels(profiles.b,{daily:{key:today,score:55,stars:3}},NOW,{rewards:false});
 syncLevels(profiles.c,{daily:{key:'2026-01-01',score:999,stars:3}},NOW,{rewards:false});
 syncLevels(profiles.a,{daily:{key:today,score:30,stars:3}},NOW,{rewards:false});// daha düşük puan eskiyi silmez
 const board=dailyBoard(profiles,today,'a');
 assert.equal(board.total,2);
 assert.deepEqual(board.top.map(r=>[r.name,r.score]),[['B',55],['A',40]]);
 assert.equal(board.me.rank,2);assert.equal(board.me.me,true);
 // Yıldızsız (kaybedilmiş) oyun kaydedilmez
 const d={name:'D'};syncLevels(d,{daily:{key:today,score:80,stars:0}},NOW,{rewards:false});
 assert.equal(dailyBoard({...profiles,d},today,'d').me,null);
});

test('günlük seviye galibiyeti bir kez ödül verir',()=>{
 const profile={name:'E'};
 const r1=syncLevels(profile,{daily:{key:today,score:40,stars:1}},NOW);
 assert.ok(r1.reward.items.some(i=>i.kind==='daily'));
 const r2=syncLevels(profile,{daily:{key:today,score:60,stars:2}},NOW+1000);
 assert.ok(!r2.reward.items.some(i=>i.kind==='daily'));
});
