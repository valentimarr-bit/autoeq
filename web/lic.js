'use strict';
// Faixa do teste, tela de bloqueio e código da assinatura. Igual em todas as versões do AutoEQ.
(()=>{
 if(!window.AE||!AE.lic)return;const q=JSON.parse(AE.lic());if(!q.gate)return;
 const st=document.createElement('style');st.textContent='#licbar{background:#171e28;border-radius:14px;padding:12px 14px;margin:0 0 12px;display:flex;gap:12px;align-items:center;font-size:15px;text-align:left}#licbar span{flex:1;min-width:0}#licbar button{min-height:44px}#licbox{position:fixed;inset:0;background:var(--bg,#0e131a);z-index:20;overflow:auto;display:none}#licbox.on{display:block}#licbox>div{max-width:480px;min-height:100%;margin:auto;padding:28px 20px;display:flex;flex-direction:column;justify-content:center;gap:14px}#licbox h2{font-size:27px;line-height:1.2;margin:0}#licbox p{margin:0;font-size:17px}#licbox input{text-align:center;text-transform:uppercase;letter-spacing:.06em;font-size:18px;user-select:text;-webkit-user-select:text}#licbox .close{align-self:flex-end;padding:0}';document.head.append(st);
 const bar=document.createElement('div'),box=document.createElement('div');bar.id='licbar';box.id='licbox';box.innerHTML='<div role="dialog" aria-labelledby="lich"><button class="close" id="licx">Fechar</button><h2 id="lich"></h2><p id="licp"></p><button class="main" id="licgo"></button><label style="display:grid;gap:6px" class="soft">Código da assinatura<input type="text" id="licin" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX"></label><button id="licok">Usar código</button><p id="licm" role="status" style="font-size:15px"></p></div>';
 bar.innerHTML='<span id="lict"></span><button class="small" id="licb"></button>';document.querySelector('main header').after(bar);document.body.append(box);
 const $=i=>document.getElementById(i),day=s=>new Date(s*1000).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'}),far=()=>L.until-L.now>6e8;let L=q,open=false,was=null;
 $('licb').onclick=()=>{open=true;draw()};$('licx').onclick=()=>{open=false;draw()};$('licgo').onclick=()=>AE.licPage();
 $('licok').onclick=()=>{const c=$('licin').value.replace(/[^a-z0-9]/gi,'');if(c.length!==12){$('licm').textContent='O código tem 12 letras e números.';return}$('licm').textContent='Conferindo.';AE.licCode(c);setTimeout(tick,400)};
 function draw(){
  const left=Math.max(0,Math.ceil((L.end-L.now)/86400)),paid=L.kind==='card'||L.kind==='once',dead=!L.ok;
  bar.style.display=dead||paid&&left>7&&L.kind==='once'&&!open?'none':'';
  $('lict').textContent=paid?(L.kind==='card'?L.ending?'Assinatura cancelada. Vale até '+day(L.until)+'.':'Assinatura ativa.':far()?'Licença sem prazo.':'Licença até '+day(L.until)+'.'):left<=1?'Último dia do teste grátis.':'Teste grátis: faltam '+left+' dias.';
  $('licb').textContent=paid?'Ver':'Assinar';box.classList.toggle('on',dead||open);$('licx').style.display=dead?'none':'';
  $('lich').textContent=dead?(L.kind==='card'?'Preciso confirmar sua assinatura':L.kind==='trial'?'Seu teste grátis acabou':'Sua assinatura acabou'):paid?'Sua assinatura':'Assinar o AutoEQ';
  $('licp').textContent=dead?(L.kind==='card'?'Conecte à internet e abra o AutoEQ de novo. Suas calibrações estão salvas.':'O som não passa mais pelo AutoEQ. Suas calibrações estão salvas e voltam quando você assinar.'):paid?far()?'Sua licença não vence.':'Este aparelho está liberado até '+day(L.until||L.end)+'.':'Você pode assinar agora. Os dias que faltam do teste não se perdem.';
  $('licgo').style.display=L.play||paid&&far()?'none':'';$('licgo').textContent=paid&&!dead?'Gerenciar assinatura':'Ver preços e assinar';if(L.msg)$('licm').textContent=L.msg;
  if(dead&&typeof S==='object'&&S.on){S.on=false;try{send()}catch(e){}AE.monitor(false);AE.power(false);try{window.draw&&window.draw()}catch(e){}}
 }
 function tick(){if(document.hidden)return;const n=JSON.parse(AE.lic());if(was===false&&n.ok){open=false;$('licin').value='';try{toast('Tudo certo. Toque em Ligar.')}catch(e){}}was=n.ok;const k=JSON.stringify({...n,now:0});if(k!==tick.k||n.busy){tick.k=k;L=n;draw()}}
 document.addEventListener('visibilitychange',tick);setInterval(tick,2000);tick();draw();
 const back=window.onBack;window.onBack=()=>{if(open&&L.ok){open=false;draw();return true}return !!(back&&back())};
})();
