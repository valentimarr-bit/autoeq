'use strict';
// Botão Instalar. No Chrome e no Edge, abre a instalação. No iPhone e no Mac, mostra onde tocar.
(()=>{
 if('serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js',{scope:'../'}).catch(()=>{});
 const b=document.getElementById('inst');if(!b)return;const u=navigator.userAgent,app=matchMedia('(display-mode: standalone)').matches||navigator.standalone;let ev=null;b.hidden=true;if(app)return;
 const ios=/iPhone|iPad|iPod/.test(u)||/Macintosh/.test(u)&&navigator.maxTouchPoints>1,saf=/^((?!chrome|android|crios|fxios|edg).)*safari/i.test(u),how=ios?'No Safari, toque em Compartilhar e depois em Adicionar à Tela de Início.':saf?'No menu Arquivo do Safari, escolha Adicionar ao Dock.':/Android/.test(u)?'No menu do navegador (três pontos), toque em Adicionar à tela inicial ou Instalar app.':'No Chrome ou no Edge, clique no ícone de instalar, no fim da barra de endereço. Se ele não aparecer, abra o menu do navegador e procure Instalar.';
 const show=()=>{b.hidden=false};if(ios||saf||location.hash==='#instalar')show();
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;show()});addEventListener('appinstalled',()=>{b.hidden=true});
 b.onclick=async()=>{if(ev){const e=ev;ev=null;e.prompt();const r=await e.userChoice;if(r.outcome!=='accepted')ev=e;return}let p=document.getElementById('insthow');if(!p){p=document.createElement('p');p.id='insthow';p.setAttribute('role','status');p.style.cssText='background:#2a3a4c;color:#eef5fa;border-radius:12px;padding:12px 14px;margin:8px 0;font-size:15px;grid-column:1/-1;flex-basis:100%';(b.closest('header')||b.parentNode).after(p)}p.textContent=how};
})();
