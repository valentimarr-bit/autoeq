'use strict';
// Mede quanto a música atravessa a parede. Dois celulares mandam o nível de 31 faixas, com a hora de cada medida.
// 1) silêncio: aprende o ruído de fora. 2) música: aprende quanto cada faixa perde na parede. 3) vigia: calcula na hora o que chega lá fora.
const Parede=(()=>{
 const HZ=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000],A=4,Z=22,DT=40; // 50 Hz a 3,15 kHz
 const med=v=>{if(!v.length)return -120;const s=Float64Array.from(v).sort();return s[s.length>>1]},pw=d=>Math.pow(10,d/10),db=p=>10*Math.log10(p+1e-13),add=(a,b)=>{const h=a>b?a:b,d=h-(a>b?b:a);return d>25?h:h+10*Math.log10(1+Math.pow(10,-d/10))};
 const corr=(a,b)=>{const n=a.length;let x=0,y=0;for(let i=0;i<n;i++){x+=a[i];y+=b[i]}x/=n;y/=n;let p=0,q=0,s=0;for(let i=0;i<n;i++){const u=a[i]-x,v=b[i]-y;p+=u*u;q+=v*v;s+=u*v}return p>1e-9&&q>1e-9?s/Math.sqrt(p*q):0};
 class Wall{
  constructor(){this.X=[];this.F=[];this.amb=null;this.qin=null;this.a=HZ.map(()=>null);this.g=HZ.map(()=>0);this.lag=0;this.phase='';this.n=0;this.over=null;this.bad=false;this.t1=0;this.t2=0}
  inside(t,r){this.X.push({t,r});if(this.X.length>200)this.X.shift()}
  outside(t,r){const x=this.at(t);if(!x)return;this.F.push({t,x,y:r});if(this.F.length>900)this.F.shift();this.n++}
  at(t){const X=this.X;for(let i=X.length-1;i>0;i--)if(X[i-1].t<=t&&X[i].t>=t){const f=(t-X[i-1].t)/((X[i].t-X[i-1].t)||1),a=X[i-1].r,b=X[i].r;return f<.5?a:b}return X.length&&Math.abs(X[X.length-1].t-t)<200?X[X.length-1].r:null}
  start(p){this.phase=p;this.n=0;if(p==='silencio'){this.F=[];this.a.fill(null)}}
  last(n){return this.F.slice(-n)}
  /** Som do quarto, em dB, somando as faixas. */
  static level(r){let s=0;for(let k=A;k<=Z;k++)s+=pw(r[k]);return db(s)}
  loud(sec=.5){const f=this.last(Math.round(sec*1000/DT));return f.length?med(f.map(v=>Wall.level(v.x))):-120}
  quiet(){const f=this.last(150);this.amb=HZ.map((_,k)=>med(f.map(v=>v.y[k])));this.qin=HZ.map((_,k)=>med(f.map(v=>v.x[k])));this.qlev=med(f.map(v=>Wall.level(v.x)));
   const v=f.map(q=>Wall.level(q.y)).sort((a,b)=>a-b);this.shaky=v[Math.floor(v.length*.9)]-v[Math.floor(v.length*.1)]}
  /** A música está mesmo tocando no quarto? */
  music(){return this.qlev!==undefined&&this.loud(1)>this.qlev+8}
  series(k,o,n){const F=this.F,L=F.length,a=[],b=[];for(let i=Math.max(0,L-n,o);i<L;i++){if(i-o>=L)break;a.push(F[i-o].x[k]);b.push(F[i].y[k])}return [a,b]}
  align(n=750){let best=-1,at=this.lag;for(let o=-6;o<=14;o++){const c=[];for(let k=A;k<=Z;k++){const [a,b]=this.series(k,o,n);if(a.length>150)c.push(corr(a,b))}c.sort((x,y)=>y-x);const s=(c[0]+c[1]+c[2]+c[3])/4;if(s>best){best=s;at=o}}this.best=best;if(best>.25)this.lag=at;return best}
  /** Ajusta fora = quarto + parede, somado ao ruído. Erro absoluto: uma porta que bate não estraga a conta. */
  fit(k,n=750){const [x,y]=this.series(k,this.lag,n),m=x.length;if(m<200)return null;const st=Math.max(1,Math.floor(m/220)),X=[],Y=[];for(let i=0;i<m;i+=st){X.push(x[i]);Y.push(y[i])}const my=med(Y),mx=med(X);let l0=0;for(const v of Y)l0+=Math.abs(v-my);
   const loss=(a,q)=>{let s=0;for(let i=0;i<X.length;i++)s+=Math.abs(Y[i]-add(X[i]+a,q));return s};let b=1e18,ba=0,bq=0;const c=my-mx;
   for(let a=c-24;a<=c+4;a+=2)for(let q=my-14;q<=my+2;q+=2){const l=loss(a,q);if(l<b){b=l;ba=a;bq=q}}for(let a=ba-1.5;a<=ba+1.5;a+=.75)for(let q=bq-1.5;q<=bq+1.5;q+=.75){const l=loss(a,q);if(l<b){b=l;ba=a;bq=q}}
   return {a:ba,q:bq,gain:l0>1e-6?1-b/l0:0}}
  /** Fim da etapa da música. Devolve quantas faixas passaram. */
  learn(){this.align();const f=this.last(300);let c=0;for(let k=A;k<=Z;k++){const y=med(f.map(v=>v.y[k])),x=med(f.map(v=>v.x[k])),up=y-this.amb[k],r=this.fit(k);
    if(x<this.qin[k]+4){this.a[k]=null;continue} // esta faixa quase não toca na música
    if(r&&r.gain>.16){this.a[k]=r.a;this.g[k]=1;c++}else if(up>3){this.a[k]=db(pw(y)-pw(this.amb[k]))-x;this.g[k]=.5;c++}else this.a[k]=null}return this.count=c}
  /** A cada 2 s: refina a parede com a música que estiver tocando e acompanha o ruído de fora. */
  refine(){if(this.F.length<400||!this.music())return this.track();this.align();for(let k=A;k<=Z;k++){const r=this.fit(k);if(r&&r.gain>.2&&this.best>.3){this.a[k]=this.a[k]===null?r.a:this.a[k]+.35*(r.a-this.a[k]);this.g[k]=1}}
   this.track()}
  track(){const f=this.last(500);if(f.length<200)return;for(let k=A;k<=Z;k++){const y=med(f.map(v=>v.y[k])),x=med(f.map(v=>v.x[k])),l=this.a[k]===null?-120:x+this.a[k];
    // Se fora está mais baixo do que a conta previa, a parede segura mais (a porta fechou).
    if(l>y+2)this.a[k]-=.4*(l-y);else if(l<y-5)this.amb[k]+=.12*(db(Math.max(pw(y)-pw(l),pw(y)*.1))-this.amb[k])}}
  /** Quantos dB a música passa do ruído de fora, nas três faixas que mais incomodam. */
  now(){const f=this.last(25);if(f.length<10||!this.amb)return this.over=null;const e=[];for(let k=A;k<=Z;k++){if(this.a[k]===null)continue;let x=0,y=0;for(const v of f){x+=pw(v.x[k]);y+=pw(v.y[k])}const l=Math.min(db(x/f.length)+this.a[k],db(y/f.length)+1);e.push(l-this.amb[k])}e.sort((a,b)=>b-a);
   return this.over=!this.music()||e.length<3?-20:Math.max(-20,(e[0]+e[1]+e[2])/3)}
  /** Quanto a parede segura, em dB, no som como o ouvido percebe (peso A). */
  wall(){const f=this.last(75);let i=0,o=0,c=0;for(let k=A;k<=Z;k++){if(this.a[k]===null)continue;const h=HZ[k]*HZ[k],w=20*Math.log10(12194*12194*h*h/((h+424.36)*Math.sqrt((h+11599.29)*(h+544496.41))*(h+148693636)))+2;let x=0;for(const v of f)x+=pw(v.x[k]+w);i+=x;o+=x*pw(this.a[k]);c++}return c<3||!f.length?null:10*Math.log10(i/o)}
  /** limit em dB acima do ruído. Avisa depois de 1,5 s e solta depois de 4 s. */
  watch(limit,t){const o=this.now();if(o===null)return this.bad;if(o>limit){this.t2=0;if(!this.t1)this.t1=t;if(t-this.t1>=1500)this.bad=true}else{this.t1=0;if(o<limit-1.5){if(!this.t2)this.t2=t;if(t-this.t2>=4000)this.bad=false}else this.t2=0}return this.bad}
 }
 return {HZ,Wall,DT};
})();
if(typeof module!=='undefined')module.exports=Parede;
