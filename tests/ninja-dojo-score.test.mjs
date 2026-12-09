import test from 'node:test';
import assert from 'node:assert/strict';
import {DOJO_SCORE_IDENTITY,DOJO_SCORE_STYLES,dojoScoreStyle,getDojoScoreStep} from '../notification-ninja/src/dojo-score.js';
import {DOJO_INSTRUMENT_IDS,DOJO_INSTRUMENT_LIMITS,synthesizeDojoInstrument,createDojoInstrumentSource,getDojoInstrumentCacheStats,releaseDojoInstrumentCache} from '../notification-ninja/src/dojo-instruments.js';

const sequence=(id,options={})=>Array.from({length:256},(_,step)=>getDojoScoreStep(id,step,options));
const tonal=new Set(['koto','shamisen','shakuhachi','rin','pulse']);
const energy=samples=>Math.sqrt(samples.reduce((sum,value)=>sum+value*value,0)/samples.length);

test('all six authored arrangements share the five-note palette through a full sixteen-bar question and answer',()=>{
 assert.equal(DOJO_SCORE_IDENTITY.bars*DOJO_SCORE_IDENTITY.eighthsPerBar,DOJO_SCORE_IDENTITY.phraseSteps);
 assert.equal(DOJO_SCORE_IDENTITY.phraseSteps,128);assert.equal(DOJO_SCORE_IDENTITY.maxRepeatSteps,256);
 assert.equal(Object.keys(DOJO_SCORE_STYLES).length,6);
 const unique=new Set(),counts={};
 for(const id of Object.keys(DOJO_SCORE_STYLES)){
  const plan=sequence(id);unique.add(JSON.stringify(plan));counts[id]=plan.flat().length;
  for(const [step,events]of plan.entries()){
   assert(events.length<=5,'A musical step leaves headroom for swipe effects');
   for(const event of events){assert(DOJO_INSTRUMENT_IDS.includes(event.instrument));assert(Number.isFinite(event.duration)&&event.duration>=.045&&event.duration<=2.8);assert(event.velocity>0&&event.velocity<=.5);assert(event.offset>=0&&event.offset<=.08);assert(event.midi>=24&&event.midi<=90);
    if(tonal.has(event.instrument))assert(DOJO_SCORE_IDENTITY.pitchClasses.includes(event.midi%12),id+' keeps the shared pentatonic palette');}
   assert.deepEqual(events,getDojoScoreStep(id,step),'Score planning is deterministic');
  }
  for(const offset of [16,32,64])assert.notDeepEqual(plan.slice(0,offset),plan.slice(offset,offset*2),id+' is not an old short arpeggio loop');
  assert(plan.some(events=>events.length===0),'Rests leave room for gameplay');
  const distinctBars=new Set(Array.from({length:16},(_,bar)=>JSON.stringify(plan.slice(bar*8,bar*8+8))));
  assert(distinctBars.size>=12,id+' varies its authored bars');
  if(id==='menu'||id==='sleep')assert.deepEqual(plan.slice(0,128),plan.slice(128),'Sparse arrangements keep the sixteen-bar form');
  else assert.notDeepEqual(plan.slice(0,128),plan.slice(128),'Active arrangements answer with an alternate phrase');
 }
 assert.equal(unique.size,5,'Master shares its currently selected dojo arrangement');assert(counts.sleep<counts.menu&&counts.menu<counts.study&&counts.study<counts.gaming);
 assert.equal(dojoScoreStyle('sleep').bpm,68);assert.equal(dojoScoreStyle('boss').bpm,116);
});

test('all world and Master contexts leave room for effects even with flow and overlapping natural tails',()=>{
 let maximumStep=0,maximumVoices=0;
 for(const id of Object.keys(DOJO_SCORE_STYLES))for(const context of ['study','gaming','sleep'])for(const flow of [false,true])for(const pace of [1,1.18]){
  const style=dojoScoreStyle(id,{context}),events=sequence(id,{context,flow,pace}).flatMap((step,index)=>{
   maximumStep=Math.max(maximumStep,step.length);
   return step.map(event=>({start:index*30/style.bpm/pace+event.offset,duration:event.duration}));
  }).sort((a,b)=>a.start-b.start);
  let active=[];
  for(const event of events){active=active.filter(end=>end>event.start);active.push(event.start+event.duration);maximumVoices=Math.max(maximumVoices,active.length);}
  assert(events.length>0);
 }
 assert.equal(maximumStep,4,'The densest authored beat remains bounded');
 assert(maximumVoices<=8,'Natural tails preserve headroom for gameplay voices');
});

test('master follows the actual context and malformed style inputs cannot escape the authored planner',()=>{
 for(const context of ['study','gaming','sleep'])assert.deepEqual(sequence('master',{context}),sequence(context));
 assert.notDeepEqual(sequence('master',{context:'study'}),sequence('master',{context:'sleep'}));
 for(const id of ['__proto__','constructor',null,42])assert.deepEqual(sequence(id),sequence('study'));
 for(const context of ['__proto__','constructor',null,42])assert.deepEqual(sequence('master',{context}),sequence('study'));
 assert.deepEqual(sequence('study',{boss:true}),sequence('boss'));
 for(const value of [-1,NaN,Infinity,'17',Number.MAX_SAFE_INTEGER+1])assert.deepEqual(getDojoScoreStep('study',value),getDojoScoreStep('study',0));
 const before=JSON.stringify(DOJO_SCORE_STYLES);sequence('gaming',{flow:true,pace:1.18});assert.equal(JSON.stringify(DOJO_SCORE_STYLES),before);
 const base=sequence('gaming'),flow=sequence('gaming',{flow:true});assert(flow.flat().length>base.flat().length);assert(flow.every(events=>events.length<=5));
});

test('eight original PCM instrument models are deterministic, finite, bounded and end in genuine silence',()=>{
 const fingerprints=new Set();
 for(const id of DOJO_INSTRUMENT_IDS){
  const a=synthesizeDojoInstrument(id,{midi:62,duration:.85,sampleRate:24000}),b=synthesizeDojoInstrument(id,{midi:62,duration:.85,sampleRate:24000});
  assert.deepEqual(a,b);assert.equal(a.length,20400);assert(a.every(Number.isFinite));
  let peak=0,sum=0;for(const value of a){peak=Math.max(peak,Math.abs(value));sum+=value;}
  assert(peak>.2&&peak<=DOJO_INSTRUMENT_LIMITS.peak,id+' has a useful but bounded waveform');assert(energy(a)>.015,id+' has real audible energy');assert(Math.abs(sum/a.length)<.004,id+' has no sustained DC offset');
  assert.equal(a[0],0);assert(a.slice(-32).every(value=>value===0));
  fingerprints.add(Array.from(a.slice(200,225)).map(value=>value.toFixed(5)).join(','));
 }
 assert.equal(fingerprints.size,8,'Different names cannot hide the same oscillator sample');
 assert.deepEqual(synthesizeDojoInstrument('__proto__',{duration:.2}),synthesizeDojoInstrument('koto',{duration:.2}));
 assert.equal(synthesizeDojoInstrument('wind',{duration:Infinity,sampleRate:NaN}).length,48000);
 assert.equal(synthesizeDojoInstrument('wind',{duration:999,sampleRate:1000000}).length,DOJO_INSTRUMENT_LIMITS.maxSeconds*DOJO_INSTRUMENT_LIMITS.maxSampleRate);
});

test('natural envelopes separate plucked strings, sustained breath and membrane decays instead of interchangeable beeps',()=>{
 const a=synthesizeDojoInstrument('koto',{midi:62,duration:1.2,sampleRate:24000}),b=synthesizeDojoInstrument('shamisen',{midi:62,duration:1.2,sampleRate:24000}),flute=synthesizeDojoInstrument('shakuhachi',{midi:62,duration:1.2,sampleRate:24000}),drum=synthesizeDojoInstrument('taiko',{midi:38,duration:1.2,sampleRate:24000});
 const rms=(samples,from,to)=>energy(samples.slice(Math.floor(from*24000),Math.floor(to*24000)));
 assert(rms(a,.1,.3)>rms(a,.8,1.05)*2,'A plucked string rings down naturally');
 assert(rms(b,.65,.9)<rms(a,.65,.9),'The bridge-struck shamisen model is shorter and drier');
 assert(rms(flute,.5,.75)>rms(a,.5,.75)*2,'Breath supports a sustained phrase');
 assert(rms(drum,.03,.15)>rms(drum,.7,.95)*5,'Taiko membrane subsides after its strike');
 const wood=synthesizeDojoInstrument('wood',{duration:1.2,sampleRate:24000}),bowl=synthesizeDojoInstrument('rin',{duration:1.2,sampleRate:24000}),pulse=synthesizeDojoInstrument('pulse',{duration:1.2,sampleRate:24000}),wind=synthesizeDojoInstrument('wind',{duration:1.2,sampleRate:24000});
 assert(rms(wood,.005,.04)>rms(wood,.2,.3)*100,'Wood has a dry, short strike');
 assert(rms(bowl,.5,.75)>rms(pulse,.5,.75)*10,'The temple bowl rings beyond the soft bass pulse');
 assert(rms(pulse,.03,.15)>rms(pulse,.7,.95)*10,'The pulse settles after a rounded attack');
 assert(rms(wind,.4,.7)>rms(wind,.02,.1)*5,'Air swells through a phrase instead of striking');
});

// Goertzel measures energy at an audible frequency without depending on the
// implementation's oscillators or storing a copy of the generated waveform.
function spectralPower(samples,hz,rate=24000){
 const start=Math.floor(rate*.03),end=Math.floor(rate*.5),length=end-start,coefficient=2*Math.cos(2*Math.PI*hz/rate);
 let a=0,b=0,c=0;
 for(let i=start;i<end;i++){const window=.5-.5*Math.cos(2*Math.PI*(i-start)/length);a=samples[i]*window+coefficient*b-c;c=b;b=a;}
 return (b*b+c*c-coefficient*b*c)/(length*length);
}
test('the eight audible colours retain different string, breath, membrane, wood, bowl and air spectra',()=>{
 const pcm=Object.fromEntries(DOJO_INSTRUMENT_IDS.map(id=>[id,synthesizeDojoInstrument(id,{midi:62,duration:1.2,sampleRate:24000})])),hz=440*2**((62-69)/12);
 const power=(id,f)=>spectralPower(pcm[id],f),rough=id=>{let difference=0,total=0;for(let i=1;i<pcm[id].length;i++){difference+=(pcm[id][i]-pcm[id][i-1])**2;total+=pcm[id][i]**2;}return difference/total;};
 for(const id of ['koto','shamisen'])assert(power(id,hz)>power(id,hz*1.35)*100,id+' has a tuned string mode');
 assert(rough('shamisen')>rough('koto')*1.25,'Shamisen has a brighter bridge strike');
 assert(power('shakuhachi',hz)>power('shakuhachi',hz*2.71)*1000,'The breath voice retains a clear fundamental');
 assert(rough('shakuhachi')>rough('pulse')*3,'Breath adds air around the sustained tone');
 assert(power('taiko',105)>power('taiko',hz)*1000,'The drum carries a low membrane resonance');
 assert(power('wood',hz*1.31)>power('wood',hz)*1000,'Wood carries a short inharmonic resonance');
 assert(power('rin',hz*2.71)>power('rin',hz*3)*1000,'The bowl carries a distinct non-harmonic upper mode');
 assert(power('pulse',hz*3)>power('pulse',hz*2.71)*1000,'The rounded bass retains its odd harmonic');
 assert(rough('wind')>rough('rin')*10,'Moving air remains broadband instead of another pitched bowl');
});

function fakeContext(sampleRate=24000){let started=0,connected=0;return {sampleRate,started:()=>started,connected:()=>connected,
 createBuffer(channels,length,sampleRate){assert.equal(channels,1);const data=new Float32Array(length);return {length,sampleRate,getChannelData:()=>data,copyToChannel:samples=>data.set(samples)};},
 createBufferSource(){return {buffer:null,start(){started++;},connect(){connected++;},stop(){},disconnect(){}};}};}

test('instrument sources are lazy, caller-owned, velocity-independent and held in a bounded context cache',()=>{
 const context=fakeContext();assert.deepEqual(getDojoInstrumentCacheStats(context),{entries:0,bytes:0,generated:0,reused:0,maxEntries:48,maxBytes:24*1024*1024,durationQuantumSeconds:.05,sampleRate:null});
 const first=createDojoInstrumentSource(context,{instrument:'koto',midi:62,duration:.4,velocity:.2}),again=createDojoInstrumentSource(context,{instrument:'koto',midi:62,duration:.4,velocity:.8});
 assert.strictEqual(first.source.buffer,again.source.buffer,'Velocity belongs to the caller gain, not cached samples');assert.notStrictEqual(first.source,again.source);assert.equal(first.duration,.4);assert.equal(context.started(),0);assert.equal(context.connected(),0);
 for(let i=0;i<80;i++)createDojoInstrumentSource(context,{instrument:'wood',midi:40+i*.5,duration:.08});
 const state=getDojoInstrumentCacheStats(context);assert.equal(state.entries,48);assert.equal(state.reused,1);assert.equal(state.generated,81);
 assert(releaseDojoInstrumentCache(context));assert.equal(getDojoInstrumentCacheStats(context).entries,0);assert(first.source.buffer.getChannelData(0).some(value=>value!==0),'Existing owned sources retain their buffers until released by the engine');
 assert.throws(()=>createDojoInstrumentSource(null),/existing AudioContext/);
});

test('render-duration buckets absorb small pace changes while transport events retain their exact timing',()=>{
 const context=fakeContext(44100),event={instrument:'shakuhachi',midi:74,duration:.401},a=createDojoInstrumentSource(context,event),b=createDojoInstrumentSource(context,{...event,duration:.422}),c=createDojoInstrumentSource(context,{...event,duration:.431});
 assert.strictEqual(a.source.buffer,b.source.buffer);assert.notStrictEqual(a.source.buffer,c.source.buffer);
 assert.equal(event.duration,.401,'Rendering does not mutate the caller event');assert.equal(a.duration,a.source.buffer.length/44100);
 const normal=getDojoScoreStep('study',0,{pace:1}),faster=getDojoScoreStep('study',0,{pace:1.001});
 assert.notEqual(normal[0].duration,faster[0].duration,'The score does not quantize the event transport');
 assert.equal(getDojoInstrumentCacheStats(context).reused,1);
 const other=fakeContext(44100);assert.notStrictEqual(createDojoInstrumentSource(other,event).source.buffer,a.source.buffer,'Contexts own separate buffers');
 releaseDojoInstrumentCache(context);releaseDojoInstrumentCache(other);
});

test('long, high-rate buffers obey a byte budget as well as an entry budget and release clears accounting',()=>{
 const context=fakeContext(96000);
 for(let i=0;i<26;i++)createDojoInstrumentSource(context,{instrument:'wind',midi:40+i,duration:3});
 const state=getDojoInstrumentCacheStats(context);
 assert(state.entries<state.maxEntries,'The byte budget evicts before the entry cap');assert(state.bytes<=state.maxBytes);assert(state.bytes>state.maxBytes-3*96000*4);
 assert.equal(state.generated,26);assert.equal(state.bytes,state.entries*3*96000*4);
 releaseDojoInstrumentCache(context);assert.equal(getDojoInstrumentCacheStats(context).bytes,0);assert.equal(getDojoInstrumentCacheStats(context).entries,0);
});
