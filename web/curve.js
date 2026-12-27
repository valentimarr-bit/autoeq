'use strict';
// Cálculo da correção. Sem acesso à tela, para poder ser testado sozinho.
const Curve=(()=>{
 const HZ=[20,25,31.5,40,50,63,80,100,125,160,200,250,315,400,500,630,800,1000,1250,1600,2000,2500,3150,4000,5000,6300,8000,10000,12500,16000,20000];
 const FINE=Array.from({length:121},(_,k)=>{const i=k>>2,a=Math.log10(HZ[i]),b=Math.log10(HZ[Math.min(i+1,30)]);return Math.round(10**(a+(b-a)*(k%4)/4)*100)/100});
 const TEN=[31.5,63,125,250,500,1000,2000,4000,8000,16000],EARS=[125,250,500,750,1000,1500,2000,3000,4000,6000,8000];
 const TARGETS={natural:'Natural · recomendado',faithful:'Fiel à gravação',soft:'Suave (−1 dB/oitava)',bass:'Graves (+3 dB)',studio:'Estúdio · só cortes',custom:'Importada'};
 const lim=(x,a,b)=>Math.min(b,Math.max(a,x)),r2=x=>Math.round(x*100)/100,idx=HZ.map((h,i)=>i*4);
 const median=a=>{const s=[...a].sort((x,y)=>x-y),n=s.length;return n?(s[(n-1)>>1]+s[n>>1])/2:0};
 const mids=m=>FINE.map((h,i)=>i).filter(i=>FINE[i]>=250&&FINE[i]<=4000&&m.ok[i]);
 function interp(xs,ys,f){
  if(f<=xs[0])return ys[0];
  for(let i=1;i<xs.length;i++)if(f<=xs[i]){const t=Math.log(f/xs[i-1])/Math.log(xs[i]/xs[i-1]);return ys[i-1]+(ys[i]-ys[i-1])*t}
  return ys[ys.length-1];
 }
 const at=(g,h)=>interp(FINE,g,h);
 // Alinha o nível de cada posição e usa a média de energia nos pontos com maioria.
 function combine(list){
  const base=list.map(m=>{const k=mids(m);return k.length>=30?median(k.map(i=>m.db[i])):null});
  if(!list.length||base.some(b=>b===null))return null;
  const out={db:[],ok:[],dis:[],spread:0},spreads=[];
  FINE.forEach((h,i)=>{
   const v=list.map((m,j)=>m.ok[i]?m.db[i]-base[j]:null).filter(x=>x!==null),ok=v.length*2>list.length;out.ok.push(ok);
   out.db.push(ok?10*Math.log10(v.reduce((s,x)=>s+10**(x/10),0)/v.length):0);
   out.dis.push(v.length>1?r2(Math.max(...v)-Math.min(...v)):0);
   if(ok&&v.length>1)spreads.push(Math.max(...v)-Math.min(...v));
  });
  out.spread=Math.round(median(spreads)*10)/10;
  const k=mids(out);if(k.length<30)return null;
  const c=median(k.map(i=>out.db[i]));out.db=out.db.map((x,i)=>out.ok[i]?r2(x-c):0);
  return out;
 }
 const minus=(m,mic)=>mic?{...m,db:m.db.map((x,i)=>x-mic[i])}:m;
 function smooth(m){return m.db.map((x,i)=>{if(!m.ok[i])return 0;const w=FINE[i]<300?1:FINE[i]<2000?2:3;let s=0,n=0;for(let j=Math.max(0,i-w);j<=Math.min(120,i+w);j++)if(m.ok[j]){s+=m.db[j];n++}return s/n})}
 function edge(m,sm=smooth(m)){let e=FINE.findIndex(h=>h>=500),k=e,miss=0;while(k>0&&miss<2){k--;if(m.ok[k]&&sm[k]>-9){e=k;miss=0}else miss++}return e}
 const weight=(limit,h)=>{if(!limit||h<=limit*2/3)return 1;if(h>=limit)return 0;const t=3*h/limit-2;return 1-t*t*(3-2*t)};
 const target=(t,h,custom)=>t==='soft'?lim(-Math.log2(h/1000),-4,4):t==='bass'?3/(1+(h/160)**3):t==='natural'?2.5/(1+(h/140)**2)-.6*Math.max(0,Math.log2(h/1000)):t==='custom'&&custom?at(custom,h):0;
 // Corrige picos e reforça pouco. Nunca reforça abaixo do que a caixa consegue tocar.
 const ease=v=>{v=lim(v,0,1);return v*v*(3-2*v)};
 function correct(m,o={}){
  const sm=smooth(m),e=edge(m,sm),wide=m.db.map((x,i)=>{let s=0,n=0;for(let j=Math.max(0,i-5);j<=Math.min(120,i+5);j++)if(m.ok[j]){s+=m.db[j];n++}return n?s/n:0});
  return FINE.map((h,i)=>{
   if(!m.ok[i]||i<e)return 0;
   let t=target(o.target,h,o.custom),x=t-sm[i];
   // Um vale estreito vem de reflexão e reforçar só gasta potência. Reforça apenas vales largos.
   if(x>0)x=Math.min(x,Math.max(0,t-wide[i]));
   // Onde as posições discordam, corrige menos.
   if(m.dis)x*=1-ease((m.dis[i]-5)/9);
   x=Math.sign(x)*Math.max(0,Math.abs(x)-.8);
   if(h>8000)x*=.5;                         // O microfone do celular é menos confiável aqui.
   const desk=o.desk&&h<=200;
   const up=o.target==='studio'||desk||h<FINE[e]*1.25?0:h<100?2:h<=8000?4:2;
   return lim(x,desk?-3:-9,up)*weight(o.limit,h);
  });
 }
 // ---- Audiometria e brilho, com as mesmas regras do AutoEQ do PC ----
 const BONE=[250,500,1000,2000,3000,4000];
 // Diferença aérea-óssea em uma frequência do exame, na orelha usada no ajuste.
 function hearing(exam){
  const pairs=exam?EARS.map((f,i)=>[f,exam.od[i],exam.oe[i]]).filter(p=>p[1]!==null||p[2]!==null):[];
  return {pairs:pairs.length,gap:Math.max(0,...pairs.map(p=>p[1]===null||p[2]===null?0:Math.abs(p[1]-p[2]))),nodes:pairs.map(([f,r,l])=>{
   const right=(r??999)<=(l??999),air=right?r:l,j=BONE.indexOf(f),b=j<0?null:(right?exam.bd:exam.be)?.[j]??null;
   return [Math.log2(f),air,b===null?0:lim(air-b,0,60)]}),
   bone:pairs.flatMap(([f,r,l])=>{const j=BONE.indexOf(f);return j<0?[]:[[r,exam.bd?.[j]??null],[l,exam.be?.[j]??null]].filter(([a,b])=>a!==null&&b!==null).map(([a,b])=>a-b)})};
 }
 function person(exam,amount,bright){
  const h=exam&&amount>0?hearing(exam):{pairs:0},floor=h.pairs>=3?Math.min(...h.nodes.map(n=>n[1])):0;
  return FINE.map(f=>{
   let g=0;
   if(h.pairs>=3){
    const x=Math.log2(f);let total=0,w=0,sup=0;
    for(const [n,v,ab] of h.nodes){const d=Math.abs(x-n);if(d>=1.25)continue;const k=.5+.5*Math.cos(Math.PI*d/1.25);total+=k*Math.min(3,Math.max(0,v-floor-5)*.08+(ab>=15&&v-floor>5?(ab-10)*.04:0));w+=k;sup=Math.max(sup,Math.min(1,2*k))}
    if(w)g=lim(amount*total/w*sup,0,3*amount);
   }
   const t=lim(Math.log2(f/2000)/2,0,1);return lim(g+(bright||0)*t*t*(3-2*t),-3,3);
  });
 }
 const cell=s=>{s=String(s??'').trim();if(!s)return null;const v=Number(s.replace(',','.'));if(!(v>=-10&&v<=120))throw Error('Use valores de −10 a 120 dB NA ou deixe a célula vazia.');return v};
 // Sem via óssea, o arquivo é o mesmo do PC. Com ela, ganha duas colunas.
 function examCsv(e){const bone=[e.bd,e.be].some(x=>x&&x.some(v=>v!==null)),bv=(k,f)=>{const j=BONE.indexOf(f);return j<0||!e[k]?'':e[k][j]??''};
  return 'Hz;OD;OE'+(bone?';OD_OSSEA;OE_OSSEA':'')+'\r\n'+EARS.map((f,i)=>f+';'+(e.od[i]??'')+';'+(e.oe[i]??'')+(bone?';'+bv('bd',f)+';'+bv('be',f):'')).join('\r\n')+'\r\n'}
 function parseExam(text){
  const rows=text.replace(/^\uFEFF/,'').trim().split(/\r?\n/),sep=rows[0].includes(';')?';':rows[0].includes('\t')?'\t':',';
  const head=rows[0].split(sep).map(s=>s.trim().toUpperCase()).join(),bone=head==='HZ,OD,OE,OD_OSSEA,OE_OSSEA';
  if(head!=='HZ,OD,OE'&&!bone)throw Error('Use o cabeçalho Hz;OD;OE. OD é a orelha direita.');
  const e={od:EARS.map(()=>null),oe:EARS.map(()=>null)},used=new Set();if(bone){e.bd=BONE.map(()=>null);e.be=BONE.map(()=>null)}
  for(const r of rows.slice(1)){const t=r.split(sep),i=EARS.indexOf(Number(t[0]));if(t.length!==(bone?5:3)||i<0||used.has(i))throw Error('Frequência repetida, desconhecida ou linha incompleta.');used.add(i);e.od[i]=cell(t[1]);e.oe[i]=cell(t[2]);if(bone){const j=BONE.indexOf(EARS[i]),a=cell(t[3]),b=cell(t[4]);if(j<0&&(a!==null||b!==null))throw Error('A via óssea vai de 250 a 4000 Hz.');if(j>=0){e.bd[j]=a;e.be[j]=b}}}
  return e;
 }
 // ---- EQ gráfico e paramétrico. O formato do preset é o mesmo do PC ----
 const COUNTS=[5,7,11,16,21,31,61,121];
 const TYPES={PK:'Pico',LSC:'Prateleira grave',HSC:'Prateleira aguda',HPQ:'Passa-altas',LPQ:'Passa-baixas',BP:'Passa-faixa',NO:'Rejeita-faixa'};
 const newFx=()=>({Version:1,Bands:HZ.map(()=>0),Preamp:0,Mix:0,Decay:.8,Delay:15,Damping:50,AutoMargin:true,Spread:50,Filters:[]});
 function checkFx(p){
  const ok=(v,a,b)=>typeof v==='number'&&v>=a&&v<=b;
  if(!p||p.Version!==1||!Array.isArray(p.Bands)||!COUNTS.includes(p.Bands.length)||!p.Bands.every(b=>ok(b,-18,18))||!Array.isArray(p.Filters)||p.Filters.length>64||!ok(p.Preamp,-24,12)||!ok(p.Mix,0,100)||!ok(p.Decay,.15,3)||!ok(p.Delay,0,100)||!ok(p.Damping,0,100))throw Error('Preset de efeitos inválido.');
  const skipped=p.Filters.filter(f=>f.Type==='AP').length;
  const Filters=p.Filters.filter(f=>f.Type!=='AP').map(f=>{if(!TYPES[f.Type]||!['all','L','R'].includes(f.Channel)||!ok(f.Hz,20,20000)||!ok(f.Gain,-18,18)||!ok(f.Q,.1,20))throw Error('Canal ou filtro inválido.');return {Enabled:!!f.Enabled,Type:f.Type,Channel:f.Channel,Hz:f.Hz,Gain:f.Gain,Q:f.Q}});
  return {fx:{Version:1,Bands:[...p.Bands],Preamp:p.Preamp,Mix:p.Mix,Decay:p.Decay,Delay:p.Delay,Damping:p.Damping,AutoMargin:!!p.AutoMargin,Spread:ok(p.Spread,0,99)?p.Spread:50,Filters},skipped};
 }
 // Quantidades de bandas: todas caem em pontos que já existem na curva de 121.
 const NODES={},nodes=n=>NODES[n]=NODES[n]||(n===31?HZ:FINE.filter((_,i)=>i%(120/(n-1))===0));
 const rebands=(b,n)=>nodes(n).map(h=>Math.round(10*interp(nodes(b.length),b,h))/10);
 /** Muda a banda k para v. As vizinhas acompanham: a do lado recebe p% da mudança, as seguintes cada vez menos. */
 const pull=(b,k,v,p)=>{v=lim(v,-18,18);const q=lim(p||0,0,99)/100,d=v-b[k];return b.map((x,i)=>i===k?v:q?Math.round(100*lim(x+d*q**((i-k)**2),-18,18))/100:x)};
 const calm=b=>b.map((x,i)=>Math.round(100*((b[i-1]??x)+2*x+(b[i+1]??x))/4)/100);
 function effect(fx,ch){
  if(!fx)return FINE.map(()=>0);
  const fs=fx.Filters.filter(f=>f.Enabled&&(f.Channel==='all'||f.Channel===ch)).map(f=>({t:f.Type,f:f.Hz,g:f.Gain,q:f.Q}));
  return FINE.map(h=>interp(nodes(fx.Bands.length),fx.Bands,h)+fs.reduce((s,x)=>s+Math.max(-60,gain(x,h)),0));
 }
 // Gosto pessoal (ajuste pelo ouvido) e graves dinâmicos, que não passam do alcance da caixa.
 // Cinco knobs depois da correção. Mesmas formas do Windows (PostEq.cs).
 const KNOBS=['Low','Low-mid','Mid','High-mid','High'];
 const knob=(i,f)=>i===0?1/(1+(f/140)**3):i===4?1/(1+(7000/f)**3):Math.exp(-((Math.log2(f/[0,300,1000,3500][i])/.8)**2));
 const post=(k,f)=>k?k.reduce((s,g,i)=>s+(g?lim(g,-12,12)*knob(i,f):0),0):0;
 const taste=(t,h)=>t?(t.b||0)/(1+(h/150)**3)+(t.t||0)*ease(Math.log2(h/2000)/2.2):0;
 const low=(b,h,e)=>b?b/(1+(h/130)**4)*ease(1+Math.log2(h/(e||50))/.4):0;
 const fromEdge=d=>d.measured?FINE[edge(d.measured)]:50;
 // Soma todas as camadas e calcula o pré-ganho que evita saturação.
 function room(d,S){
  const s=(d.strength??80)/100;
  if(d.measured)return correct(d.measured,{target:d.target,limit:d.limit,desk:d.desk,custom:S&&S.custom}).map(x=>x*s);
  return (d.curve||FINE.map(()=>0)).map(x=>x*s);
 }
 // ---- Modernantigo: limpa e reequilibra gravações antigas ----
 // Curva média das gravações comerciais (Pestana e outros, AES 135): cai 5 dB por oitava de 100 Hz a 4 kHz e mais depressa acima.
 // Em terços de oitava isso dá 2 dB por oitava.
 const MODERN=HZ.map(h=>-2*Math.log2(lim(h,100,4000)/100)-(h>4000?4*Math.log2(h/4000):0));
 const pct=(v,p)=>{const s=[...v].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*s.length))]};
 /** f: quadros {r} com 31 faixas em dB, lidos antes do EQ, a cada 40 ms. near: leitura ampliada (volume baixo). */
 function listenOld(f,near){
  const pw=(fr,a,b)=>{let s=0;for(let k=a;k<=b;k++)s+=10**(fr.r[k]/10);return 10*Math.log10(s+1e-12)};
  const heard=f.filter(x=>pw(x,11,23)>(near?-82:-58));if(heard.length<200)return null;
  const run=(v,n)=>v.map((_,i)=>{let s=0,c=0;for(let j=Math.max(0,i-n+1);j<=i;j++){s+=10**(v[j]/10);c++}return 10*Math.log10(s/c)});
  const all=median(heard.map(x=>pw(x,3,29))),mid=run(heard.map(x=>pw(x,11,23)),3);
  // Abaixo deste nível, a leitura de 8 bits do Android não enxerga nada.
  const grain=HZ.map(h=>(near?all-41:-53)+10*Math.log10(.2316*h/24000));
  const B=HZ.map((h,k)=>{const v=run(heard.map(x=>x.r[k]),h<200?12:h<1000?6:3),lo=pct(v,.1),hi=pct(v,.9),sharp=lo-pct(v,.03)<1.8; // ruído tem piso nítido e constante
   return {hi,floor:sharp?lo:null,buried:sharp&&hi-lo<8,avg:10*Math.log10(heard.reduce((s,x)=>s+10**(x.r[k]/10),0)/heard.length),seen:median(v)>grain[k]+3,flat:hi-lo<(h<200?4.5:3.2)&&Math.abs(Live.corr(v,mid))<.35}});
  let top=29;while(top>21&&(!B[top].seen||B[top].flat||B[top].buried))top--;          // última faixa com música
  const hiss=HZ.some((h,k)=>k>top&&B[k].seen&&(B[k].flat||B[k].buried));
  // Sem agudos acima de 6,3 kHz, é som de 78 rotações: também não há música abaixo de 80 Hz, só ronco.
  // Não dá para separar ronco de batida pela leitura, então o corte fica em 45 Hz nos outros casos.
  const low=top<=25?80:45;
  const use=HZ.map((h,k)=>k>=7&&k<=top&&B[k].seen&&!B[k].flat),d=HZ.map((h,k)=>use[k]?MODERN[k]-B[k].avg:null);
  const m=d.filter((x,k)=>x!==null&&k>=11&&k<=23);if(m.length<6)return null;const c=median(m);
  const tone=HZ.map((h,k)=>{let s=0,w=0;for(let j=k-2;j<=k+2;j++)if(d[j]!==null&&d[j]!==undefined){const q=3-Math.abs(j-k);s+=q*(d[j]-c);w+=q}return w&&use[k]?r2(lim(.6*s/w,-6,k>=top-1?0:B[k].floor===null||h<1000?4:lim((B[k].hi-B[k].floor-14)/3,0,4))):0});
  // Chiado: o piso que aparece nas pausas. Só vale se o piso é nítido e a música passa bem acima dele.
  const gate=[[22,26],[26,29]].map(([a,b])=>{
   if(a>top)return null;const v=run(heard.map(x=>pw(x,a,Math.min(b,29))),3),n=pct(v,.1),g=HZ.slice(a,b+1).reduce((s,_,j)=>s+10**(grain[a+j]/10),0);
   return n>10*Math.log10(g)+2&&n-pct(v,.03)<1.8&&pct(v,.9)-n>=10?r2(Math.min(n+6,pct(v,.9)-8)):null});
  return {tone,top:HZ[top],cut:top<29,low,hiss:hiss||gate.some(x=>x!==null),gate};
 }
 /** Curva de 121 pontos. Sem análise, aplica só o ajuste leve padrão. */
 function oldCurve(o){
  if(!o||!o.on)return FINE.map(()=>0);
  const a=(o.amount??70)/70,q=o.found||{tone:HZ.map(()=>0),top:12500,cut:true,low:45};
  return FINE.map(f=>{
   const hp=q.low,lp=q.top*1.15;let g=a*interp(HZ,q.tone,f);
   if(f<hp)g-=Math.min(30,36*Math.log2(hp/f))*Math.min(1,a);
   if(q.cut&&f>lp)g-=Math.min(30,36*Math.log2(f/lp))*Math.min(1,a);
   if(o.hum)for(const [h,x] of [[60,18],[120,14],[180,10]])if(Math.abs(Math.log2(f/h))<.045)g-=x;
   return g});
 }
 function total(d,S={}){
  const r=room(d,S),live=S.live&&d.live&&d.measured?d.live:null,p=person(S.examOn?S.exam:null,(S.amount??50)/100,d.bright),ten=d.bands||TEN.map(()=>0),old=oldCurve(S.testing?null:S.old),dyn=S.testing?0:d.dyn||0,eg=dyn?fromEdge(d):50,lows=FINE.map(f=>low(dyn,f,eg));
  const base=FINE.map((f,i)=>r[i]+(live?live[i]:0)+p[i]+taste(d.taste,f)+(S.testing?0:post(d.post5,f))+interp(TEN,ten,f)+old[i]);
  const make=c=>{const e=effect(d.fx,c);return base.map((x,i)=>r2(lim(x+lows[i]+e[i],-40,18)))},gl=make('L'),gr=make('R');
  // O compressor segura metade do reforço dinâmico nos picos. A folga de 0,6 dB cobre a mudança da onda.
  const some=[...gl,...gr].some(x=>Math.abs(x)>.05),rest=Math.max(0,...gl.map((x,i)=>x-lows[i]),...gr.map((x,i)=>x-lows[i]));
  const peak=Math.min(Math.max(0,...gl,...gr),rest+dyn*.5)+(some?.6:0),fxPre=d.fx?d.fx.Preamp:0,auto=!d.fx||d.fx.AutoMargin;
  const own=Math.max(0,...base),pre=(auto?Math.min(fxPre,-peak):fxPre-own)+(d.post||0);
  const mean=10*Math.log10(gl.reduce((s,x,i)=>s+10**(x/10)+10**(gr[i]/10),0)/242);
  return {gl,gr,ratio:dyn?r2(1+dyn*.25):1,pre:r2(lim(pre,-60,6)),flat:r2(lim(pre+mean,-60,0)),room:r,mean:gl.map((x,i)=>(x+gr[i])/2)};
 }
 const outputs=(d,S)=>total({...d,fx:d.fxOn?d.fx:null},S);
 function error(m,t,custom){const k=FINE.map((h,i)=>i).filter(i=>m.ok[i]&&m.db[i]>-9);return Math.sqrt(k.reduce((s,i)=>s+(m.db[i]-target(t,FINE[i],custom))**2,0)/Math.max(1,k.length))}
 // Volume sentido com música: média de energia por terço de oitava de 100 Hz a 8 kHz.
 const felt=g=>{const k=idx.filter(i=>FINE[i]>=100&&FINE[i]<=8000);return 10*Math.log10(k.reduce((s,i)=>s+10**(g[i]/10),0)/k.length)};
 // ISO 226, igual ao serviço do Android.
 const AF=[.532,.506,.480,.455,.432,.409,.387,.367,.349,.330,.315,.301,.288,.276,.267,.259,.253,.250,.246,.244,.243,.243,.243,.242,.242,.245,.254,.271,.301],LU=[-31.6,-27.2,-23,-19.1,-15.9,-13,-10.3,-8.1,-6.2,-4.5,-3.1,-2,-1.1,-.4,0,.3,.5,0,-2.7,-4.1,-1,1.7,2.5,1.2,-2.1,-7.1,-11.2,-10.7,-3.1],TF=[78.5,68.7,59.5,51.1,44,37.5,31.5,26.5,22.1,17.9,14.4,11.4,8.6,6.2,4.4,3,2.2,2.4,3.5,1.7,-1.3,-4.2,-6,-5.4,-1.5,6,12.6,13.9,12.3];
 const contour=(i,p)=>10/AF[i]*Math.log10(4.47e-3*(10**(.025*p)-1.15)+(.4*10**((TF[i]+LU[i])/10-9))**AF[i])-LU[i]+94;
 const SLOPE=HZ.map((h,i)=>{const k=Math.min(28,i);return Math.max(0,1-(contour(k,75)-contour(k,55))/20)});
 const loudness=(drop,eg)=>FINE.map((f,b)=>{drop=lim(drop||0,0,30);if(drop<1||f<(eg||50)*.8)return 0;const i=b>>2;return Math.min(8,(SLOPE[i]+(SLOPE[Math.min(30,i+1)]-SLOPE[i])*(b%4)/4)*drop*.7)});
 // Teste de audição: desce 10 dB quando ouve, sobe 5 quando não ouve, e confirma na subida.
 class Hear{
  constructor(list){this.list=list;this.i=0;this.out={};this.asked=0;this.start=-45;this.next()}
  next(){this.level=this.start;this.up=this.met=false;this.hits={};this.n=0;this.done=this.i>=this.list.length}
  get hz(){return this.list[this.i]}
  answer(yes){
   if(this.done)return;this.n++;this.asked++;let end=null;
   if(yes){this.met=true;const l=this.level;if(this.up||this.n===1&&l<=-95){this.hits[l]=(this.hits[l]||0)+1;if(this.hits[l]>=2)end=l}if(end===null&&l<=-95)end=-95;if(end===null){this.level=Math.max(-95,l-10);this.up=false}}
   else if(this.level>=-15)end=undefined;else{this.level=Math.min(-15,this.level+(this.met?5:10));this.up=true}
   if(end===null&&this.n>=16)end=this.level;
   if(end===null)return;
   // O segundo 1 kHz confere as respostas. Fica a melhor das duas.
   const v=end===undefined?null:end,h=this.hz;if(h in this.out){this.first=this.out[h];this.again=v;if(this.first===null||v!==null&&v<this.first)this.out[h]=v}else this.out[h]=v;
   if(v!==null)this.start=lim(v+15,-60,-30);
   this.i++;this.next();
  }
 }
 const QUICK=[1000,2000,3000,4000,6000,8000,500,250],FULL=[1000,1500,2000,3000,4000,6000,8000,1000,750,500,250,125];
 // Partes da música que o microfone não captou bem. Elas ficam sem correção.
 const missed=m=>!m||!m.ok?[]:[['os graves',120,250],['a voz',251,4000],['os agudos',4001,16000]].filter(([,a,b])=>{const k=FINE.map((f,i)=>f>=a&&f<=b?i:-1).filter(i=>i>=0);return k.filter(i=>m.ok[i]).length<k.length*.7}).map(z=>z[0]);
 const listed=r=>r.length<2?r.join(''):r.slice(0,-1).join(', ')+' e '+r[r.length-1];
 // O que a caixa consegue tocar. Falha na medição usa o ponto mais próximo, até 1/3 de oitava.
 function playable(m){
  const db=[...m.db],mid=median(m.db.filter((_,i)=>m.ok[i])),plays=EARS.map(h=>{
   const c=FINE.reduce((b,f,i)=>Math.abs(f-h)<Math.abs(FINE[b]-h)?i:b,0);
   for(let d=0;d<=4;d++)for(const k of [c-d,c+d])if(m.ok[k]){for(let q=Math.max(0,c-1);q<=Math.min(120,c+1);q++)if(!m.ok[q])db[q]=m.db[k];return m.db[k]>mid-25}
   return false});
  return {db,plays};
 }
 // Limiares relativos em dB NA aproximado. O melhor ponto vale 5. Não é um exame.
 // As duas orelhas usam a mesma referência, para a diferença entre elas aparecer.
 function estimate(ears,measured){
  const ref={125:30.5,250:18,500:11,750:6,1000:5.5,1500:5.5,2000:4.5,3000:2.5,4000:9.5,6000:17,8000:17.5};
  const raw=ears.map(out=>Object.fromEntries(Object.entries(out).filter(([,v])=>v!==null).map(([f,v])=>[f,measured?v+at(measured.db,+f)-interp(HZ.slice(0,29),TF,+f):v-ref[f]])));
  const lo=Math.min(...raw.flatMap(r=>Object.values(r)));
  return raw.map(r=>EARS.map(f=>r[f]===undefined?null:lim(Math.round((r[f]-lo+5)/5)*5,-10,120)));
 }
 // Compara a mudança ouvida com a mudança pedida ao Android.
 function verify(before,after,gains){
  const k=FINE.map((h,i)=>i).filter(i=>before.ok[i]&&after.ok[i]);if(k.length<30)return {state:'unknown'};
  const d=k.map(i=>after.db[i]-before.db[i]),g=k.map(i=>gains[i]),md=median(d),mg=median(g);let dg=0,gg=0;
  k.forEach((_,j)=>{dg+=(d[j]-md)*(g[j]-mg);gg+=(g[j]-mg)**2});
  if(gg/k.length<.6)return {state:'small'};
  const slope=dg/gg;return {state:slope>.5?'ok':slope<.25?'none':'unknown',slope:r2(slope)};
 }
 // ---- Arquivos ----
 function parse(text){
  const g=/^\s*GraphicEQ:\s*(.+)$/im.exec(text);
  if(g){
   const p=g[1].split(';').map(s=>s.trim().split(/\s+/).map(Number)).filter(a=>a.length===2&&a[0]>0&&isFinite(a[1])&&Math.abs(a[1])<=40).sort((a,b)=>a[0]-b[0]);
   if(p.length<2)throw Error('A linha GraphicEQ está incompleta.');
   return FINE.map(f=>r2(lim(interp(p.map(a=>a[0]),p.map(a=>a[1]),f),-15,12)));
  }
  const re=/^\s*Filter\s*\d*:\s*ON\s+(PK|LSC|HSC|LS|HS)\s+Fc\s+([\d.]+)\s*Hz\s+Gain\s+(-?[\d.]+)\s*dB(?:\s+Q\s+([\d.]+))?/gim;
  const fs=[...text.matchAll(re)].map(m=>({t:m[1].toUpperCase(),f:+m[2],g:+m[3],q:+(m[4]||.707)})).filter(x=>x.f>0&&x.q>0&&Math.abs(x.g)<=40);
  if(!fs.length)throw Error('Use o arquivo de Exportar APO do AutoEQ no PC ou um arquivo GraphicEQ / ParametricEQ.');
  return FINE.map(h=>r2(lim(fs.reduce((s,x)=>s+gain(x,h),0),-15,12)));
 }
 // Colunas Hz e dB. A vírgula pode ser decimal ou separador: na dúvida, recusa.
 function table(text,ref1k){
  const rows=[],wide=[];let amb=false,point=false,comma=false;const num=s=>s!==''&&isFinite(s);
  for(const raw of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
   const l=raw.trim();if(!l)continue;let c;
   if(l.includes(';'))c=l.split(';').map(s=>s.trim());
   else{
    c=l.split(/\s+/);
    if(c.length===1||c[0]===','||c[0].endsWith(',')||c.some(x=>x.startsWith(',')||/,[-+]|,.*,|\..*,.*\./.test(x))){
     c=l.split(/\s*,\s*|\s+/);if(c.length>=2&&num(c[0])&&num(c[1])){if(l.includes('.'))point=true;if(c.length>2)amb=true}
     rows.push(c);continue;
    }
   }
   if(c.length>=2&&c.slice(0,2).some(x=>/^[-+]?[\d.]*,\d+$/.test(x)))comma=true;wide.push(c);
  }
  if(amb&&!point)throw Error('Não dá para saber se a vírgula é decimal ou separa colunas. Use ponto e vírgula entre as colunas.');
  for(const c of wide)rows.push(comma?c.map(x=>(/^[-+]?\d{1,3}(\.\d{3})+(,\d*)?$/.test(x)?x.replace(/\./g,''):x).replace(/,/g,'.')):c);
  const p=rows.filter(c=>c.length>=2&&num(c[0])&&num(c[1])&&+c[0]>0&&+c[0]<2e5&&Math.abs(+c[1])<=80).map(c=>[+c[0],+c[1]]).sort((a,b)=>a[0]-b[0]);
  if(p.length<2)throw Error('Use duas colunas numéricas, Hz e dB.');
  const z=FINE.map(f=>interp(p.map(a=>a[0]),p.map(a=>a[1]),f)),k=ref1k?at(z,1000):0;return z.map(x=>r2(x-k));
 }
 // Perfil salvo por este app ou medido no PC.
 function profile(text){
  const p=JSON.parse(text);let m,name=String(p.name||p.Name||'Perfil').slice(0,60),rt=null;
  if(p.app==='autoeq-android'&&p.m&&Array.isArray(p.m.db)&&p.m.db.length===121&&p.m.ok.length===121&&p.m.db.every(x=>isFinite(x))){m={db:p.m.db.map(Number),ok:p.m.ok.map(Boolean),spread:+p.m.spread||0};rt=Array.isArray(p.rt)?p.rt:null}
  else if(p.Pink&&Array.isArray(p.Pink.Response)&&p.Pink.Response.length===19981&&Array.isArray(p.Pink.Samples)){
   m={db:[],ok:[]};
   for(const f of FINE){const a=[],lo=Math.max(20,Math.ceil(f/1.0293)),hi=Math.min(20000,Math.floor(f*1.0293));for(let k=lo;k<=hi;k++)if(p.Pink.Samples[k-20]>=2)a.push(p.Pink.Response[k-20]);const ok=a.length>=Math.max(1,(hi-lo+1)*.4);m.ok.push(ok);m.db.push(ok?median(a):0)}
   rt=Array.isArray(p.Decay)?p.Decay:null;
  }else if(Array.isArray(p.Response)&&p.Response.length===31&&Array.isArray(p.Reliable))m={db:FINE.map(f=>interp(HZ,p.Response,f)),ok:FINE.map((f,i)=>!!p.Reliable[i>>2]&&!!p.Reliable[Math.min(30,(i+3)>>2)])};
  else throw Error('Este arquivo não é um perfil do AutoEQ.');
  const c=combine([m]);if(!c)throw Error('O perfil tem poucos pontos válidos.');
  return {name,m:c,rt};
 }
 const apo=(t,d)=>'# AutoEQ Live Android\r\nPreamp: '+Math.min(0,t.pre-(d.post||0)).toFixed(2)+' dB\r\nGraphicEQ: '+FINE.map((f,i)=>f+' '+t.mean[i].toFixed(2)).join('; ')+'\r\n';
 function gain(x,h){
  const A=10**((x.g||0)/40),r=48000,w0=2*Math.PI*Math.min(x.f,23000)/r,c=Math.cos(w0),al=Math.sin(w0)/(2*x.q),q=2*Math.sqrt(A)*al;let b,a;
  if(x.t==='PK'){b=[1+al*A,-2*c,1-al*A];a=[1+al/A,-2*c,1-al/A]}
  else if(x.t==='HPQ'){b=[(1+c)/2,-1-c,(1+c)/2];a=[1+al,-2*c,1-al]}
  else if(x.t==='LPQ'){b=[(1-c)/2,1-c,(1-c)/2];a=[1+al,-2*c,1-al]}
  else if(x.t==='BP'){b=[al,0,-al];a=[1+al,-2*c,1-al]}
  else if(x.t==='NO'){b=[1,-2*c,1];a=[1+al,-2*c,1-al]}
  else{const k=x.t[0]==='L'?1:-1;b=[A*(A+1-k*(A-1)*c+q),2*k*A*(A-1-k*(A+1)*c),A*(A+1-k*(A-1)*c-q)];a=[A+1+k*(A-1)*c+q,-2*k*(A-1+k*(A+1)*c),A+1+k*(A-1)*c-q]}
  const w=2*Math.PI*h/r,m=v=>(v[0]+v[1]*Math.cos(w)+v[2]*Math.cos(2*w))**2+(v[1]*Math.sin(w)+v[2]*Math.sin(2*w))**2;
  return 10*Math.log10(Math.max(1e-12,m(b))/m(a));
 }

 // ---- AUTO ao vivo: compara a música do Android com o microfone ----
 class Live{
  constructor(){this.f=[];this.rooms=[];this.hist=[];this.scores=[];this.reset()}
  reset(){this.f=[];this.rooms=[];this.levels=[];this.loss=0;this.valid=false;this.good=HZ.map(()=>false);this.diff=HZ.map(()=>0);this.state='Aguardando música';this.r=0;this.lag=0;this.trial=null;this.hold=0}
  // near: volume baixo. O Android amplia cada bloco da leitura, então só o equilíbrio entre as faixas vale.
  push(ref,mic,near){
   near=!!near;if(near!==this.near){this.f=[];this.near=near}
   this.f.push({r:ref,m:mic});if(this.f.length>300)this.f.shift()}
  static corr(a,b){const n=a.length;let x=0,y=0;for(let i=0;i<n;i++){x+=a[i];y+=b[i]}x/=n;y/=n;let p=0,q=0,s=0;for(let i=0;i<n;i++){const u=a[i]-x,v=b[i]-y;p+=u*u;q+=v*v;s+=u*v}return p>1e-9&&q>1e-9?s/Math.sqrt(p*q):0}
  // gains: curva em uso nos 121 pontos. A referência é lida antes do EQ.
  step(gains,relaxed){
   const N=200,L=30,B=15,near=this.near;let F=this.f;this.valid=false;this.good=HZ.map(()=>false);
   if(F.length<N+L+B){this.state='Juntando '+Math.ceil((N+L+B-F.length)/25)+' s de música';return false}
   const env=k=>{const v=F.map(f=>{let s=0;for(let b=11;b<=23;b++)s+=10**(f[k][b]/10);return 10*Math.log10(s)});return v.map((x,i)=>(v[Math.max(0,i-1)]+x+v[Math.min(v.length-1,i+1)])/3)};
   const a=env('r'),b=env('m'),end=F.length-L;
   if(median(a.slice(end-N,end))<(near?-82:-58)){this.state='Toque uma música em volume normal';return false}
   // O Android atrasa a leitura para compensar a latência da caixa. Se exagerar, o microfone chega antes (atraso negativo).
   let best=-1;
   if(near){
    F=F.map((f,i)=>({r:f.r.map(v=>v-a[i]),m:f.m.map(v=>v-b[i])}));
    const K=[9,11,13,15,17,19,21,23,25],rs=K.map(k=>F.slice(end-N,end).map(f=>f.r[k])),ms=K.map(k=>F.map(f=>f.m[k]));
    for(let l=-B;l<=L;l++){const r=median(K.map((k,j)=>Live.corr(rs[j],ms[j].slice(end-N+l,end+l))));if(r>best){best=r;this.lag=l}}
   }else{const ra=a.slice(end-N,end);for(let l=-B;l<=L;l++){const r=Live.corr(ra,b.slice(end-N+l,end+l));if(r>best){best=r;this.lag=l}}}
   this.r=best;
   if(best<(relaxed?.25:.45)){this.state='O microfone não reconhece a música';return false}
   const diff=HZ.map(()=>0),good=HZ.map((h,k)=>{
    if(h<150||h>12500)return false;
    const x=[],y=[];for(let i=end-N;i<end;i++){x.push(F[i].r[k]);y.push(F[i+this.lag].m[k])}
    const cut=median(x);if(cut<(near?-42:-66))return false;          // Resolução da leitura do Android.
    let p=0,q=0;for(let i=0;i<N;i++)if(x[i]>=cut){p+=10**(x[i]/10);q+=10**(y[i]/10)}
    diff[k]=10*Math.log10(q/p);return Live.corr(x,y)>(relaxed?.25:.45);
   });
   const mid=good.map((g,k)=>g&&k>=11&&k<=23?k:-1).filter(k=>k>=0);
   if(mid.length<4||good.filter(Boolean).length<7){this.state='Poucas faixas reconhecidas';return false}
   const c=median(mid.map(k=>diff[k]));this.diff=diff.map(x=>x-c);this.good=good;this.valid=true;this.state='Acompanhando a música';
   const mg=median(mid.map(k=>gains[k*4]));
   this.rooms.push(HZ.map((h,k)=>good[k]?this.diff[k]-(gains[k*4]-mg):null));if(this.rooms.length>9)this.rooms.shift();
   return true;
  }
  score(a=2,b=29){const k=HZ.map((h,i)=>i).filter(i=>i>=a&&i<=b&&this.good[i]);if(!this.valid||k.length<(a===2&&b===29?7:2))return null;const e=Math.sqrt(k.reduce((s,i)=>s+this.diff[i]**2,0)/k.length);return {pct:100*10**(-e/20),db:e,n:k.length}}
  // Ajuste de até 2 dB sobre a calibração. A sala estimada já desconta o EQ, então o erro não se acumula.
  adapt(d,S,speed,now){
   if(!this.valid)return null;
   const old=d.live||FINE.map(()=>0),r=room(d,S),sc=this.score();
   if(sc){this.scores.push(sc.pct);if(this.scores.length>5)this.scores.shift()}
   if(S.verify!==false&&this.trial&&now-this.trial.t>12000&&this.scores.length===5){
    const s=median(this.scores),t=this.trial;this.trial=null;
    if(s<t.score-1.5){this.hold=now+20000;this.state='Ajuste sem melhora · desfeito';return t.old}
   }
   if(now<this.hold)return null;
   const need=S.relaxed?2:5,k=HZ.map((h,b)=>{
    const v=this.rooms.map(x=>x[b]).filter(x=>x!==null).sort((x,y)=>x-y);if(v.length<need||v[v.length*3>>2]-v[v.length>>2]>(S.relaxed?8:4))return null;
    return v[v.length>>1]});
   const seen=k.map((x,b)=>x===null?null:x+r[b*4]-target(d.target,HZ[b],S.custom)),mid=seen.filter((x,b)=>x!==null&&b>=11&&b<=23);
   if(mid.length<4)return null;
   const c=median(mid),want=HZ.map((h,b)=>{
    if(seen[b]===null)return old[b*4];
    const e=seen[b]-c,cap=2*weight(d.limit,h);let w=-Math.sign(e)*Math.max(0,Math.abs(e)-1.25)*.7*(d.strength??80)/100;
    if(d.target==='studio'||d.desk&&h<=200)w=Math.min(0,w);return lim(w,-cap,cap)});
   const next=FINE.map((h,i)=>r2(old[i]+lim(interp(HZ,want,h)-old[i],-speed,speed)));
   if(next.every((x,i)=>Math.abs(x-old[i])<.02))return null;
   if(!this.trial&&this.scores.length===5)this.trial={t:now,score:median(this.scores),old};
   return next;
  }
  // Avisos de saturação e de compressão nos trechos fortes.
  watch(l){
   if(l[1]>=-.15)return 'Pico no limite digital. Abaixe cerca de 3 dB no player.';
   if(l[3]>=-.3)return 'O microfone está no limite. Afaste o celular ou abaixe o volume.';
   if(this.valid){
    const loss=this.levels.filter(o=>l[0]-o[0]>=6).map(o=>(l[0]-o[0])-(l[2]-o[1]));this.levels.push([l[0],l[2]]);if(this.levels.length>40)this.levels.shift();
    if(loss.length>=3&&median(loss)>=3)this.loss++;else this.loss=0;
    if(this.loss>=2)return 'A caixa parece comprimir os trechos fortes. Abaixe o volume e compare.';
   }
   return '';
  }
 }
 return {HZ,FINE,TEN,EARS,BONE,TARGETS,TYPES,combine,minus,correct,edge,room,total,outputs,felt,loudness,fromEdge,Hear,estimate,KNOBS,post,QUICK,FULL,playable,missed,listed,error,verify,parse,table,profile,at,interp,target,weight,person,hearing,cell,examCsv,parseExam,newFx,checkFx,effect,pull,calm,COUNTS,nodes,rebands,apo,median,lim,Live,listenOld,oldCurve};
})();
if(typeof module!=='undefined')module.exports=Curve;
