import {worldArt} from './scene-art.js';

const contexts=['study','gaming','sleep'];
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const languageOf=value=>value==='en'?'en':'de';
const freeze=value=>{if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;};

/** Authored, optional practice. None of these actions enters the ranked game or account economy. */
export const DOJO_EXERCISES=freeze({
 study:{rounds:[['safety','task','feed'],['break','correction','offer']]},
 gaming:{rounds:[['together','cover','rest'],['together','cover','together','rest']],beatMs:750},
 sleep:{points:[{x:.13,y:.76},{x:.29,y:.45},{x:.5,y:.26},{x:.71,y:.45},{x:.87,y:.76}],holdMs:3000}
});

/** Pure model: the caller supplies visible foreground time. Pauses never advance a cue or hold. */
export function createDojoExerciseModel(context='study'){
 const selected=contexts.includes(context)?context:'study';
 let round=0,index=0,errors=0,finished=false,paused=false,hidden=false,feedback=null,observed=0,tracing=false,holding=false,held=0;
 let phase=selected==='gaming'?'observe':selected==='sleep'?'path':'input';
 const config=DOJO_EXERCISES[selected];
 const usable=()=>!finished&&!paused&&!hidden;
 const expected=()=>config.rounds?.[round]?.[index];
 function state(){return {context:selected,round,index,errors,finished,paused,hidden,phase,feedback,ranked:false,rewards:false,completed:finished,
   totalRounds:config.rounds?.length||1,sequence:config.rounds?.[round]?.slice()||[],beat:selected==='gaming'&&phase==='observe'?Math.min(Math.floor(observed/config.beatMs),config.rounds[round].length-1):-1,
   pointCount:selected==='sleep'?config.points.length:0,tracing,holding,holdProgress:selected==='sleep'?held/config.holdMs:0};}
 function choose(id){
  if(!usable()||phase!=='input'||typeof id!=='string')return false;
  if(!config.rounds[round].includes(id))return false;
  if(id!==expected()){errors++;feedback='retry';if(selected==='gaming')index=0;return false;}
  index++;feedback='correct';
  if(index===config.rounds[round].length){phase='round-complete';feedback='round-complete';}
  return true;
 }
 function next(){
  if(!usable()||phase!=='round-complete')return false;
  if(round+1===config.rounds.length){finished=true;phase='complete';feedback='complete';}
  else{round++;index=0;observed=0;feedback=null;phase=selected==='gaming'?'observe':'input';}
  return true;
 }
 function replay(){if(!usable()||selected!=='gaming'||phase==='round-complete')return false;observed=0;index=0;phase='observe';feedback=null;return true;}
 function point(value){return value&&Number.isFinite(value.x)&&Number.isFinite(value.y)?{x:clamp(value.x,0,1),y:clamp(value.y,0,1)}:null;}
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function beginTrace(value){
  const p=point(value);if(!usable()||selected!=='sleep'||phase!=='path'||!p)return false;
  if(distance(p,config.points[0])>.13){feedback='start';return false;}
  tracing=true;index=1;feedback=null;return true;
 }
 function moveTrace(value){
  const p=point(value);if(!usable()||!tracing||phase!=='path'||!p)return false;
  const a=config.points[index-1],b=config.points[index],dx=b.x-a.x,dy=b.y-a.y;
  const projection=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy),0,1);
  if(distance(p,{x:a.x+projection*dx,y:a.y+projection*dy})>.15){feedback='steady';return false;}
  feedback=null;
  if(distance(p,b)<.13){index++;if(index===config.points.length){phase='hold';tracing=false;index=0;feedback='path-complete';}}
  return true;
 }
 function endTrace(){if(!tracing)return false;tracing=false;index=0;feedback='again';return true;}
 function step(){
  if(!usable()||selected!=='sleep'||phase!=='path')return false;
  tracing=false;index++;feedback=null;
  if(index===config.points.length){phase='hold';index=0;feedback='path-complete';}
  return true;
 }
 function startHold(){if(!usable()||selected!=='sleep'||phase!=='hold')return false;holding=true;feedback=null;return true;}
 function endHold(){if(!holding)return false;holding=false;held=0;return true;}
 function advance(milliseconds){
  if(!usable()||!Number.isFinite(milliseconds)||milliseconds<=0)return false;
  const delta=Math.min(milliseconds,250);
  if(selected==='gaming'&&phase==='observe'){
   observed+=delta;if(observed>=config.rounds[round].length*config.beatMs){phase='input';index=0;feedback='your-turn';}return true;
  }
  if(selected==='sleep'&&phase==='hold'&&holding){held=Math.min(config.holdMs,held+delta);if(held===config.holdMs){holding=false;finished=true;phase='complete';feedback='complete';}return true;}
  return false;
 }
 function pause(){paused=true;endTrace();endHold();return state();}
 function resume(){paused=false;return state();}
 function setHidden(value){hidden=Boolean(value);if(hidden){endTrace();endHold();}return state();}
 return Object.freeze({getState:state,choose,next,replay,beginTrace,moveTrace,endTrace,step,startHold,endHold,advance,pause,resume,setHidden});
}

const WORDS=freeze({
 de:{back:'Zurück',kicker:'DOJO-MOVE',study:'Prioritäten-Ninja',gaming:'Team-Echo',sleep:'Laternenpfad',studyGoal:'Dein Ziel: die Schulaufgabe beenden. Was zählt zuerst?',gamingGoal:'Ein Team. Ein Plan. Gib die Signale in derselben Reihenfolge zurück.',sleepGoal:'Folge den Laternen. Danach: ruhig halten.',round:'Runde',ready:'Geschafft!',finish:'Zurück ins Dojo',next:'Nächster Move',doneStudy:'Wichtig schlägt laut.',doneGaming:'Dein Team hört dich. Deine Pause zählt auch.',doneSleep:'Ruhig. Präzise. Bei dir.',note:'Freie Übung · ohne Münzen oder Rangliste',retryStudy:'Schau auf dein Ziel: Sicherheit und echte Bedürfnisse zuerst.',retryGaming:'Kein Stress. Starte die Folge noch einmal.',correct:'Passt. Was kommt danach?',roundComplete:'Gute Reihenfolge!',watch:'NIM zeigt vor',yourTurn:'Jetzt dein Team-Echo',replay:'Noch einmal zeigen',path:'Start → Laternen → Ziel',step:'Nächste Laterne',alternative:'Lieber mit Tasten? Nutze „Nächste Laterne“.',hold:'Ruhig halten',holdHint:'3 Sekunden halten · Maustaste, Finger oder Leertaste',release:'Loslassen ist okay. Versuch es in Ruhe neu.',steady:'Bleib nahe am Pfad. Du hast Zeit.',start:'Beginne bei der linken Laterne.',again:'Beginne links noch einmal. Ohne Zeitdruck.',pathComplete:'Pfad geschafft. Halte jetzt die Ruhe.',paused:'Übung pausiert',progress:'Dein Pfad',together:'Zusammen',cover:'Deckung',rest:'Pause',safety:'Echte Sicherheitswarnung',task:'Hinweis zur Schulaufgabe',feed:'Neuer Clip im Feed',break:'Du brauchst Wasser',correction:'Korrektur zur Aufgabe',offer:'Blinkendes Shop-Angebot',keys:'Tasten 1–3 · Tab zum Wechseln',ordinal:'als Nächstes',result:'Move gelernt',sleepKeys:'Alternative: fünfmal „Nächste Laterne“, dann Ruhe halten.'},
 en:{back:'Back',kicker:'DOJO MOVE',study:'Priority ninja',gaming:'Team echo',sleep:'Lantern path',studyGoal:'Your goal: finish your school task. What matters first?',gamingGoal:'One team. One plan. Send the signals back in the same order.',sleepGoal:'Follow the lanterns. Then: hold steady.',round:'Round',ready:'You did it!',finish:'Back to the dojo',next:'Next move',doneStudy:'Important beats loud.',doneGaming:'Your team hears you. Your break matters too.',doneSleep:'Calm. Precise. Present.',note:'Free practice · no coins or leaderboard',retryStudy:'Check your goal: safety and real needs come first.',retryGaming:'No stress. Start the sequence again.',correct:'That fits. What comes next?',roundComplete:'Good sequence!',watch:'Watch NIM',yourTurn:'Your team echo',replay:'Show it again',path:'Start → lanterns → finish',step:'Next lantern',alternative:'Prefer buttons? Use “Next lantern”.',hold:'Hold steady',holdHint:'Hold for 3 seconds · mouse, touch or Space',release:'Letting go is okay. Try again at your own pace.',steady:'Stay close to the path. Take your time.',start:'Start at the left lantern.',again:'Start again on the left. No time pressure.',pathComplete:'Path complete. Hold steady now.',paused:'Practice paused',progress:'Your path',together:'Together',cover:'Cover',rest:'Break',safety:'Genuine safety warning',task:'Hint for your school task',feed:'New clip in your feed',break:'You need water',correction:'Correction for your task',offer:'Flashing shop offer',keys:'Keys 1–3 · Tab to navigate',ordinal:'next',result:'Move learned',sleepKeys:'Alternative: choose “Next lantern” five times, then hold steady.'}
});
const ICON_PATHS={safety:'<path d="M16 3 30 28H2Z"/><path d="M16 11v8m0 4v1"/>',task:'<path d="M16 7C11 3 5 4 2 6v21c5-3 10-2 14 1 4-3 9-4 14-1V6c-3-2-9-3-14 1Zm0 0v21"/>',feed:'<rect x="5" y="3" width="22" height="26" rx="4"/><path d="m13 10 8 6-8 6Z"/>',break:'<path d="M7 12h17l-2 17H9Zm17 2h3a4 4 0 0 1-4 8M12 3v4m7-4v4"/>',correction:'<path d="M11 5H5v25h22V5h-6M11 2h10v7H11Zm-1 16 4 4 9-10"/>',offer:'<path d="m16 2 4 9 10 1-8 7 3 10-9-5-9 5 3-10-8-7 10-1Z"/>',together:'<circle cx="10" cy="9" r="4"/><circle cx="23" cy="10" r="4"/><path d="M2 28v-6a8 8 0 0 1 16 0v6m2-11a7 7 0 0 1 10 6v5"/>',cover:'<path d="m16 2 12 5-2 14-10 9L6 21 4 7Z"/><path d="m10 15 4 4 9-9"/>',rest:'<rect x="6" y="4" width="7" height="24" rx="2"/><rect x="20" y="4" width="7" height="24" rx="2"/>'};
const icon=item=>`<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${ICON_PATHS[item]||''}</svg>`;
const DISPLAY_ORDER={study:[['feed','safety','task'],['correction','offer','break']],gaming:[['together','cover','rest'],['together','cover','rest']]};
let instance=0;

/** Root-scoped UI; the parent must pause this controller while the mandatory time gate blocks. */
export function createDojoExercise({container,context='study',onClose=()=>{},onComplete=()=>{},language,getLanguage,document:doc=container?.ownerDocument||globalThis.document,autoTick=true}={}){
 if(!container||!doc)throw new TypeError('Dojo exercises require a container and document.');
 const model=createDojoExerciseModel(context),id=`dojo-move-${++instance}`;
 let active=false,disposed=false,reported=false,currentLanguage=languageOf(language??getLanguage?.()??doc.documentElement?.lang),lastTick=0,frame=null,pointer=null,holdKey=null;
 const view=doc.defaultView||globalThis;
 const blocked=()=>doc.documentElement?.dataset?.ninjaSessionBudgetBlocked==='true'||Boolean(container.closest?.('[inert]'));
 const words=()=>WORDS[currentLanguage];
 function message(state,t){
  const map={retry:state.context==='study'?t.retryStudy:t.retryGaming,correct:t.correct,'round-complete':t.roundComplete,'your-turn':t.yourTurn,steady:t.steady,start:t.start,again:t.again,'path-complete':t.pathComplete};
  return state.paused?t.paused:map[state.feedback]|| (state.context==='gaming'?(state.phase==='observe'?t.watch:t.yourTurn):state.context==='sleep'?(state.phase==='hold'?t.release:t.path):t.studyGoal);
 }
 function release(){pointer=null;holdKey=null;model.endTrace();model.endHold();}
 function report(){if(model.getState().finished&&!reported){reported=true;onComplete({context:model.getState().context,completed:true,ranked:false,rewards:false});}}
 function focusAction(){if(active&&!blocked()&&!model.getState().paused)(container.querySelector('[data-dojo-action="next"]')||container.querySelector('[data-dojo-choice]:not(:disabled)')||container.querySelector('[data-dojo-action="step"]')||container.querySelector('[data-dojo-hold]')||container.querySelector('.dojo-move-primary')||container.querySelector('[data-dojo-action="close"]'))?.focus({preventScroll:true});}
 function render(focus=false){
  if(!active||disposed)return;
  const s=model.getState(),t=words(),choices=DISPLAY_ORDER[s.context]?.[s.round]||[];
  let content='';
  if(s.finished)content=`<div class="dojo-move-result" role="status"><span aria-hidden="true">✦</span><h3>${t.ready}</h3><p>${t[s.context==='study'?'doneStudy':s.context==='gaming'?'doneGaming':'doneSleep']}</p><button type="button" class="dojo-move-primary" data-dojo-action="close">${t.finish} →</button></div>`;
  else if(s.context==='sleep'){
   const points=DOJO_EXERCISES.sleep.points;
   content=`<div class="dojo-move-lanterns ${s.phase==='hold'?'is-traced':''}" data-dojo-path tabindex="0" role="group" aria-label="${t.path}" aria-describedby="${id}-alternative"><svg viewBox="0 0 600 270" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path class="dojo-move-path-shadow" d="M78 205L174 122L300 70L426 122L522 205"/><path class="dojo-move-path-line" d="M78 205L174 122L300 70L426 122L522 205"/>${points.map((p,i)=>`<g class="dojo-move-lantern ${s.phase==='hold'||i<s.index?'is-lit':''}" transform="translate(${p.x*600},${p.y*270})"><circle r="24"/><path d="M-11-9H11V10H-11ZM-6-15H6M-7 15H7"/><text y="40">${i+1}</text></g>`).join('')}</svg></div><div class="dojo-move-sleep-controls">${s.phase==='path'?`<button type="button" data-dojo-action="step">${t.step} <span aria-hidden="true">${s.index+1}/5 →</span></button>`:`<button type="button" class="dojo-move-hold" data-dojo-hold aria-describedby="${id}-hold"><span class="dojo-move-hold-fill" style="--dojo-hold:${s.holdProgress}"></span><span>${t.hold} <span aria-hidden="true">◌</span></span></button><progress class="dojo-move-progress" max="100" value="${Math.round(s.holdProgress*100)}" aria-label="${t.hold}"></progress><p id="${id}-hold">${t.holdHint}</p>`}</div><p class="dojo-move-alternative" id="${id}-alternative">${s.phase==='path'?t.alternative:t.sleepKeys}</p>`;
  }else{
   const seq=s.context==='gaming'?`<ol class="dojo-move-sequence" aria-label="${t.progress}">${s.sequence.map((item,i)=>`<li class="${s.phase==='observe'&&s.beat===i?'is-cue':''} ${s.phase!=='observe'&&i<s.index?'is-done':''}" data-dojo-beat="${i}"><span aria-hidden="true">${icon(item)}</span><small>${t[item]}</small></li>`).join('')}</ol>`:`<ol class="dojo-move-priorities" aria-label="${t.progress}">${s.sequence.map((item,i)=>`<li class="${i<s.index?'is-done':''}"><span>${i+1}</span><small>${i<s.index?t[item]:'···'}</small></li>`).join('')}</ol>`;
   content=`${seq}<div class="dojo-move-signals">${choices.map((item,i)=>`<button type="button" data-dojo-choice="${item}" ${s.phase!=='input'||s.paused||(s.context==='study'&&s.sequence.indexOf(item)<s.index)?'disabled':''}><span class="dojo-move-signal-icon" aria-hidden="true">${icon(item)}</span><strong>${t[item]}</strong><kbd aria-hidden="true">${i+1}</kbd></button>`).join('')}</div>${s.phase==='round-complete'?`<button type="button" class="dojo-move-primary" data-dojo-action="next">${s.round+1===s.totalRounds?t.result:t.next} →</button>`:s.context==='gaming'?`<button type="button" class="dojo-move-replay" data-dojo-action="replay">↻ ${t.replay}</button>`:''}<p class="dojo-move-keys">${t.keys}</p>`;
  }
  container.innerHTML=`<div class="dojo-move-shade"><section class="dojo-move-panel" data-dojo-context="${s.context}" role="dialog" aria-modal="true" aria-labelledby="${id}-title" aria-describedby="${id}-goal" translate="no" lang="${currentLanguage}"><header class="dojo-move-header"><button type="button" data-dojo-action="close">← ${t.back}</button><span>${t.kicker}${s.context!=='sleep'&&!s.finished?` · ${s.round+1}/${s.totalRounds}`:''}</span></header><div class="dojo-move-hero" aria-hidden="true">${worldArt(s.context)}<span>${s.context==='study'?'文':s.context==='gaming'?'遊':'月'}</span></div><div class="dojo-move-content"><h2 id="${id}-title">${t[s.context]}</h2><p class="dojo-move-goal" id="${id}-goal">${t[`${s.context}Goal`]}</p>${content}<p class="dojo-move-feedback" role="status" aria-live="polite" aria-atomic="true">${s.finished?'':message(s,t)}</p><small class="dojo-move-note">${t.note}</small></div></section></div>`;
  if(focus)focusAction();
  report();
 }
 function action(value){
  if(!active||disposed||blocked()||model.getState().paused||doc.hidden)return false;
  if(value==='close'){destroy();onClose();return true;}
  if(value==='next'&&model.next()){render(true);return true;}
  if(value==='replay'&&model.replay()){render();return true;}
  if(value==='step'&&model.step()){render(true);return true;}
  return false;
 }
 function click(event){
  const target=event.target.closest?.('[data-dojo-action],[data-dojo-choice]');if(!target||!container.contains(target))return;
  event.preventDefault();if(target.dataset.dojoAction){action(target.dataset.dojoAction);return;}
  if(!active||blocked()||model.getState().paused||doc.hidden)return;
  const before=model.getState();model.choose(target.dataset.dojoChoice);if(model.getState().index!==before.index||model.getState().errors!==before.errors)render(true);
 }
 function coordinates(event){const rect=container.querySelector('[data-dojo-path]')?.getBoundingClientRect();return rect&&rect.width&&rect.height?{x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height}:null;}
 function pointerdown(event){
  if(!active||blocked()||doc.hidden||model.getState().paused||event.button>0)return;
  const hold=event.target.closest?.('[data-dojo-hold]'),path=event.target.closest?.('[data-dojo-path]');
  if(hold&&model.startHold()){pointer={id:event.pointerId,type:'hold'};event.preventDefault();hold.setPointerCapture?.(event.pointerId);}
  else if(path&&model.beginTrace(coordinates(event))){pointer={id:event.pointerId,type:'path'};event.preventDefault();path.setPointerCapture?.(event.pointerId);updateVisuals();}
 }
 function pointermove(event){if(pointer?.type!=='path'||pointer.id!==event.pointerId||blocked()||doc.hidden)return;event.preventDefault();const before=model.getState().phase;model.moveTrace(coordinates(event));if(model.getState().phase!==before){pointer=null;render(true);}else updateVisuals();}
 function pointerup(event){if(pointer?.id!==event.pointerId)return;release();updateVisuals();}
 function keydown(event){
  if(event.altKey||event.ctrlKey||event.metaKey||!active||blocked()||model.getState().paused||doc.hidden)return;
  if(event.key==='Tab'){
   const controls=[...container.querySelectorAll('button:not(:disabled),[tabindex="0"]')],first=controls[0],last=controls.at(-1);
   if(event.shiftKey&&doc.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&doc.activeElement===last){event.preventDefault();first?.focus();}return;
  }
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();action('close');return;}
  if(event.target.closest?.('[data-dojo-hold]')&&[' ','Enter'].includes(event.key)){
   event.preventDefault();event.stopPropagation();if(!event.repeat&&model.startHold())holdKey=event.key;return;
  }
  if(event.repeat)return;
  if(['1','2','3'].includes(event.key)){
   const target=container.querySelectorAll('[data-dojo-choice]')[Number(event.key)-1];if(target&&!target.disabled){event.preventDefault();event.stopPropagation();target.click();}
  }
 }
 function keyup(event){if(blocked())return;if(event.key===holdKey){event.preventDefault();release();updateVisuals();}}
 function updateVisuals(){
  if(!active||disposed)return;
  const s=model.getState();container.querySelectorAll('[data-dojo-beat]').forEach((el,i)=>el.classList.toggle('is-cue',s.phase==='observe'&&s.beat===i));
  container.querySelectorAll('.dojo-move-lantern').forEach((el,i)=>el.classList.toggle('is-lit',s.phase==='hold'||i<s.index));
  const fill=container.querySelector('.dojo-move-hold-fill');if(fill)fill.style.setProperty('--dojo-hold',s.holdProgress);
  const progress=container.querySelector('progress');if(progress)progress.value=Math.round(s.holdProgress*100);
  const feedback=container.querySelector('.dojo-move-feedback');if(feedback){const next=message(s,words());if(feedback.textContent!==next)feedback.textContent=next;}
 }
 function tick(time){
  if(!active||disposed)return;
  const s=model.getState(),delta=lastTick?Math.max(0,time-lastTick):0;lastTick=time;
  if(blocked())model.pause();
  model.advance(delta);
  if(model.getState().phase!==s.phase)render(true);else updateVisuals();
  if(autoTick)frame=view.requestAnimationFrame(tick);
 }
 function visibility(){release();model.setHidden(doc.hidden);lastTick=0;updateVisuals();}
 function blur(){release();updateVisuals();}
 function show(){
  if(disposed)return controller;
  if(!active){active=true;model.setHidden(doc.hidden);container.addEventListener('click',click);container.addEventListener('pointerdown',pointerdown);container.addEventListener('pointermove',pointermove);container.addEventListener('pointerup',pointerup);container.addEventListener('pointercancel',pointerup);container.addEventListener('keydown',keydown);doc.addEventListener('keyup',keyup);doc.addEventListener('visibilitychange',visibility);view.addEventListener?.('blur',blur);if(autoTick)frame=view.requestAnimationFrame(tick);}
  render(true);return controller;
 }
 function pause(){release();model.pause();lastTick=0;updateVisuals();return controller;}
 function resume(){model.resume();lastTick=0;updateVisuals();if(doc.activeElement===doc.body||!doc.activeElement)focusAction();return controller;}
 function setLanguage(value){const hadFocus=container.contains(doc.activeElement);currentLanguage=languageOf(value??getLanguage?.());release();render(hadFocus);return controller;}
 function destroy(){
  if(disposed)return;disposed=true;active=false;release();if(frame!==null)view.cancelAnimationFrame?.(frame);container.removeEventListener('click',click);container.removeEventListener('pointerdown',pointerdown);container.removeEventListener('pointermove',pointermove);container.removeEventListener('pointerup',pointerup);container.removeEventListener('pointercancel',pointerup);container.removeEventListener('keydown',keydown);doc.removeEventListener('keyup',keyup);doc.removeEventListener('visibilitychange',visibility);view.removeEventListener?.('blur',blur);if(container.querySelector('.dojo-move-panel'))container.replaceChildren();
 }
 const controller=Object.freeze({show,destroy,pause,resume,setLanguage,getState:()=>({...model.getState(),active,language:currentLanguage})});return controller;
}
