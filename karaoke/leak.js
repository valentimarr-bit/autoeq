'use strict';
// Reconhece a música que passa pela parede. Compara 31 faixas da música com as do celular que está fora.
const Leak=(()=>{
 const HZ=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000],A=4,Z=19; // 50 Hz a 1,6 kHz: o que atravessa paredes
 const med=v=>{const s=[...v].sort((a,b)=>a-b);return s[s.length>>1]};
 const corr=(a,b,o)=>{const n=a.length-Math.abs(o),i0=Math.max(0,-o);let x=0,y=0;for(let i=0;i<n;i++){x+=a[i0+i];y+=b[i0+i+o]}x/=n;y/=n;let p=0,q=0,s=0;for(let i=0;i<n;i++){const u=a[i0+i]-x,v=b[i0+i+o]-y;p+=u*u;q+=v*v;s+=u*v}return p>1e-9&&q>1e-9?s/Math.sqrt(p*q):0};
 class Detector{
  constructor(){this.r=[];this.m=[];this.base=null;this.lag=null;this.out={ready:false,leak:0,how:'',over:0}}
  // r: música (ou null, quando o som não está disponível); m: celular de fora. Um par a cada 80 ms.
  push(r,m,on){this.on=on;this.r.push(r);this.m.push(m);if(this.r.length>190){this.r.shift();this.m.shift()}
   if(!on){this.q=(this.q||[]);this.q.push(m);if(this.q.length>120)this.q.shift();if(this.q.length>=50){const b=HZ.map((_,k)=>med(this.q.map(f=>f[k])));this.base=b}}else this.q=[]}
  step(){
   const n=this.r.length;if(!this.on||n<150)return this.out={ready:false,leak:0,how:this.on?'ouvindo':'pausado',over:0};
   const ref=this.r.every(f=>f);if(!ref){if(!this.base)return this.out={ready:false,leak:0,how:'base',over:0};
    const o=[];for(let k=A;k<=15;k++)o.push(med(this.m.slice(-60).map(f=>f[k]))-this.base[k]);o.sort((a,b)=>b-a);const v=(o[0]+o[1]+o[2])/3;return this.out={ready:true,leak:Math.max(0,Math.min(1,(v-1.5)/6)),how:'nivel',over:v}}
   const col=(F,k)=>{const v=F.map(f=>f[k]);return v.map((x,i)=>(v[Math.max(0,i-1)]+x+v[Math.min(n-1,i+1)])/3)},K=[];for(let k=A;k<=Z;k++){const v=col(this.r,k);if(med(v)>-80)K.push([k,v,col(this.m,k)])}if(K.length<4)return this.out={ready:false,leak:0,how:'baixo',over:0};
   let best=-1,at=0;for(let o=-6;o<=24;o++){const c=K.map(x=>corr(x[1],x[2],o)).sort((a,b)=>b-a),s=(c[0]+c[1]+c[2]+c[3])/4;if(s>best){best=s;at=o}}
   // O atraso não muda: exige que o mesmo valor apareça de novo antes de confiar.
   this.hist=[...(this.hist||[]).slice(-4),at];const same=this.hist.filter(x=>Math.abs(x-at)<=1).length;const c=K.map(x=>corr(x[1],x[2],at)),many=c.filter(x=>x>.3).length;
   const sure=same>=3||this.lag!==null&&Math.abs(this.lag-at)<=1;if(same>=3&&best>.33)this.lag=at;
   return this.out={ready:true,leak:sure?Math.max(0,Math.min(1,(best-.26)/.4)):0,how:'musica',over:many,best,lag:at}}
 }
 /** Decide o volume em dB, de 0 (escolhido pela pessoa) para baixo. limit: 0 sensível, 1 normal, 2 tolerante. */
 class Control{constructor(){this.g=0;this.calm=0;this.floor=-30}
  step(o,limit,dt=2){const L=[.12,.3,.55][limit];if(!o.ready)return this.g;if(o.leak>L){this.g=Math.max(this.floor,this.g-(o.leak>L+.35?3:1.5)*dt/2);this.calm=0}else{this.calm+=dt;if(this.calm>=16&&o.leak<L*.6){this.g=Math.min(0,this.g+.5*dt/2)}}return this.g}}
 return {HZ,Detector,Control};
})();
if(typeof module!=='undefined')module.exports=Leak;
