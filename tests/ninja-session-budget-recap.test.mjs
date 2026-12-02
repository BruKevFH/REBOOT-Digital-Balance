import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeSessionRecap,formatSessionRecapTime,publishSessionRecap,readSessionRecap,renderSessionRecap,SESSION_RECAP_TTL_MS,SESSION_RECAP_STORAGE_KEY} from '../notification-ninja/src/session-outro.js';

function memory(){const data=new Map();return {data,setItem:(key,value)=>data.set(key,value),getItem:key=>data.get(key)??null,removeItem:key=>data.delete(key)};}

test('recaps contain only supplied gameplay facts and honestly label foreground fallback time',()=>{
  assert.deepEqual(normalizeSessionRecap({}, {usedMs:67000}),{timeMs:67000,activeTime:false,rounds:null,correctDecisions:null,nextMission:''});
  const recap=normalizeSessionRecap({activeMs:123000,rounds:2.9,correctDecisions:17,nextMission:'  Ein klarer Anfang  ',coins:999999},{usedMs:999000});
  assert.deepEqual(recap,{timeMs:123000,activeTime:true,rounds:2,correctDecisions:17,nextMission:'Ein klarer Anfang'});assert(Object.isFrozen(recap));
  assert.equal('coins' in recap,false);assert.deepEqual(normalizeSessionRecap({activeMs:NaN,rounds:'4',correctDecisions:-7},{usedMs:-1}),{timeMs:0,activeTime:false,rounds:null,correctDecisions:null,nextMission:''});
});

test('recap display stays short, translated, escaped and makes no invented coin or score claims',()=>{
  const input={activeMs:83000,correctDecisions:11,nextMission:'<img src=x onerror=alert(1)>'};
  const en=renderSessionRecap(input,{language:'en'}),de=renderSessionRecap(input,{language:'de'});
  assert.match(en,/What you accomplished/);assert.match(en,/Good decisions/);assert.match(en,/Next time, start here/);assert.doesNotMatch(en,/Das hast|Entscheidungen|nächstes|Münzen|coins|reward/);
  assert.match(de,/Das hast du geschafft/);assert.match(de,/Gute Entscheidungen/);assert.match(en,/&lt;img/);assert.doesNotMatch(en,/<img|onerror="/);
  assert.equal((en.match(/class="session-recap-stat"/g)||[]).length,2);
  const empty=renderSessionRecap({}, {state:{usedMs:12000}});assert.equal((empty.match(/class="session-recap-stat"/g)||[]).length,1);assert.match(empty,/Zeit im Dojo/);assert.doesNotMatch(empty,/Runs gespielt/);
});

test('one tab can publish a bounded recap and the homepage consumes it exactly once',()=>{
  const storage=memory(),raw={activeMs:43000,rounds:1,correctDecisions:7,nextMission:'Nächste Mission'};
  const normalized=normalizeSessionRecap(raw);assert.equal(publishSessionRecap(normalized,{storage,now:()=>1000}),true);
  assert.deepEqual(readSessionRecap({storage,now:()=>2000}),normalized);assert.equal(readSessionRecap({storage,now:()=>2000}),null);assert.equal(storage.data.size,0);
  const otherTab=memory();assert.equal(readSessionRecap({storage:otherTab,now:()=>2000}),null);
});

test('expired, future, corrupt and oversized recap notes are removed without rendering',()=>{
  for(const raw of ['{',JSON.stringify({version:1,at:1,timeMs:0,activeTime:true}),JSON.stringify({version:1,at:SESSION_RECAP_TTL_MS+4,timeMs:0,activeTime:true}),'x'.repeat(1025),JSON.stringify({version:2,at:100,timeMs:0,activeTime:true})]){
    const storage=memory();storage.setItem(SESSION_RECAP_STORAGE_KEY,raw);assert.equal(readSessionRecap({storage,now:()=>SESSION_RECAP_TTL_MS+3}),null);assert.equal(storage.data.size,0);
  }
});

test('storage-denied browsers and unavailable storage still let a player leave safely',()=>{
  const denied={getItem(){throw Error('disabled');},setItem(){throw Error('disabled');},removeItem(){throw Error('disabled');}};
  assert.equal(publishSessionRecap({}, {storage:denied}),false);assert.equal(readSessionRecap({storage:denied}),null);assert.equal(publishSessionRecap({}, {storage:null}),false);assert.equal(readSessionRecap({storage:null}),null);
});

test('duration formatting preserves real small values and clamps invalid presentation input',()=>{
  assert.equal(formatSessionRecapTime(42000),'0:42');assert.equal(formatSessionRecapTime(83000),'1:23');assert.equal(formatSessionRecapTime(3723000),'1:02:03');assert.equal(formatSessionRecapTime(NaN),'0:00');
});
