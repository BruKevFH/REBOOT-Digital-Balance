/** Original, locally rendered character lines; no remote speech service or device TTS. */
export const NINJA_NARRATION_STEPS=Object.freeze(['arrival','focus','play','rest']);
export function ninjaNarrationURL(language,step){
  if(!['de','en'].includes(language)||!NINJA_NARRATION_STEPS.includes(step))return null;
  return `./assets/narration/ninja-${language}-${step}.mp3`;
}
const boundedVolume=value=>typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(1,value)):.5;
/** A bounded audio owner: pause, scene changes and late play promises cannot overlap voices. */
export function createNinjaNarration({createAudio=typeof globalThis.Audio==='function'?src=>new globalThis.Audio(src):null,onStateChange=()=>{},setTimer=setTimeout,clearTimer=clearTimeout,timeoutMs=10000}={}){
  let current=null,generation=0,disposed=false,status='idle',clip=null;
  const failures=new Set();
  const getState=()=>({active:Boolean(current),status,clip,kind:'prerendered-character-audio',synthetic:true});
  const report=()=>onStateChange(getState());
  function available(language,step){const src=ninjaNarrationURL(language,step);return !disposed&&typeof createAudio==='function'&&Boolean(src)&&!failures.has(src);}
  function clearOwn(own,{failed=false}={}){
    if(current!==own)return;
    clearTimer(own.timer);own.audio.onended=null;own.audio.onerror=null;current=null;
    if(failed){failures.add(own.src);status='unavailable';}else status='idle';
    report();
  }
  function stop(){
    generation++;const own=current;if(!own)return;
    current=null;clearTimer(own.timer);own.audio.onended=null;own.audio.onerror=null;
    try{own.audio.pause();own.audio.currentTime=0;}catch{}
    status='idle';report();
  }
  function play({language='de',step='arrival',volume=.5}={}){
    stop();if(!available(language,step))return false;
    const src=ninjaNarrationURL(language,step);let audio;
    try{audio=createAudio(src);}catch{failures.add(src);status='unavailable';clip=src;report();return false;}
    const own={audio,src,generation:++generation,timer:null};current=own;clip=src;status='loading';
    audio.preload='auto';audio.volume=boundedVolume(volume);
    audio.onended=()=>clearOwn(own);audio.onerror=()=>clearOwn(own,{failed:true});
    own.timer=setTimer(()=>{if(current!==own)return;try{audio.pause();}catch{}clearOwn(own,{failed:true});},Math.max(1000,Math.min(15000,timeoutMs)));
    report();
    try{Promise.resolve(audio.play()).then(()=>{
      if(current!==own||own.generation!==generation){try{audio.pause();}catch{}return;}
      status='playing';report();
    },()=>clearOwn(own,{failed:true}));}catch{clearOwn(own,{failed:true});}
    return current===own;
  }
  function setVolume(value){if(current)current.audio.volume=boundedVolume(value);}
  function destroy(){stop();disposed=true;}
  return Object.freeze({play,stop,setVolume,destroy,available,getState});
}
