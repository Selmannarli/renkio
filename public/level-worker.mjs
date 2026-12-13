// Seviye kalibrasyonu arka planda: arayüzü dondurmadan botla oynatıp eşikleri bulur.
import {tuneLevel} from './levels.mjs';
self.onmessage=e=>{const {id,job}=e.data||{};try{self.postMessage({job,id,tuning:tuneLevel(id)})}catch(error){self.postMessage({job,id,error:String(error?.message||error)})}};
