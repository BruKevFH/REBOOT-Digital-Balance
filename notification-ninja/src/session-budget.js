import {ninjaPortrait} from './mentor.js';
import {normalizeSessionRecap,renderSessionRecap} from './session-outro.js';

export const SESSION_BUDGET_MINUTES=Object.freeze([5,10,15,20,30]);
export const SESSION_BUDGET_MAX_MINUTES=120;
const validMinutes=value=>typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=SESSION_BUDGET_MAX_MINUTES;
const languageOf=value=>value==='en'?'en':'de';
const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

/** A new visit always starts without a time allowance. No storage or account data is used. */
export function createSessionBudget({now=()=>globalThis.performance?.now?.()??Date.now(),onExpire=()=>{},onWarning=()=>{}}={}){
  if(typeof now!=='function')throw new TypeError('The session budget needs a clock.');
  let phase='choice',reason='entry',visible=true,minutes=null,remainingMs=0,usedMs=0,generation=0,destroyed=false,warningDelivered=false;
  let last=Number(now());if(!Number.isFinite(last))last=0;
  const listeners=new Set();
  function getState(){return Object.freeze({phase,reason,visible,minutes,remainingMs,remainingSeconds:Math.ceil(remainingMs/1000),usedMs,generation,warningDelivered,blocked:phase!=='running',destroyed});}
  function notify(type){const state=getState();for(const listener of [...listeners])listener(state,type);return state;}
  function clock(){const value=Number(now());if(Number.isFinite(value))last=Math.max(last,value);return last;}
  function tick(){
    if(destroyed)return getState();
    const before=last,current=clock(),elapsed=current-before;
    if(phase!=='running'||!visible||elapsed<=0)return getState();
    const spent=Math.min(remainingMs,elapsed);remainingMs-=spent;usedMs+=spent;
    if(remainingMs===0){phase='expired';reason='expired';const state=notify('expired');onExpire(state);return state;}
    // A one-minute custom window gets a halfway nudge, rather than a warning on entry.
    if(!warningDelivered&&remainingMs<=Math.min(60000,minutes*30000)){warningDelivered=true;const state=notify('warning');onWarning(state);return state;}
    return notify('tick');
  }
  function chooseMinutes(value){
    if(destroyed||!validMinutes(value))return false;
    clock();minutes=value;remainingMs=value*60000;phase='running';reason=null;warningDelivered=false;generation++;notify('chosen');return true;
  }
  function setVisible(value){
    if(destroyed||typeof value!=='boolean')return false;
    tick();visible=value;clock();notify('visibility');return true;
  }
  function requestChoice(value='entry'){
    if(destroyed)return false;
    tick();phase=value==='expired'?'expired':'choice';reason=value==='expired'?'expired':'entry';remainingMs=0;minutes=null;clock();notify('choice');return true;
  }
  function subscribe(listener){if(typeof listener!=='function')throw new TypeError('A session budget listener must be a function.');if(destroyed)return ()=>{};listeners.add(listener);return ()=>listeners.delete(listener);}
  function destroy(){if(destroyed)return;destroyed=true;phase='closed';reason='closed';listeners.clear();}
  return Object.freeze({tick,chooseMinutes,setVisible,requestChoice,getState,subscribe,destroy});
}

export function formatSessionBudget(seconds){
  const safe=Math.max(0,Math.min(SESSION_BUDGET_MAX_MINUTES*60,Math.ceil(Number(seconds)||0)));
  return `${Math.floor(safe/60)}:${String(safe%60).padStart(2,'0')}`;
}

export function renderSessionBudgetBadge(state={}, {language='de'}={}){
  if(state.phase!=='running'&&state.phase!=='expired')return '';
  const english=languageOf(language)==='en',value=formatSessionBudget(state.remainingSeconds);
  const label=english?'Playtime left':'Spielzeit übrig';
  return `<span class="session-budget-status" role="timer" aria-live="off" aria-label="${label}: ${value}" translate="no" lang="${english?'en':'de'}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg><span>${english?'Left':'Noch'}</span><strong>${value}</strong></span>`;
}

const COPY=Object.freeze({
  de:Object.freeze({label:'Dein Zeitplan',kicker:'NIM · DEIN FOKUS-SENSEI',entryTitle:'Wie lange spielst du?',entryLine:'Setz dein Limit. Ich behalte die Zeit im Blick.',expiredTitle:'Deine Zeit ist um.',expiredLine:'Noch ein Zeitfenster – oder ab in die Pause?',hint:'Danach pausiert das Spiel automatisch.',custom:'Andere Zeit',customLabel:'Eigene Spielzeit in Minuten',range:'1–120 Minuten',choose:'Los!',home:'Pause machen · Homepage',invalid:'Wähle 1 bis 120 ganze Minuten.',unit:'Minuten',minutes:'Min.',focus:'Dein nächster Move liegt bei dir.'}),
  en:Object.freeze({label:'Your time plan',kicker:'NIM · YOUR FOCUS SENSEI',entryTitle:'How long will you play?',entryLine:'Set your limit. I’ll keep an eye on the time.',expiredTitle:'Your time is up.',expiredLine:'Choose more time — or take a break?',hint:'The game pauses automatically when time runs out.',custom:'Other time',customLabel:'Your playtime in minutes',range:'1–120 minutes',choose:'Go!',home:'Take a break · Homepage',invalid:'Choose 1 to 120 whole minutes.',unit:'minutes',minutes:'min',focus:'Your next move is up to you.'})
});

/** A mandatory gate. Only a duration selection or leaving for the homepage can continue. */
export function createSessionBudgetGate({container,background,model,now,onChoose=()=>{},onHome=()=>{},onBlock=()=>{},onWarning=()=>{},getRecap=()=>({}),language,getLanguage,onLanguageChange,document:doc=container?.ownerDocument||globalThis.document,autoTick=true}={}){
  if(!container||!doc?.createElement)throw new TypeError('A session budget gate needs a document and container.');
  const view=doc.defaultView||globalThis;
  const ownsModel=!model;model??=createSessionBudget({now});
  if(!model?.chooseMinutes||!model?.subscribe)throw new TypeError('A session budget gate needs a budget model.');
  let currentLanguage=languageOf(language??getLanguage?.()??doc.documentElement?.lang),active=false,reason='entry',disposed=false,lastFocus=null;
  let locked=[],enabledPath=[],timer=null,stopModel=()=>{},observer=null,previousMarker=null,warningTimer=null,warningState=null;
  const text=()=>COPY[currentLanguage];
  const controls=()=>[...container.querySelectorAll('button:not([disabled]),input:not([disabled]),[tabindex="0"]')].filter(node=>!node.hidden);
  function firstFocus(){const first=container.querySelector('[data-session-budget-minutes="5"]')||controls()[0];first?.focus({preventScroll:true});}
  function blockSiblings(){
    const nodes=new Set();if(background&&background!==container&&!background.contains?.(container))nodes.add(background);
    for(let branch=container;branch?.parentElement;branch=branch.parentElement){
      for(const sibling of branch.parentElement.children)if(sibling!==branch&&!['SCRIPT','STYLE','LINK'].includes(sibling.tagName))nodes.add(sibling);
      if(branch.parentElement===doc.body)break;
    }
    const existing=new Set(locked.map(value=>value.node));
    for(const node of nodes){if(!existing.has(node))locked.push({node,inert:node.inert===true});if(node.inert!==true)node.inert=true;}
    const path=new Set(enabledPath.map(value=>value.node));
    for(let branch=container;branch;branch=branch.parentElement){if(!path.has(branch))enabledPath.push({node:branch,inert:branch.inert===true});if(branch.inert===true)branch.inert=false;}
  }
  function releaseSiblings(){for(const {node,inert}of locked)node.inert=inert;for(const {node,inert}of enabledPath)node.inert=inert;locked=[];enabledPath=[];}
  function marker(blocked){if(blocked){previousMarker=doc.documentElement.getAttribute('data-ninja-session-budget-blocked');doc.documentElement.setAttribute('data-ninja-session-budget-blocked','true');}else if(previousMarker===null)doc.documentElement.removeAttribute('data-ninja-session-budget-blocked');else doc.documentElement.setAttribute('data-ninja-session-budget-blocked',previousMarker);}
  function clearWarning(){if(warningTimer!==null)view.clearTimeout(warningTimer);warningTimer=null;warningState=null;container.querySelector('[data-session-budget-warning]')?.remove();}
  function renderWarning(state){
    if(active||disposed||state.phase!=='running')return;
    const english=currentLanguage==='en',seconds=state.remainingSeconds;
    const label=seconds>=60?(english?'1 minute left':'Noch 1 Minute'):(english?`${seconds} seconds left`:`Noch ${seconds} Sekunden`);
    let node=container.querySelector('[data-session-budget-warning]');
    if(!node){node=doc.createElement('aside');node.className='session-budget-warning';node.setAttribute('data-session-budget-warning','');node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');node.setAttribute('translate','no');container.append(node);}
    node.lang=currentLanguage;node.innerHTML=`<span aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7v5l3 2"/></svg></span><div><strong>${label}</strong><span>${english?'A good moment for your last move.':'Ein guter Moment für deinen letzten Move.'}</span></div>`;
  }
  function warn(state){clearWarning();warningState=state;renderWarning(state);warningTimer=view.setTimeout(clearWarning,7000);onWarning(state);}
  function readRecap(){const state=model.getState();try{return normalizeSessionRecap(getRecap(state),state);}catch{return normalizeSessionRecap({},state);}}
  function render(){
    if(!active||disposed)return;
    const copy=text(),custom=container.querySelector('[name="minutes"]')?.value||'',focused=doc.activeElement;
    const focusedMinutes=focused?.dataset?.sessionBudgetMinutes,customFocused=focused?.name==='minutes';
    container.innerHTML=`<div class="session-budget-shade"><section class="session-budget-card" role="dialog" aria-modal="true" aria-labelledby="session-budget-title" aria-describedby="session-budget-line" data-session-budget-dialog translate="no" lang="${currentLanguage}"><div class="session-budget-hero" aria-hidden="true"><span class="session-budget-moon"></span><div class="session-budget-sensei">${ninjaPortrait()}</div><span class="session-budget-stamp">忍</span></div><div class="session-budget-content"><span class="session-budget-kicker">${copy.kicker}</span><h2 id="session-budget-title">${reason==='expired'?copy.expiredTitle:copy.entryTitle}</h2><p id="session-budget-line">${reason==='expired'?copy.expiredLine:copy.entryLine}</p>${reason==='expired'?renderSessionRecap(readRecap(),{language:currentLanguage,compact:true}):''}<div class="session-budget-options" role="group" aria-label="${copy.label}">${SESSION_BUDGET_MINUTES.map(value=>`<button type="button" class="session-budget-option" data-session-budget-minutes="${value}" aria-label="${value} ${copy.unit}"><strong>${value}</strong><span>${copy.minutes}</span></button>`).join('')}</div>${reason==='expired'?'':`<p class="session-budget-hint">${copy.hint}</p>`}<form class="session-budget-custom" data-session-budget-form autocomplete="off" novalidate><label for="session-budget-minutes">${copy.custom}</label><div><input id="session-budget-minutes" name="minutes" type="number" inputmode="numeric" min="1" max="120" step="1" autocomplete="off" aria-label="${copy.customLabel}" placeholder="${copy.range}" value="${escape(custom)}" aria-describedby="session-budget-error"><button type="submit" data-session-budget-action="choose-custom">${copy.choose}<span aria-hidden="true"> →</span></button></div><p id="session-budget-error" class="session-budget-error" role="alert" hidden></p></form><button type="button" class="session-budget-home" data-session-budget-action="home"><span aria-hidden="true">⌂</span> ${copy.home}<span aria-hidden="true"> →</span></button>${typeof onLanguageChange==='function'?`<div class="session-budget-languages" role="group" aria-label="Language"><button type="button" data-session-budget-language="de" aria-pressed="${currentLanguage==='de'}">DE</button><button type="button" data-session-budget-language="en" aria-pressed="${currentLanguage==='en'}">EN</button></div>`:''}</div></section></div>`;
    if(customFocused)container.querySelector('[name="minutes"]')?.focus({preventScroll:true});else if(focusedMinutes)container.querySelector(`[data-session-budget-minutes="${focusedMinutes}"]`)?.focus({preventScroll:true});
  }
  function hide(){if(!active)return;active=false;container.replaceChildren();releaseSiblings();marker(false);onBlock(false,{reason:'chosen',state:model.getState()});if(lastFocus?.isConnected&&!lastFocus.closest?.('[inert]'))lastFocus.focus?.({preventScroll:true});lastFocus=null;}
  function show(value='entry'){
    if(disposed)return false;
    clearWarning();reason=value==='expired'?'expired':'entry';
    if(model.getState().phase==='running')model.requestChoice(reason);
    if(!active){active=true;lastFocus=doc.activeElement;marker(true);blockSiblings();onBlock(true,{reason,state:model.getState()});}
    render();firstFocus();return true;
  }
  function choose(value){
    if(disposed||!active||!model.chooseMinutes(value))return false;
    const state=model.getState();hide();onChoose(value,state);return true;
  }
  function invalid(){const node=container.querySelector('#session-budget-error');if(node){node.textContent=text().invalid;node.hidden=false;}container.querySelector('[name="minutes"]')?.focus({preventScroll:true});}
  function click(event){
    if(!active)return;
    const target=event.target.closest?.('button');if(!target||!container.contains(target))return;
    if(target.hasAttribute('data-session-budget-minutes')){event.preventDefault();choose(Number(target.dataset.sessionBudgetMinutes));}
    else if(target.dataset.sessionBudgetAction==='home'){event.preventDefault();onHome(readRecap());}
    else if(target.dataset.sessionBudgetLanguage){event.preventDefault();const value=languageOf(target.dataset.sessionBudgetLanguage);onLanguageChange?.(value);setLanguage(value);}
  }
  function submit(event){if(!active||!event.target.matches?.('[data-session-budget-form]'))return;event.preventDefault();const raw=container.querySelector('[name="minutes"]')?.value?.trim()||'';if(!/^\d{1,3}$/.test(raw)||!choose(Number(raw)))invalid();}
  function keydown(event){
    if(!active)return;
    if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();return;}
    if(event.key==='Tab'){
      const items=controls(),first=items[0],last=items.at(-1);if(!first){event.preventDefault();return;}
      event.preventDefault();event.stopImmediatePropagation();
      const index=items.indexOf(doc.activeElement),next=index<0?(event.shiftKey?items.length-1:0):(index+(event.shiftKey?-1:1)+items.length)%items.length;
      items[next].focus({preventScroll:true});
    }
  }
  function outside(event){if(!active||container.contains(event.target))return;event.preventDefault();event.stopImmediatePropagation();}
  function focus(event){if(!active)return;blockSiblings();if(!container.contains(event.target)){event.stopImmediatePropagation();firstFocus();}}
  function stopKeyboard(event){if(active)event.stopPropagation();}
  function visibility(){model.setVisible(doc.hidden!==true);}
  function pagehide(){model.setVisible(false);}
  function pageshow(event){if(event.persisted){model.setVisible(doc.hidden!==true);model.requestChoice('entry');show('entry');}}
  function setLanguage(value){if(!['de','en'].includes(value))return false;currentLanguage=value;render();if(warningState)renderWarning(warningState);return true;}
  function destroy(){
    if(disposed)return;disposed=true;clearWarning();if(timer!==null)view.clearInterval(timer);stopModel();observer?.disconnect();
    container.removeEventListener('click',click);container.removeEventListener('submit',submit);container.removeEventListener('keydown',stopKeyboard);
    view.removeEventListener('keydown',keydown,true);view.removeEventListener('focusin',focus,true);view.removeEventListener('pagehide',pagehide);view.removeEventListener('pageshow',pageshow);doc.removeEventListener('visibilitychange',visibility);
    for(const type of ['pointerdown','pointerup','click','touchstart','contextmenu'])view.removeEventListener(type,outside,true);
    if(active){active=false;container.replaceChildren();releaseSiblings();marker(false);onBlock(false,{reason:'destroyed',state:model.getState()});}
    if(ownsModel)model.destroy();
  }
  container.addEventListener('click',click);container.addEventListener('submit',submit);container.addEventListener('keydown',stopKeyboard);
  view.addEventListener('keydown',keydown,true);view.addEventListener('focusin',focus,true);view.addEventListener('pagehide',pagehide);view.addEventListener('pageshow',pageshow);doc.addEventListener('visibilitychange',visibility);
  for(const type of ['pointerdown','pointerup','click','touchstart','contextmenu'])view.addEventListener(type,outside,{capture:true,passive:false});
  if(typeof view.MutationObserver==='function'&&doc.body){observer=new view.MutationObserver(()=>{if(active)blockSiblings();});observer.observe(doc.body,{childList:true,subtree:true,attributes:true,attributeFilter:['inert']});}
  model.setVisible(doc.hidden!==true);stopModel=model.subscribe((state,type)=>{if(type==='expired')show('expired');else if(type==='warning')warn(state);else if(type==='chosen')clearWarning();});
  if(autoTick)timer=view.setInterval(()=>model.tick(),250);
  model.requestChoice('entry');show('entry');
  return Object.freeze({model,show,choose,setLanguage,destroy,getState:()=>({...model.getState(),active,language:currentLanguage})});
}
