'use strict';
const $=i=>document.getElementById(i);let tt=0;const toast=m=>{$('toast').textContent=m;$('toast').className='on';clearTimeout(tt);tt=setTimeout(()=>$('toast').className='',5000)};
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem('kar_'+k);localStorage.setItem('kar_'+k,v)}catch(e){return null}};
// ---- Som ----
let house,chAn,clean=null,acd=new Gab.Acordes(),refAn,ac,voices,music,full,ref,wet,lim,ready=null;
function audio(){
 if(!ac){ac=new AudioContext({latencyHint:0});voices=ac.createGain();music=ac.createGain();full=ac.createGain();ref=ac.createGain();lim=ac.createWaveShaper();lim.curve=Float32Array.from({length:4097},(_,i)=>{const x=(i/2048-1)*3,a=Math.abs(x);return Math.sign(x)*(a<.7?a:.7+.28*Math.tanh((a-.7)/.28))});const pre=ac.createGain();pre.gain.value=1/3;
  // Os compressores do navegador seguram o som 6 ms cada. Aqui o limite é imediato, e a voz já chega comprimida.
  const comp=ac.createGain();const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=110;voices.connect(hp).connect(comp);comp.connect(full);
  const n=ac.sampleRate*1.4|0,b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.exp(-5*i/n)*(i<900?i/900:1)}const rv=ac.createConvolver();rv.buffer=b;wet=ac.createGain();comp.connect(rv).connect(wet).connect(full);wet.gain.value=.18;
  house=ac.createGain();music.connect(house).connect(full);chAn=ac.createAnalyser();chAn.fftSize=8192;chAn.smoothingTimeConstant=0;house.connect(chAn);refAn=ac.createAnalyser();refAn.fftSize=4096;refAn.smoothingTimeConstant=0;full.connect(pre).connect(lim).connect(ac.destination);lim.connect(ref);ref.connect(refAn);ready=ac.audioWorklet.addModule('aec.js')}
 if(ac.state!=='running')ac.resume();return ready;
}
document.addEventListener('pointerdown',()=>audio(),{capture:true});
// ---- Sala ----
const rnd=()=>[...crypto.getRandomValues(new Uint8Array(15))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join('');
let id=null,peer,locked=false;const mics=new Map();
const link=()=>new URL('mic.html',location.href).href.split('#')[0]+'#'+id;
function room(){
 id=id||'autoeq-'+rnd();peer=new Peer(id,window.PEER||{debug:0});
 peer.on('open',()=>{const q=qrcode(0,'M');q.addData(link());q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});$('net').textContent='Sala aberta. Quem ler o código entra como microfone.'});
 peer.on('connection',c=>{if(c.label==='fora')guard(c);else if(c.label==='ctl')joined(c);else if(c.label==='som')c.on('open',()=>{const m=mics.get(c.peer);if(m)wire(m,c)})});
 peer.on('disconnected',()=>{$('net').textContent='Reconectando a sala. Quem já entrou continua.';setTimeout(()=>{if(!peer.destroyed)peer.reconnect()},3000)});
 peer.on('error',e=>{if(e.type==='unavailable-id'){id=null;peer.destroy();room()}else if(['network','server-error','socket-error','socket-closed'].includes(e.type))$('net').textContent='Sem internet para abrir a sala. Vou tentar de novo.'});
}
$('copy').onclick=()=>navigator.clipboard.writeText(link()).then(()=>toast('Link copiado.'),()=>toast(link()));$('lock').onclick=()=>{locked=!locked;$('lock').textContent=locked?'Destrancar sala':'Trancar sala';$('lock').setAttribute('aria-pressed',locked)};
function joined(c){
 c.on('open',()=>{if(locked){c.send({k:'cheia'});setTimeout(()=>c.close(),500);return}
  const m={id:c.peer,c,name:'Microfone '+(mics.size+1),vol:1,mute:false,score:null};mics.set(c.peer,m);card(m);sync(m);count()});
 c.on('data',d=>{const m=mics.get(c.peer);if(!m||!d||typeof d!=='object')return;
  if(d.k==='nome'){m.name=String(d.v).slice(0,24)||m.name;m.el.querySelector('b').textContent=m.name}
  else if(d.k==='ping'){m.c.send({k:'pong',a:d.a,b:performance.now()});m.net=+d.r||0;m.cap=Math.min(300,+d.m||0);m.bt=!!d.bt}
  else if(d.k==='pedir'){const y=Song.ytId(d.v);if(y){add({yt:y,by:m.name});m.c.send({k:'ok'})}else m.c.send({k:'nao'})}});
 const gone=()=>{const m=mics.get(c.peer);if(!m||m.c!==c)return;if(m.node){m.node.port.postMessage({stop:1});m.node.disconnect();m.gain.disconnect()}m.el.remove();mics.delete(c.peer);count()};c.on('close',gone);c.on('error',gone);c.on('iceStateChanged',s=>{if(s==='failed'||s==='closed')gone()});
}
async function wire(m,s){
 await audio();if(m.node){m.node.port.postMessage({stop:1});m.node.disconnect();m.gain.disconnect()}m.node=new AudioWorkletNode(ac,'mic',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]});m.gain=ac.createGain();ref.connect(m.node);m.node.connect(m.gain).connect(voices);mix(m);
 m.node.port.postMessage({cancel:$('cancel').checked});
 m.node.port.onmessage=({data:d})=>{m.st=d;if(!playing()||!m.score)return;const v=d.rms>.004,t=pos()-.12-d.buf,f=v?d.f:0,c=v?d.c:0;m.score.add(t,performance.now()/1000-.12-d.buf,f,c);if(cur.guia)cur.guia.hear(m.id,t,f,c)};
 s.on('data',d=>{const b=d instanceof ArrayBuffer?d:d.buffer?d.buffer.slice(d.byteOffset,d.byteOffset+d.byteLength):null;if(!b||b.byteLength<10||b.byteLength>8000||!m.node)return;const v=new DataView(b),a=b.slice(8);const r=v.getUint32(4,true);if(r<8000||r>192000)return;m.node.port.postMessage({s:v.getUint32(0,true),r,a},[a])});
 const k=mics.size>8?4:mics.size>4?2:1;for(const x of mics.values())if(x.node)x.node.port.postMessage({skip:k});
}
// Atraso estimado da voz: do celular até a caixa, em milissegundos.
const delay=m=>{const out=ac?Math.round(1000*((ac.baseLatency||0)+(ac.outputLatency||0))):0,app=Math.round(1000*((m.st&&m.st.buf)||0)+16),net=Math.round((m.net||0)/2);return {cel:m.cap||0,net,app,out,all:(m.cap||0)+net+app+out}};
setInterval(()=>{for(const m of mics.values()){const e=m.el.querySelector('.dl');if(!m.st){e.textContent='';continue}const d=delay(m);e.textContent='Atraso: '+d.all+' ms'+(m.bt?'. O celular está usando microfone Bluetooth, que atrasa muito. Use o dele mesmo.':d.net>25?'. A rede está lenta. Use Wi-Fi de 5 GHz, perto do roteador.':'');e.title='Celular '+d.cel+', rede '+d.net+', app '+d.app+', saída '+d.out}
 const o=ac?1000*(ac.outputLatency||0):0;$('lag').textContent=mics.size?o>90?'A sua caixa atrasa '+Math.round(o)+' ms, como costuma acontecer no Bluetooth. Ligue a caixa por cabo P2 ou use o alto-falante do aparelho.':'Se a voz sair atrasada, ligue a caixa por cabo. No Bluetooth, a própria caixa atrasa de 100 a 300 ms, e nenhum app consegue tirar.':''},1500);
const mix=m=>{if(m.gain)m.gain.gain.setTargetAtTime(m.mute?0:m.vol,ac.currentTime,.02)};
function card(m){const e=document.createElement('div');e.className='mic';e.innerHTML='<div class="row"><b class="g"></b><span class="sc"></span></div><div class="lv"><i></i></div><span class="soft dl" style="font-size:14px"></span><div class="row"><input type="range" class="g" min="0" max="200" value="100" aria-label="Volume"><button data-a="m">Silenciar</button><button data-a="x">Tirar</button></div>';e.querySelector('b').textContent=m.name;m.el=e;
 e.querySelector('input').oninput=x=>{m.vol=x.target.value/100;mix(m)};e.querySelector('[data-a=m]').onclick=x=>{m.mute=!m.mute;x.target.textContent=m.mute?'Ativar':'Silenciar';mix(m);m.c.send({k:'mudo',v:m.mute})};e.querySelector('[data-a=x]').onclick=()=>{m.c.send({k:'fora'});setTimeout(()=>m.c.close(),300)};$('mics').append(e)}
function count(){$('count').textContent=mics.size?'('+mics.size+')':'';$('nomic').hidden=mics.size>0}
const tell=o=>{for(const m of mics.values())try{m.c.send(o)}catch(e){}};
// ---- Músicas ----
const list=[];let cur=null,yt=null,el=null,src=null,lyr=[],melody=null,tapI=-1,ytApi=null,tab=null;
const playing=()=>cur&&(cur.yt?yt&&yt.getPlayerState&&yt.getPlayerState()===1:el&&!el.paused),pos=()=>!cur?0:cur.yt?(yt&&yt.getCurrentTime?yt.getCurrentTime():0):el?el.currentTime:0,len=()=>!cur?0:cur.yt?(yt&&yt.getDuration?yt.getDuration():0):el&&el.duration||0;
function add(s){list.push(s);queue();if(!cur)go(s);else toast('Entrou na fila'+(s.by?', pedido de '+s.by:'')+'.')}
function queue(){$('queue').textContent='';for(const s of list){const b=document.createElement('button');b.textContent=(s===cur?'Tocando: ':'')+(s.name||'Vídeo do YouTube '+s.yt)+(s.by?' · '+s.by:'');b.onclick=()=>go(s);$('queue').append(b)}}
function api(){return ytApi=ytApi||new Promise((ok,no)=>{window.onYouTubeIframeAPIReady=ok;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{ytApi=null;no()};document.head.append(s)})}
async function go(s){
 audio();if(el)el.pause();if(yt){yt.destroy();yt=null}$('yt').innerHTML='<div id="ytp"></div>';cur=s;lyr=[];melody=null;acd=new Gab.Acordes();if(s.guia){s.guia.s.clear();s.guia.fix=null}$('gsec').hidden=false;for(const m of mics.values())m.score=null;$('empty').hidden=true;$('ctl').hidden=false;$('yt').hidden=!s.yt;$('lyr').hidden=!!s.yt;$('fileopts').hidden=!!s.yt;$('fileopts').style.display=s.yt?'none':'grid';$('share').hidden=!(s.yt&&!tab&&navigator.mediaDevices.getDisplayMedia&&!/Android|iPhone|iPad/i.test(navigator.userAgent));queue();
 if(s.yt){try{await api()}catch(e){return toast('Não consegui abrir o YouTube. Confira a internet.')}if(cur!==s)return;
  yt=new YT.Player('ytp',{videoId:s.yt,width:'100%',height:'100%',playerVars:{playsinline:1,rel:0,origin:location.origin},events:{onReady:()=>{try{s.name=yt.getVideoData().title||s.name}catch(e){}queue();$('now').textContent=s.name||'';yt.playVideo();sync()},onStateChange:e=>{if(e.data===0)ended();if(!s.name)try{s.name=yt.getVideoData().title;queue()}catch(x){}sync()},onError:e=>toast(e.data===101||e.data===150?'O dono deste vídeo não deixa tocar fora do YouTube. Escolha outro.':'Este vídeo não abriu.')}});
 }else{if(!el){el=new Audio();src=ac.createMediaElementSource(el);vocals();el.onplay=el.onpause=el.onseeked=()=>sync();el.onended=ended}el.src=s.url;el.play().catch(()=>0);const k=store('l_'+s.name);if(k)lyr=Song.lrc(k);show();tune(s)}
 for(const m of mics.values())m.score=nota();$('now').textContent=s.name||'';sync();
}
function ended(){const r=[...mics.values()].filter(m=>m.score&&m.score.pct!==null).sort((a,b)=>b.score.pct-a.score.pct);if(r.length)toast('Resultado: '+r.map(m=>m.name+' '+m.score.pct).join(', ')+'.');tell({k:'fim',v:r.map(m=>[m.name,m.score.pct])});const i=list.indexOf(cur);sync();if(list[i+1])setTimeout(()=>go(list[i+1]),6000)}
// Voz original: ela costuma estar no centro. Tira o centro acima dos graves.
let side=null,mid=null;
function vocals(){const sp=ac.createChannelSplitter(2),mg=ac.createChannelMerger(2),dry=ac.createGain();src.connect(sp);src.connect(dry).connect(music);mid=dry;const s=ac.createGain(),l=ac.createGain(),r=ac.createGain();r.gain.value=-1;sp.connect(l,0);sp.connect(r,1);l.connect(s);r.connect(s);const inv=ac.createGain();inv.gain.value=-1;s.connect(mg,0,0);s.connect(inv);inv.connect(mg,0,1);
 const lo=ac.createBiquadFilter();lo.type='lowpass';lo.frequency.value=140;const m2=ac.createGain();m2.gain.value=.5;sp.connect(m2,0);sp.connect(m2,1);m2.connect(lo);side=ac.createGain();mg.connect(side);lo.connect(side);side.connect(music);vox()}
function vox(){const v=$('vox').value/100;$('voxv').textContent=v===1?'inteira':v===0?'removida, quando está no centro':Math.round(v*100)+'%';if(mid){mid.gain.setTargetAtTime(v,ac.currentTime,.03);side.gain.setTargetAtTime((1-v)*.8,ac.currentTime,.03)}}$('vox').oninput=vox;
// ---- Nota ----
const nota=()=>{const n=new Gab.Nota(Song.Score,acd);if(melody)n.use(melody);return n};
// Quem entra no meio da música também ganha nota.
setInterval(()=>{if(cur&&playing())for(const m of mics.values())if(m.node&&!m.score)m.score=nota()},1000);
const chb=new Float32Array(4096);setInterval(()=>{if(!ac||!cur||!playing()||cur.yt&&!clean)return;chAn.getFloatFrequencyData(chb);acd.push(performance.now()/1000,chb,ac.sampleRate)},100);
setInterval(()=>{const g=cur&&cur.guia;if(g&&playing()){const a=g.fix&&[g.fix.d,Math.round(g.fix.tom*2)]+'',f=g.search();if(f&&[f.d,Math.round(f.tom*2)]+''!==a){melody=g.ref();for(const m of mics.values())if(m.score)m.score.use(melody)}}gtext()},4000);
function gtext(){if(!cur)return;const g=cur.guia,p=$('gstate'),tom=g&&g.fix?Math.round(g.fix.tom):0;
 p.textContent=cur.gbusy?'Aprendendo a melodia da música original.':g?g.fix?'Pela música original: a nota certa na hora certa.'+(tom?' Esta versão está '+Math.abs(tom)+(Math.abs(tom)===1?' semitom':' semitons')+(tom>0?' acima.':' abaixo.'):''):'Música original pronta. Cantem uns 15 segundos e eu encaixo com o vídeo. O que já foi cantado também conta.':melody?'Pela voz original desta gravação: a nota certa na hora certa.':!cur.yt||clean?'Pelos acordes: mede se a voz combina com o que está tocando.':'Só pela firmeza da voz, porque não ouço o vídeo. Para melhorar, '+($('share').hidden?'':'toque em Deixar ouvir o som do YouTube ou ')+'abra a música original.'}
$('gab').onclick=()=>pick('audio/*,.mp3,.m4a,.wav,.flac',async([f])=>{const s=cur;if(!s)return;await audio();s.gbusy=true;gtext();try{const {o,rate}=await melodyOf(f);if(o.filter(Boolean).length/o.length<.12){toast('Não achei uma voz clara nesse arquivo. Abra a gravação com o cantor.')}else{s.guia=new Gab.Guia(o,480/rate,512/rate);for(const m of mics.values())if(m.score)for(const x of m.score.h)s.guia.hear(m.id,...x);if(cur===s){melody=null;for(const m of mics.values())if(m.score)m.score.guide=null}}}catch(e){toast('Não consegui ler esse arquivo.')}s.gbusy=false;gtext()});
// Melodia da voz original, para comparar com quem canta.
async function melodyOf(file){
 const b=await ac.decodeAudioData(await file.arrayBuffer()),st=Math.round(b.sampleRate/12000),rate=b.sampleRate/st,n=Math.floor(b.length/st),low=async c=>{const L=b.getChannelData(c),x=new Float32Array(n);let a=0,d=0;for(let i=0,k=0;i<n;i++){for(let j=0;j<st;j++,k++){a+=.35*(L[k]-a);d+=.35*(a-d)}x[i]=d;if(i%500000===0)await new Promise(z=>setTimeout(z))}return x};
 const L=await low(0),R=b.numberOfChannels>1?await low(1):L.slice(),src=await Promise.all(['aec.js','melodia.js'].map(async u=>(await fetch(u)).text())),w=new Worker(URL.createObjectURL(new Blob([src.join(';')+';onmessage=({data:d})=>postMessage(melodia(d.L,d.R,d.rate))'],{type:'text/javascript'})));
 return new Promise((ok,no)=>{w.onmessage=({data:o})=>{w.terminate();ok({o,rate})};w.onerror=e=>{w.terminate();no(e)};w.postMessage({L,R,rate},[L.buffer,R.buffer])});
}
async function tune(s){
 try{const {o,rate}=await melodyOf(s.file);if(cur!==s||s.guia)return;if(o.filter(Boolean).length/o.length>.12){melody=t=>o[Math.round((t*rate-512)/480)]||0;for(const m of mics.values())if(m.score)m.score.use(melody)}}catch(e){}gtext();
}
// ---- Letra ----
let shown=-2;
function show(){const i=Song.line(lyr,pos());if(i===shown&&lyr.length)return;shown=i;$('lyr').innerHTML='';if(!lyr.length){$('lyr').innerHTML='<p style="opacity:.6;font-size:.6em">Sem letra. Abra um arquivo .lrc, cole a letra ou crie pela música.</p>'}else for(let k=i-1;k<=i+2;k++){const p=document.createElement('p');p.textContent=lyr[k]?lyr[k].s||'♪':' ';if(k===i)p.className='on';$('lyr').append(p)}$('lsave').hidden=!lyr.length}
function setLyr(l){lyr=l;shown=-2;show();if(cur&&cur.name)store('l_'+cur.name,Song.toLrc(l));sync()}
const pick=(ac2,f,many)=>{const i=document.createElement('input');i.type='file';i.accept=ac2;i.multiple=!!many;i.onchange=()=>{if(i.files.length)f([...i.files])};i.click()};
const text=t=>{const l=Song.lrc(t);if(l.length)return setLyr(l);const a=t.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(!a.length)return toast('A letra está vazia.');lyr=a.map(s=>({t:1e9,s}));tapI=0;el.currentTime=0;el.play();$('tap').hidden=false;$('tap').style.display='flex';$('tapt').textContent=a[0]};
$('lopen').onclick=()=>pick('.lrc,.txt',async([f])=>text(await f.text()));$('lpaste').onclick=()=>$('dlg').showModal();$('lok').onclick=()=>{$('dlg').close();text($('ltext').value)};$('lno').onclick=()=>$('dlg').close();
$('tap').hidden=true;$('tap').style.display='none';
$('tapb').onclick=()=>{lyr[tapI++].t=Math.max(0,pos()-.15);if(tapI>=lyr.length){tapI=-1;$('tap').style.display='none';setLyr(lyr.slice());toast('Letra marcada e guardada neste aparelho.')}else $('tapt').textContent=lyr[tapI].s};
$('lsave').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Song.toLrc(lyr)],{type:'text/plain'}));a.download=(cur.name||'letra').replace(/[^\p{L}\d ._-]/gu,'')+'.lrc';a.click()};
$('lauto').onclick=async()=>{const s=cur,b=$('lauto');b.disabled=true;const st=t=>{if(cur===s)$('lstate').textContent=t};
 try{st('Preparando. Na primeira vez, baixo cerca de 80 MB.');const w=new Worker('letra.js',{type:'module'}),d=await ac.decodeAudioData(await s.file.arrayBuffer()),o=new OfflineAudioContext(1,Math.ceil(d.duration*16000),16000),n=o.createBufferSource();n.buffer=d;n.connect(o.destination);n.start();const x=(await o.startRendering()).getChannelData(0);
  w.onmessage=({data:m})=>{if(m.p)st(m.p);if(m.erro){st('Não consegui criar a letra: '+m.erro);b.disabled=false;w.terminate()}if(m.l){w.terminate();b.disabled=false;if(!m.l.length)return st('Não entendi a voz nesta música. Abra ou cole a letra.');if(cur===s){setLyr(m.l);st('Letra criada pela música. Pode ter erros: confira antes de cantar.')}}};w.onerror=()=>{st('Não consegui baixar o reconhecimento de voz.');b.disabled=false};w.postMessage(x,[x.buffer])}catch(e){st('Não consegui ler esta música.');b.disabled=false}};
// ---- Controles ----
$('add').onsubmit=e=>{e.preventDefault();const y=Song.ytId($('url').value);if(!y)return toast('Cole um link de vídeo do YouTube.');$('url').value='';add({yt:y})};
$('find').onclick=()=>{const q=$('url').value.trim();window.open('https://www.youtube.com/results?search_query='+encodeURIComponent('karaokê '+(Song.ytId(q)?'':q)),'_blank','noopener')};
$('file').onclick=()=>pick('audio/*,.mp3,.m4a,.wav,.flac',v=>{audio();v.forEach(f=>add({file:f,url:URL.createObjectURL(f),name:f.name.replace(/\.[^.]+$/,'')}))},true);
$('play').onclick=()=>{audio();if(cur.yt)playing()?yt.pauseVideo():yt.playVideo();else el.paused?el.play():el.pause()};$('seek').oninput=e=>{const t=len()*e.target.value/1000;cur.yt?yt.seekTo(t,true):el.currentTime=t;sync()};
$('echo').oninput=e=>{audio();wet.gain.value=e.target.value/100};$('vall').oninput=()=>{audio();apply()};$('cancel').onchange=e=>{for(const m of mics.values())if(m.node)m.node.port.postMessage({cancel:e.target.checked})};
// O YouTube não entrega o som à página. No computador, a pessoa pode compartilhar o som desta aba, só para limpar os microfones.
let ts=null;$('share').onclick=async()=>{await audio();try{const s=await navigator.mediaDevices.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false,echoCancellation:false,noiseSuppression:false,autoGainControl:false},preferCurrentTab:true,selfBrowserSurface:'include'});if(!s.getAudioTracks().length){s.getTracks().forEach(t=>t.stop());return toast('Marque "Compartilhar áudio da guia" e tente de novo.')}s.getVideoTracks().forEach(t=>t.enabled=false);tab=s;ts=ac.createMediaStreamSource(s);lim.disconnect(ref);ts.connect(ref);$('share').hidden=true;clean=new AudioWorkletNode(ac,'limpa',{numberOfInputs:2,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit',outputChannelCount:[1]});lim.connect(clean,0,0);ts.connect(clean,0,1);clean.connect(chAn);gtext();s.getAudioTracks()[0].onended=()=>{ts.disconnect();clean.disconnect();try{lim.disconnect(clean)}catch(e){}clean=null;ts=tab=null;lim.connect(ref);gtext();$('share').hidden=false}}catch(e){toast('Sem o som da aba, a música do YouTube pode vazar nos microfones.')}};
// ---- Celular de fora: volume pela parede ----
let gd=null,det=null,ctlv=null,vdb=0,vlast=0;
const vbins=new Float32Array(2048);
function levels(){refAn.getFloatFrequencyData(vbins);const w=ac.sampleRate/4096;return Leak.HZ.map(h=>{let s=0;const a=Math.max(1,Math.round(h/1.122/w)),b=Math.max(a,Math.round(h*1.122/w));for(let k=a;k<=b;k++)s+=10**(vbins[k]/10);return 10*Math.log10(s+1e-12)})}
$('vopen').onclick=()=>{const s=$('vbox').hidden;$('vbox').hidden=!s;$('vbox').style.display=s?'':'none';$('vopen').textContent=s?'Esconder código':'Mostrar código do celular de fora';if(s&&id){const q=qrcode(0,'M');q.addData(link().replace('mic.html','fora.html'));q.make();$('vqr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true})}};
function guard(c){c.on('open',()=>{if(locked){c.close();return}if(gd)gd.close();gd=c;det=new Leak.Detector();ctlv=new Leak.Control();vlast=0;$('vlab').hidden=false;$('vbox').hidden=true;$('vbox').style.display='none';$('vopen').textContent='Trocar o celular de fora'});
 c.on('data',d=>{if(d&&d.k==='ping')return c.send({k:'pong',a:d.a,b:performance.now()});if(d&&d.n&1)return;if(gd!==c||!d||!Array.isArray(d.r)||d.r.length!==31||!ac)return;const has=cur&&(!cur.yt||tab);det.push(has?levels():null,d.r.map(x=>Math.max(-120,Math.min(20,+x||-120))),!!playing());
  const n=performance.now();if(n-vlast<2000)return;vlast=n;const o=det.step();vdb=ctlv.step(o,+$('vlim').value);apply();
  const v=vdb<-.4?' Volume '+Math.round(-vdb)+' dB mais baixo.':'';$('vst').textContent=o.how==='base'?'Pause a música por 5 segundos para eu ouvir o silêncio de fora.':!o.ready?(playing()?'Ouvindo lá fora.':'Pronto. Toque uma música.'):o.leak>[.12,.3,.55][+$('vlim').value]?'A música está passando. Abaixando.'+v:vdb<-.4?'Lá fora está quieto.'+v:'Lá fora está quieto.';c.send({leak:o.leak,db:vdb})});
 c.on('close',()=>{if(gd===c){gd=null;$('vst').textContent='O celular de fora saiu. Mantive o volume atual.'}})}
// No YouTube, o volume do próprio player. Nos arquivos e nas vozes, o ganho.
function apply(){const g=10**(vdb/20);if(house)house.gain.setTargetAtTime(g,ac.currentTime,.4);if(voices)voices.gain.setTargetAtTime($('vall').value/100*g,ac.currentTime,.4);if(cur&&cur.yt&&yt&&yt.setVolume)yt.setVolume(Math.max(2,Math.round(100*10**(vdb/30))))}
// ---- Relógio e celulares ----
function sync(m){const o={k:'mus',on:!!playing(),p:pos(),b:performance.now(),yt:cur&&cur.yt||null,n:cur&&cur.name||'',l:cur&&!cur.yt?lyr.filter(x=>x.t<1e8):[]};if(m)m.c.send(o);else tell(o)}
setInterval(()=>{if(cur){const l=len(),p=pos();if(document.activeElement!==$('seek'))$('seek').value=l?1000*p/l:0;$('time').textContent=Song.clock(p)+' / '+Song.clock(l);$('play').textContent=playing()?'Pausar':'Tocar';if(!cur.yt&&tapI<0)show()}
 let er=0,n=0;for(const m of mics.values()){const d=m.st||{};m.el.querySelector('i').style.width=Math.min(100,Math.max(0,120+20*Math.log10((d.rms||1e-6)+1e-6)*1.7))+'%';m.el.querySelector('.sc').textContent=m.score&&m.score.pct!==null?m.score.pct:'';if(d.erle>1){er+=d.erle;n++}}
 $('cstate').textContent=!$('cancel').checked?'Desligado.':cur&&cur.yt&&!tab?'No YouTube, precisa ouvir o som da aba. Sem isso, cante perto do celular e longe da caixa.':n?'A música caiu '+Math.round(er/n)+' dB nos microfones.':'Aprende sozinho nos primeiros segundos de música.'},120);
setInterval(()=>{sync();for(const m of mics.values())m.c.send({k:'nota',v:m.score?m.score.pct:null})},2000);
if(!window.RTCPeerConnection||!window.AudioWorkletNode)$('net').textContent='Este navegador não abre a sala. Use o Chrome, o Edge ou o Safari atualizado.';else room();
