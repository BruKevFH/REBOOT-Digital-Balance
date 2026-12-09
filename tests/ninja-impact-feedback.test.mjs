import test from 'node:test';
import assert from 'node:assert/strict';
import {createImpactFeedback, IMPACT_LIMITS, impactSoundProfile} from '../notification-ninja/src/impact-feedback.js';
import {createAudio} from '../notification-ninja/src/audio.js';
import {NinjaGame} from '../notification-ninja/src/game.js';
import {isThrowReady} from '../notification-ninja/src/throwers.js';

const cut = (extra = {}) => ({type:'sliced',kind:'distraction',x:200,y:150,combo:1,points:100,...extra});

test('accepted cuts keep their actual direction and contacts; misses and helpful items get no positive hit', () => {
  const impact = createImpactFeedback();
  for (const event of [null, {}, cut({kind:'useful'}), cut({type:'useful-mistake'}), cut({x:NaN}), cut({x:undefined,y:undefined})]) assert.equal(impact.consume(event),false);
  const object = Object.freeze({x:210,y:190,radius:36,score:999});
  const points = Object.freeze([Object.freeze({x:10,y:30}),Object.freeze({x:10,y:80})]);
  const event = Object.freeze(cut({x:undefined,y:undefined,object,swipePoints:points,combo:5}));
  assert.equal(impact.consume(event),true);
  const marks=[];impact.forEachMark(mark=>marks.push({...mark}));
  assert.equal(marks[0].x,210);assert.equal(marks[0].y,190);assert.equal(marks[0].radius,36);assert.equal(marks[0].angle,Math.PI/2);
  assert.equal(impact.getState().pulse,1);assert.equal(impact.getState().holdRemaining,IMPACT_LIMITS.comboHold);
  assert.equal(impact.getState().presentationOnly,true);
});

test('chain bursts are bounded and cannot prolong a visual hold indefinitely', () => {
  const impact = createImpactFeedback();
  for(let i=0;i<1000;i++) impact.consume(cut({combo:i+1,chain:i>0}));
  assert.equal(impact.getState().marks,IMPACT_LIMITS.marks);
  assert.equal(impact.getState().holds,1);
  assert.equal(impact.getState().holdRemaining,IMPACT_LIMITS.hold);
  for(let i=0;i<4;i++){impact.advance(.01);impact.consume(cut({chain:true}));}
  assert.equal(impact.getState().holdRemaining,0,'rapid cuts cannot reset the original debris hold');
  impact.advance(.05);impact.consume(cut());assert.equal(impact.getState().holds,2);
  impact.advance(1);assert.equal(impact.getState().marks,0);assert.equal(impact.getState().pulse,0);assert.equal(impact.getState().holdRemaining,0);
});

test('calm mode and pause/end remove strike motion immediately and never queue stale hits', () => {
  const impact=createImpactFeedback();impact.consume(cut({combo:10}));impact.setCalm(true);
  assert.equal(impact.getState().marks,0);assert.equal(impact.getDebrisHold(),0);assert.equal(impact.getPulse(),0);
  assert.equal(impact.consume(cut()),false);assert.equal(impact.consume({type:'combo-milestone',milestone:25}),false);
  impact.setCalm(false);assert.equal(impact.getState().marks,0);
  for(const type of ['paused','ended','level-started','context-changed']){
    impact.consume(cut());impact.consume({type});assert.equal(impact.getState().marks,0);assert.equal(impact.getDebrisHold(),0);
  }
  impact.destroy();assert.equal(impact.consume(cut()),false);assert.equal(impact.getState().active,false);
});

test('visual feedback cannot change live game timing, scoring, hearts or rewards', () => {
  const storage=()=>({getItem:()=>null,setItem(){}});
  const make=()=>{const game=new NinjaGame({storage:storage(),seed:'impact-contract',now:()=>100000,width:800,height:700});assert.equal(game.start({mode:'open',tutorial:false}).ok,true);assert.equal(game.nextLevel().ok,true);return game;};
  const ordinary=make(),withFeedback=make(),impact=createImpactFeedback();
  for(let frame=0;frame<480;frame++){
    const baseline=ordinary.update(.05),events=withFeedback.update(.05);
    assert.deepEqual(events,baseline);for(const event of events)impact.consume(Object.freeze({...event}));
    for(const object of [...withFeedback.state.objects]){
      if(object.kind!=='distraction'||!isThrowReady(object))continue;
      const points=[{x:object.x-12,y:object.y},{x:object.x+12,y:object.y}];
      const expected=ordinary.swipe(points),actual=withFeedback.swipe(points);
      assert.deepEqual(actual,expected);
      const frozenObject=Object.freeze({...object});
      for(const event of actual)impact.consume(Object.freeze({...event,object:frozenObject}),points);
    }
    impact.advance(.05);
    assert.deepEqual(withFeedback.state,ordinary.state);
    assert.deepEqual(withFeedback.profile,ordinary.profile);
  }
  assert.ok(impact.getState().accepted>=3,'real spawned targets were hit through public swipe collision');
});

function webAudioFixture(t,{reduced=false}={}){
  const oldAudio=globalThis.AudioContext,oldMedia=globalThis.matchMedia,contexts=[];
  class Param{value=0;max=0;cancelScheduledValues(){}setValueAtTime(value){this.value=value;this.max=Math.max(this.max,value);}linearRampToValueAtTime(value){this.value=value;this.max=Math.max(this.max,value);}exponentialRampToValueAtTime(value){this.value=value;this.max=Math.max(this.max,value);}}
  class Node{gain=new Param();frequency=new Param();connections=[];connect(value){this.connections.push(value);}disconnect(){this.connections=[];}start(){}stop(){}}
  class Context{currentTime=0;sampleRate=1000;state='running';destination={};sources=[];gains=[];constructor(){contexts.push(this);}createGain(){const node=new Node();this.gains.push(node);return node;}createOscillator(){const node=new Node();this.sources.push(node);return node;}createBufferSource(){const node=new Node();this.sources.push(node);return node;}createBiquadFilter(){return new Node();}createBuffer(channels,length,sampleRate){return {length,sampleRate,getChannelData:()=>new Float32Array(length)};}async resume(){}async close(){this.state='closed';}}
  globalThis.AudioContext=Context;globalThis.matchMedia=()=>({matches:reduced});
  const audio=createAudio();
  t.after(()=>{audio.dispose();if(oldAudio===undefined)delete globalThis.AudioContext;else globalThis.AudioContext=oldAudio;if(oldMedia===undefined)delete globalThis.matchMedia;else globalThis.matchMedia=oldMedia;});
  return {audio,contexts};
}

test('layered cut sounds throttle chain bursts, follow the effects bus and never raise combo loudness', async t => {
  const {audio,contexts}=webAudioFixture(t);audio.setEnabled(true);audio.setMix({effectsVolume:.35,musicVolume:0});
  assert.equal(contexts.length,0);assert.equal(await audio.unlock(),true);const context=contexts[0];
  assert.equal(audio.play(cut()),true);assert.equal(context.sources.length,3,'soft body, filtered air and a short blade tail');
  for(let i=0;i<200;i++)assert.equal(audio.play(cut({chain:true})),false);
  assert.equal(context.sources.length,3);assert.equal(audio.getStats().impactSounds,1);assert.equal(audio.getStats().throttledImpacts,200);
  const low=impactSoundProfile(cut({combo:1})),high=impactSoundProfile(cut({combo:10000}));assert.equal(low.volume,high.volume);assert.equal(low.whoosh,high.whoosh);assert.ok(high.pitch>low.pitch&&high.pitch<1.5);
  context.currentTime+=.06;assert.equal(audio.play(cut({combo:10000})),true);assert.equal(context.sources.length,6);
  for(let i=0;i<100;i++){context.currentTime+=.06;audio.play(cut({combo:i}));}
  assert.ok(audio.getStats().activeVoices<=32,'the existing bounded audio voice pool survives sustained play');
  const sources=context.sources.length;audio.setMix({effectsVolume:0});assert.equal(audio.play(cut()),false);assert.equal(context.sources.length,sources);
  audio.setMix({effectsVolume:.35,muted:true});assert.equal(audio.play(cut()),false);assert.equal(audio.getStats().activeVoices,0);
});

test('calm or reduced motion uses one gentle contact tone and milestone sounds suppress a duplicate combo', async t => {
  const {audio,contexts}=webAudioFixture(t,{reduced:true});audio.setEnabled(true);assert.equal(await audio.unlock(),true);
  assert.equal(audio.play(cut()),true);assert.equal(contexts[0].sources.length,1);
  contexts[0].currentTime+=.1;assert.equal(audio.play({type:'combo-milestone',milestone:10}),true);
  const sources=contexts[0].sources.length;assert.equal(audio.play({type:'combo',combo:10}),false);assert.equal(contexts[0].sources.length,sources);
});
