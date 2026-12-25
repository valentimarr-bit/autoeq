'use strict';
const $=i=>document.getElementById(i),host=location.hash.slice(1);let tt=0;const toast=m=>{$('toast').textContent=m;$('toast').className='on';clearTimeout(tt);tt=setTimeout(()=>$('toast').className='',4500)};
try{$('name').value=localStorage.getItem('kar_nome')||''}catch(e){}
if(!/^autoeq-[a-z2-9]{15}$/.test(host)){$('join').disabled=true;$('st').textContent='Este link não tem uma sala. Leia o QR code na tela do karaokê.';$('st').className='warn'}
let ac,stream,peer,ctl,som,mute=false,seq=0,mus=null,off=0,best=1e9,yt=null,lv=0,out=false,keep=null;
$('join').onclick=async()=>{
 const n=$('name').value.trim();try{localStorage.setItem('kar_nome',n)}catch(e){}$('join').disabled=true;$('st').className='soft';$('st').textContent='Abrindo o microfone.';
 try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1,latency:0}})}catch(e){$('join').disabled=false;$('st').className='warn';$('st').textContent=e.name==='NotAllowedError'?'Permita o microfone neste site e toque de novo.':'O microfone está em uso por outro app.';return}
 ac=new AudioContext({latencyHint:0});await ac.audioWorklet.addModule('envio.js');const s=ac.createMediaStreamSource(stream),w=new AudioWorkletNode(ac,'envio',{numberOfOutputs:1});s.connect(w);const z=ac.createGain();z.gain.value=0;w.connect(z).connect(ac.destination);
 w.port.onmessage=({data:a})=>{let m=0;for(let i=0;i<a.length;i+=4)m=Math.max(m,Math.abs(a[i]));lv=Math.max(m/32768,lv*.85);const d=som&&som.dataChannel;if(mute)a.fill(0);const b=new ArrayBuffer(8+a.byteLength),v=new DataView(b);v.setUint32(0,seq++,true);v.setUint32(4,ac.sampleRate,true);new Int16Array(b,8).set(a);if(d&&d.readyState==='open'&&d.bufferedAmount<24000)try{d.send(b)}catch(e){}};
 $('enter').hidden=true;$('enter').style.display='none';$('live').hidden=false;$('live').append($('tpl').content);ui();wake();link(n);
};
function link(n){
 $('st').textContent='Entrando na sala.';peer=new Peer(window.PEER||{debug:0});
 peer.on('open',()=>{ctl=peer.connect(host,{label:'ctl',reliable:true,serialization:'json'});ctl.on('open',()=>{ctl.send({k:'nome',v:n});som=peer.connect(host,{label:'som',reliable:false,serialization:'raw'});som.on('open',()=>{$('st').textContent='Conectado. Pode cantar.';best=1e9});ping()});ctl.on('data',got);ctl.on('close',()=>again(n));ctl.on('error',()=>again(n))});
 peer.on('error',e=>{if(e.type==='peer-unavailable'){$('st').className='warn';$('st').textContent='A sala não está aberta. Confira a tela do karaokê e leia o código de novo.'}again(n)});
}
let re=0;function again(n){if(out||re)return;$('st').textContent='A conexão caiu. Tentando de novo.';re=setTimeout(()=>{re=0;try{peer.destroy()}catch(e){}link(n)},2500)}
function ping(){if(ctl&&ctl.open)ctl.send({k:'ping',a:performance.now(),r:best<900?Math.round(best):0,m:Math.round(1000*(ac.baseLatency||0)+1000*((stream.getAudioTracks()[0].getSettings()||{}).latency||0)),bt:/bluetooth|airpods|buds|headset|hands-free/i.test(stream.getAudioTracks()[0].label)})}setInterval(ping,2000);
function got(d){
 if(d.k==='pong'){const r=performance.now()-d.a;if(r<best+3){best=Math.min(best,r);off=d.b-(d.a+r/2)}best+=.2}
 else if(d.k==='mus'){const c=!mus||mus.yt!==d.yt;mus=d;$('song').textContent=d.n||'Esperando a música.';$('see').hidden=!d.yt||!!yt;if(c&&yt){yt.destroy();yt=null;$('v').hidden=true;if(d.yt)video()}follow()}
 else if(d.k==='nota')$('sc').textContent=d.v===null?'':d.v;else if(d.k==='mudo'){$('st').textContent=d.v?'A mesa silenciou seu microfone.':'Conectado. Pode cantar.'}
 else if(d.k==='fim'){const v=(d.v||[]).map(x=>x[0]+' '+x[1]).join(', ');if(v)toast('Resultado: '+v+'.')}else if(d.k==='ok')toast('Pedido enviado para a fila.');else if(d.k==='nao')toast('Cole um link de vídeo do YouTube.');
 else if(d.k==='fora'||d.k==='cheia'){out=true;stream.getTracks().forEach(t=>t.stop());$('st').className='warn';$('st').textContent=d.k==='cheia'?'A sala está trancada.':'Você saiu da sala. Leia o código para voltar.'}
}
const now=()=>!mus?0:mus.on?mus.p+(performance.now()+off-mus.b)/1000:mus.p;
function ui(){$('big').onclick=()=>{mute=!mute;$('big').className=mute?'':'on';$('big').textContent=mute?'Mudo':'Cantando';$('big').setAttribute('aria-pressed',!mute);if(ac.state!=='running')ac.resume()};$('ask').onsubmit=e=>{e.preventDefault();if(ctl&&ctl.open)ctl.send({k:'pedir',v:$('u').value});$('u').value=''};$('see').onclick=video;let last=null;
 const draw=()=>{const b=$('big');lv*=.96;b.style.setProperty('--l',Math.min(1,lv*2.2).toFixed(2));if(mus){const i=Song.line(mus.l||[],now()),k=i+'|'+(mus.l||[]).length+mus.n;if(k!==last){last=k;const L=mus.l||[];$('lyr').textContent='';if(L.length)for(let j=i-1;j<=i+2;j++){const p=document.createElement('p');p.textContent=L[j]?L[j].s||'♪':' ';if(j===i)p.className='on';$('lyr').append(p)}}}requestAnimationFrame(draw)};draw()}
// O mesmo vídeo, sem som e no mesmo ponto, para ler a letra no celular.
function video(){$('see').hidden=true;const f=()=>{$('v').hidden=false;$('v').innerHTML='<div id="p"></div>';yt=new YT.Player('p',{videoId:mus.yt,width:'100%',height:'100%',playerVars:{playsinline:1,mute:1,rel:0,origin:location.origin},events:{onReady:()=>{yt.mute();yt.playVideo();follow()}}})};if(window.YT&&YT.Player)return f();window.onYouTubeIframeAPIReady=f;const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';document.head.append(s)}
function follow(){if(!yt||!yt.getPlayerState)return;yt.mute();const s=yt.getPlayerState();if(mus.on&&s!==1&&s!==3)yt.playVideo();if(!mus.on&&s===1)yt.pauseVideo();if(Math.abs(yt.getCurrentTime()-now())>.6)yt.seekTo(now()+.25,true)}
async function wake(){try{keep=await navigator.wakeLock.request('screen')}catch(e){}}document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ac){wake();ac.resume()}});
