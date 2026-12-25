// Cria a letra ouvindo a música, no próprio aparelho. O modelo de reconhecimento vem da internet na primeira vez.
import {pipeline} from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5';
onmessage=async({data:x})=>{
 try{let last=0;const get=d=>pipeline('automatic-speech-recognition','onnx-community/whisper-base',{device:d,dtype:'q8',progress_callback:p=>{if(p.status==='progress'&&p.total>1e6&&performance.now()-last>500){last=performance.now();postMessage({p:'Baixando o reconhecimento de voz: '+Math.round(p.progress)+'%'})}}});
  const a=await get('wasm');const out=[],S=16000,W=28*S;
  for(let i=0;i<x.length;i+=W){postMessage({p:'Ouvindo a música: '+Math.round(100*i/x.length)+'%'});const r=await a(x.subarray(i,Math.min(x.length,i+W)),{return_timestamps:true,language:'portuguese',task:'transcribe'});
   for(const c of r.chunks||[]){const s=c.text.trim();if(!s||/^[\[(♪*]/.test(s))continue;const w=s.split(/\s+/),t0=i/S+(c.timestamp[0]||0),t1=i/S+(c.timestamp[1]||c.timestamp[0]+3);for(let k=0;k<w.length;k+=7)out.push({t:t0+(t1-t0)*k/w.length,s:w.slice(k,k+7).join(' ')})}}
  for(let i=out.length-1;i>2;i--)if(out[i].s===out[i-1].s&&out[i].s===out[i-2].s)out.splice(i,1);postMessage({l:out})
 }catch(e){postMessage({erro:String(e.message||e).slice(0,120)})}
};
