/**
 * Original, locally modelled sound colours for Notification Ninja. These are
 * stylised string, breath, membrane and bowl models, not recorded instruments
 * and not samples of anyone else's performance.
 */
export const DOJO_INSTRUMENT_IDS=Object.freeze(['koto','shamisen','shakuhachi','taiko','wood','rin','pulse','wind']);
export const DOJO_INSTRUMENT_LIMITS=Object.freeze({maxEntries:48,maxBytes:24*1024*1024,durationQuantumSeconds:.05,maxSeconds:3,maxSampleRate:96000,peak:.8});
const ids=new Set(DOJO_INSTRUMENT_IDS),caches=new WeakMap();
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const finite=(value,fallback)=>typeof value==='number'&&Number.isFinite(value)?value:fallback;
const frequency=midi=>440*2**((midi-69)/12);
// Linear interpolation keeps the original smooth spectra while avoiding many
// expensive transcendental calls when a new natural tail is rendered on a frame.
const waveSize=8192,waveScale=waveSize/(Math.PI*2),wave=new Float64Array(waveSize);
for(let i=0;i<waveSize;i++)wave[i]=Math.sin(i/waveScale);
function sine(phase){const at=phase*waveScale,whole=Math.floor(at),a=wave[whole&(waveSize-1)];return a+(wave[(whole+1)&(waveSize-1)]-a)*(at-whole);}
function hash(value){let n=2166136261;for(const letter of value){n^=letter.charCodeAt(0);n=Math.imul(n,16777619);}return n>>>0;}
function random(seed){let n=seed||0x92d68ca2;return ()=>{n^=n<<13;n^=n>>>17;n^=n<<5;return ((n>>>0)/4294967296)*2-1;};}
function optionsFor(instrument,options={}){
 const id=typeof instrument==='string'&&ids.has(instrument)?instrument:'koto';
 const rate=Math.round(clamp(finite(options.sampleRate,48000),8000,DOJO_INSTRUMENT_LIMITS.maxSampleRate));
 const midi=clamp(finite(options.midi,62),24,90),duration=clamp(finite(options.duration,1),.04,DOJO_INSTRUMENT_LIMITS.maxSeconds);
 const seed=Number.isInteger(options.seed)?options.seed>>>0:hash(id+':'+midi.toFixed(3));
 return {id,rate,midi,duration,seed};
}
function finish(samples,rate){
 let sum=0;for(const value of samples)sum+=value;const dc=sum/samples.length,attack=Math.max(2,Math.round(rate*.0015)),tail=Math.min(Math.round(rate*.06),Math.floor(samples.length*.3));
 let peak=0;
 for(let i=0;i<samples.length;i++){
  // Only the short edge regions need trigonometry; the middle is already one.
  const a=i<attack?Math.sin(i/attack*Math.PI/2)**2:1,remaining=samples.length-1-i;
  const r=remaining<tail?Math.sin(remaining/Math.max(1,tail)*Math.PI/2)**2:1;
  samples[i]=(samples[i]-dc)*a*r;peak=Math.max(peak,Math.abs(samples[i]));
 }
 // Leave one Float32 rounding margin so the stored PCM never exceeds .8.
 const gain=peak>0?(DOJO_INSTRUMENT_LIMITS.peak-1e-7)/peak:0;
 for(let i=0;i<samples.length;i++)samples[i]*=gain;
 // A short, genuinely silent terminal region avoids a discontinuity on stop().
 samples.fill(0,Math.max(0,samples.length-Math.min(32,Math.floor(samples.length*.02))));
 samples[0]=0;
 return samples;
}

/** Deterministic PCM; safe to use in OfflineAudioContext or a Node sound test. */
export function synthesizeDojoInstrument(instrument,options={}){
 const {id,rate,midi,duration,seed}=optionsFor(instrument,options),length=Math.max(8,Math.ceil(rate*duration)),samples=new Float32Array(length),rng=random(seed),hz=frequency(midi),tau=Math.PI*2;
 if(id==='koto'||id==='shamisen'){
  // A noisy string excitation travels around a short lossy delay line. Pick
  // position and decay create the pluck, rather than a naked sine/arpeggio beep.
  const period=Math.max(3,Math.round(rate/hz-.5)),string=new Float64Array(period),raw=new Float64Array(period),pick=Math.max(1,Math.round(period*(id==='koto'?.18:.11)));
  for(let i=0;i<period;i++)raw[i]=rng();
  for(let i=0;i<period;i++)string[i]=raw[i]-.7*raw[(i+pick)%period];
  let position=0,previous=0,body=0,attack=1,decay=1,bridgeDecay=1;
  const attackStep=Math.exp(-1/(rate*(id==='koto'?.0025:.0018))),decayStep=Math.exp(-1/(rate*(id==='koto'?.66:.35))),bridgeStep=Math.exp(-23/rate);
  for(let i=0;i<length;i++){
   const time=i/rate,value=string[position],next=(position+1)%period;
   // Averaging with the previous sample adds the half-sample string delay
   // accounted for above, keeping the pluck in tune with the breath and bowl.
   string[position]=(value+previous)*.5*(id==='koto'?.9997:.9975);previous=value;position=next;
   body+=.045*(value-body);
   const envelope=(1-attack)*decay;
   const bridge=(sine(tau*hz*2.003*time)*.11+sine(tau*196*time)*.08)*bridgeDecay;
   samples[i]=(value*(id==='koto'?.8:.96)+body*.22+bridge)*envelope;
   attack*=attackStep;decay*=decayStep;bridgeDecay*=bridgeStep;
  }
 }else if(id==='shakuhachi'){
  let phase=0,low=0,air=0,vibratoAttack=1,bend=1,attack=1;
  const vibratoStep=Math.exp(-4/rate),bendStep=Math.exp(-24/rate),attackStep=Math.exp(-1/(rate*.075));
  const lowAlpha=1-Math.exp(-tau*460/rate),airAlpha=1-Math.exp(-tau*Math.min(3700,rate*.35)/rate);
  for(let i=0;i<length;i++){
   const time=i/rate,vibrato=sine(tau*5.15*time)*.0042*(1-vibratoAttack);
   phase+=tau*hz*(1+vibrato-.014*bend)/rate;
   const n=rng();low+=lowAlpha*(n-low);air+=airAlpha*((n-low)-air);
   const release=clamp((duration-time)/Math.min(.4,duration*.42),0,1),breath=(.88+.09*sine(tau*3.1*time)+.03*sine(tau*.73*time));
   samples[i]=(sine(phase)*.71+sine(2*phase+.3)*.13+sine(3*phase)*.04+air*.22)*(1-attack)*sine(release*Math.PI/2)*breath;
   vibratoAttack*=vibratoStep;bend*=bendStep;attack*=attackStep;
  }
 }else if(id==='taiko'){
  const base=clamp(hz,48,105),bendStep=Math.exp(-36/rate),d1Step=Math.exp(-5.5/rate),d2Step=Math.exp(-11/rate),d3Step=Math.exp(-16/rate),d4Step=Math.exp(-23/rate),noiseStep=Math.exp(-55/rate),attackStep=Math.exp(-1100/rate);
  let phase=0,noiseLow=0,bend=1,d1=1,d2=1,d3=1,d4=1,noiseDecay=1,attack=1;
  for(let i=0;i<length;i++){
   phase+=tau*base*(1+.66*bend)/rate;
   noiseLow+=.18*(rng()-noiseLow);
   const membrane=sine(phase)*d1+.37*sine(phase*1.52)*d2+.18*sine(phase*2.18)*d3+.09*sine(phase*2.67)*d4;
   samples[i]=(membrane+noiseLow*.45*noiseDecay)*(1-attack);
   bend*=bendStep;d1*=d1Step;d2*=d2Step;d3*=d3Step;d4*=d4Step;noiseDecay*=noiseStep;attack*=attackStep;
  }
 }else if(id==='wood'){
  const base=clamp(hz,260,850),d1Step=Math.exp(-62/rate),d2Step=Math.exp(-88/rate),d3Step=Math.exp(-105/rate),noiseStep=Math.exp(-100/rate),attackStep=Math.exp(-1800/rate);
  let noiseLow=0,d1=1,d2=1,d3=1,noiseDecay=1,attack=1;
  for(let i=0;i<length;i++){
   const time=i/rate,n=rng();noiseLow+=.35*(n-noiseLow);
   samples[i]=(sine(tau*base*1.31*time)*.62*d1+sine(tau*base*2.17*time)*.28*d2+sine(tau*base*3.73*time)*.1*d3+(n-noiseLow)*.18*noiseDecay)*(1-attack);
   d1*=d1Step;d2*=d2Step;d3*=d3Step;noiseDecay*=noiseStep;attack*=attackStep;
  }
 }else if(id==='rin'){
  const d1Step=Math.exp(-1.8/rate),d2Step=Math.exp(-4.6/rate),d3Step=Math.exp(-9/rate),attackStep=Math.exp(-210/rate);let d1=1,d2=1,d3=1,attack=1;
  for(let i=0;i<length;i++){
   const time=i/rate;
   samples[i]=(sine(tau*hz*time+.0015*sine(tau*.8*time))*.75*d1+sine(tau*hz*2.71*time)*.2*d2+sine(tau*hz*5.82*time)*.05*d3)*(1-attack);
   d1*=d1Step;d2*=d2Step;d3*=d3Step;attack*=attackStep;
  }
 }else if(id==='pulse'){
  const attackStep=Math.exp(-130/rate),decayStep=Math.exp(-9.5/rate);let phase=0,filter=0,attack=1,decay=1;
  for(let i=0;i<length;i++){
   phase+=tau*hz/rate;
   const string=sine(phase)+.17*sine(phase*3)+.045*sine(phase*5);filter+=.14*(string-filter);
   samples[i]=filter*(1-attack)*decay;attack*=attackStep;decay*=decayStep;
  }
 }else if(id==='wind'){
  let broad=0,slow=0;
  for(let i=0;i<length;i++){
   const time=i/rate;slow+=.004*(rng()-slow);broad+=.12*(rng()-broad);
   const envelope=sine(Math.PI*time/duration)**2;
   samples[i]=(broad*.35+slow*.65)*envelope*(.82+.18*sine(tau*.63*time));
  }
 }
 return finish(samples,rate);
}

/**
 * Construct one unstarted source for the caller's voice tracker. The caller
 * owns destination, velocity gain, scheduling, stop and disconnect. Velocity
 * must be applied once by that gain, never again to the cached PCM.
 */
export function createDojoInstrumentSource(context,event={}){
 if(!context||typeof context.createBuffer!=='function'||typeof context.createBufferSource!=='function')throw new TypeError('An existing AudioContext is required.');
 const spec=optionsFor(event.instrument,{...event,sampleRate:context.sampleRate});
 // Tempo and Open Run pace remain exact in the transport. Rendering a held
 // note to nearby 50ms lengths prevents each tiny pace change filling the cache.
 const quantum=DOJO_INSTRUMENT_LIMITS.durationQuantumSeconds;
 spec.duration=clamp(Math.round(spec.duration/quantum)/(1/quantum),quantum,DOJO_INSTRUMENT_LIMITS.maxSeconds);
 const key=[spec.id,spec.midi.toFixed(3),spec.duration.toFixed(2),spec.seed].join(':');
 let cache=caches.get(context);if(!cache){cache={buffers:new Map(),bytes:0,generated:0,reused:0,sampleRate:spec.rate};caches.set(context,cache);}
 let buffer=cache.buffers.get(key);
 if(buffer){cache.buffers.delete(key);cache.buffers.set(key,buffer);cache.reused++;}
 else{
  const samples=synthesizeDojoInstrument(spec.id,{midi:spec.midi,duration:spec.duration,sampleRate:spec.rate,seed:spec.seed});
  buffer=context.createBuffer(1,samples.length,spec.rate);
  if(typeof buffer.copyToChannel==='function')buffer.copyToChannel(samples,0);else buffer.getChannelData(0).set(samples);
  cache.buffers.set(key,buffer);cache.bytes+=buffer.length*4;cache.generated++;
  while(cache.buffers.size>DOJO_INSTRUMENT_LIMITS.maxEntries||cache.bytes>DOJO_INSTRUMENT_LIMITS.maxBytes){
   const oldest=cache.buffers.keys().next().value,removed=cache.buffers.get(oldest);
   cache.bytes-=removed.length*4;cache.buffers.delete(oldest);
  }
 }
 const source=context.createBufferSource();source.buffer=buffer;
 return {source,duration:buffer.length/buffer.sampleRate,instrument:spec.id};
}
export function getDojoInstrumentCacheStats(context){const cache=caches.get(context);return {entries:cache?.buffers.size||0,bytes:cache?.bytes||0,generated:cache?.generated||0,reused:cache?.reused||0,maxEntries:DOJO_INSTRUMENT_LIMITS.maxEntries,maxBytes:DOJO_INSTRUMENT_LIMITS.maxBytes,durationQuantumSeconds:DOJO_INSTRUMENT_LIMITS.durationQuantumSeconds,sampleRate:cache?.sampleRate||null};}
export function releaseDojoInstrumentCache(context){return caches.delete(context);}
