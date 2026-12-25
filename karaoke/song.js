'use strict';
// Letra, nota e comparação. Sem rede e sem áudio, para poder testar.
const Song=(()=>{
 const ytId=t=>{const m=String(t).match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/)||String(t).trim().match(/^([\w-]{11})$/);return m?m[1]:null};
 // LRC: [mm:ss.xx] frase. Uma linha pode ter mais de um tempo.
 function lrc(t){const out=[];let off=0;for(const l of String(t).replace(/^\uFEFF/,'').split(/\r?\n/)){const o=l.match(/^\[offset:\s*([+-]?\d+)\]/i);if(o){off=+o[1]/1000;continue}const ts=[...l.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];if(!ts.length)continue;const s=l.replace(/\[\d+:\d+(?:[.:]\d+)?\]/g,'').replace(/<\d+:\d+(?:\.\d+)?>/g,'').trim();for(const m of ts)out.push({t:Math.max(0,+m[1]*60+ +m[2].replace(':','.')-off),s})}return out.sort((a,b)=>a.t-b.t)}
 const toLrc=l=>l.map(x=>`[${String(Math.floor(x.t/60)).padStart(2,'0')}:${(x.t%60).toFixed(2).padStart(5,'0')}]${x.s}`).join('\r\n')+'\r\n';
 const line=(l,t)=>{let i=-1;while(i+1<l.length&&l[i+1].t<=t+.15)i++;return i};
 const cents=(a,b)=>{let c=1200*Math.log2(a/b);c=((c%1200)+1800)%1200-600;return c}; // oitava livre: homem e mulher cantam a mesma melodia
 /** Compara a voz com a melodia. ref(t) devolve a frequência original ou 0. Sem melodia, mede a afinação. */
 class Score{constructor(ref){this.ref=ref;this.p=0;this.n=0;this.tune=0;this.h=[]}
  add(t,f,c){const v=c>.55&&f>0,near=this.ref?[0,-.08,.08,-.16,.16].map(o=>this.ref(t+o)).filter(Boolean):[],r=this.ref?this.ref(t)||(v&&near[0])||0:0; // tolera o atraso natural de quem canta
   
   if(this.ref){if(!r)return;this.n++;if(v){const e=Math.min(...near.map(x=>Math.abs(cents(f,x))));this.p+=e<60?1:e<120?.6:e<220?.2:0}}
   else{if(!v)return;const s=12*Math.log2(f/440);this.h.push(s);if(this.h.length>12)this.h.shift();const k=Math.round(s-this.tune),e=s-this.tune-k;this.tune+=.01*e;const sd=Math.sqrt(this.h.reduce((q,x)=>q+(x-s)**2,0)/this.h.length);this.n++;this.p+=sd<1.2?(Math.abs(e)<.25?1:Math.abs(e)<.38?.6:.2):.5}}
  get pct(){return this.n<25?null:Math.round(100*Math.min(1,this.p/this.n/.9))}}
 const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 return {ytId,lrc,toLrc,line,cents,Score,clock};
})();
if(typeof module!=='undefined')module.exports=Song;
