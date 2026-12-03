import test from 'node:test';
import assert from 'node:assert/strict';
import {createNimCoach,getNimCoachLine,NIM_COACH_LIMITS} from '../notification-ninja/src/nim-coach.js';
import {NinjaGame} from '../notification-ninja/src/game.js';

function fixture(){let time=0,language='de';const lines=[],coach=createNimCoach({now:()=>time,getLanguage:()=>language,onLine:line=>lines.push(line)});return {coach,lines,advance:(ms=NIM_COACH_LIMITS.cooldownMs)=>{time+=ms;},setTime:value=>time=value,language:value=>language=value};}

test('quiet coaching has a 30-second cooldown and strict round/visit limits',()=>{
  assert.deepEqual(NIM_COACH_LIMITS,{cooldownMs:30000,maxPerRound:2,maxPerVisit:6,durationMs:3200});
});

test('NIM speaks once about a first world and does not repeat it on restarts',()=>{
  const f=fixture();f.coach.beginRound({context:'study'});assert.equal(f.lines[0].id,'world-study');
  f.coach.endRound();f.advance();assert.equal(f.coach.beginRound({context:'study'}),null);
  f.coach.endRound();f.advance();f.coach.beginRound({context:'sleep'});assert.equal(f.lines.at(-1).id,'world-sleep');
  assert.deepEqual(f.coach.getState().seenWorlds,['study','sleep']);
});

test('real event bursts respect the cooldown, drop stale lines and cap each round',()=>{
  const f=fixture();f.coach.beginRound({context:'gaming'});
  const events=[{type:'sliced',combo:5},{type:'combo-milestone',streak:10}];
  for(let n=0;n<100;n++)f.coach.consume(events);assert.equal(f.lines.length,1);
  f.advance();assert.equal(f.coach.consume([]),null);assert.equal(f.lines.length,1);
  assert.equal(f.coach.consume(events).id,'combo');
  f.advance();f.coach.consume([{type:'useful-passed'}]);
  f.advance();f.coach.consume([{type:'useful-mistake'}]);
  f.advance();assert.equal(f.coach.consume([{type:'distraction-missed'}]),null);
  assert.equal(f.coach.getState().shown,2);assert.equal(f.lines.length,2);
});

test('coaching prioritises a real mistake over simultaneous rewards and stays kind',()=>{
  const f=fixture();f.coach.beginRound({context:'study',announce:false});
  const input=Object.freeze([Object.freeze({type:'sliced',combo:25}),Object.freeze({type:'useful-mistake',protected:false})]);
  const before=JSON.stringify(input);const line=f.coach.consume(input);
  assert.equal(line.id,'useful-mistake');assert.match(line.text,/hilfreich/i);assert.equal(JSON.stringify(input),before);
  f.advance();assert.equal(f.coach.consume([{type:'distraction-missed',protected:true}]).id,'shield');
  assert.equal('coins' in f.coach.getState(),false);assert.equal('reward' in line,false);
});

test('an unchanged successful streak unlocks one concise context-specific encouragement',()=>{
  const f=fixture();f.coach.beginRound({context:'sleep'});f.advance();
  const line=f.coach.consume(Array.from({length:8},()=>({type:'useful-passed'})));
  assert.equal(line.id,'steady-sleep');assert.match(line.text,/Mondsee/);
  f.advance();assert.equal(f.coach.consume([{type:'useful-mistake'}]),null);
  f.coach.endRound();f.coach.beginRound({context:'sleep',announce:false});
  assert.equal(f.coach.consume([{type:'sliced',combo:1}]).id,'cut');
});

test('menus, pauses, completed rounds and stopped observers never produce chatter',()=>{
  const f=fixture();f.coach.beginRound({announce:false});
  assert.equal(f.coach.consume([{type:'sliced'}],{paused:true}),null);
  assert.equal(f.coach.consume([{type:'sliced'}],{playing:false}),null);
  assert.equal(f.coach.consume([{type:'ended'},{type:'useful-mistake'}]),null);
  assert.equal(f.coach.getState().active,false);assert.equal(f.coach.consume([{type:'sliced'}]),null);
  f.coach.beginRound({announce:false});f.coach.clear();assert.equal(f.coach.consume([{type:'sliced'}]),null);
  assert.equal(f.lines.length,0);
});

test('essential boss and time-limit signals take priority over a new caption',()=>{
  const f=fixture();f.coach.beginRound({announce:false});
  for(const type of ['boss-cue','boss-wave','boss-phase','boss-vulnerable','boss-blocked','context-changing','limit-reached'])assert.equal(f.coach.consume([{type},{type:'sliced',combo:5}]),null);
  assert.equal(f.lines.length,0);assert.equal(f.coach.getState().shown,0);
});

test('world changes and language changes use explicit current-language copy',()=>{
  const f=fixture();f.coach.beginRound({context:'study'});f.advance();f.language('en');
  const line=f.coach.consume([{type:'context-changed',to:'gaming'},{type:'spawned'}]);
  assert.equal(line.id,'world-gaming');assert.equal(line.language,'en');assert.equal(line.context,'gaming');
  assert.equal(line.text,'Keep team signals.');
  const translated=getNimCoachLine(line.id,{language:'de',context:line.context});assert.equal(translated.language,'de');assert.match(translated.text,/behalten/);
  assert.equal(getNimCoachLine('<script>'),null);assert.equal(getNimCoachLine('constructor'),null);
});

test('rewound or invalid clocks cannot circumvent the cooldown',()=>{
  const f=fixture();f.coach.beginRound();f.setTime(-90000);assert.equal(f.coach.consume([{type:'sliced'}]),null);
  f.setTime(Infinity);assert.equal(f.coach.consume([{type:'sliced'}]),null);
  f.setTime(NaN);assert.equal(f.coach.consume([{type:'sliced'}]),null);
  f.setTime(29999);assert.equal(f.coach.consume([{type:'sliced'}]),null);
  f.setTime(30000);assert.equal(f.coach.consume([{type:'sliced'}]).id,'cut');
});

test('repeated round resets keep the visit-wide cap and cooldown',()=>{
  const f=fixture();
  for(let n=0;n<50;n++){
    f.coach.beginRound({context:['study','gaming','sleep'][n%3],announce:false});
    f.coach.consume([{type:'sliced',combo:1}]);f.coach.endRound();f.advance();
  }
  assert.equal(f.lines.length,NIM_COACH_LIMITS.maxPerVisit);
  assert.equal(f.coach.getState().totalShown,6);
});

test('observing genuine game events leaves authoritative run, profile and storage unchanged',()=>{
  const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,String(value))};
  const game=new NinjaGame({storage,seed:'quiet-coach',width:320,height:400,now:()=>100000});
  game.start({mode:'study',tutorial:false});game.nextLevel();game.state.objects=[];
  Object.assign(game._spawnContent('streak'),{x:100,y:100,radius:16,age:2,launch:null});
  const events=game.swipe([{x:70,y:100},{x:130,y:100}]);assert(events.some(event=>event.type==='sliced'));
  const f=fixture(),before=JSON.stringify({state:game.state,profile:game.profile,storage:[...data],events});
  f.coach.beginRound({context:game.state.context,announce:false});
  assert(f.coach.consume(events,{context:game.state.context}));
  assert.equal(JSON.stringify({state:game.state,profile:game.profile,storage:[...data],events}),before);
});

test('every line is bounded bilingual text with no fabricated result or pressure to continue',()=>{
  for(const language of ['de','en'])for(const id of ['world-study','world-gaming','world-sleep','cut','keep','combo','useful-mistake','distraction-missed','shield','steady','steady-sleep','steady-gaming','steady-study']){
    const line=getNimCoachLine(id,{language});assert(line);assert(line.text.length<=35);assert(line.text.split(/\s+/).length<=5);
    assert.equal(line.durationMs,3200);assert.doesNotMatch(line.text,/\b(?:XP|coins|Münzen|perfect|perfekt|unlimited|endlos)\b/i);
  }
});
