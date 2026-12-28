// Seviye modu efektleri: ortak efekt motorunun (fx-engine) üzerine kurulu, eski API korunur.
import {Juice,centerOf} from './fx-engine.mjs';
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;

export class LevelFx extends Juice{
 // Tahtadaki bir kareden (ekran koordinatı) altın yıldız patlaması.
 burst(x,y,opts={}){this.buzz(opts.buzz??12);if(reduced())return;this.ensure();this.explode(x,y,opts);this.start()}
 // Uçan yazı: "+1 ★", "+5" gibi.
 float(x,y,text,cls=''){if(typeof document==='undefined')return;const n=document.createElement('div');n.className='level-float '+cls;n.textContent=text;n.style.left=x+'px';n.style.top=y+'px';this.host().append(n);setTimeout(()=>n.remove(),1300)}
 chime(step=0){this.sfx.combo(step+1);if(step>=2)this.sfx.sparkle(3+step)}
 fanfare(){this.sfx.win()}
 tick(){this.sfx.tick()}
 sad(){this.sfx.lose()}
 boom(){this.sfx.boom(1)}
}
export {centerOf};
