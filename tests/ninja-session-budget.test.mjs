import test from 'node:test';
import assert from 'node:assert/strict';
import {createSessionBudget,formatSessionBudget,SESSION_BUDGET_MINUTES} from '../notification-ninja/src/session-budget.js';

function fixture(){let time=0,expired=[],warnings=[];const model=createSessionBudget({now:()=>time,onExpire:value=>expired.push(value),onWarning:value=>warnings.push(value)});return {model,expired,warnings,advance:ms=>{time+=ms;return model.tick();},set:value=>{time=value;}};}

test('each visit requires a fresh choice and does not reuse another visit’s allowance',()=>{
  const first=fixture();assert.equal(first.model.getState().blocked,true);assert.equal(first.model.getState().minutes,null);
  first.model.chooseMinutes(15);first.advance(3000);assert.equal(first.model.getState().remainingSeconds,897);
  const next=fixture();assert.equal(next.model.getState().phase,'choice');assert.equal(next.model.getState().remainingSeconds,0);assert.equal(next.model.getState().minutes,null);
});
test('foreground menu and gameplay time share the selected allowance',()=>{
  const f=fixture();assert.equal(f.model.chooseMinutes(1),true);f.advance(17000);assert.equal(f.model.getState().remainingSeconds,43);
  f.advance(43000);assert.equal(f.model.getState().phase,'expired');assert.equal(f.model.getState().blocked,true);assert.equal(f.model.getState().usedMs,60000);assert.equal(f.expired.length,1);
});
test('background tabs and the mandatory choice consume no time',()=>{
  const f=fixture();f.advance(120000);assert.equal(f.model.getState().usedMs,0);f.model.chooseMinutes(5);f.advance(10000);f.model.setVisible(false);f.advance(600000);assert.equal(f.model.getState().remainingSeconds,290);
  f.model.setVisible(true);f.advance(10000);assert.equal(f.model.getState().remainingSeconds,280);
  f.model.requestChoice();f.advance(500000);assert.equal(f.model.getState().usedMs,20000);assert.equal(f.model.getState().blocked,true);
});
test('expiry is delivered once despite repeated timer and visibility events',()=>{
  const f=fixture();f.model.chooseMinutes(1);f.advance(90000);for(let i=0;i<4;i++){f.advance(1000);f.model.setVisible(false);f.model.setVisible(true);}
  assert.equal(f.expired.length,1);assert.equal(f.model.getState().usedMs,60000);assert.equal(f.model.getState().remainingMs,0);
});
test('an explicit new choice starts a full new window without consuming blocked time',()=>{
  const f=fixture();f.model.chooseMinutes(1);f.advance(60000);f.advance(100000);f.model.chooseMinutes(10);assert.equal(f.model.getState().remainingSeconds,600);assert.equal(f.model.getState().generation,2);
  f.advance(1000);assert.equal(f.model.getState().remainingSeconds,599);assert.equal(f.expired.length,1);f.advance(599000);assert.equal(f.expired.length,2);
});
test('only bounded whole minutes can unlock the session',()=>{
  const f=fixture();for(const value of [undefined,null,'5',0,-1,.5,121,Infinity,NaN])assert.equal(f.model.chooseMinutes(value),false);
  assert.equal(f.model.getState().blocked,true);assert.equal(f.model.chooseMinutes(120),true);assert.equal(f.model.getState().remainingSeconds,7200);assert.deepEqual(SESSION_BUDGET_MINUTES,[5,10,15,20,30]);
});
test('backwards and non-finite clock values cannot extend an allowance',()=>{
  const f=fixture();f.model.chooseMinutes(1);f.advance(10000);f.set(5000);f.model.tick();assert.equal(f.model.getState().remainingSeconds,50);f.set(NaN);f.model.tick();assert.equal(f.model.getState().remainingSeconds,50);f.set(11000);f.model.tick();assert.equal(f.model.getState().remainingSeconds,49);
});
test('a late timer observes the complete foreground elapsed time and expires once',()=>{
  const f=fixture();f.model.chooseMinutes(5);f.advance(600000);assert.equal(f.expired.length,1);assert.equal(f.model.getState().remainingSeconds,0);assert.equal(f.model.getState().usedMs,300000);
});
test('destroying a model makes late ticks and choices inert',()=>{
  const f=fixture();f.model.chooseMinutes(1);f.model.destroy();f.advance(120000);assert.equal(f.model.chooseMinutes(5),false);assert.equal(f.model.getState().phase,'closed');assert.equal(f.expired.length,0);
});
test('leaving the game at the deadline does not deliver a notification after teardown',()=>{
  const f=fixture();f.model.chooseMinutes(1);f.set(90000);f.model.destroy();assert.equal(f.expired.length,0);assert.equal(f.model.getState().phase,'closed');
});
test('subscription removal stops later notifications and countdown formatting is bounded',()=>{
  const f=fixture();let notices=0;const stop=f.model.subscribe(()=>notices++);f.model.chooseMinutes(5);assert.equal(notices,1);stop();f.advance(1000);assert.equal(notices,1);
  assert.equal(formatSessionBudget(59.1),'1:00');assert.equal(formatSessionBudget(60),'1:00');assert.equal(formatSessionBudget(-7),'0:00');assert.equal(formatSessionBudget(9999999),'120:00');
});

test('one quiet warning arrives at the final minute and never repeats within that window',()=>{
  const f=fixture(),events=[];f.model.subscribe((state,type)=>events.push(type));f.model.chooseMinutes(5);
  f.advance(239999);assert.equal(f.warnings.length,0);assert.equal(f.model.getState().warningDelivered,false);
  f.advance(1);assert.equal(f.warnings.length,1);assert.equal(f.warnings[0].remainingSeconds,60);assert.equal(f.warnings[0].blocked,false);assert.equal(events.at(-1),'warning');
  f.advance(5000);f.model.setVisible(false);f.model.setVisible(true);f.advance(54000);assert.equal(f.warnings.length,1);assert.equal(f.model.getState().phase,'running');
  f.advance(1000);assert.equal(f.expired.length,1);assert.equal(f.warnings.length,1);
});

test('a custom one-minute window warns halfway through, without an immediate entry warning',()=>{
  const f=fixture();f.model.chooseMinutes(1);assert.equal(f.warnings.length,0);f.advance(29999);assert.equal(f.warnings.length,0);f.advance(1);
  assert.equal(f.warnings.length,1);assert.equal(f.warnings[0].remainingSeconds,30);f.advance(29000);assert.equal(f.warnings.length,1);
});

test('renewing the allowance resets its warning while retaining truthful session time',()=>{
  const f=fixture();f.model.chooseMinutes(2);f.advance(60000);assert.equal(f.warnings.length,1);
  f.model.chooseMinutes(5);assert.equal(f.model.getState().warningDelivered,false);assert.equal(f.model.getState().usedMs,60000);
  f.advance(240000);assert.equal(f.warnings.length,2);assert.equal(f.warnings[1].generation,2);assert.equal(f.model.getState().usedMs,300000);
});

test('hidden time does not trigger a warning, and an expired late tick has no stale nudge',()=>{
  const f=fixture();f.model.chooseMinutes(5);f.advance(200000);f.model.setVisible(false);f.advance(900000);assert.equal(f.warnings.length,0);
  f.model.setVisible(true);f.advance(40000);assert.equal(f.warnings.length,1);assert.equal(f.warnings[0].remainingSeconds,60);
  const late=fixture();late.model.chooseMinutes(5);late.advance(300001);assert.equal(late.warnings.length,0);assert.equal(late.expired.length,1);
});
