import {ninjaPortrait} from './mentor.js';
import {createIntroModalBoundary} from './ninja-intro.js';
import {getLanguage as appLanguage,onLanguageChange as appLanguageChange} from './i18n.js';

export const QUICKSTART_STORAGE_PREFIX='notification-ninja:quickstart:v1:';
export const QUICKSTART_STEPS=Object.freeze(['slice','keep','combo']);
const memory=new Map();
const storageDefault=()=>{try{return globalThis.localStorage||null;}catch{return null;}};
const scopeKey=scope=>QUICKSTART_STORAGE_PREFIX+encodeURIComponent(typeof scope==='string'&&scope.length>0&&scope.length<=160?scope:'guest');
function storageArgs(storage,scope){if(storage&&typeof storage==='object'&&('storage'in storage||'scope'in storage)&&!('getItem'in storage))return {storage:storage.storage===undefined?storageDefault():storage.storage,scope:storage.scope||'guest'};return {storage:storage===undefined?storageDefault():storage,scope:scope||'guest'};}
function remember(storage,key,value){let saved=memory.get(storage);if(!saved){saved=new Map();memory.set(storage,saved);}saved.set(key,value);if(saved.size>64)saved.delete(saved.keys().next().value);}

/** Device-only onboarding preferences. Never reads or writes a game save. */
export function readNinjaQuickstart(storage,scope){
  ({storage,scope}=storageArgs(storage,scope));const key=scopeKey(scope);let value=memory.get(storage)?.get(key)||null,available=Boolean(storage?.getItem&&storage?.setItem);
  try{const raw=storage?.getItem?.(key);if(typeof raw==='string'&&raw.length<=192){const parsed=JSON.parse(raw);if(parsed?.version===1&&parsed.seen===true&&typeof parsed.completed==='boolean')value=value||parsed;}}catch{available=false;}
  return {seen:value?.seen===true,completed:value?.completed===true,available};
}
export function shouldShowNinjaQuickstart(storage,scope){return !readNinjaQuickstart(storage,scope).seen;}
export function markNinjaQuickstart(storage,scope,{completed=false}={}){
  ({storage,scope}=storageArgs(storage,scope));const key=scopeKey(scope),value={version:1,seen:true,completed:completed===true};remember(storage,key,value);
  try{if(!storage?.setItem)return false;storage.setItem(key,JSON.stringify(value));return true;}catch{return false;}
}
export function resetNinjaQuickstart(storage,scope){({storage,scope}=storageArgs(storage,scope));const key=scopeKey(scope);memory.get(storage)?.delete(key);try{if(!storage?.removeItem)return false;storage.removeItem(key);return true;}catch{return false;}}

const targetsFor=step=>step===0?[{id:'feed',kind:'distraction',x:.5,y:.46}]:step===1?[{id:'book',kind:'useful',x:.5,y:.46}]:[{id:'feed',kind:'distraction',x:.34,y:.46},{id:'streak',kind:'distraction',x:.66,y:.46}];
const finite=value=>typeof value==='number'&&Number.isFinite(value);
// Test a segment against the same normalized rectangles used by the visible cards.
function intersects(a,b,target){
  const left=target.x-.125,right=target.x+.125,top=target.y-.19,bottom=target.y+.19,dx=b.x-a.x,dy=b.y-a.y;
  let low=0,high=1;
  for(const [p,q]of [[-dx,a.x-left],[dx,right-a.x],[-dy,a.y-top],[dy,bottom-a.y]]){if(p===0){if(q<0)return false;}else{const t=q/p;if(p<0)low=Math.max(low,t);else high=Math.min(high,t);if(low>high)return false;}}
  return true;
}

/** Unranked practice: only real intersections or explicit accessible decisions advance it. */
export function createNinjaQuickstartModel(){
  let step=0,phase='ready',elapsed=0,stepElapsed=0,phaseElapsed=0,playing=false,finished=false,feedback=null;
  let cut=new Set(),moves=0,attempts=0;
  const state=()=>({step,stepId:QUICKSTART_STEPS[step],phase,elapsed,stepElapsed,phaseElapsed,playing,paused:!playing,finished,moves,attempts,feedback,targets:targetsFor(step).map(item=>({...item,cut:cut.has(item.id)})),combo:step===2?cut.size:0,ranked:false,rewards:false});
  function success(message){phase='success';phaseElapsed=0;feedback=message;}
  function slice(from,to){
    if(!playing||finished||phase!=='ready'||![from?.x,from?.y,to?.x,to?.y].every(finite))return {ok:false,hits:[]};
    // A tap is not a swipe. Accessible controls have their own explicit decision API.
    if(Math.hypot(to.x-from.x,to.y-from.y)<.018)return {ok:false,hits:[]};
    const hits=targetsFor(step).filter(target=>!cut.has(target.id)&&intersects(from,to,target));
    if(!hits.length)return {ok:true,hits:[],correct:false};
    attempts++;
    if(step===1){stepElapsed=0;feedback='protect';return {ok:true,hits:hits.map(t=>t.id),correct:false};}
    for(const target of hits)cut.add(target.id);feedback=step===2&&cut.size<2?'one-more':'cut';
    if(cut.size===targetsFor(step).length){moves++;success(step===2?'combo':'cut');}
    return {ok:true,hits:hits.map(t=>t.id),correct:true};
  }
  function choose(action){
    if(!playing||finished||phase!=='ready'||!['slice','keep'].includes(action))return {ok:false};
    if(action==='keep'){if(step===1){attempts++;moves++;success('keep');return {ok:true,correct:true};}feedback='slice-hint';return {ok:true,correct:false};}
    const target=targetsFor(step).find(item=>!cut.has(item.id));return target?slice({x:target.x-.16,y:target.y+.12},{x:target.x+.16,y:target.y-.12}):{ok:false};
  }
  function advance(dt,{hidden=false,blocked=false}={}){
    if(!playing||finished||hidden||blocked||!finite(dt)||dt<=0)return state();
    const delta=Math.min(.1,dt);elapsed+=delta;stepElapsed+=delta;
    if(phase==='ready'&&step===1&&stepElapsed>=2.3){moves++;success('keep');}
    else if(phase==='success'){
      phaseElapsed+=delta;
      if(phaseElapsed>=.7){if(step===2){finished=true;playing=false;phase='complete';}else{step++;stepElapsed=0;phaseElapsed=0;phase='ready';feedback=null;cut=new Set();}}
    }
    return state();
  }
  function play(){if(finished)return false;playing=true;return true;}
  function pause(){playing=false;return state();}
  return Object.freeze({getState:state,slice,choose,advance,play,pause});
}

const COPY={
  de:{label:'Drei Ninja-Moves',brand:'DEIN ERSTER MOVE',skip:'Zum Hub',finish:'Los geht’s',step:'Move',of:'von',slice:'Schneiden',keep:'Durchlassen',keys:'Wischen · oder Tasten 1 / 2',stage:'Wischfeld. Ziehe mit Finger oder Maus durch die Karten. Alternativ: 1 zum Schneiden, 2 zum Durchlassen.',titles:['Ablenkung? Weg damit.','Was hilft, bleibt.','Zwei Karten. Eine Combo.'],hints:['Wische durch den Endlos-Feed.','Lass das Schulbuch durch.','Schneide beide Ablenkungen.'],labels:{feed:'Endlos-Feed',book:'Schulbuch',streak:'Streak-Druck'},feedback:{cut:'Sauberer Schnitt!',keep:'Gut geschützt!',combo:'Combo ×2!',protect:'Das hilft dir. Lass es durch.', 'one-more':'Noch eine!', 'slice-hint':'Das kann warten. Schneide es weg.'},done:'Drei Moves. Du bist bereit.',doneLine:'Dein Ziel. Dein Fokus. Deine Zeit.',foot:'Übung · ohne Punkte oder Belohnungen',paused:'Pausiert',intro:'Die ganze Ninja-Story findest du im Menü.'},
  en:{label:'Three ninja moves',brand:'YOUR FIRST MOVE',skip:'To the hub',finish:'Let’s play',step:'Move',of:'of',slice:'Slice',keep:'Let through',keys:'Swipe · or use keys 1 / 2',stage:'Swipe zone. Drag through cards with your finger or mouse. Alternatively: 1 to slice, 2 to let through.',titles:['Distraction? Slice it.','Keep what helps.','Two cards. One combo.'],hints:['Swipe through the endless feed.','Let the schoolbook through.','Slice both distractions.'],labels:{feed:'Endless feed',book:'Schoolbook',streak:'Streak pressure'},feedback:{cut:'Clean cut!',keep:'Good call!',combo:'Combo ×2!',protect:'This helps you. Let it through.', 'one-more':'One more!', 'slice-hint':'That can wait. Slice it away.'},done:'Three moves. You’re ready.',doneLine:'Your goal. Your focus. Your time.',foot:'Practice · no points or rewards',paused:'Paused',intro:'Find the full ninja story in the menu.'}
};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ICONS={
  feed:'<rect x="22" y="12" width="56" height="76" rx="9"/><path d="M34 30h32M34 42h32M34 54h18"/><path d="m61 65 9 10-9 10"/>',
  book:'<path d="M12 22q20-10 38 1 18-11 38-1v57q-20-10-38 1-18-11-38-1Z"/><path d="M50 24v54M23 36l17 3M23 48l17 3M60 39l17-3M60 51l17-3"/>',
  streak:'<path d="M57 9q18 23 3 35 15-3 15-17 23 28 9 49-9 15-32 15-27 0-35-20-8-22 12-45-1 18 12 20 18-15 16-37Z"/><path d="m50 59-5 12 7-2-3 13 12-19-8 2 4-9"/>'
};
function token(target,text){return `<span class="ninja-quickstart-token ${target.cut?'is-cut':''} ${target.kind==='useful'?'is-useful':''}" data-quickstart-target="${target.id}" style="--qx:${target.x*100}%;--qy:${target.y*100}%" aria-hidden="true"><svg viewBox="0 0 100 100" focusable="false">${ICONS[target.id]}</svg><strong>${escape(text.labels[target.id])}</strong><i class="ninja-quickstart-cutmark">✦</i></span>`;}

/** A modal input lesson. Pauses obey the mandatory session-time gate above it. */
export function createNinjaQuickstart({container,storage=storageDefault(),scope='guest',onDone=()=>{},onStateChange=()=>{},language,getLanguage=appLanguage,onLanguageChange=appLanguageChange,reducedMotion,autoTick=true}={}){
  if(!container?.ownerDocument)throw new TypeError('Ninja quickstart requires a DOM container.');
  const root=container,doc=root.ownerDocument,view=doc.defaultView||globalThis,boundary=createIntroModalBoundary(root),model=createNinjaQuickstartModel();
  const media=view.matchMedia?.('(prefers-reduced-motion: reduce)'),quiet=()=>reducedMotion===true||media?.matches===true;
  let active=false,disposed=false,done=false,raf=null,stamp=null,lastSignature='',pointer=null,previousFocus=null,unsubscribe=null,storageAvailable=readNinjaQuickstart(storage,scope).available,trailTimer=null;
  const lang=()=>language==='de'||language==='en'?language:getLanguage?.()==='en'?'en':'de';
  const words=()=>COPY[lang()];
  const blocked=()=>doc.documentElement?.dataset?.ninjaSessionBudgetBlocked==='true'||Boolean(root.closest?.('[inert]'));
  const getState=()=>({...model.getState(),active,disposed,language:lang(),storageAvailable,kind:'playable-three-move-quickstart',reducedMotion:quiet(),blocked:blocked(),hidden:doc.hidden===true});
  function report(){onStateChange(getState());}
  function clearPointer(){if(pointer){try{root.querySelector('[data-quickstart-stage]')?.releasePointerCapture(pointer.id);}catch{}pointer=null;}}
  function stopFrame(){if(raf!==null)view.cancelAnimationFrame?.(raf);raf=null;stamp=null;}
  function finish(completed){if(!active||done||blocked())return false;done=true;storageAvailable=markNinjaQuickstart(storage,scope,{completed});const result={completed,skipped:!completed,state:getState()};destroy();onDone(result);return true;}
  function render(focus=false){
    if(!active)return;const s=model.getState(),text=words();lastSignature=`${lang()}:${s.step}:${s.phase}:${s.feedback}:${s.combo}:${s.playing}`;
    const focused=doc.activeElement?.dataset?.quickstartAction;
    root.innerHTML=`<section id="ninja-quickstart" class="ninja-quickstart" lang="${lang()}" translate="no" data-quiet="${quiet()}" role="dialog" aria-modal="true" aria-labelledby="ninja-quickstart-title" aria-describedby="ninja-quickstart-hint"><header class="ninja-quickstart-top"><span>${escape(text.brand)}</span><button type="button" data-quickstart-action="skip" data-quickstart-skip>${escape(text.skip)} →</button></header><nav class="ninja-quickstart-progress" aria-label="${escape(text.label)}">${QUICKSTART_STEPS.map((id,i)=>`<span ${i===s.step?'aria-current="step"':''} class="${s.finished||i<s.step?'is-done':''}" aria-label="${escape(text.step)} ${i+1} ${escape(text.of)} 3">${s.finished||i<s.step?'✓':i+1}</span>`).join('')}</nav><div class="ninja-quickstart-heading"><div class="ninja-quickstart-mentor" aria-hidden="true">${ninjaPortrait()}</div><div><h2 id="ninja-quickstart-title">${escape(s.finished?text.done:text.titles[s.step])}</h2><p id="ninja-quickstart-hint">${escape(s.finished?text.doneLine:text.hints[s.step])}</p></div></div><div class="ninja-quickstart-stage" data-quickstart-stage tabindex="0" role="group" aria-label="${escape(text.stage)}"><svg class="ninja-quickstart-room" viewBox="768 0 768 512" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><image href="./assets/indie-worlds.png" width="1536" height="1024"/></svg><span class="ninja-quickstart-stage-shade" aria-hidden="true"></span>${s.finished?'<span class="ninja-quickstart-ready" aria-hidden="true">✦</span>':s.targets.map(target=>token(target,text)).join('')}<svg class="ninja-quickstart-trail" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path data-quickstart-trail/></svg><div class="ninja-quickstart-feedback" role="status" aria-live="polite" aria-atomic="true">${escape(s.feedback?text.feedback[s.feedback]||'':'')}</div><span class="ninja-quickstart-paused" ${s.playing||s.finished?'hidden':''}>${escape(text.paused)}</span>${s.step===1&&!s.finished?`<span class="ninja-quickstart-pass" aria-hidden="true"><i data-quickstart-pass></i> ✓</span>`:''}</div><div class="ninja-quickstart-actions">${s.finished?`<button type="button" class="is-primary" data-quickstart-action="finish" data-quickstart-finish>${escape(text.finish)} →</button>`:`<button type="button" ${s.phase!=='ready'||!s.playing?'disabled':''} data-quickstart-action="slice" data-quickstart-cut>✂ ${escape(text.slice)} <kbd>1</kbd></button><button type="button" ${s.phase!=='ready'||!s.playing?'disabled':''} data-quickstart-action="keep" data-quickstart-keep>✓ ${escape(text.keep)} <kbd>2</kbd></button>`}</div><footer><span>${escape(s.finished?text.intro:text.keys)}</span><small>${escape(text.foot)}</small></footer></section>`;
    const next=root.querySelector(focused?`[data-quickstart-action="${focused}"]:not(:disabled)`:'[data-quickstart-stage]');
    if(focus||focused)next?.focus?.({preventScroll:true});
    report();
  }
  function paint(){const s=model.getState(),bar=root.querySelector('[data-quickstart-pass]');if(bar)bar.style.width=`${Math.min(1,s.stepElapsed/2.3)*100}%`;}
  function advance(dt){if(!active||disposed)return getState();const before=model.getState();model.advance(dt,{hidden:doc.hidden===true,blocked:blocked()||Boolean(pointer&&before.phase==='success')});const s=model.getState(),signature=`${lang()}:${s.step}:${s.phase}:${s.feedback}:${s.combo}:${s.playing}`;if(signature!==lastSignature){clearPointer();render(s.finished||s.step!==before.step);}paint();return getState();}
  function frame(time){raf=null;if(!active||disposed)return;if(doc.hidden||blocked()){stamp=null;schedule();return;}const dt=stamp===null?0:(time-stamp)/1000;stamp=time;advance(dt);schedule();}
  function schedule(){if(autoTick&&active&&raf===null&&typeof view.requestAnimationFrame==='function')raf=view.requestAnimationFrame(frame);}
  function act(action){if(!active||disposed||blocked()||doc.hidden)return false;if(action==='skip')return finish(false);if(action==='finish')return model.getState().finished?finish(true):false;const result=model.choose(action);if(result.ok){render();paint();}return result.ok;}
  function click(event){const button=event.target.closest?.('[data-quickstart-action]');if(button&&root.contains(button)){event.preventDefault();event.stopPropagation();act(button.dataset.quickstartAction);}}
  function point(event){const box=root.querySelector('[data-quickstart-stage]')?.getBoundingClientRect();return box?.width&&box?.height?{x:(event.clientX-box.left)/box.width,y:(event.clientY-box.top)/box.height}:null;}
  function drawTrail(from,to){if(quiet())return;const path=root.querySelector('[data-quickstart-trail]');if(!path)return;path.setAttribute('d',`M${from.x*1000} ${from.y*600}L${to.x*1000} ${to.y*600}`);path.classList.remove('is-fading');if(trailTimer!==null)view.clearTimeout?.(trailTimer);trailTimer=view.setTimeout?.(()=>{trailTimer=null;path.classList.add('is-fading');},60);}
  function pointerDown(event){if(!active||blocked()||doc.hidden||!model.getState().playing||model.getState().phase!=='ready'||event.isPrimary===false||event.button>0||!event.target.closest?.('[data-quickstart-stage]'))return;const p=point(event);if(!p)return;event.preventDefault();event.stopPropagation();clearPointer();pointer={id:event.pointerId,point:p,origin:p};try{root.querySelector('[data-quickstart-stage]').setPointerCapture(event.pointerId);}catch{}}
  function pointerMove(event){if(!pointer||event.pointerId!==pointer.id||blocked()||doc.hidden||!model.getState().playing)return;const to=point(event);if(!to)return;event.preventDefault();event.stopPropagation();const from=pointer.point;pointer.point=to;drawTrail(from,to);const result=model.slice(from,to);if(result.hits?.length){const s=model.getState();if(result.correct)for(const id of result.hits)root.querySelector(`[data-quickstart-target="${id}"]`)?.classList.add('is-cut');root.querySelector('.ninja-quickstart-feedback').textContent=words().feedback[s.feedback]||'';for(const button of root.querySelectorAll('[data-quickstart-cut],[data-quickstart-keep]'))button.disabled=s.phase!=='ready';lastSignature=`${lang()}:${s.step}:${s.phase}:${s.feedback}:${s.combo}:${s.playing}`;report();}}
  function pointerUp(event){if(pointer?.id===event.pointerId){pointerMove(event);clearPointer();}}
  function keydown(event){if(!active||blocked()||doc.hidden||event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;if(['1','2'].includes(event.key)){event.preventDefault();event.stopPropagation();act(event.key==='1'?'slice':'keep');}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();}else if(event.key==='Tab'){const choices=[...root.querySelectorAll('button:not(:disabled),[tabindex="0"]')].filter(e=>!e.hidden),first=choices[0],last=choices.at(-1);if(event.shiftKey&&doc.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&doc.activeElement===last){event.preventDefault();first?.focus();}}}
  function visibility(){stamp=null;clearPointer();report();}
  function pause(){model.pause();stopFrame();clearPointer();if(active)render();return getState();}
  function resume(){if(!active||disposed||blocked()||doc.hidden)return false;model.play();stamp=null;render(true);schedule();return true;}
  function show(){if(disposed)return false;if(active)return controller;active=true;previousFocus=doc.activeElement;boundary.activate();root.classList.add('ninja-quickstart-layer');model.play();root.addEventListener('click',click);root.addEventListener('pointerdown',pointerDown);root.addEventListener('pointermove',pointerMove);root.addEventListener('pointerup',pointerUp);root.addEventListener('pointercancel',clearPointer);root.addEventListener('lostpointercapture',clearPointer);root.addEventListener('keydown',keydown);doc.addEventListener('visibilitychange',visibility);if(typeof onLanguageChange==='function')unsubscribe=onLanguageChange(()=>{if(active){clearPointer();render();}});render(true);paint();schedule();return controller;}
  function destroy(){if(disposed)return;disposed=true;active=false;model.pause();stopFrame();clearPointer();if(trailTimer!==null)view.clearTimeout?.(trailTimer);trailTimer=null;unsubscribe?.();unsubscribe=null;root.removeEventListener('click',click);root.removeEventListener('pointerdown',pointerDown);root.removeEventListener('pointermove',pointerMove);root.removeEventListener('pointerup',pointerUp);root.removeEventListener('pointercancel',clearPointer);root.removeEventListener('lostpointercapture',clearPointer);root.removeEventListener('keydown',keydown);doc.removeEventListener('visibilitychange',visibility);root.replaceChildren();root.classList.remove('ninja-quickstart-layer');boundary.release();if(previousFocus?.isConnected&&!previousFocus.closest?.('[inert]'))previousFocus.focus?.({preventScroll:true});report();}
  const controller=Object.freeze({show,destroy,getState,pause,resume,advance});return controller;
}
