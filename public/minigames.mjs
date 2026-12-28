// Mini oyunlar: tam ekran bir sahne açar, oyun modülünü yükler, kapanınca temizler.
// Oyunlar: Patlat (blok bulmaca), Eşle (kaydır-eşleştir) ve Diz (düşen bloklar). Karakterlere, sohbete ve çevrim içi oyuna dokunmaz.
import {COLORS,SHAPE_PATHS,COLOR_NAMES,SHAPE_NAMES} from './ui.mjs';
import {LevelFx} from './level-fx.mjs';
import {t} from './i18n.mjs';

export const GAMES=[
 {id:'patlat',title:'Patlat',blurb:'Satırı doldur, patlat',accent:'#ff8a3d',load:()=>import('./mg-patlat.mjs')},
 {id:'esle',title:'Eşle',blurb:'Kaydır, üçle, zincirle',accent:'#2bb7a3',load:()=>import('./mg-esle.mjs')},
 {id:'diz',title:'Diz',blurb:'Düşen taşları diz',accent:'#4f7dff',load:()=>import('./mg-diz.mjs')}
];

// Ortak taş çizimi: oyunun asıl taşlarıyla aynı renk ve şekiller
export function tileFace(tile,extra=''){
 return `<svg viewBox="0 0 40 40" fill="${COLORS[tile.c]}" aria-hidden="true"><path d="${SHAPE_PATHS[tile.s]}"/></svg>${extra}`;
}
export const tileLabel=tile=>`${COLOR_NAMES[tile.c]} ${SHAPE_NAMES[tile.s]}`;

const store={
 get(id){try{return JSON.parse(localStorage.getItem('renkio-mg-'+id)||'{}')}catch{return{}}},
 set(id,v){try{localStorage.setItem('renkio-mg-'+id,JSON.stringify(v))}catch{}}
};

export class MiniGames{
 constructor({sound,haptic,onOpen,onClose}={}){
  this.sound=sound;this.haptic=haptic;this.onOpen=onOpen||(()=>{});this.onClose=onClose||(()=>{});
  this.fx=new LevelFx(sound,haptic);this.screen=null;this.game=null;
 }
 build(){
  if(this.screen)return this.screen;
  const s=document.createElement('section');s.id='miniGame';s.className='mg-screen hidden';s.setAttribute('aria-modal','true');s.setAttribute('role','dialog');
  s.innerHTML=`<header class="mg-top"><button class="mg-back" id="mgBack" aria-label="${t('Geri')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg></button><div class="mg-title"><b id="mgTitle"></b><small id="mgSub"></small></div><div class="mg-score"><b id="mgScore">0</b><small id="mgBest"></small></div></header><div class="mg-stage" id="mgStage"></div><dialog class="mg-dialog" id="mgDialog"><div id="mgDialogBody"></div></dialog>`;
  document.body.append(s);
  s.querySelector('#mgBack').onclick=()=>this.close();
  this.screen=s;return s;
 }
 async open(id){
  const meta=GAMES.find(g=>g.id===id);if(!meta)return;
  this.build();this.close(true);
  const s=this.screen;s.style.setProperty('--mg-accent',meta.accent);s.dataset.game=id;
  s.querySelector('#mgTitle').textContent=t(meta.title);s.querySelector('#mgSub').textContent='';
  s.classList.remove('hidden');document.body.classList.add('mg-open');this.onOpen(id);
  try{this.sound?.unlock?.()}catch{}
  const mod=await meta.load();
  const api={
   stage:s.querySelector('#mgStage'),fx:this.fx,sound:this.sound,haptic:p=>{try{this.haptic?.(p)}catch{}},
   tone:(f,at=0,d=.1,type='triangle',g=.08)=>this.sound?.tone?.(f,at,d,type,g),
   setScore:v=>{s.querySelector('#mgScore').textContent=String(v)},
   setBest:v=>{s.querySelector('#mgBest').textContent=v?`${t('En iyi')} ${v}`:''},
   setSub:v=>{s.querySelector('#mgSub').textContent=v||''},
   load:()=>store.get(id),save:v=>store.set(id,{...store.get(id),...v}),
   dialog:(html,actions)=>this.dialog(html,actions),closeDialog:()=>this.closeDialog(),
   exit:()=>this.close()
  };
  this.game=mod.mount(api);
 }
 dialog(html,actions=[]){
  const d=this.screen.querySelector('#mgDialog'),body=this.screen.querySelector('#mgDialogBody');
  body.innerHTML=html+`<div class="mg-actions">${actions.map((a,i)=>`<button class="${a.primary?'mg-primary':'mg-secondary'}" data-i="${i}">${a.label}</button>`).join('')}</div>`;
  body.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{const a=actions[+b.dataset.i];if(!a.keep)this.closeDialog();a.run?.()});
  if(!d.open)d.showModal();
 }
 closeDialog(){const d=this.screen?.querySelector('#mgDialog');if(d?.open)d.close()}
 close(silent=false){
  if(!this.screen)return;
  try{this.game?.destroy?.()}catch{}this.game=null;this.closeDialog();
  this.screen.querySelector('#mgStage').replaceChildren();this.fx.stop?.();
  if(!silent){this.screen.classList.add('hidden');document.body.classList.remove('mg-open');this.onClose()}
 }
 get isOpen(){return !!this.screen&&!this.screen.classList.contains('hidden')}
}
