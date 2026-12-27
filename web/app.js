'use strict';
// AutoEQ Fácil: um botão. Tudo o que o app completo deixa escolher, aqui já vem decidido.
const $=id=>document.getElementById(id),C=Curve,all=s=>[...document.querySelectorAll(s)],MINT='#60e7b9';
const read=(t,d)=>{try{return JSON.parse(t)||d}catch(e){return d}};
let I=JSON.parse(AE.info()),bypass=false,saveTimer=0,mon=false,monErr='',clock=0,lastStep=0,G=null;
const FIX={mode:'global',method:'pink',speed:.5,verify:true,bg:true,live:true,quality:'normal'};
let S={amount:50,alias:{},wired:{},devices:{},...FIX,...read(AE.load(),{})};delete S.testing;delete S.trial;
const NEW=()=>({strength:100,target:'natural',limit:0,desk:false,bright:0,post:0,fxOn:false,dyn:4,loud:true});
// Curvas de teste: a primeira o microfone reconhece, a segunda qualquer pessoa ouve.
const PROBE=C.FINE.map(h=>-14*Math.exp(-((Math.log2(h/1500)/.8)**4))),MUFFLE=C.FINE.map(h=>-Math.min(40,Math.max(0,20*Math.log2(h/400))));
const dev=()=>S.devices[I.key]||NEW(),ready_=()=>!!dev().measured;
const put=d=>{const t=C.outputs(d,S);d.gl=t.gl;d.gr=t.gr;d.pre=t.pre;d.flat=t.flat;d.ratio=t.ratio;d.edge=C.fromEdge(d)};
const send=()=>{clearTimeout(saveTimer);AE.save(JSON.stringify(S))},store=()=>{clearTimeout(saveTimer);saveTimer=setTimeout(send,70)};
const edit=f=>{const d=S.devices[I.key]=dev();f(d);put(d);store();draw()};
const setAll=f=>{f(S);for(const d of Object.values(S.devices))put(d);store();draw()};
const plain=()=>{delete S.testing;delete S.trial;for(const d of Object.values(S.devices))put(d);send()};
const br=x=>String(x).replace('.',','),esc=t=>{const i=document.createElement('i');i.textContent=t;return i.innerHTML};
let toastT=0;const toast=m=>{$('toast').textContent=m;$('toast').classList.add('on');clearTimeout(toastT);toastT=setTimeout(()=>$('toast').classList.remove('on'),4500)};
const fill=(id,v,t)=>{$(id).value=v;if(t!==undefined)$(id+'v').textContent=t};
function base(cv,lo,hi,top,bot,step){
 const w=cv.clientWidth,h=cv.clientHeight,r=devicePixelRatio||1;if(!w)return null;
 if(cv.width!==Math.round(w*r)||cv.height!==Math.round(h*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r)}
 const g=cv.getContext('2d');g.setTransform(r,0,0,r,0,0);g.clearRect(0,0,w,h);
 const L=34,B=20,span=Math.log(hi/lo),X=f=>L+(w-L-6)*Math.log(f/lo)/span,Y=v=>6+(h-B-6)*(top-Math.max(bot,Math.min(top,v)))/(top-bot);
 g.font='12px system-ui';g.fillStyle='#a9b8ca';g.lineWidth=1;g.textAlign='right';
 for(let v=Math.ceil(bot/step)*step;v<=top;v+=step){g.beginPath();g.moveTo(L,Y(v));g.lineTo(w-6,Y(v));g.strokeStyle=v===0&&top>0?'#536274':'#263140';g.stroke();g.fillText(v,L-6,Y(v)+4)}
 g.textAlign='center';let last=-99;const ticks=hi/lo<3?Array.from({length:5},(_,i)=>Math.round(lo+(hi-lo)*i/4)):[20,50,100,200,500,1000,2000,5000,10000];
 for(const f of ticks){if(f<lo||f>hi)continue;const x=X(f);g.beginPath();g.moveTo(x,6);g.lineTo(x,h-B);g.strokeStyle='#263140';g.stroke();if(x-last>42&&x<w-14){g.fillText(f>=1000&&f%500===0?f/1000+'k':f,x,h-4);last=x}}
 return {g,X,Y,w,h,L,B,lo,hi,line(xs,ys,c,wd=2.2,ok){g.beginPath();let pen=false;xs.forEach((f,i)=>{if(f<lo||f>hi||ys[i]===null||ok&&!ok[i]){pen=false;return}pen?g.lineTo(X(f),Y(ys[i])):g.moveTo(X(f),Y(ys[i]));pen=true});g.strokeStyle=c;g.lineWidth=wd;g.lineJoin='round';g.stroke()}};
}

// ---------- Tela única ----------
function draw(){
 const st=I.status||{},on=!!S.on,cal=ready_(),p=$('power');
 p.className=on?(bypass?'by':'on'):'';p.setAttribute('aria-pressed',on);$('ptext').textContent=on?(bypass?'Bypass':'Ligado'):'Ligar';
 let t,s;const d0=dev();
 if(!on){t=cal?I.name:'Toque para começar';s=cal?'Já calibrada. É só ligar.':I.kind==='speaker'?'Conecte sua caixa por Bluetooth ou cabo e toque no botão.':'Vou calibrar '+I.name+' e melhorar o som.'}
 else if(st.error){t='Não consegui ligar';s=st.error.replace('Tente o modo Por player.','Toque em Calibrar de novo.')}
 else if(!cal){t=I.kind==='speaker'?'Caixa desconectada':'Caixa nova: '+I.name;s=I.kind==='speaker'?'Conecte a caixa. A melhoria volta sozinha.':'Toque em Calibrar para melhorar o som dela.'}
 else if(st.lost){t='Outro efeito está no controle';s='Desligue o Dolby ou o equalizador do celular.'}
 else if(st.basic){t='Melhoria reduzida';s=AE.hasLive()?'Desligue o AutoEQ Live, que está usando o equalizador, e toque em Testar.':'Este celular só aceitou o equalizador simples.'}
 else if(d0.check==='none'&&!bypass){t='A melhoria não chegou à caixa';s='Toque em Testar na minha música.'}
 else if(bypass){t='Som original';s='Toque de novo para voltar ao som melhorado.'}
 else{t='Som melhorado';s=I.name+' · '+(!mon?monErr?'correção ligada, sem tempo real. '+monErr:'correção ligada':L.valid?'ajustando em tempo real · maior ajuste '+biggest():L.f.length&&L.state.startsWith('O microfone')?'correção ligada nas suas músicas':'escolha uma música abaixo')}
 $('title').textContent=t;$('sub').textContent=s;
 $('bypass').style.display=on&&cal?'':'none';$('bypass').textContent=bypass?'Voltar ao som melhorado':'Ouvir sem melhoria (bypass)';$('bypass').setAttribute('aria-pressed',bypass);$('bypass').className=bypass?'main':'';
 $('old').style.display=on&&cal?'':'none';$('old').setAttribute('aria-pressed',oldOn());$('old').textContent=oldWait?'Analisando a gravação…':oldOn()?'Modernantigo ligado':'Modernantigo · gravações antigas';
 $('try').style.display='none';$('local').style.display='none';
 window.drawKnobs&&drawKnobs();$('intbox').style.display=dev().measured||dev().curve?'':'none';fill('inten',dev().strength??80,(dev().strength??80)+'%');window.helloCards&&helloCards(cal,!!S.examOn&&C.hearing(S.exam).pairs>=3,C.missed(dev().measured));
 const l=S.wired[I.base]||[];$('wired').style.display=I.kind==='wired'&&l.length?'':'none';
 if(I.kind==='wired'&&!$('wnew')){$('wname').innerHTML='<option value="">Caixa deste aparelho</option>'+l.map(n=>`<option>${esc(n)}</option>`).join('');$('wname').value=S.alias[I.base]?S.alias[I.base].name:''}
 if($('exam').classList.contains('on'))drawMore();
}
function biggest(){const g=C.outputs(dev(),S).mean,k=g.reduce((a,x,i)=>C.FINE[i]>=50&&C.FINE[i]<=12500&&Math.abs(x)>Math.abs(g[a])?i:a,64),f=C.FINE[k];return (g[k]<0?'−':'+')+br(Math.abs(g[k]).toFixed(0))+' dB em '+(f>=1000?br((f/1000).toFixed(1))+' kHz':Math.round(f/10)*10+' Hz')}
$('wname').onchange=e=>useWired(e.target.value);
function useWired(name){if(name){const l=S.wired[I.base]=S.wired[I.base]||[];if(!l.includes(name))l.push(name);S.alias[I.base]={key:I.base+':'+name,name}}else delete S.alias[I.base];I.key=name?I.base+':'+name:I.base;I.name=name||'Caixa deste aparelho';L.reset();send();draw()}
function start(){S.on=true;bypass=false;send();AE.power(true);monErr='';AE.monitor(true);draw()}
$('power').onclick=()=>{
 if(S.on){S.on=false;bypass=false;send();AE.monitor(false);AE.power(false);return draw()}
 if(ready_())return start();
 openGuide();
};
$('bypass').onclick=()=>{bypass=!bypass;AE.bypass(bypass);draw()};
$('again').onclick=()=>openGuide();
$('inten').oninput=e=>edit(d=>d.strength=+e.target.value);
$('openexam').onclick=()=>{$('exam').classList.add('on');drawMore()};$('closeexam').onclick=()=>{$('exam').classList.remove('on');draw()};
$('openpriv').onclick=()=>$('priv').classList.add('on');$('closepriv').onclick=()=>$('priv').classList.remove('on');
window.onBack=()=>{if(window.helloBack&&helloBack())return true;if(G){quit();return true}if($('priv').classList.contains('on')){$('closepriv').onclick();return true}if($('exam').classList.contains('on')){$('closeexam').onclick();return true}return false};

// ---------- Tempo real ----------
const L=new C.Live();
// ---------- Modernantigo: gravações antigas ----------
let oldWait=0;
const oldOn=()=>!!(S.old&&S.old.on);
function oldStart(){
 if(!S.on)return toast('Ligue o app primeiro.');
 if(!S.devices[I.key])S.devices[I.key]=dev();
 setAll(s=>{s.old={amount:70,hum:false,...s.old,on:true};delete s.old.found});
 if(!mon){monErr='';AE.monitor(true)}
 L.f=[];oldWait=performance.now()+30000;draw();
}
function oldTick(now){
 if(!oldWait)return;
 const f=L.f.length>=250?C.listenOld(L.f,L.near):null;
 if(f){oldWait=0;const i=JSON.parse(AE.info());setAll(s=>{s.old.found=f;s.old.vol=i.vol});toast(oldText())}
 else if(now>oldWait){oldWait=0;toast('Não consegui analisar. Usei a limpeza leve. Toque a gravação e analise de novo.');draw()}
}
function oldText(){
 const o=S.old||{},f=o.found;
 if(oldWait)return 'Deixe a gravação antiga tocando. Analisando por uns 12 segundos.';
 if(!f)return 'Limpeza leve ligada. Toque a gravação e analise para um ajuste melhor.';
 const k=f.top>=1000?String(f.top/1000).replace('.',',')+' kHz':f.top+' Hz';
 return (f.cut&&f.top<12500?'A música vai até '+k+'. Tirei o ruído acima disso. ':'')+'Tirei o ronco abaixo de '+f.low+' Hz'+(f.gate.some(x=>x!==null)?', reduzi o chiado nas partes baixas':'')+' e reequilibrei o som.';
}
$('old').onclick=()=>{if(oldOn()){oldWait=0;setAll(s=>s.old.on=false)}else{oldStart();toast(oldText())}};
function setMon(on){mon=on;L.reset();lastStep=performance.now();clearInterval(clock);if(on)clock=setInterval(poll,100);draw()}
function poll(){
 const o=JSON.parse(AE.frames(12));if(o.off)return setMon(false);
 if(o.error&&!o.ready){monErr=o.error;AE.monitor(false);return setMon(false)}
 monErr=o.error;for(const [r,m,n] of o.f)L.push(r,m,n);
 const now=performance.now();if(now-lastStep<1000)return;lastStep=now;oldTick(now);
 const d=dev(),ld=C.loudness((I.status||{}).drop,d.edge);
 if(S.on&&!bypass&&d.measured&&!G){L.step(C.outputs(d,S).mean.map((x,i)=>x+ld[i]),false);const n=L.adapt(d,S,.25,now);if(n)edit(x=>x.live=n)}
 if(!document.hidden)draw();
}
// Religa o microfone se uma ligação ou outro app o tiver tomado.
setInterval(()=>{if(S.on&&ready_()&&!mon&&!G&&!document.hidden)AE.monitor(true)},15000);

// ---------- Audiometria ----------
const emptyExam=()=>({od:C.EARS.map(()=>null),oe:C.EARS.map(()=>null)});
const cells=(list,keys,via)=>'<b>Hz</b><b style="color:#ff9391">OD</b><b style="color:var(--blue)">OE</b>'+list.map((f,i)=>`<span>${f.toLocaleString('pt-BR')}</span>`+keys.map((k,j)=>`<input type="text" inputmode="text" maxlength="5" data-e="${k}" data-i="${i}" aria-label="Via ${via}, orelha ${j?'esquerda':'direita'}, ${f} Hz">`).join('')).join('');
$('ears').innerHTML=cells(C.EARS,['od','oe'],'aérea');$('bones').innerHTML=cells(C.BONE,['bd','be'],'óssea');
// Vale a cada tecla. A chave liga sozinha quando os dados bastam.
$('ears').oninput=$('bones').oninput=e=>{const k=e.target.dataset.e;if(!k)return;try{const v=C.cell(e.target.value.replace('−','-')),had=C.hearing(S.exam).pairs>=3;setAll(s=>{s.exam=s.exam||emptyExam();s.exam[k]=s.exam[k]||C.BONE.map(()=>null);s.exam[k][+e.target.dataset.i]=v;s.examSrc='typed';if(!had&&C.hearing(s.exam).pairs>=3)s.examOn=true});if(!had&&S.examOn)toast('Audiometria ligada.')}catch(x){}};
$('ears').onchange=$('bones').onchange=e=>{if(!e.target.dataset.e)return;try{C.cell(e.target.value.replace('−','-'))}catch(x){toast(x.message);e.target.value='';e.target.dispatchEvent(new Event('input',{bubbles:true}))}};
function drawMore(){const h=C.hearing(S.exam);$('examon').checked=!!S.examOn;
 $('examstate').textContent=h.pairs<3?(h.pairs?'Faltam '+(3-h.pairs)+' frequências.':'Ainda sem valores.'):h.gap>=15?'As orelhas diferem. Confira o exame com um fonoaudiólogo. O ajuste é igual nos dois canais.':(S.examSrc==='test'?'Estimativa do teste no app':h.pairs+' frequências preenchidas')+'. Ajuste de até 3 dB, igual nos dois canais.';
 const bg=h.bone||[],wide=bg.filter(x=>x>=15).length,odd=bg.some(x=>x<=-15);
 $('bonestate').textContent=!bg.length?'':odd?'Há via óssea bem pior que a aérea. Confira os números copiados.':wide>=2?'Há diferença de 15 dB ou mais entre as vias aérea e óssea. Leve o exame a um otorrino. O app reforça um pouco mais essas faixas, dentro do limite de 3 dB.':'Vias aérea e óssea próximas. O ajuste segue a via aérea.';$('bonestate').className=odd||wide>=2?'warn':'soft';
 all('#ears input,#bones input').forEach(e=>{if(document.activeElement!==e){const v=S.exam?.[e.dataset.e]?.[+e.dataset.i]??null;e.value=v===null?'':br(v)}});

 fill('amount',S.amount,S.amount+'%')}
$('examon').onchange=e=>{const on=e.target.checked;if(on&&C.hearing(S.exam).pairs<3){e.target.checked=false;$('examdet').open=true;toast('Preencha pelo menos três frequências ou faça o teste no app.');return}setAll(s=>s.examOn=on);if(on&&!S.on)toast('Agora toque em Ligar na tela inicial.')};
$('typeexam').onclick=()=>{$('examdet').open=true;$('ears').scrollIntoView({block:'center'});document.querySelector('#ears input').focus()};$('hear').onclick=openHear;
$('amount').oninput=e=>setAll(s=>s.amount=+e.target.value);$('examclear').onclick=()=>setAll(s=>{s.exam=null;s.examOn=false;delete s.examSrc});
$('examopen').onclick=()=>AE.open('exam');$('examsave').onclick=()=>AE.saveFile('Audiometria.csv',C.examCsv(S.exam||emptyExam()));
// ---------- Teste de audição ----------
function openHear(){
 if(mon)AE.monitor(false);const m=dev().measured,pl=m&&C.playable(m),miss=pl?C.EARS.filter((h,i)=>!pl.plays[i]):[],weak=m?C.EARS.filter(h=>!m.ok[C.FINE.reduce((b,f,i)=>Math.abs(f-h)<Math.abs(C.FINE[b]-h)?i:b,0)]):[],hz=r=>r.map(h=>h.toLocaleString('pt-BR')).join(', ')+' Hz';G={hear:true,key:I.key,full:hearFull};$('guide').classList.add('on');
 const opt=(v,t,p)=>`<label class="kind"><input type="radio" name="kind" value="${v}" ${(v==='1')===G.full?'checked':''}><span><b>${t}</b><span class="soft">${p}</span></span></label>`;
 show(0,`<h2 style="margin-top:28px">Teste de audição</h2><div class="kinds">${opt('1','Completo · 11 frequências','As mesmas do exame do consultório, de 125 a 8.000 Hz, com conferência das respostas. Uns 10 minutos.')}${opt('0','Rápido · 8 frequências','De 250 a 8.000 Hz. Uns 6 minutos.')}</div><ul><li>Vá para um lugar bem silencioso.</li><li>Deixe o volume da mídia em 50% e não mexa mais.</li><li>Toque em <b>Ouvi</b> quando escutar os três bipes, mesmo muito fracos.</li></ul><div class="foot"><button class="main" id="hp">Fone · uma orelha por vez</button><button id="hs" ${m?'':'disabled'}>Esta caixa · as duas juntas</button>${m?weak.length?`<p class="warn">A medição da caixa não captou bem ${hz(weak)}. ${miss.length?'Com a caixa, o teste pula '+hz(miss)+'.':'Com a caixa, o resultado fica menos preciso nesses pontos.'} Meça de novo ou use fone.</p><button id="hcal">Medir a caixa de novo</button>`:'':'<p class="soft">Para usar a caixa, calibre a caixa antes.</p>'}</div>`);
 all('input[name=kind]').forEach(e=>e.onchange=()=>{G.full=hearFull=e.value==='1'});
 const start=ph=>{S.trial={pre:0,g:C.FINE.map(()=>0)};send();G.ac=new AudioContext();G.ph=ph;G.pl=ph?null:pl;G.res=[];G.blanks=G.alarms=G.drift=0;G.sides=ph?[1,-1]:[0];hearSide()};
 if($('hcal'))$('hcal').onclick=recal;$('hp').onclick=()=>start(true);$('hs').onclick=()=>start(false);
}
let hearFull=true;
function hearSide(){
 const side=G.sides[G.res.length];if(side===undefined)return hearEnd();
 let list=G.full?C.FULL:C.QUICK;if(!G.ph)list=list.filter(h=>G.pl.plays[C.EARS.indexOf(h)]);
 G.T=new C.Hear(list);const total=G.sides.length*list.length;
 show(G.res.length+1,`<h2 style="margin-top:28px">${side===1?'Orelha direita':side===-1?'Orelha esquerda':'As duas orelhas'}</h2><p style="font-size:17px">Toque quando ouvir os bipes.</p><div class="bar"><i id="mb"></i></div><p class="soft" id="hn"></p><div class="foot"><button class="main" id="yes" style="min-height:150px;font-size:30px">Ouvi</button><p class="soft" id="hw" style="min-height:42px"></p><button id="hpause">Pausar</button></div>`);
 let open=false,answered=false,early=0,paused=false;const T=G.T;G.blank=false;
 $('yes').onclick=()=>{if(open&&!answered){answered=true;$('hw').textContent='Certo.'}else if(!open&&!paused){early++;$('hw').textContent=early>3?'Espere os bipes antes de tocar.':''}};
 $('hpause').onclick=()=>{paused=!paused;$('hpause').textContent=paused?'Continuar':'Pausar';clearTimeout(G.wait);if(paused){open=false;if(G.osc)try{G.osc.stop()}catch(x){}$('hw').textContent='Pausado. A última pergunta será repetida.'}else{$('hw').textContent='';G.wait=setTimeout(turn,900)}};
 const turn=()=>{
  if(!G||G.T!==T)return;
  if(T.done){G.res.push(T.out);if(T.again!=null&&T.first!=null)G.drift=Math.max(G.drift,Math.abs(T.again-T.first));return G.res.length<G.sides.length?hearRest():hearSide()}
  if(I.key!==G.key){quit();return toast('A saída de áudio mudou. Refaça o teste.')}
  $('mb').style.width=100*(G.res.length*T.list.length+T.i)/total+'%';$('hn').textContent='Frequência '+(T.i+1)+' de '+T.list.length;answered=false;
  // Às vezes não toca nada. Quem aperta mesmo assim está chutando.
  G.blank=G.full&&!G.blank&&T.asked>3&&Math.random()<1/9;
  if(!G.blank){const ac=G.ac,o=G.osc=ac.createOscillator(),g=ac.createGain(),p=ac.createStereoPanner(),t0=ac.currentTime+.05,amp=10**(T.level/20);
   o.frequency.value=T.hz;p.pan.value=side;g.gain.setValueAtTime(0,t0);
   for(let i=0;i<3;i++){const a=t0+i*.4;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(amp,a+.03);g.gain.setValueAtTime(amp,a+.22);g.gain.linearRampToValueAtTime(0,a+.25)}
   o.connect(g).connect(p).connect(ac.destination);o.start(t0);o.stop(t0+1.2)}
  open=true;
  G.wait=setTimeout(()=>{open=false;if(!G)return;if(G.blank){G.blanks++;if(answered)G.alarms++}else T.answer(answered);if($('hw'))$('hw').textContent='';G.wait=setTimeout(turn,500+Math.random()*1300)},2100);
 };
 G.wait=setTimeout(turn,900);
}
function hearRest(){
 show(G.res.length+1,`<div style="margin:auto 0"><h2>Metade pronta</h2><p style="font-size:17px">Descanse um pouco. Agora vem a orelha esquerda. Deixe o fone e o volume como estão.</p></div><div class="foot"><button class="main" id="hgo2">Continuar</button></div>`);$('hgo2').onclick=hearSide;
}
// Audiograma: círculo na direita e X na esquerda, como no papel do consultório.
function audiogram(e,two){
 const W=340,H=230,L=30,top=Math.max(60,...[...e.od,...e.oe].filter(v=>v!==null).map(v=>Math.ceil(v/20)*20)),X=f=>L+16+(W-L-40)*Math.log2(f/125)/6,Y=v=>26+(H-50)*(v+10)/(top+10),ln=(x,y,a,b,c,w)=>`<path d="M${x.toFixed(1)} ${y.toFixed(1)}L${a.toFixed(1)} ${b.toFixed(1)}" stroke="${c}" stroke-width="${w}"/>`,tx=(x,y,s,c)=>`<text x="${x}" y="${y}" fill="${c}" font-size="12" text-anchor="middle" font-family="system-ui">${s}</text>`;
 let g='';for(let v=0;v<=top;v+=20)g+=ln(L,Y(v),W-6,Y(v),'#2b3a4b',1)+tx(15,Y(v)+4,v,'#a9b8ca');
 for(const f of C.EARS)g+=ln(X(f),26,X(f),H-24,'#2b3a4b',1)+([750,1500,3000,6000].includes(f)?'':tx(X(f),H-7,f<1000?f:f/1000+'k','#a9b8ca'));
 g+=two?tx(W/2-55,15,'○ direita','#ff9391')+tx(W/2+60,15,'× esquerda','#8ebbff'):tx(W/2,15,'○ as duas orelhas juntas',MINT);
 (two?[e.od,e.oe]:[e.od]).forEach((v,k)=>{const c=!two?MINT:k?'#8ebbff':'#ff9391',p=v.map((y,i)=>y===null?null:[X(C.EARS[i]),Y(y)]).filter(Boolean);
  p.forEach((q,i)=>{if(i)g+=ln(...p[i-1],...q,c,1.6)});p.forEach(([x,y])=>g+=k?ln(x-5,y-5,x+5,y+5,c,2.4)+ln(x-5,y+5,x+5,y-5,c,2.4):`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5.2" fill="#131c26" stroke="${c}" stroke-width="2.2"/>`)});
 return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Audiograma com o resultado do teste" style="width:100%;background:#131c26;border-radius:14px;margin-top:4px">${g}</svg>`;
}
function hearEnd(){
 const v=C.estimate(G.res,G.pl),two=G.sides.length>1,e={od:v[0],oe:v[1]||[...v[0]]},h=C.hearing(e),ok=h.pairs>=3,shaky=G.blanks>=2&&G.alarms*3>=G.blanks||G.drift>10;
 show(5,`<h2 style="margin-top:20px">${ok?'Teste concluído':'Poucas respostas'}</h2>${ok?audiogram(e,two)+`<p class="soft" style="margin-top:8px">Quanto mais baixo o ponto, mais forte o som precisou ser. A escala parte do seu melhor ponto. Não são os dB do exame do consultório, que usa cabine e aparelho calibrado.</p>${shaky?'<p class="warn" style="margin-top:8px">As respostas variaram. Vale repetir em um lugar mais silencioso antes de usar.</p>':G.full?'<p class="ok" style="margin-top:8px">Respostas consistentes.</p>':''}<p class="${two&&h.gap>=20?'warn':'soft'}" style="margin-top:8px">${two&&h.gap>=20?'As duas orelhas deram resultados bem diferentes. Mostre isso a um fonoaudiólogo ou otorrino.':'Se você tem dificuldade para ouvir, procure um fonoaudiólogo ou otorrino.'}</p>`:'<p style="font-size:17px">Não consegui estimar frequências suficientes. Aumente o volume para 60% e repita em silêncio.</p>'}<div class="foot">${ok?'<button class="main" id="next">Usar na música</button>':''}${ok&&!G.full?'<button id="hmore">Fazer o completo · 11 frequências</button>':!ok||shaky?'<button id="hmore">Repetir o teste</button>':''}<button id="undo">${ok?'Descartar':'Fechar'}</button></div>`);
 if(ok)$('next').onclick=()=>{setAll(s=>{s.exam=e;s.examOn=true;s.examSrc='test'});quit();setTimeout(()=>helloFix(),60);toast(S.on?'Audiometria ligada.':'Agora toque em Ligar na tela inicial.')};
 if($('hmore'))$('hmore').onclick=()=>{if(ok&&!G.full)hearFull=true;quit();openHear()};
 $('undo').onclick=quit;
}

// ---------- Calibração guiada ----------
const speaker=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})"><rect x="-34" y="-22" width="68" height="44" rx="14" fill="#223d63" stroke="#8eaeff" stroke-width="2.5"/><circle cx="-14" r="11" fill="none" stroke="#8eaeff" stroke-width="2.5"/><circle cx="14" r="11" fill="none" stroke="#8eaeff" stroke-width="2.5"/></g>`;
const phone=(x,y,c='#60e7b9',o=1)=>`<g transform="translate(${x} ${y})" opacity="${o}"><rect x="-15" y="-28" width="30" height="56" rx="6" fill="#173d34" stroke="${c}" stroke-width="2.5"/><path d="M-5 22h10" stroke="${c}" stroke-width="3" stroke-linecap="round"/></g>`;
const txt=(x,y,s,c='#a9b8ca')=>`<text x="${x}" y="${y}" fill="${c}" font-size="13" text-anchor="middle" font-family="system-ui">${s}</text>`;
const wave=(x,y)=>[0,14,28].map(d=>`<path d="M${x+d} ${y-12-d/2}q${9+d/4} ${12+d/2} 0 ${24+d}" fill="none" stroke="#8eaeff" stroke-width="2.5" stroke-linecap="round" opacity="${1-d/45}"/>`).join('');
const svg=(s,l)=>`<svg class="art" viewBox="0 0 320 180" role="img" aria-label="${l}">${s}</svg>`;
const ART={
 connect:svg(phone(80,90)+speaker(235,90)+`<path d="M120 90h55" stroke="#a9b8ca" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round"/>`,'Celular conectado à caixinha'),
 cable:svg(phone(80,90)+speaker(235,90)+`<path d="M80 120c0 40 90 45 100 0 8-34 12-30 20-30" stroke="#ffc677" stroke-width="3" fill="none" stroke-linecap="round"/>`,'Celular ligado à caixa por cabo'),
 speaker:svg(`<path d="M60 20v125M60 145h230" stroke="#536274" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M130 145v-26h130v26" fill="#263140" stroke="#536274" stroke-width="2.5"/>${speaker(195,96)}<path d="M66 96h88m-82-5-6 5 6 5m76-10 6 5-6 5" stroke="#60e7b9" stroke-width="2.5" fill="none" stroke-linecap="round"/>${txt(110,84,'20 cm','#60e7b9')}${txt(62,168,'parede')}${txt(195,168,'mesa firme')}`,'Caixa sobre uma mesa firme, a 20 centímetros da parede'),
 phone:svg(speaker(60,92)+wave(108,92)+`<g transform="rotate(90 250 92)">${phone(250,92)}</g><path d="M100 140h122m-116-5-6 5 6 5m110-10 6 5-6 5" stroke="#60e7b9" stroke-width="2.5" fill="none" stroke-linecap="round"/>${txt(161,160,'1 metro','#60e7b9')}${txt(250,58,'na altura dos ouvidos')}`,'Celular a um metro, com a parte de baixo apontada para a caixa'),
 volume:svg(speaker(90,92)+wave(138,92)+`<rect x="215" y="82" width="80" height="16" rx="8" fill="#2b3644"/><rect x="215" y="82" width="48" height="16" rx="8" fill="#60e7b9"/>${txt(255,120,'volume em 60%')}`,'Volume em cerca de 60 por cento'),
 pos:n=>svg(speaker(160,34,.85)+[[1,160],[0,85],[2,235]].map(([i,x])=>phone(x,128,i===[1,0,2][n]?'#60e7b9':'#a9b8ca',i===[1,0,2][n]?1:.3)).join('')+txt([160,85,235][n],174,['posição 1','posição 2','posição 3'][n],'#60e7b9'),'Posição '+(n+1)+' do celular')
};

const SCENE=svg(`<path d="M34 128h92" stroke="#536274" stroke-width="4" stroke-linecap="round"/><path d="M48 128v26m64-26v26" stroke="#536274" stroke-width="3"/>${speaker(80,104)}${wave(124,96)}<g transform="rotate(90 252 96)">${phone(252,96)}</g><path d="M122 150h104m-98-5-6 5 6 5m92-10 6 5-6 5" stroke="#60e7b9" stroke-width="2.5" fill="none" stroke-linecap="round"/>${txt(174,171,'1 metro','#60e7b9')}${txt(80,72,'mesa firme')}${txt(252,68,'altura dos ouvidos')}`,'Caixa em uma mesa firme e celular a 1 metro, na altura dos ouvidos, com a parte de baixo apontada para a caixa');
const PLACE=[['Fique de frente para a caixa','A 1 metro, com a parte de baixo do celular apontada para ela.'],['Um passo curto para a esquerda','Uns 30 cm, na mesma altura.'],['Agora para a direita do centro','Uns 30 cm, na mesma altura.'],['Volte para o centro','Vou conferir se o som melhorou.']];
function show(n,html){$('toast').classList.remove('on');$('dots').innerHTML=[0,1,2,3,4,5].map(i=>`<i class="${i<=n?'on':''}"></i>`).join('');$('step').innerHTML=html;$('guide').scrollTop=0}
function openGuide(){
 if(mon)AE.monitor(false);if(bypass){bypass=false;AE.bypass(false)}
 G={cal:true,key:I.key,list:[],n:0,tries:0,timer:0,vol:.5,old:AE.getVolume(),wasOn:!!S.on,step:0};$('guide').classList.add('on');connect();
}
function connect(){
 G.at='connect';G.key=I.key;const found=I.kind!=='speaker';
 if(!found)return show(0,`${ART.connect}<h2>Conecte sua caixa</h2><ul><li>Ligue a caixa.</li><li>Conecte por <b>Bluetooth</b> ou <b>cabo P2</b>.</li><li>Eu continuo sozinho quando ela aparecer.</li></ul><div class="foot"><button id="next">Usar o alto-falante do celular</button></div>`),void($('next').onclick=place);
 const names=S.wired[I.base]||[],w=I.kind==='wired';
 show(0,`${ART.connect}<h2>Conecte sua caixa</h2><p>Ligue a caixa por Bluetooth, AirPlay ou cabo.</p>${w?`<label class="f">Nome da caixa, se você usa mais de uma (opcional)<input type="text" id="wnew" maxlength="30" value="${esc(S.alias[I.base]?S.alias[I.base].name:'')}" placeholder="Ex.: caixa da sala"></label><p class="soft" style="margin-top:12px">Deixe o volume do aparelho e o da caixa em cerca de 60%. Não mexa durante a medição.</p>`:''}<p class="soft warn" style="margin-top:12px">Use caixas de som. Não faça a calibração com fones no ouvido.</p><div class="foot"><button class="main" id="next">Continuar</button></div>`);
 $('next').onclick=()=>{if(w){const n=$('wnew').value.trim();if(n||S.alias[I.base]){useWired(n);G.key=I.key}}place()};
}
function place(){G.at='';
 show(1,`${SCENE}<h2>Posicione assim</h2><ul><li>Caixa no lugar de sempre, em uma mesa firme, virada para você.</li><li>Você a <b>1 metro</b>, com o celular na altura dos ouvidos.</li><li>A <b>parte de baixo</b> do celular aponta para a caixa.</li><li>Silêncio: pause a música, a TV e o ventilador.</li></ul><p class="soft" style="margin-top:8px">Vai tocar um chiado. Leva 2 minutos. Permita o microfone quando o navegador pedir.</p><div class="foot"><button class="main" id="next">Estou pronto</button></div>`);
 $('next').onclick=()=>{AE.setVolume(G.vol);G.n=0;G.step=0;G.list=[];S.mode='global';ready()};
}
// Centro, prova de que o EQ chega à caixa, esquerda, direita e conferência final no centro.
const STEPS=[{p:0},{p:0,probe:true},{p:1},{p:2},{p:3,check:true}];
function ready(note){
 const k=G.step,s=STEPS[k],p=s.probe?['Continue no mesmo lugar','O som do teste vai mudar. É de propósito.']:PLACE[s.p],at=Math.min(5,k+1),g=G;let t=k&&!s.probe?6:4;clearInterval(G.timer);
 if(s.probe){S.trial={pre:0,g:PROBE};S.on=true;AE.power(true);send()}
 show(at,`${ART.pos(s.p%3)}${note?`<p id="prob">${esc(note)}</p>`:''}<h2>${p[0]}</h2><p style="font-size:17px">${p[1]}</p><p class="count" id="cd">${t}</p>`);
 G.timer=setInterval(()=>{t--;if($('cd'))$('cd').textContent=t;if(t>0)return;clearInterval(g.timer);
  if(I.key!==g.key)return stuck('A caixa desconectou. Conecte de novo e toque em Continuar.');
  show(at,`${ART.pos(s.p%3)}<h2 id="mt">Fique parado</h2><p style="font-size:17px" id="ms">Ouvindo o silêncio da sala.</p><div class="bar"><i id="mb"></i></div><p class="soft">Medição ${k+1} de 5</p>`);
  S.testing=true;for(const d of Object.values(S.devices))put(d);send();g.wait=setTimeout(()=>{if(G===g)AE.measure(!!(s.probe||s.check))},250)},1000);
}
function stuck(m){show(Math.min(5,G.step+1),`<div style="margin:auto 0"><h2>Preciso da sua ajuda</h2><p style="font-size:17px">${esc(m)}</p></div><div class="foot"><button class="main" id="next">Continuar</button></div>`);$('next').onclick=()=>{G.tries=0;if(I.key===G.key)ready();else connect()}}
function result(r){
 if(!G||!G.cal)return;const s=STEPS[G.step];if(!s.probe||r.error===undefined)plain();else{delete S.testing;send()}
 // Corrige sozinho o que der: volume baixo, volume alto ou uma medição ruim.
 const m={db:r.db,ok:r.ok},bad=r.error!==undefined?r.error:r.key!==G.key?'A caixa desconectou durante a medição.':!C.combine([m])?'fraco':null;
 if(bad!==null){
  if(bad==='')return stuck('A medição foi interrompida. Deixe o app aberto até terminar.');
  const low=/Quase não ouvi|fraco/.test(bad),high=/alto demais/.test(bad);
  if((low||high)&&G.tries<3&&(high||G.vol<.8)){G.tries++;G.vol=Math.max(.2,Math.min(.8,G.vol+(high?-.12:.12)));AE.setVolume(G.vol);
   if(!s.check){G.step=0;G.list=[]}return ready(high?'Estava alto demais. Abaixei o som do teste e vou repetir.':'Estava baixo demais. Aumentei o som do teste e vou repetir.')}
  return stuck(low?'Ouvi a caixa muito fraca. Aproxime-se, confira se nada tampa o microfone, embaixo do celular, e faça silêncio.':bad);
 }
 G.tries=0;
 if(s.check)return finish(m);
 if(s.probe){
  const v=C.verify(C.combine([G.list[0]]),C.combine([m]),PROBE);G.slope=v.slope;
  if(v.state==='ok'){G.proved=true;G.step++;return ready()}
  if(v.state==='unknown'&&!G.again){G.again=true;return ready('Houve ruído ou movimento. Vou repetir só esta parte.')}
  if(S.mode==='global'){S.mode='players';G.again=false;send();return ready('A mudança não chegou ao microfone. Vou repetir.')}
  return blocked(false);
 }
 if(!G.step)G.ref=r.vol;G.list.push(m);G.step++;
 return STEPS[G.step].check?apply():ready();
}
function apply(){
 const m=C.combine(G.list);if(!m){G.step=0;G.list=[];return ready('As posições ficaram muito diferentes. Vamos repetir, sempre a 1 metro.')}
 edit(d=>{Object.assign(d,{...NEW(),measured:m,first:G.list[0],check:'ok',date:new Date().toLocaleDateString('pt-BR')});if(G.ref!==null&&G.ref!==undefined)d.volRef=G.ref;delete d.live});
 S.on=true;send();AE.power(true);ready();
}
const warnMissed=()=>{const r=C.missed(dev().measured);return r.length?`<p class="warn" id="missed" style="margin-top:14px">O microfone não captou bem ${C.listed(r)}, então essa parte ficou sem correção. Meça de novo em silêncio, com o celular mais perto da caixa.${r[0]==='os graves'?' Se a caixa for pequena, o grave pode ser o limite dela.':''}</p>`:''},recal=()=>{quit();setTimeout(()=>($('auto')||$('again')).click(),50)};
function finish(m){
 const a=C.combine([dev().first]),b=C.combine([m]),e1=C.error(a,'natural'),e2=C.error(b,'natural'),better=e2<e1-.2,pl=S.mode==='players';
 AE.setVolume(G.old>0?G.old:.5);
 show(5,`<div style="margin:auto 0;text-align:center"><h2 style="font-size:30px">Tudo pronto!</h2><p style="font-size:18px">O microfone confirmou que a melhoria chega à caixa. ${better?'O som ficou mais equilibrado.':e1<2?'Sua caixa já era equilibrada, então a mudança é leve.':'Compare com o bypass e fique com o que preferir.'}</p><div class="stat" style="text-align:left"><div><span class="soft">Desvio antes</span><b>${br(e1.toFixed(1))} dB</b></div><div><span class="soft">Desvio depois</span><b class="${better?'ok':''}">${br(e2.toFixed(1))} dB</b></div></div><p class="soft" style="margin-top:14px">${pl?'Agora escolha suas músicas e compare com o bypass.':'Agora escolha suas músicas e compare com o bypass.'}</p>${warnMissed()}</div><div class="foot"><button class="main" id="next">Escolher músicas</button>${C.missed(dev().measured).length?'<button id="redo">Medir de novo</button>':''}<button id="seef">Ver a correção sugerida</button><button id="later">Agora não</button></div>`);
 G.finished=true;$('seef').onclick=()=>{quit();S.step2=true;send();setTimeout(()=>helloFix(),60)};if($('redo'))$('redo').onclick=recal;$('next').onclick=()=>{quit();AE.playerOpen()};$('later').onclick=quit;
}
// ---------- Prova com a música da pessoa ----------
$('try').onclick=openTry;$('local').onclick=()=>{S.mode='players';send();AE.playerOpen()};
function openTry(){
 if(!S.on)return;if(mon)AE.monitor(false);if(bypass){bypass=false;AE.bypass(false)}G={try:true,key:I.key,timer:0};$('guide').classList.add('on');askMusic();
}
function askMusic(){
 show(0,`${ART.volume.replace('volume em 60%','')}<h2>Toque uma música</h2><ul><li>Abra seu app de música, dê play e volte aqui.</li>${S.mode==='players'?'<li><b>Antes, feche o app de música e abra de novo.</b></li>':''}<li>Vou deixar o som <b>abafado</b> por uns segundos, de propósito.</li></ul><div class="foot"><button class="main" id="next">A música está tocando</button></div>`);
 $('next').onclick=()=>{const g=G;let i=0;show(3,'<div style="margin:auto 0;text-align:center"><h2 id="tt" style="font-size:34px"></h2><p style="font-size:18px">Ouça com atenção.</p></div>');
  const turn=()=>{if(G!==g)return;if(i===5)return askHeard();const off=i%2;$('tt').textContent=off?'Abafado':'Normal';if(off)S.trial={pre:0,g:MUFFLE};else delete S.trial;send();i++;g.wait=setTimeout(turn,2500)};turn()};
}
function askHeard(){delete S.trial;send();
 show(4,`<div style="margin:auto 0;text-align:center"><h2 style="font-size:28px">O som ficou abafado, como atrás de uma porta?</h2></div><div class="foot"><button class="main" id="yes1">Sim, mudou bem</button><button id="no1">Não mudou</button><button id="rep">Ouvir de novo</button></div>`);
 $('rep').onclick=askMusic;
 $('yes1').onclick=()=>{edit(d=>d.check='ok');show(5,`<div style="margin:auto 0;text-align:center"><h2 style="font-size:28px">Está funcionando</h2><p style="font-size:17px">O maior ajuste agora é de ${biggest()}. O bypass mantém o volume parecido, então a diferença aparece no equilíbrio entre graves, voz e agudos, não na altura do som.</p></div><div class="foot"><button class="main" id="next">Concluir</button></div>`);$('next').onclick=quit};
 $('no1').onclick=()=>{if(S.mode==='global'){S.mode='players';send();askMusic();$('step').querySelector('h2').textContent='Vou tentar outro modo'}else blocked(true)};
}
function blocked(music){
 edit(d=>d.check='none');const live=AE.hasLive();delete S.trial;send();if(G.cal)AE.setVolume(G.old>0?G.old:.5);
 show(5,`<h2 style="margin-top:20px">${music?'Seu app de música não aceita o EQ':'A correção não chegou à caixa'}</h2><p style="font-size:17px">Tente nesta ordem e teste de novo:</p><ul style="margin-top:10px">${live?'<li><b>Desligue o AutoEQ Live</b>, que usa o mesmo equalizador.</li>':''}<li>Confira se o som sai pela caixa, e não pelo aparelho.</li><li>Aumente o volume e aproxime o aparelho.</li><li>Feche outros apps que usam o microfone.</li></ul><div class="foot">${live?'<button class="main" id="ol">Abrir o AutoEQ Live</button>':''}<button class="main" id="re">Testar de novo</button><button id="dg">Copiar diagnóstico</button></div>`);
 G.finished=true;if(live)$('ol').onclick=()=>AE.openLive();
 $('re').onclick=()=>{const cal=G.cal;S.mode='global';send();quit();if(cal&&!ready_())openGuide();else{S.on=true;send();AE.power(true);openTry()}};
 $('dg').onclick=()=>{AE.copy(AE.diag()+'\nmodo '+S.mode+' prova '+(G.slope??'—')+' saida '+I.kind+' volume '+I.vol);toast('Diagnóstico copiado. Cole na conversa comigo.')};
}
function quit(){
 if(!G)return;const g=G;clearInterval(g.timer);clearTimeout(g.wait);AE.cancel();if(g.ac)g.ac.close();G=null;$('guide').classList.remove('on');plain();
 if(g.cal){if(!g.finished&&g.old>0)AE.setVolume(g.old);if(!g.wasOn&&!ready_()){S.on=false;send();AE.power(false)}}
 if(S.on&&ready_())start();else draw();
 if(g.cal||g.try)setTimeout(()=>{if(!G&&ready_()&&window.helloNext)helloNext()},400);
}
$('quit').onclick=quit;
window.onNative=(type,o)=>{
 if(type==='info'){
  const was=I.key;I=o;if(!!o.on!==!!S.on&&!o.running)S.on=!!o.on;if(o.status&&o.status.bypass!==undefined)bypass=o.status.bypass;
  if(was!==I.key){L.reset();if(G&&G.at==='connect')return connect();if(G&&G.hear)quit();if(!G&&S.on){if(ready_()&&!mon)AE.monitor(true);else if(!ready_()&&mon)AE.monitor(false)}}
  draw();
 }else if(type==='step'){if($('mb')){$('mb').style.width=o.p+'%';if(o.stage==='play'){$('mt').textContent='Medindo a caixa';$('ms').textContent='Continue parado.'}}}
 else if(type==='result')result(o);
 else if(type==='monitor'){if(o.error)monErr=o.error;setMon(!!o.on&&!o.error)}
 else if(type==='resume'){S={...S,...read(AE.load(),S)};L.reset();if(S.on&&ready_()&&!G)AE.monitor(true);draw()}
 else if(type==='saved')toast('Arquivo salvo.');
 else if(type==='player'){if(o.error)toast(o.error)}
 else if(type==='file'){if(o.error)return toast(o.error);try{const e=C.parseExam(o.text);setAll(s=>{s.exam=e;s.examSrc='file';s.examOn=C.hearing(e).pairs>=3});toast('Audiometria carregada.')}catch(e){toast(e.message)}}
};
for(const d of Object.values(S.devices))put(d);send();AE.wasLive();draw();addEventListener('load',draw);
if(S.on&&ready_())AE.monitor(true);
