'use strict';
const $=i=>document.getElementById(i),show=(i,v)=>{$(i).hidden=!v;$(i).style.display=v?(i==='b'?'grid':i==='pair'||i==='lvls'?'grid':''):'none'};
let ac,an,peer,id,c=null,det=null,bad=0,calm=0,state='',last=0,warned=0,log=[],r1=null;
const rnd=()=>[...crypto.getRandomValues(new Uint8Array(15))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join(''),f=new Float32Array(4096);
const link=()=>new URL('../karaoke/fora.html',location.href).href+'#'+id;
$('go').onclick=async()=>{$('go').disabled=true;
 try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});ac=new AudioContext();an=ac.createAnalyser();an.fftSize=8192;an.smoothingTimeConstant=0;ac.createMediaStreamSource(s).connect(an)}catch(e){$('go').disabled=false;$('go').textContent='Permita o microfone e toque de novo';return}
 show('a',false);show('b',true);wake();room();setInterval(()=>{r1=levels()},80)};
async function wake(){try{await navigator.wakeLock.request('screen')}catch(e){}}document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ac){ac.resume();wake()}});
function levels(){an.getFloatFrequencyData(f);const w=ac.sampleRate/8192;return Leak.HZ.map(h=>{let s=0;const a=Math.max(1,Math.round(h/1.122/w)),e=Math.max(a,Math.round(h*1.122/w));for(let k=a;k<=e&&k<4096;k++)s+=10**(f[k]/10);return 10*Math.log10(s+1e-12)})}
function room(){id=id||'autoeq-'+rnd();peer=new Peer(id,window.PEER||{debug:0});
 peer.on('open',()=>{const q=qrcode(0,'M');q.addData(link());q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});$('net').textContent='Leia com o celular que vai ficar do lado de fora.'});
 peer.on('connection',k=>{if(k.label!=='fora')return k.close();k.on('open',()=>{if(c)c.close();c=k;det=new Leak.Detector();bad=calm=0;show('pair',false);show('big',true);show('lvls',true);say('','Ouvindo os dois lados','Leva uns 12 segundos.')});k.on('data',got);k.on('close',()=>{if(c===k){c=null;say('','O celular de fora saiu','Leia o código de novo com ele.');show('pair',true)}})});
 peer.on('disconnected',()=>setTimeout(()=>{if(!peer.destroyed)peer.reconnect()},3000));peer.on('error',e=>{if(e.type==='unavailable-id'){id=null;peer.destroy();room()}else if(!c)$('net').textContent='Sem internet para conectar. Vou tentar de novo.'})}
const bar=(i,r)=>{$(i).style.width=Math.max(2,Math.min(100,110+Math.max(...r.slice(4,19))*1.2))+'%'};
function say(k,t,d){if(state!==k+t){state=k+t;$('big').className=k;$('t').textContent=t}$('d').textContent=d}
function beep(){if(navigator.vibrate)navigator.vibrate([250,120,250]);if(!$('snd').checked)return;for(const t of[0,.35]){const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.frequency.value=1320;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.25,n+.02);g.gain.linearRampToValueAtTime(0,n+.25);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+.3)}}
function got(d){if(!d||!Array.isArray(d.r)||d.r.length!==31||!r1)return;const r=d.r.map(x=>Math.max(-120,Math.min(20,+x||-120)));bar('l1',r1);bar('l2',r);det.push(r1,r,true);const n=performance.now();if(n-last<2000)return;last=n;
 const o=det.step(),L=[.12,.3,.55][+$('lim').value];if(!o.ready)return;if(o.leak>L){bad++;calm=0}else{calm++;if(calm>2)bad=0}
 if(bad>=2){say('bad','Abaixe o som','A música está passando para o lado de fora'+(o.leak>L+.35?', e bem forte.':'.'));if(n-warned>20000){warned=n;beep();log.unshift(new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));$('hist').textContent='Avisos: '+log.slice(0,8).join(', ')+'.'}}
 else if(calm>=2)say('ok','Tudo certo','O som do quarto não está chegando lá fora.');if(c)c.send({leak:bad>=2?1:o.leak})}
