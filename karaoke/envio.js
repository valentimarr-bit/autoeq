class Envio extends AudioWorkletProcessor{constructor(){super();this.n=Math.round(sampleRate/200);this.b=new Int16Array(this.n);this.i=0}
 process(x){const a=x[0][0];if(a)for(const v of a){this.b[this.i++]=Math.max(-32768,Math.min(32767,Math.round(v*32767)));if(this.i===this.n){this.port.postMessage(this.b);this.b=new Int16Array(this.n);this.i=0}}return true}}
registerProcessor('envio',Envio);
