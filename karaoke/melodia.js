'use strict';
// Acha a melodia da voz original. A voz fica no centro do estéreo: tira o que está nos lados e o que é grave demais, e segue a nota.
function melodia(L,R,rate){ // já em ~12 kHz
 const N=2048,H=512,f=new RFFT(N),w=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N)),n=L.length,out=new Float32Array(n),lo=Math.round(170*N/rate),hi=Math.round(4500*N/rate);
 const avg=new Float64Array(N/2+1);
 for(let p=0;p+N<=n;p+=H){const a=new Float64Array(N),b=new Float64Array(N);for(let i=0;i<N;i++){a[i]=(L[p+i]+R[p+i])/2*w[i];b[i]=(L[p+i]-R[p+i])/2*w[i]}f.run(a,b,false);
  const r=new Float64Array(N),m=new Float64Array(N);
  for(let k=lo;k<=hi;k++){const j=N-k,mr=(a[k]+a[j])/2,mi=(b[k]-b[j])/2,sr=(b[k]+b[j])/2,si=(a[j]-a[k])/2,M=mr*mr+mi*mi,S=sr*sr+si*si;
   // o que fica parado muito tempo é instrumento de apoio
   avg[k]=.995*avg[k]+.005*Math.sqrt(M);const c=Math.max(0,1-1.5*Math.sqrt(S/(M+1e-12))),q=c*c/(1+Math.max(0,avg[k]*.6/Math.sqrt(M+1e-12)));r[k]=mr*q;m[k]=mi*q;r[j]=r[k];m[j]=-m[k]}
  f.run(r,m,true);for(let i=0;i<N;i++)out[p+i]+=r[i]*w[i]*2/3}
 let e=0;for(const v of out)e+=v*v;e=Math.sqrt(e/n);const o=[];
 for(let i=0;i+1024<=n;i+=480){const x=out.subarray(i,i+1024);let q=0;for(const v of x)q+=v*v;if(Math.sqrt(q/1024)<e*.35){o.push(0);continue}const z=pitch(x,rate,110,900);o.push(z.c>.7?z.f:0)}
 for(let t=0;t<2;t++)for(let i=2;i<o.length-2;i++){const v=[o[i-2],o[i-1],o[i+1],o[i+2]].filter(q=>o[i]&&q&&Math.abs(Math.log2(q/o[i]))<.1).length;if(v<2)o[i]=0}
 return o;
}
if(typeof module!=='undefined')module.exports=melodia;
