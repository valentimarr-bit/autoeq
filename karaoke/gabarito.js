'use strict';
// Nota sem voz original no vídeo. Dois jeitos: pelos acordes que estão tocando, ou pela gravação original aberta como gabarito.
const Gab=(()=>{
 const pc=f=>((12*Math.log2(f/440)+69)%12+12)%12,near=(a,b)=>{const d=Math.abs(a-b)%12;return Math.min(d,12-d)};
 const MAJ=[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],MIN=[6.33,2.68,3.52,5.38,2.6,3.53,2.54,4.75,3.98,2.69,3.34,3.17],SMAJ=[0,2,4,5,7,9,11],SMIN=[0,2,3,5,7,8,10,11];
 /** Notas que o instrumental está tocando. Recebe o espectro em dB, umas 10 vezes por segundo. */
 class Acordes{
  constructor(){this.h=[];this.long=new Float64Array(12);this.cos=this.sin=0;this.tune=0;this.key=null;this.n=0}
  push(t,db,rate){const N=db.length*2,w=rate/N,c=new Float64Array(12);let top=-200;for(let k=Math.ceil(100/w);k<1800/w;k++)top=Math.max(top,db[k]);if(top<-75)return;
   for(let k=Math.ceil(100/w);k<1800/w;k++){const b=db[k];if(b<top-38||b<db[k-1]||b<db[k+1]||b<(db[k-3]+db[k+3])/2+5)continue; // só picos: notas, não batida
    const a=db[k-1],e=db[k+1],d=(a-e)/(2*(a-2*b+e)||1),f=(k+d)*w,p=12*Math.log2(f/440),m=Math.pow(10,b/20)/Math.sqrt(1+f/900);this.cos+=m*Math.cos(2*Math.PI*p);this.sin+=m*Math.sin(2*Math.PI*p);
    const q=p-this.tune+69,r=Math.round(q);if(Math.abs(q-r)<.4)c[(r%12+12)%12]+=m}
   this.cos*=.995;this.sin*=.995;this.tune=Math.atan2(this.sin,this.cos)/(2*Math.PI);const mx=Math.max(...c);if(mx<=0)return;for(let i=0;i<12;i++){c[i]/=mx;this.long[i]=.996*this.long[i]+.004*c[i]}
   this.h.push({t,c});if(this.h.length>60)this.h.shift();if(++this.n%10===0&&this.n>=40)this.find()}
  find(){let b=-9;const L=this.long,m=L.reduce((a,x)=>a+x)/12;for(const [T,S] of [[MAJ,SMAJ],[MIN,SMIN]]){const u=T.reduce((a,x)=>a+x)/12;for(let r=0;r<12;r++){let s=0,p=0,q=0;for(let i=0;i<12;i++){const x=L[(i+r)%12]-m,y=T[i]-u;s+=x*y;p+=x*x;q+=y*y}s/=Math.sqrt(p*q)||1;if(s>b){b=s;this.key=S.map(i=>(i+r)%12)}}}}
  /** Quanto a nota f combina com o que tocou perto do instante t: 0 a 1, ou null sem música. */
  fits(t,f){const near=this.h.filter(x=>Math.abs(x.t-t)<.3);if(near.length<2||!this.key)return null;const p=pc(f)-this.tune,r=Math.round(p),e=Math.abs(p-r),k=(r%12+12)%12;let v=0;for(const x of near)v+=x.c[k];v/=near.length;
   const s=v>.45?1:v>.22?.8:this.key.includes(k)?.5:0;return s*(e<.3?1:e<.4?.7:.4)}
 }
 /** Nota pelos acordes. Precisa ter a voz firme, porque deslizar passa por todas as notas. */
 class Harmonia{constructor(ac){this.ac=ac;this.p=0;this.n=0;this.h=[];this.w=[]}
  add(t,f,c){if(!(c>.55&&f>0)){this.h=[];return}this.h.push(12*Math.log2(f/440));if(this.h.length>6)this.h.shift();if(this.h.length<4)return;const m=this.h.reduce((a,x)=>a+x)/this.h.length;if(Math.sqrt(this.h.reduce((a,x)=>a+(x-m)**2,0)/this.h.length)>.9)return;let v=this.ac.fits(t,f);if(v===null)return;
   // Repetir uma nota só não é cantar a música.
   this.w.push(m);if(this.w.length>160)this.w.shift();if(this.w.length===160){const s=[...this.w].sort((a,b)=>a-b);if(s[136]-s[24]<1.2)v*=.25}this.n++;this.p+=v}
  get pct(){return this.n<40?null:Math.round(100*Math.max(0,Math.min(1,(this.p/this.n-.42)/.42)))}}
 /** Gabarito: a melodia da gravação original (uma nota a cada dt segundos). Encaixa na versão do karaokê ouvindo quem canta: acha o começo e o tom. */
 class Guia{
  constructor(o,dt,t0){this.o=o;this.dt=dt;this.t0=t0;this.L=Float32Array.from(o,f=>f?pc(f):-1);this.s=new Map();this.fix=null}
  hear(id,t,f,c){if(!(c>.6&&f>0))return;const a=this.s.get(id)||[];if(!a.length||t<a[a.length-1].t-1||t-a[a.length-1].t>=.1){if(a.length&&t<a[a.length-1].t-1)a.length=0;a.push({t,p:pc(f)});if(a.length>900)a.shift()}this.s.set(id,a)}
  /** Procura entre -45 e +45 segundos e em qualquer tom. */
  search(){let win=null;for(const [id,all] of this.s){if(all.length<90)continue;const a=all.length>400?all.filter((_,i)=>i%Math.ceil(all.length/400)===0):all,R=Math.round(45/this.dt),H=new Float32Array(48),sc=[];
    for(let d=-R;d<=R;d++){H.fill(0);let n=0;for(const x of a){const i=Math.round((x.t-this.t0)/this.dt)+d;if(i<0||i>=this.L.length)continue;const r=this.L[i];if(r<0)continue;n++;H[Math.floor(((x.p-r+12)%12)*4)%48]++}let b=0,at=0;for(let k=0;k<48;k++){const v=H[k]+H[(k+1)%48]+H[(k+2)%48];if(v>b){b=v;at=(k+1.5)/4}}sc.push([b/a.length,d,at,n])}
    let b=sc[0];for(const x of sc)if(x[0]>b[0])b=x;
    // Música que se repete muito empata em vários pontos. Depois de 30 s de voz, fica o começo mais provável.
    const tie=a.length>=250&&b[0]>.6;if(tie)for(const x of sc)if(x[0]>b[0]*.95&&Math.abs(x[1])<Math.abs(b[1]))b=x;
    let second=0;for(const x of sc)if(Math.abs(x[1]-b[1])*this.dt>.6)second=Math.max(second,x[0]);
    const q={id,hit:b[0],second,d:b[1],tom:((b[2]+6)%12)-6};if(b[0]>.5&&(tie||b[0]>second*1.22)&&(!win||b[0]>win.hit))win=q}
   if(win&&(!this.fix||win.hit>=this.fix.hit-.12))this.fix=win;return this.fix}
  ref(){const {d,tom}=this.fix,m=Math.pow(2,tom/12);return t=>{const f=this.o[Math.round((t-this.t0)/this.dt)+d]||0;return f*m}}
 }
 /** Junta tudo. Vale o melhor jeito disponível: gabarito, acordes ou só firmeza. */
 class Nota{constructor(S,ac){this.S=S;this.steady=new S(null);this.harm=new Harmonia(ac);this.guide=null;this.h=[]}
  add(t,now,f,c){if(this.guide)this.guide.add(t,f,c);this.h.push([t,f,c]);if(this.h.length>9000)this.h.shift();if(c>0){this.steady.add(t,f,c)}this.harm.add(now,f,c)}
  /** Quando o gabarito encaixa, o que já foi cantado é contado de novo. */
  use(ref){this.guide=new this.S(ref);for(const x of this.h)this.guide.add(...x)}
  get mode(){return this.guide?'gabarito':this.harm.n>=40?'acordes':'firmeza'}
  get pct(){const h=this.harm.pct;if(!this.guide)return h!==null?h:this.steady.pct;const g=this.guide.pct;return g===null||h===null||h>=50?g:Math.min(g,Math.round(45+h*1.1))}}
 return {Acordes,Harmonia,Guia,Nota,pc};
})();
if(typeof module!=='undefined')module.exports=Gab;
