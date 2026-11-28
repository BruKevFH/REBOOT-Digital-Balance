import test from 'node:test';
import assert from 'node:assert/strict';
import {createNinjaNarration,ninjaNarrationURL} from '../notification-ninja/src/ninja-narration.js';
import {INTRO_STEPS} from '../notification-ninja/src/ninja-intro.js';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
function fixture({pending=false}={}){
 const audio=[],timers=new Map();let timerId=0;
 const narrator=createNinjaNarration({createAudio:src=>{const work=deferred(),clip={src,volume:1,currentTime:9,paused:false,pause(){this.paused=true;},play(){this.paused=false;return pending?work.promise:Promise.resolve();},work};audio.push(clip);return clip;},setTimer:callback=>{timers.set(++timerId,callback);return timerId;},clearTimer:id=>timers.delete(id)});
 return {narrator,audio,timers};
}
test('character narration only uses the eight bundled language and scene clips',()=>{
 for(const language of ['de','en'])for(const step of INTRO_STEPS)assert.equal(ninjaNarrationURL(language,step.id),`./assets/narration/ninja-${language}-${step.id}.mp3`);
 assert.equal(ninjaNarrationURL('fr','arrival'),null);assert.equal(ninjaNarrationURL('en','../../remote'),null);
 for(const step of INTRO_STEPS)for(const language of ['de','en'])assert(step[language].line.split(/\s+/).length<=14,'Short first-person captions fit the teenage audience');
});
test('scene changes stop the previous clip and a late play result cannot restart it',async()=>{
 const {narrator,audio,timers}=fixture({pending:true});narrator.play({language:'de',step:'arrival'});narrator.play({language:'en',step:'focus'});
 assert.equal(audio[0].paused,true);assert.equal(audio[0].currentTime,0);assert.equal(timers.size,1);
 audio[0].work.resolve();await Promise.resolve();assert.equal(audio[0].paused,true);assert.equal(narrator.getState().clip,audio[1].src);
 audio[1].work.resolve();await Promise.resolve();assert.equal(narrator.getState().status,'playing');audio[1].onended();assert.equal(narrator.getState().active,false);assert.equal(timers.size,0);
});
test('mute and cleanup stop playback, clear timers and never leave a late voice playing',async()=>{
 const {narrator,audio,timers}=fixture({pending:true});narrator.play({step:'rest',volume:.3});assert.equal(audio[0].volume,.3);
 narrator.setVolume(0);assert.equal(audio[0].volume,0);narrator.destroy();assert.equal(audio[0].paused,true);assert.equal(timers.size,0);assert.equal(narrator.getState().active,false);
 audio[0].work.resolve();await Promise.resolve();assert.equal(audio[0].paused,true);assert.equal(narrator.play({step:'focus'}),false);
});
test('load failures and a bounded watchdog release the story without a generic speech fallback',async()=>{
 const {narrator,audio,timers}=fixture({pending:true});narrator.play({step:'arrival'});audio[0].work.reject(Error('offline'));await Promise.resolve();
 assert.equal(narrator.getState().active,false);assert.equal(narrator.available('de','arrival'),false);assert.equal(timers.size,0);
 narrator.play({step:'focus'});[...timers.values()][0]();assert.equal(audio[1].paused,true);assert.equal(narrator.getState().status,'unavailable');assert.equal(narrator.getState().active,false);assert.equal(timers.size,0);
 assert.equal(narrator.available('en','arrival'),true,'Another language or scene remains independently available');
});
test('a device without audio playback retains subtitles and cannot begin narration',()=>{
 const narrator=createNinjaNarration({createAudio:null});assert.equal(narrator.available('en','arrival'),false);assert.equal(narrator.play(),false);assert.equal(narrator.getState().active,false);
});
