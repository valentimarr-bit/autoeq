'use strict';
// Ponte do AutoEQ para o navegador: faz com Web Audio o que o serviço do Android faz no app.
// O navegador só alcança as músicas abertas aqui. Nada sai do aparelho.
window.LIC=(()=>{
 const A=window.AUTOEQ_API||'',K={kty:'EC',crv:'P-256',x:'KfY6stePcJNh2qySKccXDkTzvQmJKitdO6MO8U685Ns',y:'UPX2dS2gp6Net5LNRTIH7yCf3lT8CYjqr1L0igWLmUU'},T='autoeq-lic',now=()=>Math.floor(Date.now()/1000),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 let D={},B=null,ready=!A,busy=false,msg='';try{D=JSON.parse(localStorage.getItem(T))||{}}catch(e){}
 const keep=()=>{try{localStorage.setItem(T,JSON.stringify(D))}catch(e){}};
 if(A){if(!/^[a-f0-9]{64}$/.test(D.d||''))D={d:[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join(''),first:now()};keep()}
 const t=()=>{const n=now();if(n>(D.seen||0)+60){D.seen=n;keep()}return n<(D.seen||0)-86400?D.seen:n};
 async function read(s){try{const [a,b]=s.split('.'),k=await crypto.subtle.importKey('jwk',K,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);if(!await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k,un(b),new TextEncoder().encode(a)))return null;const o=JSON.parse(new TextDecoder().decode(un(a)));return o.d===D.d?o:null}catch(e){return null}}
 async function sync(code){if(!A||busy)return;busy=true;let m='';try{const r=await fetch(A+'/v1/'+(code?'activate':'check'),{method:'POST',body:JSON.stringify({d:D.d,since:D.first,code})}),j=await r.json(),o=r.ok&&await read(j.token);if(o){B=o;D.token=j.token;keep();if(code)m='Assinatura ligada neste aparelho.'}else if(code)m=j.error||'Não consegui conferir o código.'}catch(e){if(code)m='Sem internet. Conecte e tente de novo.'}if(code)msg=m;busy=false}
 const ok=()=>!ready||!A||t()<(B?B.e:D.first+7*86400);
 if(A){(async()=>{if(D.token)B=await read(D.token);ready=true;sync()})();document.addEventListener('visibilitychange',()=>document.hidden||sync())}
 return {ok,sync,id:()=>D.d,state:()=>A?{gate:true,ok:ok(),now:t(),kind:B?B.k:'trial',end:B?B.e:D.first+7*86400,until:B?B.u:0,ending:!!(B&&B.x),busy,msg,play:false}:{gate:false,ok:true}};
})();
window.AE=(()=>{
 const C=Curve,N=65536,KEY='autoeq',ls={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};
 let S=read(ls.get(KEY)),ac=null,src,inp,ref,out,noise,chain=null,el=null,bypass=false,on=false,vol=.5,stream=null,job=null,queue=[],watch=0,later=0,gate=[null,null],keep=null;
 function read(t){try{return JSON.parse(t)||{}}catch(e){return {}}}
 const base='web',key=()=>S.alias&&S.alias[base]?S.alias[base].key:base,name=()=>S.alias&&S.alias[base]?S.alias[base].name:'Caixa deste aparelho';
 const native=(t,o)=>setTimeout(()=>window.onNative&&onNative(t,o),0),info=()=>({base,key:key(),name:name(),kind:'wired',vol:null,on:!!S.on,running:on,status:on?{active:1,basic:false,lost:false,error:'',bypass,drop:0}:{}});
 const session=t=>{try{if(navigator.audioSession)navigator.audioSession.type=t}catch(e){}};

 // ---- FFT e leitura, iguais às do app Android ----
 function fft(re,im,sg){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;while(j&b){j^=b;b>>=1}j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  const c=new Float64Array(n/2),s=new Float64Array(n/2);for(let k=0;k<n/2;k++){c[k]=Math.cos(2*Math.PI*k/n);s[k]=sg*Math.sin(2*Math.PI*k/n)}
  for(let m=2;m<=n;m*=2)for(let st=0;st<n;st+=m)for(let k=0;k<m/2;k++){const a=st+k,b=a+m/2,w=k*(n/m),x=re[b]*c[w]-im[b]*s[w],y=re[b]*s[w]+im[b]*c[w];re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}
 function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
 function pink(rate){const re=new Float64Array(N),im=new Float64Array(N),r=rng(4159);
  for(let k=1;k<N/2;k++){const f=k*rate/N;if(f<45||f>18000)continue;const a=1/Math.sqrt(f),p=2*Math.PI*r();re[k]=re[N-k]=a*Math.cos(p);im[k]=a*Math.sin(p);im[N-k]=-im[k]}
  fft(re,im,1);let e=0,pk=0;for(const v of re){e+=v*v;pk=Math.max(pk,Math.abs(v))}const g=Math.min(10**(-18/20)/Math.sqrt(e/N),.7/pk);return Float32Array.from(re,v=>v*g)}
 function bands(x,at,rate){const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=x[at+i];fft(re,im,-1);
  const w=2**(1/24);return C.FINE.map(f=>{let s=0;const hi=Math.floor(f*w*N/rate);for(let k=Math.ceil(f/w*N/rate);k<=hi&&k<N/2;k++)s+=re[k]*re[k]+im[k]*im[k];return s})}
 function reading(amb,snd,play,rate){const rf=bands(play,0,rate),fl=C.FINE.map(()=>0);for(let i=0;i<amb.length/N;i++)bands(amb,i*N,rate).forEach((v,b)=>fl[b]=Math.max(fl[b],v));
  const n=snd.length/N,part=[];for(let i=0;i<n;i++)part.push(bands(snd,i*N,rate));let all=0,noi=0,hot=0;for(const v of snd)if(Math.abs(v)>.988)hot++;
  const db=[],ok=[];C.FINE.forEach((f,b)=>{let a=0,z=0;part.forEach((p,i)=>i<n/2?a+=p[b]:z+=p[b]);const m=(a+z)/n;a/=n/2;z/=n/2;all+=m;noi+=fl[b];
   db.push(Math.round(100*10*Math.log10(Math.max(1e-12,m-fl[b])/Math.max(1e-12,rf[b])))/100);ok.push(f>=49&&f<=16100&&m>4*fl[b]&&Math.abs(10*Math.log10((a+1e-12)/(z+1e-12)))<=5)});
  const snr=10*Math.log10((all+1e-12)/(noi+1e-12));return {db,ok,snr:Math.round(snr),clipped:hot>20,quiet:snr<6}}
 const hann=Float64Array.from({length:1024},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/1024));
 function levels(buf,rate){const re=Float64Array.from(buf,(v,i)=>v*hann[i]),im=new Float64Array(1024);fft(re,im,-1);const c=new Float64Array(513),q=2/(.375*1024*1024);for(let k=1;k<512;k++)c[k+1]=c[k]+q*(re[k]*re[k]+im[k]*im[k]);
  const at=b=>{const p=Math.max(0,Math.min(512,b+.5)),k=p|0;return k>=512?c[512]:c[k]+(p-k)*(c[k+1]-c[k])},w=2**(1/6);
  return C.HZ.map(h=>Math.round(10*10*Math.log10(Math.max(0,at(h*w*1024/rate)-at(h/w*1024/rate))+1e-12))/10)}

 // ---- Caminho do som ----
 function open(){
  if(!ac){ac=new (window.AudioContext||webkitAudioContext)({latencyHint:canTab()?'interactive':'playback'});inp=ac.createGain();ref=ac.createAnalyser();ref.fftSize=1024;out=ac.createGain();out.connect(ac.destination);inp.connect(ref);refresh(true)}
  if(ac.state!=='running')ac.resume();return ac;
 }
 // Curva em fase mínima, dividida em três faixas para o redutor de chiado agir só nos agudos.
 function impulse(g,pre,rate){const n=8192,re=new Float64Array(n),im=new Float64Array(n),F=C.FINE,lg=F.map(Math.log),mag=new Float64Array(n/2+1);let j=0;
  for(let k=0;k<=n/2;k++){const f=Math.max(20,k*rate/n),l=Math.log(f);while(j<119&&l>lg[j+1])j++;const t=Math.max(0,Math.min(1,(l-lg[j])/(lg[j+1]-lg[j])));mag[k]=(g[j]+(g[j+1]-g[j])*t+pre)*Math.LN10/20;re[k]=mag[k];if(k&&k<n/2)re[n-k]=mag[k]}
  fft(re,im,-1);for(let i=0;i<n;i++){const w=i===0||i===n/2?1:i<n/2?2:0;re[i]*=w/n;im[i]=0}fft(re,im,-1);
  const D=256,mask=(f,c)=>{const x=Math.log2(Math.max(1,f)/c)/.33;return x<=-1?0:x>=1?1:.5+.5*Math.sin(Math.PI*x/2)};
  return [0,1,2].map(b=>{const a=new Float64Array(n),z=new Float64Array(n);
   for(let k=0;k<=n/2;k++){const f=k*rate/n,u=mask(f,3500),v=mask(f,8000),m=b===0?1-u:b===1?u*(1-v):u*v,A=Math.exp(re[k])*m,p=im[k]-2*Math.PI*k*D/n;a[k]=A*Math.cos(p);z[k]=A*Math.sin(p);if(k&&k<n/2){a[n-k]=a[k];z[n-k]=-z[k]}else z[k]=0}
   fft(a,z,1);return Float32Array.from(a,(x,i)=>x/n*(i>n-1024?.5+.5*Math.cos(Math.PI*(i-n+1024)/1024):1))})}
 function curves(){
  const z=()=>C.FINE.map(()=>0);let gl=z(),gr=z(),pre=0,flat=0;gate=[null,null];if(!S.on)return {gl,gr,pre};
  const d=(S.devices||{})[key()],t=S.trial;
  if(d&&d.gl){gl=d.gl;gr=d.gr;pre=(d.pre||0)-(S.testing?0:(d.dyn||0)*.5);flat=(d.flat||0)-(S.testing?0:(d.dyn||0)*.5)}
  if(t){gl=gr=t.g||z();pre=t.pre||0}
  if(bypass){gl=gr=z();pre=flat}
  else if(!t&&!S.testing&&S.old&&S.old.on&&S.old.found)gate=S.old.found.gate;
  return {gl,gr,pre:Math.min(6,pre)};
 }
 function refresh(now){
  if(!ac)return;clearTimeout(later);if(!now){later=setTimeout(()=>refresh(true),60);return}
  const {gl,gr,pre}=curves(),id=JSON.stringify([gl,gr,pre]);if(chain&&chain.id===id)return;
  const a=impulse(gl,pre,ac.sampleRate),b=gl===gr?a:impulse(gr,pre,ac.sampleRate),fade=ac.createGain(),c={id,fade,conv:[],amp:[]},t=ac.currentTime;
  for(let k=0;k<3;k++){const buf=ac.createBuffer(2,a[k].length,ac.sampleRate);buf.copyToChannel(a[k],0);buf.copyToChannel(b[k],1);
   const v=ac.createConvolver();v.normalize=false;v.buffer=buf;const g=ac.createGain();inp.connect(v).connect(g).connect(fade);c.conv.push(v);c.amp.push(g)}
  fade.gain.setValueAtTime(chain?0:1,t);if(chain){fade.gain.setValueAtTime(0,t+.05);fade.gain.linearRampToValueAtTime(1,t+.11);const o=chain;o.fade.gain.setValueAtTime(1,t+.05);o.fade.gain.linearRampToValueAtTime(0,t+.11);
   setTimeout(()=>{o.conv.forEach(v=>{inp.disconnect(v);v.disconnect()});o.fade.disconnect()},400)}
  fade.connect(out);chain=c;
 }
 // Lê a música a cada 40 ms: alimenta a análise e o redutor de chiado.
 const buf=new Float32Array(1024);
 function tick(){
  if(!ac||!guia&&(!el||el.paused))return;ref.getFloatTimeDomainData(buf);const r=levels(buf,ac.sampleRate);
  if(watch){queue.push([r,C.HZ.map(()=>-120)]);if(queue.length>300)queue.shift()}
  if(chain)[[22,26],[26,29]].forEach(([a,b],k)=>{let g=1;if(gate[k]!==null&&gate[k]!==undefined&&!document.hidden){let s=0;for(let i=a;i<=b;i++)s+=10**(r[i]/10);g=10**(Math.max(-24,Math.min(0,2*(10*Math.log10(s+1e-12)-gate[k])))/20)}
   const p=chain.amp[k+1].gain;p.setTargetAtTime(g,ac.currentTime,g<p.value?.07:.008)})}
 setInterval(tick,40);

 // ---- Medição ----
 const stop=m=>{const e=Error(m);e.own=true;return e};
 async function measure(check){
  const J=job={},step=(stage,p)=>native('step',{stage,p}),dead=()=>{if(job!==J)throw stop('')};let mic,rec,nz,g;
  if(el&&!el.paused)el.pause();
  try{
   if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw stop('Este navegador não deixa usar o microfone. Abra no Safari.');
   open();session('play-and-record');
   if(!stream||!stream.active)try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1}})}
    catch(e){throw stop(e.name==='NotAllowedError'?'Permita o microfone para medir a caixa. No iPhone, veja em Ajustes, Safari, Microfone.':'O microfone está em uso ou não foi encontrado.')}
   dead();if(/bluetooth|hands.?free|headset|airpods/i.test(stream.getAudioTracks()[0].label))throw stop('O aparelho usou o microfone da caixa ou do fone. Escolha o microfone do próprio aparelho e repita.');
   if(!ac.recReady){await ac.audioWorklet.addModule('rec.js');ac.recReady=true}if(ac.state!=='running')await ac.resume();dead();
   const rate=ac.sampleRate,play=noise||(noise=pink(rate));mic=ac.createMediaStreamSource(stream);rec=new AudioWorkletNode(ac,'rec',{numberOfOutputs:0});
   let want=null;rec.port.onmessage=e=>{if(want)want(e.data)};mic.connect(rec);
   const take=(n,stage,a,b)=>new Promise((ok,no)=>{const x=new Float32Array(n);let at=0,last=performance.now();const w=setInterval(()=>{if(job!==J){end();no(stop(''))}else if(performance.now()-last>4000){end();no(stop('O microfone parou de responder.'))}},100),end=()=>{clearInterval(w);want=null};
    want=d=>{last=performance.now();const k=Math.min(d.length,n-at);x.set(d.subarray(0,k),at);at+=k;step(stage,Math.round(a+(b-a)*at/n));if(at>=n){end();ok(x)}}});
   await take(Math.round(rate*.7),'ambient',0,3);const amb=await take(2*N,'ambient',3,20);
   const nb=ac.createBuffer(1,N,rate);nb.copyToChannel(play,0);nz=ac.createBufferSource();nz.buffer=nb;nz.loop=true;g=ac.createGain();const lv=10**((vol-.8)*2);
   g.gain.setValueAtTime(0,ac.currentTime);g.gain.linearRampToValueAtTime(lv,ac.currentTime+.4);nz.connect(g).connect(check?inp:out);nz.start();
   await take(Math.round(rate*2.4),'play',20,35);const snd=await take(6*N,'play',35,98);
   const q=reading(amb,snd,play,rate);if(q.clipped)throw stop('O som chegou alto demais ao microfone. Abaixe um pouco o volume e repita.');if(q.quiet)throw stop('Quase não ouvi a caixa. Aumente o volume, aproxime o aparelho ou faça silêncio.');
   const off=20*Math.log10(lv);native('result',{db:q.db.map(v=>v-off),ok:q.ok,snr:q.snr,hz:[],rt:[0,0,0,0,0,0,0],key:key(),name:name(),vol:null,verify:check});
  }catch(e){native('result',{error:e.own?e.message:'Não foi possível usar o microfone ou a caixa. Feche outros apps e tente de novo.',verify:check});if(!e.own)console.error(e)}
  finally{if(nz){const t=ac.currentTime;g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.02);nz.stop(t+.2)}if(mic)mic.disconnect();if(rec)rec.port.onmessage=null;if(job===J)job=null}
 }
 // Com o microfone aberto, o iPhone toca em qualidade de chamada. Fecha assim que a medição acaba.
 function release(){if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}session('playback')}

 // ---- Músicas ----
 const list=[];let cur=-1;
 function show(){const u=document.getElementById('songs');if(!u)return;u.textContent='';list.forEach((f,i)=>{const b=document.createElement('button');b.textContent=f.name.replace(/\.[^.]+$/,'');if(i===cur)b.className='cur';b.onclick=()=>go(i);u.append(b)});
  document.getElementById('pbox').style.display=list.length?'':'none';const p=el&&!el.paused;document.getElementById('pp').textContent=p?'Pausar':'Tocar';document.getElementById('now').textContent=cur<0?'':list[cur].name.replace(/\.[^.]+$/,'')}
 function go(i){if(!list[i])return;tabOff();open();release();if(!el){el=new Audio();el.setAttribute('playsinline','');src=ac.createMediaElementSource(el);src.connect(inp);el.onended=()=>go(cur+1);el.onplay=el.onpause=()=>{show();wake()};el.ontimeupdate=()=>{const r=document.getElementById('seek');if(r&&document.activeElement!==r)r.value=el.duration?1000*el.currentTime/el.duration:0};
   el.onerror=()=>say('Não consegui abrir esta música. Músicas do Apple Music são protegidas e não abrem aqui.')}
  if(el.src)URL.revokeObjectURL(el.src);cur=i;el.src=URL.createObjectURL(list[i]);const p=el.play();if(p)p.catch(()=>show());show();try{navigator.mediaSession.metadata=new MediaMetadata({title:list[i].name.replace(/\.[^.]+$/,''),artist:'AutoEQ'})}catch(e){}}
 // Som de outra guia, no Chrome e no Edge do computador. A guia fica muda e toca aqui, já corrigida.
 let guia=null;const canTab=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getDisplayMedia&&navigator.mediaDevices.getSupportedConstraints().suppressLocalAudioPlayback&&!/Android|iPhone|iPad/i.test(navigator.userAgent));
 function tabOff(){if(!guia)return;const g=guia;guia=null;g.n.disconnect();g.s.getTracks().forEach(t=>t.stop());tabShow()}
 function tabShow(){const b=document.getElementById('tab');if(!b)return;b.style.display=canTab()?'':'none';b.textContent=guia?'Parar de corrigir a guia':'Corrigir o som de outra guia';anyShow();document.getElementById('tabt').textContent=guia?!S.on||!((S.devices||{})[key()]||{}).measured?'Recebendo a guia. Calibre a caixa e toque em Ligar para ouvir a correção.':'Corrigindo o som da outra guia. Deixe esta página aberta.':''}
 // O que cada aparelho deixa fazer com o som dos outros sites e apps.
 function anyShow(){const u=navigator.userAgent,g=i=>document.getElementById(i),ios=/iPhone|iPad/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1,and=/Android/.test(u),ok=canTab();if(!g('anyt'))return;
  g('anyl').style.display=ok&&!guia?'':'none';g('anya').style.display=ok||ios?'none':'';
  g('anyh').textContent=ios?'YouTube e Spotify no iPhone':and?'YouTube, Spotify e outros apps':'YouTube, Spotify e outros sites';
  g('anyt').textContent=ios?'O iPhone e o iPad não deixam nenhum site ou app mexer no som dos outros. Aqui, a correção vale para as músicas que você abrir abaixo.':and?'No Android, o navegador não alcança o som dos outros apps. O aplicativo AutoEQ alcança, e corrige YouTube, Spotify e o resto.':ok?'O som da guia passa por aqui e sai corrigido, com vídeo e tudo. Para corrigir o computador inteiro, use o aplicativo.':'Este navegador não deixa. Abra esta página no Chrome ou no Edge, ou use o aplicativo, que corrige o computador inteiro.'}
 async function tab(){if(guia)return tabOff();open();let s;try{s=await navigator.mediaDevices.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:true,echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:2},selfBrowserSurface:'exclude',systemAudio:'exclude',surfaceSwitching:'exclude'})}catch(e){return}
  const a=s.getAudioTracks()[0],stop=m=>{s.getTracks().forEach(t=>t.stop());say(m)};if(!a)return stop('Escolha uma guia e marque compartilhar o áudio.');if(!a.getSettings().suppressLocalAudioPlayback)return stop('Escolha uma guia do navegador, não a tela inteira. Senão o som sai em dobro.');
  s.getVideoTracks().forEach(t=>t.enabled=false);if(el)el.pause();release();const n=ac.createMediaStreamSource(s);n.connect(inp);guia={s,n};a.onended=()=>{if(guia&&guia.s===s)tabOff()};const d=(S.devices||{})[key()];if(d&&d.measured&&!S.on)document.getElementById('power').click();tabShow()}
 async function wake(){try{if(el&&!el.paused){if(!keep)keep=await navigator.wakeLock.request('screen')}else if(keep){const k=keep;keep=null;k.release()}}catch(e){}}
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){keep=null;wake();if(ac&&ac.state!=='running')ac.resume()}});
 const say=m=>typeof toast==='function'&&toast(m);
 function pick(accept,many,f){const i=document.createElement('input');i.type='file';i.accept=accept;i.multiple=many;i.style.display='none';document.body.append(i);i.onchange=()=>{const v=[...i.files];i.remove();if(v.length)f(v)};i.click()}
 function songs(){pick('audio/*,.mp3,.m4a,.aac,.wav,.flac',true,v=>{const k=list.length;list.push(...v);go(k)})}
 document.addEventListener('pointerdown',()=>{if(ac&&ac.state!=='running')ac.resume()},true);
 addEventListener('DOMContentLoaded',()=>{document.getElementById('pick').onclick=()=>{open();songs()};document.getElementById('tab').onclick=tab;tabShow();document.getElementById('pp').onclick=()=>{if(!el)return;open();if(el.paused){release();el.play()}else el.pause()};document.getElementById('seek').oninput=e=>{if(el&&el.duration)el.currentTime=el.duration*e.target.value/1000};show()});

 return {
  load:()=>ls.get(KEY)||'{}',info:()=>JSON.stringify(info()),save:j=>{const k=key();S=read(j);ls.set(KEY,j);refresh();if(k!==key())native('info',info())},
  lic:()=>JSON.stringify(LIC.state()),licCode:c=>LIC.sync(c),licPage:()=>window.open('../assinar/#'+LIC.id(),'_blank'),
  power:v=>{if(!LIC.ok()){v=false;if(el)el.pause();tabOff()}on=v;S.on=v;if(v)open();refresh();native('info',info());setTimeout(tabShow,0)},bypass:v=>{bypass=v;refresh(true);native('info',info())},
  measure,cancel:()=>{job=null;release()},monitor:v=>{watch=v?1:0;queue=[];native('monitor',{on:v})},
  frames:()=>{if(!watch)return '{"off":true}';const f=queue;queue=[];return JSON.stringify({ready:true,error:'',f})},
  getVolume:()=>vol,setVolume:v=>{vol=v},micOk:()=>true,wasLive:()=>false,hasLive:()=>false,openLive(){},
  playerOpen:()=>{open();songs()},done:release,
  open:kind=>pick('.csv,.txt,.json',false,async v=>native('file',v[0].size>4194304?{error:'O arquivo é grande demais.'}:{kind,text:await v[0].text()})),
  saveFile:(n,t)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:'text/plain'}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9000);native('saved',{ok:true})},
  put:(k,v)=>ls.set('f_'+k,v),get:k=>ls.get('f_'+k),copy:t=>navigator.clipboard&&navigator.clipboard.writeText(t).catch(()=>{}),
  diag:()=>navigator.userAgent+'\n'+(ac?ac.state+' '+ac.sampleRate:'sem audio')
 };
})();
