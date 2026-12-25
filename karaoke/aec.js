'use strict';
// Microfone remoto: recebe os blocos do celular, acerta o relógio, tira a música que vazou, limpa a sobra e mede a nota cantada.
// Filtro de Kalman em blocos no domínio da frequência (Enzner e Vary): continua aprendendo com a pessoa cantando por cima.
class RFFT{constructor(n){this.n=n;this.c=new Float64Array(n/2);this.s=new Float64Array(n/2);for(let i=0;i<n/2;i++){this.c[i]=Math.cos(2*Math.PI*i/n);this.s[i]=-Math.sin(2*Math.PI*i/n)}this.r=new Uint16Array(n);for(let i=0,b=Math.log2(n);i<n;i++){let v=0;for(let j=0;j<b;j++)v|=(i>>j&1)<<b-1-j;this.r[i]=v}}
 run(re,im,inv){const n=this.n,{c,s,r}=this;for(let i=0;i<n;i++){const j=r[i];if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let m=2;m<=n;m*=2){const h=m/2,st=n/m;for(let b=0;b<n;b+=m)for(let k=0;k<h;k++){const w=k*st,wr=c[w],wi=inv?-s[w]:s[w],i=b+k,j=i+h,x=re[j]*wr-im[j]*wi,y=re[j]*wi+im[j]*wr;re[j]=re[i]-x;im[j]=im[i]-y;re[i]+=x;im[i]+=y}}
  if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n}}}
const B=256,N=512,K=257;
class Aec{
 constructor(parts=90){this.P=parts;this.f=new RFFT(N);const m=()=>new Float32Array(parts*K);this.skip=1;this.ph=0;this.Xr=m();this.Xi=m();this.Hr=m();this.Hi=m();this.V=m().fill(1);this.pos=0;this.px=new Float64Array(B);this.R=new Float64Array(K).fill(1e-2);this.re=new Float64Array(N);this.im=new Float64Array(N);
  this.win=Float64Array.from({length:N},(_,i)=>Math.sqrt(.5-.5*Math.cos(2*Math.PI*(i+.5)/N)));this.pe=new Float64Array(B);this.py=new Float64Array(B);this.ov=new Float64Array(B);this.G=new Float64Array(K).fill(1);this.c=0;this.on=true;this.see=new Float64Array(K);this.syy=new Float64Array(K);this.er=this.ei=0;this.erle=0;this.clean=1}
 spec(a,b){const {re,im}=this;im.fill(0);re.set(a,0);re.set(b,B);this.f.run(re,im,false)}
 // x: o que tocou na caixa; d: o que o microfone ouviu. Devolve a voz, com um bloco de atraso.
 block(x,d){
  const {P,re,im,Xr,Xi,Hr,Hi,V}=this;this.pos=(this.pos+P-1)%P;const p0=this.pos*K;this.spec(this.px,x);let xe=0;for(let k=0;k<K;k++){Xr[p0+k]=re[k];Xi[p0+k]=im[k]}for(const v of x)xe+=v*v;this.px.set(x);
  re.fill(0);im.fill(0);for(let p=0;p<P;p++){const a=(this.pos+p)%P*K,h=p*K;for(let k=0;k<K;k++){const xr=Xr[a+k],xi=Xi[a+k],hr=Hr[h+k],hi=Hi[h+k];re[k]+=xr*hr-xi*hi;im[k]+=xr*hi+xi*hr}}
  for(let k=1;k<N/2;k++){re[N-k]=re[k];im[N-k]=-im[k]}im[0]=im[N/2]=0;this.f.run(re,im,true);
  const y=new Float64Array(B),e=new Float64Array(B);let de=0,ee=0;for(let i=0;i<B;i++){y[i]=re[B+i];e[i]=d[i]-y[i];de+=d[i]*d[i];ee+=e[i]*e[i]}
  this.sd=.95*(this.sd||0)+.05*de;this.se=.95*(this.se||0)+.05*ee;if(this.se>this.sd*1.5&&this.sd>1e-6){this.se=this.sd;this.R.fill(1e-2);for(let i=0;i<Hr.length;i++){Hr[i]*=.5;Hi[i]*=.5}for(let i=0;i<B;i++){e[i]=d[i];y[i]=0}} // saiu do rumo
  if(this.on){
   re.fill(0);im.fill(0);re.set(e,B);this.f.run(re,im,false);const Er=re.slice(0,K),Ei=im.slice(0,K),R=this.R,q=new Float64Array(K);
   for(let k=0;k<K;k++)R[k]=.9*R[k]+.1*(Er[k]*Er[k]+Ei[k]*Ei[k]);
   if(this.q0&&(this.qc=(this.qc||0)+1)%this.skip)q.set(this.q0);else{for(let p=0;p<P;p++){const a=(this.pos+p)%P*K,h=p*K;for(let k=0;k<K;k++)q[k]+=.5*V[h+k]*(Xr[a+k]**2+Xi[a+k]**2)}this.q0=q.slice()}
   const A=.9998,A2=A*A;for(let k=0;k<K;k++)q[k]+=R[k]+1e-9;
   const Z=this.skip,f0=this.ph=(this.ph+1)%Z;for(let p=f0;p<P;p+=Z){const a=(this.pos+p)%P*K,h=p*K;for(let k=0;k<K;k++){const xr=Xr[a+k],xi=Xi[a+k],x2=xr*xr+xi*xi,mu=Math.min(V[h+k]/q[k],1/(x2+1e-9));Hr[h+k]=A*(Hr[h+k]+mu*(xr*Er[k]+xi*Ei[k]));Hi[h+k]=A*(Hi[h+k]+mu*(xr*Ei[k]-xi*Er[k]));V[h+k]=A2*Math.max(.3,1-.5*mu*(xr*xr+xi*xi))*V[h+k]+(1-A2)*(Hr[h+k]**2+Hi[h+k]**2)}}
   for(let j=0;j<8;j++){const h=(this.c++%P)*K;re.fill(0);im.fill(0);for(let k=0;k<K;k++){re[k]=Hr[h+k];im[k]=Hi[h+k];if(k&&k<N/2){re[N-k]=re[k];im[N-k]=-im[k]}}im[0]=im[N/2]=0;this.f.run(re,im,true);re.fill(0,B);im.fill(0);this.f.run(re,im,false);for(let k=0;k<K;k++){Hr[h+k]=re[k];Hi[h+k]=im[k]}}
  }
  // Limpa a sobra: onde a estimativa da música é forte e a voz é fraca, abaixa.
  const w=this.win,ar=new Float64Array(N),ai=new Float64Array(N);for(let i=0;i<B;i++){ar[i]=this.pe[i]*w[i];ar[B+i]=e[i]*w[B+i];ai[i]=this.py[i]*w[i];ai[B+i]=y[i]*w[B+i]}this.pe.set(e);this.py.set(y);this.f.run(ar,ai,false);
  const G=this.G;let s0=0,s1=0;const Yr=new Float64Array(N),Yi=new Float64Array(N);
  for(let k=0;k<K;k++){const j=(N-k)%N,er=(ar[k]+ar[j])/2,ei=(ai[k]-ai[j])/2,yr=(ai[k]+ai[j])/2,yi=(ar[j]-ar[k])/2,pe=er*er+ei*ei,py=yr*yr+yi*yi;this.see[k]=.6*this.see[k]+.4*pe;this.syy[k]=.6*this.syy[k]+.4*py;const g=Math.max(.05,1-1.6*Math.sqrt(.06*this.syy[k]/(this.see[k]+1e-12)));G[k]=g<G[k]?.5*G[k]+.5*g:.7*G[k]+.3*g;const o=G[k];Yr[k]=er*o;Yi[k]=ei*o;s0+=pe;s1+=pe*o*o;if(k&&k<N/2){Yr[N-k]=Yr[k];Yi[N-k]=-Yi[k]}}
  this.f.run(Yr,Yi,true);const o=new Float64Array(B);for(let i=0;i<B;i++){o[i]=Yr[i]*w[i]+this.ov[i];this.ov[i]=Yr[B+i]*w[B+i]}
  if(xe>1e-4&&de>1e-7)this.erle=.98*this.erle+.02*10*Math.log10(de/(ee+1e-12));return o;
 }
}
/** Nota cantada pelo método de McLeod. x em 12 kHz, 1024 amostras. Devolve {f,c}: frequência e confiança. */
function pitch(x,rate=12000,lo=70,hi=1000){
 const W=x.length,T=Math.min(W>>1,Math.ceil(rate/lo));let e=0;for(const v of x)e+=v*v;if(e/W<1e-6)return {f:0,c:0};
 const n=new Float64Array(T+1);let m=2*e;for(let t=0;t<=T;t++){let r=0;for(let i=0;i<W-t;i++)r+=x[i]*x[i+t];n[t]=m>0?2*r/m:0;m-=x[t]*x[t]+x[W-1-t]*x[W-1-t]}
 let t=1;while(t<T&&n[t]>0)t++;let best=0;const pk=[];while(t<T){if(n[t]>0){let q=t;while(t<T&&n[t]>0){if(n[t]>n[q])q=t;t++}if(q>=rate/hi&&q<T){pk.push(q);best=Math.max(best,n[q])}}else t++}
 for(const q of pk)if(n[q]>=.9*best){const a=n[q-1],b=n[q],c=n[q+1],d=(a-c)/(2*(a-2*b+c)||1);return {f:rate/(q+d),c:b}}return {f:0,c:0}}
if(typeof registerProcessor==='function'){
 class Mic extends AudioWorkletProcessor{
  constructor(){super();this.q=new Float32Array(1<<17);this.w=0;this.rd=0;this.go=false;this.ratio=1;this.fill=0;this.want=.02;this.low=9;this.lt=0;this.hold=0;this.cg=1;this.last=-1;this.aec=new Aec();this.xb=new Float64Array(B);this.db=new Float64Array(B);this.n=0;this.out=new Float64Array(B);this.old=new Float64Array(B);this.pb=new Float64Array(1024);this.lp=0;this.lp2=0;this.dc=0;this.pc=0;this.t=0;this.rms=0;this.gate=0;this.cancel=true;this.lost=0;
   this.port.onmessage=({data:m})=>{if(m.skip){this.aec.skip=m.skip;return}if(m.cancel!==undefined){this.cancel=m.cancel;return}if(m.stop){this.end=true;return}
    const s=m.s,a=new Int16Array(m.a),M=this.q.length-1;this.rate=m.r;if(this.last>=0&&s<=this.last){const at=this.w-(this.last-s+1)*a.length;if(at>this.rd+4&&this.last-s<50){for(let i=0;i<a.length;i++)this.q[at+i&M]=a[i]/32768;this.lost--}return} // chegou fora de ordem, mas ainda dá tempo
    let gap=this.last<0?0:s-this.last-1;if(gap>50){this.go=false;gap=0}this.lost+=gap;for(let i=0;i<gap*a.length;i++)this.q[this.w++&M]=0;this.last=s;for(let i=0;i<a.length;i++)this.q[this.w++&M]=a[i]/32768}}
  process(inp,out){if(this.end)return false;const x=inp[0][0],o=out[0][0],n=o.length,M=this.q.length-1;
   const r0=(this.rate||48000)/sampleRate,have=this.w-this.rd;if(!this.go&&have>=this.want*(this.rate||48000)*1.2){this.rd=this.w-this.want*(this.rate||48000);this.go=true;this.fill=this.want;this.ratio=1}
   if(this.go){const sec=(this.w-this.rd)/(this.rate||48000);this.low=Math.min(this.low,sec);this.fill+=.004*(sec-this.fill);const er=this.fill-this.want;this.ratio=1+Math.max(-.006,Math.min(.006,er*.3));if(sec<0){this.go=false;this.want=Math.min(.12,this.want+.008);this.hold=currentTime+20;this.low=9;this.lt=currentTime}else if(sec>this.want+.15){this.rd=this.w-this.want*(this.rate||48000);this.fill=this.want}}
   // A espera acompanha a rede: encolhe enquanto sobra folga e cresce quando falta som.
   if(this.go&&currentTime-this.lt>2){const f=this.low-.004;if(f>.002&&currentTime>this.hold)this.want=Math.max(.006,this.want-Math.min(.006,f*.6));this.low=9;this.lt=currentTime}
   for(let i=0;i<n;i++){let d=0;if(this.go){const k=Math.floor(this.rd),f=this.rd-k;if(k+2<this.w){const q=this.q,a=q[k-1&M],b=q[k&M],c=q[k+1&M],e=q[k+2&M];d=b+.5*f*(c-a+f*(2*a-5*b+4*c-e+f*(3*(b-c)+e-a)));this.rd+=r0*this.ratio}}
    this.xb[this.n]=x?x[i]:0;this.db[this.n]=d;o[i]=this.out[this.n]*this.gate;
    if(++this.n===B){this.n=0;const v=this.cancel?this.aec.block(this.xb,this.db):Float64Array.from(this.db);let s=0;for(const u of v)s+=u*u;s=Math.sqrt(s/B);this.rms+=(s>this.rms?.6:.08)*(s-this.rms);const open=this.rms>.004;this.gate+=(open?.35:.02)*((open?1:0)-this.gate);
     // Compressor simples, sem atraso: segura os gritos e levanta a voz baixa.
     const lv=this.rms>.063?Math.pow(this.rms/.063,-.6):1;this.cg+=(lv<this.cg?.5:.04)*(lv-this.cg);const cg=this.cg*1.5;
     for(let j=0;j<B;j++){const u=v[j];this.out[j]=u*cg;this.lp+=.35*(u-this.lp);this.lp2+=.35*(this.lp-this.lp2);if((this.pc++&3)===0){this.pb.copyWithin(0,1);this.pb[1023]=this.lp2}}
     if(++this.t%8===0){const p=this.rms>.004?pitch(this.pb,sampleRate/4):{f:0,c:0};this.port.postMessage({rms:this.rms,f:p.f,c:p.c,erle:this.aec.erle,buf:this.fill,lost:this.lost})}}}
   if(this.gate<.002&&!this.go)o.fill(0);return true}
 }
 registerProcessor('mic',Mic);
 // Tira as vozes do som da aba, para sobrar só o instrumental na conta dos acordes. Não toca em lugar nenhum.
 registerProcessor('limpa',class extends AudioWorkletProcessor{constructor(){super();this.a=new Aec();this.a.skip=2;this.x=new Float64Array(B);this.d=new Float64Array(B);this.o=new Float64Array(B);this.n=0}
  process(i,o){const x=i[0][0],d=i[1][0],q=o[0][0];for(let k=0;k<q.length;k++){this.x[this.n]=x?x[k]:0;this.d[this.n]=d?d[k]:0;q[k]=this.o[this.n];if(++this.n===B){this.n=0;this.o=this.a.block(this.x,this.d)}}return true}});
}
if(typeof module!=='undefined')module.exports={Aec,pitch,RFFT,B};
