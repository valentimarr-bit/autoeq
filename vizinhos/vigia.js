'use strict';
const $=i=>document.getElementById(i),show=(i,v)=>{$(i).hidden=!v;$(i).style.display=v?(i==='b'?'grid':i==='pair'||i==='lvls'?'grid':''):'none'};
let ac,an,peer,id,c=null,state='',last=0,warned=0,log=[],r1=null;
const rnd=()=>[...crypto.getRandomValues(new Uint8Array(15))].map(x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join(''),f=new Float32Array(2048);
const link=()=>new URL('../karaoke/fora.html',location.href).href+'#'+id;
$('go').onclick=async()=>{$('go').disabled=true;
 try{const s=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});ac=new AudioContext();an=ac.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=0;ac.createMediaStreamSource(s).connect(an);agc(s)}catch(e){$('go').disabled=false;$('go').textContent='Permita o microfone e toque de novo';return}
 show('a',false);show('b',true);wake();room();setInterval(()=>{r1=levels();if(wall)wall.inside(performance.now(),r1)},40);setInterval(()=>{if(wall)chk()},150)};
function agc(s){const g=s.getAudioTracks()[0].getSettings();if(g.autoGainControl||g.noiseSuppression)$('hist').textContent='Este aparelho mexe sozinho no volume do microfone. As medidas podem variar alguns dB.'}
async function wake(){try{await navigator.wakeLock.request('screen')}catch(e){$('hist').textContent='Deixe a tela deste aparelho sempre ligada nos ajustes.'}}document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ac){ac.resume();wake()}});
function levels(){an.getFloatFrequencyData(f);const w=ac.sampleRate/4096;return Parede.HZ.map(h=>{let s=0;const a=Math.max(1,Math.round(h/1.122/w)),e=Math.max(a,Math.round(h*1.122/w));for(let k=a;k<=e&&k<2048;k++)s+=10**(f[k]/10);return 10*Math.log10(s+1e-12)})}
function room(){id=id||'autoeq-'+rnd();peer=new Peer(id,window.PEER||{debug:0});
 peer.on('open',()=>{const q=qrcode(0,'M');q.addData(link());q.make();$('qr').innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});$('net').textContent='Leia com o celular que vai ficar do lado de fora.'});
 peer.on('connection',k=>{if(k.label!=='fora')return k.close();k.on('open',()=>{if(c)c.close();c=k;heard=performance.now();show('pair',false);show('big',true);show('lvls',true);if(wall&&step&&step!=='espera'){step=step==='sumiu'?back:step;state=''}else{wall=new Parede.Wall();begin()}});k.on('data',got);k.on('close',()=>{if(c===k){c=null;act();prog(null);say('','O celular de fora saiu','Se a tela dele estiver ligada, ele volta sozinho. Senão, leia o código de novo.');show('pair',true)}})});
 peer.on('disconnected',()=>setTimeout(()=>{if(!peer.destroyed)peer.reconnect()},3000));peer.on('error',e=>{if(e.type==='unavailable-id'){id=null;peer.destroy();room()}else if(!c)$('net').textContent='Sem internet para conectar. Vou tentar de novo.'})}
function say(k,t,d){if(state!==k+t){state=k+t;$('big').className=k;$('t').textContent=t}$('d').textContent=d}
const prog=p=>{$('pb').hidden=p===null;$('pb').style.display=p===null?'none':'';if(p!==null)$('pi').style.width=Math.round(100*p)+'%'};
const act=(t,f)=>{$('act').hidden=!t;$('act').style.display=t?'':'none';if(t){$('act').textContent=t;$('act').onclick=f}};
const tell=(s,leak=0)=>{if(c&&c.open)c.send({s,leak})};
function beep(){if(navigator.vibrate)navigator.vibrate([250,120,250]);if(!$('snd').checked)return;for(const t of[0,.35]){const o=ac.createOscillator(),g=ac.createGain(),n=ac.currentTime+t;o.frequency.value=1320;g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.25,n+.02);g.gain.linearRampToValueAtTime(0,n+.25);o.connect(g).connect(ac.destination);o.start(n);o.stop(n+.3)}}

// ---- Passos: silêncio, música, vigia ----
const lim=()=>+$('lim').value;
function limText(){const v=lim();$('limv').textContent=v+' dB';$('limt').textContent=v<=2?'Praticamente não dá para ouvir lá fora.':v<=6?'Bem baixinho. Só se nota em silêncio.':v<=12?'Dá para ouvir, mas baixo.':v<=20?'Dá para ouvir com clareza.':'Alto. Só use se não houver vizinho perto.';try{localStorage.setItem('vigia_db',v)}catch(e){}}
try{const v=localStorage.getItem('vigia_db');if(v!==null)$('lim').value=v}catch(e){}$('lim').oninput=limText;limText();
let step='',t0=0,lastFit=0,lastSay=0,hits=0;
function begin(){step='espera';prog(null);say('','1 de 2: silêncio','Deixe o outro celular lá fora, parado. Pause a música aqui dentro e feche a porta.');act('Está em silêncio',()=>{act();wall.start('silencio');step='silencio';tell('Medindo o silêncio. Não mexa neste celular.')});$('mk').hidden=true;tell('Coloque este celular onde a música não deve chegar.')}
$('redo').onclick=()=>{if(c)begin()};
function chk(){
 const w=wall,sec=w.n*Parede.DT/1000,now=performance.now();if(!w||!c)return;
 if(now-heard>4000){if(step!=='sumiu'){back=step;step='sumiu';say('','Não estou ouvindo o celular de fora','Acenda a tela dele e deixe esta página aberta. Eu continuo sozinho.')}return}
 if(step==='sumiu'){step=back;state='';if(step==='espera')return begin()}
 if(step==='silencio'){prog(Math.min(1,sec/6));say('','Medindo o silêncio','Não toque nada por 6 segundos.');if(sec>=6.2){w.quiet();w.start('musica');step='toque';prog(null)}}
 else if(step==='toque'){say('','2 de 2: toque a música','Coloque no volume que você costuma usar'+(w.shaky>12?'. Tinha barulho lá fora; se der, espere passar':'')+'.');tell('Agora vou ouvir a música daqui.');if(w.music()){w.start('musica');step='musica'}}
 else if(step==='musica'){if(!w.music()&&sec>1.5){step='toque';prog(null);return}prog(Math.min(1,sec/15));say('','Medindo a parede','Deixe tocando no mesmo volume por 15 segundos.');if(sec>=15){hits=w.learn();step='vigia';prog(null);state='';lastFit=now}}
 else if(step==='vigia'){
  if(now-lastFit>2000){lastFit=now;w.refine();hits=w.a.filter(x=>x!==null).length}
  const L=lim(),was=w.bad,bad=w.watch(L,now),o=w.over;if(o===null)return;const need=Math.max(1,Math.round(o-L)),inn=w.loud();
  if(bad){if(!was||now-lastSay>1200){lastSay=now;say('bad','Abaixe o som',o>L?(need<=4?'Só um pouco: uns '+need+' dB.':need<=11?'Uns '+need+' dB. É quase metade do volume que você ouve.':'Bastante: uns '+need+' dB. Lá fora está bem alto.'):'Quase lá.')}
   if(now-warned>20000){warned=now;beep();log.unshift(new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));$('hist').textContent='Avisos: '+log.slice(0,8).join(', ')+'.'}}
  else if(now-lastSay>1200||was){lastSay=now;!w.music()?say('','Em silêncio','Quando a música tocar, eu aviso se passar.'):say('ok','Tudo certo',hits<3?'Nesse volume, nada passa. Se aumentar, eu continuo medindo.':o<=0?'Lá fora não dá para ouvir.':'Chega bem fraco lá fora, dentro do que você escolheu.')}
  if(now-lastNum>600){lastNum=now;num.push(o);if(num.length>4)num.shift();const a=num.reduce((x,y)=>x+y)/num.length,p=w.wall();$('n1').textContent=!w.music()||hits<3?'–':a<=-6?'nada':a<0?'< 0 dB':'+'+Math.round(a)+' dB';$('n2').textContent=p===null?'–':Math.round(p)+' dB'}
  const m=w.music()&&hits>=3&&o>-20;$('mk').hidden=!m;if(m){const safe=inn+L-o;$('mk').style.left='calc('+pos(safe)+'% - 2px)';$('mkt').textContent='Mantenha a barra antes da marca amarela.'}
  tell(bad?'A música está alta aqui fora.':o>0?'A música chega fraca aqui.':'Aqui está quieto.',bad?1:0)}
}
let lastNum=0,num=[],wall=null,heard=0,back='';const pos=l=>Math.max(2,Math.min(100,(l+95)*1.25));
function got(d){if(d&&d.k==='ping'){if(c)c.send({k:'pong',a:d.a,b:performance.now()});return}if(!d||!Array.isArray(d.r)||d.r.length!==31||!r1)return;const r=d.r.map(x=>Math.max(-120,Math.min(20,+x||-120))),n=performance.now();heard=n;let t=+d.t;if(!(Math.abs(t-n)<3000))t=n;wall.outside(t,r);if(n-last<120)return;last=n;$('l1').style.width=pos(Parede.Wall.level(r1))+'%';$('l2').style.width=pos(Parede.Wall.level(r))+'%'}
