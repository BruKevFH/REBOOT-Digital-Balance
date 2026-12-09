import {impactSoundProfile} from './impact-feedback.js';
import {DOJO_SCORE_IDENTITY,dojoScoreStyle,getDojoScoreStep} from './dojo-score.js';
import {createDojoInstrumentSource,getDojoInstrumentCacheStats,releaseDojoInstrumentCache} from './dojo-instruments.js';

export const DOJO_AUDIO_LIMITS=Object.freeze({voices:32,musicVoices:20,effectVoices:12,musicBanks:2,crossfadeSeconds:.24,stopFadeSeconds:.008,lookAheadSeconds:.12});
const MASTER_VOLUME=.4,note=midi=>440*2**((midi-69)/12);
function styleFor(state){
  if(['boss','boss-rush'].includes(state.mode)||state.boss?.active)return 'boss';
  if(state.context==='master'||state.levelIndex===3)return 'master';
  if(['study','gaming','sleep'].includes(state.context))return state.context;
  const text=String(state.levelId??state.level?.id??state.level?.name??state.levelName??'').toLowerCase();
  if(/master|meister|mixed|mix/.test(text))return 'master';
  if(/gaming|game|spiel/.test(text))return 'gaming';
  if(/sleep|schlaf|nacht/.test(text))return 'sleep';
  return ['study','gaming','sleep','master'][state.levelIndex??(typeof state.level==='number'?state.level:0)]||'study';
}

/** Original local score and foley. No audio device exists until a user gesture. */
export function createAudio(){
  let context=null,master=null,music=null,effects=null,noise=null,limiter=null,softLimit=null;
  let enabled=false,unlocked=false,disposed=false,unlocking=null,transportBlocked=false;
  let mix={musicVolume:.4,effectsVolume:.5,muted:false,calmEffects:false},sceneMusicGain=.48;
  let playing=false,mode='menu',contextMode='study',flow=false,nextBeat=null,step=0,currentBank=null;
  let scheduledSteps=0,eventCount=0,lastEvent=null,lastError=null,pace=1,bonusPhase=null,transitionCount=0,droppedVoices=0;
  let lastCutAt=-Infinity,lastComboAt=-Infinity,lastNavAt=-Infinity,impactSounds=0,throttledImpacts=0;
  const voices=new Set(),banks=new Set(),families=new Set();
  const motionQuery=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const quiet=()=>mix.calmEffects||motionQuery?.matches===true;
  function ramp(param,value,seconds=.025){
    if(!context||!param)return;const now=context.currentTime;
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(now);
    else{param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);}
    param.linearRampToValueAtTime(value,now+seconds);
  }
  function release(entry,stop=false){
    if(!voices.delete(entry))return;entry.source.onended=null;
    if(stop)try{entry.source.stop();}catch{}
    for(const node of entry.nodes)try{node.disconnect();}catch{}
  }
  function retire(entry){
    if(entry.retiring)return;
    entry.retiring=true;const end=context.currentTime+DOJO_AUDIO_LIMITS.stopFadeSeconds;
    ramp(entry.gain.gain,0,DOJO_AUDIO_LIMITS.stopFadeSeconds);entry.end=end+.005;
    try{entry.source.stop(entry.end);}catch{release(entry,true);}
  }
  function stopVoices(group,immediate=false){for(const entry of [...voices])if(!group||entry.group===group)immediate?release(entry,true):retire(entry);}
  function removeBank(bank){
    if(!banks.delete(bank))return;
    for(const entry of [...voices])if(entry.bank===bank)release(entry,true);
    try{bank.node.disconnect();}catch{}
    if(currentBank===bank)currentBank=null;
  }
  function prune(){
    const now=context.currentTime;
    for(const entry of [...voices])if(entry.end+.02<now)release(entry,true);
    for(const bank of [...banks])if(bank.retireAt!==null&&bank.retireAt+.02<now)removeBank(bank);
  }
  function voice(source,gain,nodes,time,duration,volume,group,bank=null,natural=false){
    const limit=group==='music'?DOJO_AUDIO_LIMITS.musicVoices:DOJO_AUDIO_LIMITS.effectVoices;
    const same=[...voices].filter(entry=>entry.group===group);
    if(same.length>=limit){release(same.find(entry=>entry.retiring)||same[0],true);droppedVoices++;}
    while(voices.size>=DOJO_AUDIO_LIMITS.voices){
      const entries=[...voices],old=entries.find(entry=>entry.retiring)||entries.find(entry=>entry.group==='music')||entries[0];release(old,true);droppedVoices++;
    }
    const end=time+Math.max(.025,duration),level=Math.max(.0002,Math.min(.5,volume));
    gain.gain.setValueAtTime(.0001,time);
    if(natural){
      gain.gain.linearRampToValueAtTime(level,time+Math.min(.005,duration/5));
      gain.gain.setValueAtTime(level,Math.max(time+.006,end-Math.min(.025,duration/4)));
      gain.gain.linearRampToValueAtTime(0,end);
    }else{
      gain.gain.exponentialRampToValueAtTime(level,time+Math.min(.012,duration/4));
      gain.gain.exponentialRampToValueAtTime(.0001,end);
    }
    const entry={source,gain,nodes,end,time,group,bank,retiring:false};voices.add(entry);
    source.onended=()=>release(entry);
    try{source.start(time);source.stop(end+.008);}catch{release(entry,true);return false;}
    return true;
  }
  function available(group){return context&&enabled&&!mix.muted&&unlocked&&!disposed&&(group==='music'?mix.musicVolume:mix.effectsVolume)>0;}
  function tone(frequency,duration,volume,time,group='effects',type='triangle',endFrequency){
    if(!available(group))return false;
    const source=context.createOscillator(),gain=context.createGain();source.type=type;source.frequency.setValueAtTime(frequency,time);
    if(endFrequency)source.frequency.exponentialRampToValueAtTime(endFrequency,time+duration);
    source.connect(gain);gain.connect(group==='music'?currentBank?.node||music:effects);
    return voice(source,gain,[source,gain],time,duration,volume,group,group==='music'?currentBank:null);
  }
  function hiss(time,duration,volume,cutoff,group='music',endCutoff){
    if(!available(group)||!noise)return false;
    const source=context.createBufferSource(),filter=context.createBiquadFilter(),gain=context.createGain();
    source.buffer=noise;filter.type='highpass';filter.frequency.setValueAtTime(cutoff,time);
    if(endCutoff)filter.frequency.exponentialRampToValueAtTime(endCutoff,time+duration);
    source.connect(filter);filter.connect(gain);gain.connect(group==='music'?currentBank?.node||music:effects);
    return voice(source,gain,[source,filter,gain],time,duration,volume,group,group==='music'?currentBank:null);
  }
  function instrument(event,time,group='music',bank=currentBank){
    if(!available(group))return false;
    const {source,duration,instrument:id}=createDojoInstrumentSource(context,event),gain=context.createGain();
    source.connect(gain);gain.connect(group==='music'?bank?.node||music:effects);families.add(id);
    return voice(source,gain,[source,gain],time,duration,event.velocity??.2,group,group==='music'?bank:null,true);
  }
  function quietMusic(){
    playing=false;nextBeat=null;ramp(music?.gain,0,DOJO_AUDIO_LIMITS.stopFadeSeconds);stopVoices('music');
    for(const bank of banks){ramp(bank.node.gain,0,DOJO_AUDIO_LIMITS.stopFadeSeconds);bank.retireAt=context.currentTime+.015;}
    currentBank=null;
  }
  function blockTransport(){transportBlocked=true;quietMusic();stopVoices('effects');}
  async function unlock(){
    if(disposed||!enabled||mix.muted||(mix.musicVolume===0&&mix.effectsVolume===0))return false;if(unlocking)return unlocking;
    unlocking=(async()=>{
      try{
        if(!context){
          const Constructor=globalThis.AudioContext||globalThis.webkitAudioContext;
          if(!Constructor)throw new Error('WebAudio wird in diesem Browser nicht unterstützt.');
          context=new Constructor();master=context.createGain();music=context.createGain();effects=context.createGain();
          master.gain.value=enabled&&!mix.muted?MASTER_VOLUME:0;music.gain.value=0;effects.gain.value=mix.effectsVolume;
          music.connect(master);effects.connect(master);
          let output=master;
          if(typeof context.createDynamicsCompressor==='function'){
            limiter=context.createDynamicsCompressor();limiter.threshold.value=-14;limiter.knee.value=18;limiter.ratio.value=8;limiter.attack.value=.006;limiter.release.value=.15;output.connect(limiter);output=limiter;
          }
          if(typeof context.createWaveShaper==='function'){
            softLimit=context.createWaveShaper();const curve=new Float32Array(2049);
            for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=.92*Math.tanh(x/.92);}
            softLimit.curve=curve;softLimit.oversample='2x';output.connect(softLimit);output=softLimit;
          }
          output.connect(context.destination);
          noise=context.createBuffer(1,Math.ceil(context.sampleRate*.3),context.sampleRate);const samples=noise.getChannelData(0);
          let seed=0x519a4d3;for(let i=0;i<samples.length;i++){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;samples[i]=(((seed>>>0)/4294967296)*2-1)*(1-i/samples.length);}
        }
        if(context.state!=='running')await context.resume();if(disposed)return false;
        unlocked=context.state==='running';if(!unlocked)throw new Error('Audio konnte nicht freigegeben werden.');lastError=null;return true;
      }catch(error){enabled=false;unlocked=false;if(context)blockTransport();ramp(master?.gain,0);lastError=String(error?.message||error);return false;}
    })();
    try{return await unlocking;}finally{unlocking=null;}
  }
  function setEnabled(value){
    if(disposed)return false;enabled=value===true;if(!enabled&&context){quietMusic();stopVoices();}
    ramp(master?.gain,enabled&&!mix.muted?MASTER_VOLUME:0);return enabled;
  }
  function setMix(value={}){
    for(const field of ['musicVolume','effectsVolume'])if(typeof value[field]==='number'&&Number.isFinite(value[field]))mix[field]=Math.max(0,Math.min(1,value[field]));
    if(typeof value.muted==='boolean')mix.muted=value.muted;if(typeof value.calmEffects==='boolean')mix.calmEffects=value.calmEffects;
    if(context){if(mix.muted){quietMusic();stopVoices();}else if(mix.musicVolume===0)quietMusic();if(mix.effectsVolume===0)stopVoices('effects');}
    ramp(master?.gain,enabled&&!mix.muted?MASTER_VOLUME:0);ramp(effects?.gain,mix.effectsVolume);
    if(playing)ramp(music?.gain,sceneMusicGain*mix.musicVolume);return {...mix};
  }
  function currentStyle(){return dojoScoreStyle(mode,{context:contextMode});}
  function beginBank(key){
    const now=context.currentTime;
    if(currentBank){
      ramp(currentBank.node.gain,0,DOJO_AUDIO_LIMITS.crossfadeSeconds);currentBank.retireAt=now+DOJO_AUDIO_LIMITS.crossfadeSeconds+.012;
      for(const entry of [...voices])if(entry.bank===currentBank){if(entry.time>now+.005)release(entry,true);else{entry.end=Math.min(entry.end,currentBank.retireAt);try{entry.source.stop(entry.end+.008);}catch{}}}
    }
    while(banks.size>=DOJO_AUDIO_LIMITS.musicBanks)removeBank(banks.values().next().value);
    const node=context.createGain();node.gain.value=0;node.connect(music);
    const bank={node,key,retireAt:null};banks.add(bank);currentBank=bank;
    node.gain.setValueAtTime(0,now);node.gain.linearRampToValueAtTime(1,now+DOJO_AUDIO_LIMITS.crossfadeSeconds);
    transitionCount++;step=0;nextBeat=now+.035;
  }
  function schedule(time){
    for(const event of getDojoScoreStep(mode,step,{context:contextMode,flow,pace})){
      if(quiet()&&event.instrument==='wood'&&step%8!==0)continue;
      instrument({...event,velocity:event.velocity*(quiet()?.8:1)},time+event.offset);
    }
    step++;scheduledSteps++;
  }
  function update(state={},dt=0){
    if(!context||!enabled||!unlocked||disposed)return;prune();
    const scene=state.scene??state.phase??(state.started&&!state.ended?'playing':'home');
    const isMenu=state.isMenu===true||['menu','home','landing','onboarding'].includes(scene);
    const active=state.paused!==true&&(isMenu||scene==='playing'&&state.ended!==true)&&globalThis.document?.hidden!==true;
    if(!active||context.state!=='running'){blockTransport();return;}
    transportBlocked=false;
    if(state.musicPaused===true||mix.muted||mix.musicVolume===0){if(playing||nextBeat!==null)quietMusic();return;}
    const selected=isMenu?'menu':styleFor(state),selectedContext=['study','gaming','sleep'].includes(state.context)?state.context:'study';
    const key=selected==='master'?'master:'+selectedContext:selected;
    if(!playing||!currentBank||currentBank.key!==key){mode=selected;contextMode=selectedContext;beginBank(key);}
    else contextMode=selectedContext;
    sceneMusicGain=isMenu?.48:mode==='sleep'||mode==='master'&&contextMode==='sleep'?.58:.78;
    if(!playing){playing=true;ramp(music.gain,sceneMusicGain*mix.musicVolume,.12);}else rampIfNeeded();
    flow=!isMenu&&Number(state.effects?.flow??state.flow??0)>0;
    pace=isMenu?1:1+Math.min(.12,Math.max(0,Number(state.speedFactor||1)-1)*.18);
    bonusPhase=isMenu?null:typeof state.bonusPhase==='string'?state.bonusPhase:state.bonusPhase?.id||null;
    const now=context.currentTime;if(nextBeat===null||nextBeat<now-.15||Number(dt)>1)nextBeat=now+.035;
    const interval=30/currentStyle().bpm/pace;let count=0;
    while(nextBeat<now+DOJO_AUDIO_LIMITS.lookAheadSeconds&&count++<8){schedule(nextBeat);nextBeat+=interval;}
  }
  let lastMusicTarget=-1;
  function rampIfNeeded(){const target=sceneMusicGain*mix.musicVolume;if(target!==lastMusicTarget){ramp(music.gain,target,.12);lastMusicTarget=target;}}
  function play(event){
    if(!available('effects')||transportBlocked||globalThis.document?.hidden===true||context.state!=='running')return false;
    const name=typeof event==='string'?event:event?.type,time=context.currentTime+.004;
    const fx=(id,midi,duration,velocity,offset=0)=>instrument({instrument:id,midi,duration,velocity},time+offset,'effects',null);
    const flourish=(midis,gap=.055,volume=.16)=>midis.forEach((midi,index)=>fx('koto',midi,.42,volume,gap*index));
    if(name==='sliced'){
      if(time-lastCutAt<.042){throttledImpacts++;return false;}
      const p=impactSoundProfile(event);tone(p.body,.048,p.volume*(quiet()?.65:1),time,'effects','sine',85);
      if(!quiet()){hiss(time,.052,p.whoosh,1900+p.brightness*.2,'effects',6200);tone(note(77)*p.pitch,p.tail,.03,time+.008,'effects','triangle',note(74)*p.pitch);}
      lastCutAt=time;impactSounds++;
    }else if(name==='click'||name==='nav'){
      if(name==='nav'&&time-lastNavAt<.075)return false;lastNavAt=time;fx('wood',62,.085,.12);
    }else if(name==='boss-hit'){fx('taiko',43,.22,.15);fx('shamisen',69,.25,.12,.02);}
    else if(name==='boss-cue'||name==='boss-telegraph'){fx('wood',58,.12,.16);fx('wood',62,.12,.16,.2);}
    else if(name==='boss-wave'){hiss(time,.12,.024,1400,'effects',4000);fx('taiko',38,.4,.19);}
    else if(name==='boss-phase'){flourish([50,57,62,65],.08,.15);fx('taiko',38,.45,.2);}
    else if(name==='boss-defeated'){flourish([62,65,69,71,74],.09,.18);fx('rin',74,1.3,.12,.25);}
    else if(name==='useful-mistake'){fx('taiko',38,.28,.14);tone(98,.16,.024,time+.02,'effects','sine',73);}
    else if(name==='useful-passed')flourish([74,77],.065,.09);
    else if(name==='powerup'||['shield','slow','multiplier','bonus'].includes(name))flourish([62,65,69,74]);
    else if(name==='combo'){
      if(time-lastComboAt<.12)return false;lastComboAt=time;const lift=Math.min(2,Math.floor(Number(event?.combo||event?.count||5)/15));flourish([65,69,74].map(midi=>midi+lift*12),.035,.13);
    }else if(name==='combo-milestone'){
      const milestone=Number(event?.milestone);if(![10,25,50].includes(milestone))return false;lastComboAt=time;
      flourish(milestone===10?[62,65,69,74]:milestone===25?[62,65,69,71,74]:[62,65,69,71,74,77],.055,.16);if(milestone>=25)fx('taiko',38,.4,.15);
    }else if(name==='coin-earned')fx('rin',86,.25,.12);
    else if(name==='super-used'){
      const id=event?.id||event?.skillId;
      if(id==='slow-super'){tone(note(77),.6,.045,time,'effects','sine',note(62));flourish([74,69,65],.12,.1);}
      else if(id==='shield-super'){flourish([62,65,69,74],.045,.17);fx('rin',81,.65,.1);}
      else{hiss(time,.22,.045,1200,'effects',4800);fx('taiko',38,.5,.2);flourish([62,65,69,74],.045,.15);}
    }else if(name==='achievement-unlocked'){flourish([62,65,69,71,74,77],.075,.18);fx('rin',74,.8,.11,.25);}
    else if(name==='skill-unlocked')flourish([62,65,69,74],.065,.17);
    else if(name==='bonus-phase-start')flourish([65,69,74,69,77],.05,.15);
    else if(name==='bonus-phase-end')flourish([74,69,65],.07,.11);
    else if(name==='second-chance')flourish([57,62,65,69,74],.07,.16);
    else if(name==='flow-started')flourish([62,65,69,74,77],.055,.16);
    else if(name==='level-complete'||name==='victory'){flourish([62,65,69,71,74,77],.09,.18);fx('rin',74,1.2,.1,.3);}
    else if(name==='ended')flourish([69,65,64,62],.08,.13);
    else if(name==='start'||name==='play'){flourish([62,65,69,74],.065,.17);fx('taiko',38,.35,.13);}
    else return false;
    lastEvent=name;eventCount++;return true;
  }
  function dispose(){
    if(disposed)return;disposed=true;enabled=false;unlocked=false;playing=false;nextBeat=null;stopVoices(null,true);
    for(const bank of [...banks])removeBank(bank);
    for(const node of [music,effects,master,limiter,softLimit])try{node?.disconnect();}catch{}
    if(context){releaseDojoInstrumentCache(context);try{Promise.resolve(context.close()).catch(()=>{});}catch{}}noise=null;
  }
  function getStats(){
    const all=[...voices],active=all.filter(entry=>!entry.retiring),style=currentStyle();
    return {enabled,unlocked,contextState:context?.state||'locked',activeVoices:active.length,allocatedVoices:all.length,musicVoices:active.filter(entry=>entry.group==='music').length,effectVoices:active.filter(entry=>entry.group==='effects').length,retiringVoices:all.length-active.length,maxVoices:DOJO_AUDIO_LIMITS.voices,musicBanks:banks.size,
      mode,context:contextMode,bpm:style.bpm,instrument:style.instrument,playing,flow,pace,effectiveBpm:Math.round(style.bpm*pace),bonusPhase,scheduledSteps,eventCount,lastEvent,impactSounds,throttledImpacts,calmEffects:mix.calmEffects,volume:enabled&&!mix.muted?MASTER_VOLUME:0,musicVolume:mix.musicVolume,effectsVolume:mix.effectsVolume,muted:mix.muted,musicGain:playing?sceneMusicGain*mix.musicVolume:0,effectsGain:mix.effectsVolume,lastError,
      scoreId:DOJO_SCORE_IDENTITY.id,scoreSection:style.arrangement,phraseBar:Math.floor((step%DOJO_SCORE_IDENTITY.phraseSteps)/8)+1,transitionCount,droppedVoices,instrumentFamilies:[...families],instrumentCache:context?getDojoInstrumentCacheStats(context):null};
  }
  return Object.freeze({unlock,setEnabled,setMix,update,play,dispose,getStats});
}
