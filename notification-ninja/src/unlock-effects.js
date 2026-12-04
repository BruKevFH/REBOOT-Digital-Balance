/** Presentation only: callers report genuine unlocks; this view never reads or writes a player. */
import {SKIN_PRESENTATIONS,SKIN_RARITIES} from './skin-presentation.js';
import {getThrowerLayout} from './throwers.js';

export const UNLOCK_EFFECT_LIMITS=Object.freeze({durationMs:2600,maxQueue:3,maxRemembered:256});
const TYPES=new Set(['skin','achievement','skill','world','level','background']);
const COPY=Object.freeze({
  de:Object.freeze({skin:'Neuer Ninja-Look',achievement:'Erfolg freigeschaltet',skill:'Neue Fähigkeit',world:'Neue Spielwelt',level:'Neues Level',background:'Neue Kulisse',new:'NEU',unlocked:'Freigeschaltet'}),
  en:Object.freeze({skin:'New ninja look',achievement:'Achievement unlocked',skill:'New ability',world:'New world',level:'New level',background:'New backdrop',new:'NEW',unlocked:'Unlocked'})
});
const INSTANCES=new WeakMap();
const languageOf=value=>value==='en'?'en':'de';
const clean=(value,max)=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/gu,' ').trim().slice(0,max):'';
const validKey=value=>typeof value==='string'&&value.length>0&&value.length<=128&&!/[\u0000-\u001f\u007f]/u.test(value);
const ICONS=Object.freeze({
  skin:'<path d="M14 30V19a10 10 0 0 1 20 0v11l-5 5H19l-5-5Z"/><path class="unlock-effect__ivory" d="M13 18h22v10H13z"/><path d="M19 23h2m6 0h2"/><path class="unlock-effect__ribbon" d="m33 16 8-3-3 9-5-6Z"/>',
  achievement:'<path d="m24 10 4 8 9 2-6 7 1 10-8-5-8 5 1-10-6-7 9-2 4-8Z"/><path class="unlock-effect__ivory" d="m19 24 3 3 7-7"/>',
  skill:'<path d="m26 8-13 18h9l-2 14 15-21h-9l2-11Z"/>',
  world:'<circle cx="24" cy="24" r="14"/><path class="unlock-effect__ivory" d="M10 24h28M24 10c-8 8-8 20 0 28m0-28c8 8 8 20 0 28M13 17h22m-22 14h22"/>',
  level:'<path d="m11 28 13-14 13 14h-8v10H19V28h-8Z"/><path class="unlock-effect__ivory" d="m18 13 6-6 6 6"/>',
  background:'<path d="M10 12h28v26H10z"/><circle class="unlock-effect__ivory" cx="29" cy="20" r="3"/><path class="unlock-effect__ivory" d="m11 33 9-10 7 8 5-5 6 8"/>'
});

/** Bounded bilingual copy and cosmetic rarity, safe to derive from frozen event data. */
export function getUnlockPresentation(event,{language='de'}={}){
  if(!event||!TYPES.has(event.type)||!validKey(event.id))return null;
  const lang=languageOf(language),skinId=typeof event.skinId==='string'&&Object.hasOwn(SKIN_PRESENTATIONS,event.skinId)?event.skinId:event.type==='skin'&&Object.hasOwn(SKIN_PRESENTATIONS,event.id)?event.id:null;
  const rarity=skinId?SKIN_PRESENTATIONS[skinId].rarity:typeof event.rarity==='string'&&Object.hasOwn(SKIN_RARITIES,event.rarity)?event.rarity:'uncommon';
  const info=SKIN_RARITIES[rarity],authoredTitle=event.hasTitle===false?'':clean(event.title,80),title=authoredTitle||COPY[lang][event.type];
  return {type:event.type,id:event.id,title,hasTitle:Boolean(authoredTitle),skinId,rarity,rank:info.rank,color:info.color,ink:info.ink,language:lang,label:COPY[lang][event.type],newLabel:COPY[lang].new,rarityLabel:info[lang],announcement:`${COPY[lang].unlocked}: ${title}.${event.type==='skin'?` ${info[lang]}.`:''}`};
}

/**
 * One pointer-transparent, unfocusable seal. Queue only actual newly earned items;
 * hide clears pending presentation when play pauses or a menu takes over. The
 * lifetime dedupe survives hide, so a reconnect cannot replay the same reward.
 */
export function createUnlockEffects({container,getLanguage=()=> 'de',getPreferences=()=>({}),getActors=()=>[],getTitle=event=>event.hasTitle===false?'':event.title,setTimer=setTimeout,clearTimer=clearTimeout}={}){
  if(!container?.ownerDocument||typeof container.replaceChildren!=='function')throw new TypeError('Unlock effects need a DOM container.');
  INSTANCES.get(container)?.destroy();
  const doc=container.ownerDocument,win=doc.defaultView,node=doc.createElement('aside'),seal=doc.createElement('span'),copy=doc.createElement('span'),label=doc.createElement('span'),title=doc.createElement('strong'),rarityLabel=doc.createElement('span'),short=doc.createElement('span'),announcement=doc.createElement('span');
  node.className='unlock-effect';node.hidden=true;node.setAttribute('translate','no');
  // Only the visually hidden live line is announced; the seal has no interactive descendants.
  node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  seal.className='unlock-effect__seal';seal.setAttribute('aria-hidden','true');
  copy.className='unlock-effect__copy';copy.setAttribute('aria-hidden','true');
  label.className='unlock-effect__label';title.className='unlock-effect__title';rarityLabel.className='unlock-effect__rarity';
  short.className='unlock-effect__short';short.setAttribute('aria-hidden','true');announcement.className='unlock-effect__announcement';
  copy.append(label,title,rarityLabel);node.append(seal,copy,short,announcement);container.replaceChildren(node);
  const pending=[],seen=new Set();let current=null,timer=null,disposed=false,placement=null,resize=null,changes=null;
  const media=win?.matchMedia?.('(prefers-reduced-motion: reduce)');
  const reduced=()=>getPreferences()?.calmEffects===true||getPreferences()?.reducedMotion===true||media?.matches===true;
  function occupiedRects(arena,canvas){
    const source=getActors(),count=Array.isArray(source)?source.length:0;
    const difficulties=count===1?['easy']:count===2?['normal']:count>=3?['hard']:['easy','normal','hard'];
    const actors=difficulties.flatMap(difficulty=>getThrowerLayout(canvas.clientWidth||arena.width,canvas.clientHeight||arena.height,difficulty));
    // Include headwear, backpieces, raised gloves and planted feet through every throw pose.
    const rects=actors.map(actor=>({left:arena.left+actor.x-(actor.facing===1?220:145)*actor.scale,right:arena.left+actor.x+(actor.facing===1?145:220)*actor.scale,top:arena.top+actor.y-335*actor.scale,bottom:arena.top+actor.y+15*actor.scale}));
    for(const element of doc.querySelectorAll('.hud-top,.hud-sidebar,#stop-button,.effect-chips,.super-dock,.super-ready-hint,#boss-hud,.boss-cue,.context-announcement.visible,.combo-pop.visible,.toast-root.visible,.nim-coach,.global-nav')){
      if(element.hidden||element.checkVisibility?.({checkVisibilityCSS:true,checkOpacity:true})===false)continue;
      const rect=element.getBoundingClientRect();if(rect.width&&rect.height)rects.push(rect);
    }
    return rects;
  }
  function place(){
    if(disposed||node.hidden)return false;
    const canvas=doc.getElementById('world'),arena=canvas?.getBoundingClientRect(),gap=8;
    const viewport={left:gap,top:gap,right:(doc.documentElement.clientWidth||win?.innerWidth||320)-gap,bottom:(doc.documentElement.clientHeight||win?.innerHeight||568)-gap};
    const safe=arena?.width&&arena.height?{left:Math.max(viewport.left,arena.left+gap),top:Math.max(viewport.top,arena.top+gap),right:Math.min(viewport.right,arena.right-gap),bottom:Math.min(viewport.bottom,arena.bottom-gap)}:viewport;
    const occupied=arena?.width&&arena.height?occupiedRects(arena,canvas):[];
    // Try a readable caption first. In a crowded landscape only the illustrated
    // badge and NEW marker remain visible; the live line still has the full title.
    for(const density of ['full','compact']){
      node.dataset.density=density;const box=node.getBoundingClientRect();
      const clear=(left,top)=>left>=safe.left&&left+box.width<=safe.right&&top>=safe.top&&top+box.height<=safe.bottom&&!occupied.some(rect=>left<rect.right+gap&&left+box.width>rect.left-gap&&top<rect.bottom+gap&&top+box.height>rect.top-gap);
      const columns=[['upper-right',safe.right-box.width],['upper-left',safe.left]];
      const rows=[safe.top,...occupied.map(rect=>rect.bottom+gap)].filter(y=>y>=safe.top).sort((a,b)=>a-b);
      for(const [side,left] of columns)for(const top of rows)if(clear(left,top)){
        node.style.left=`${Math.round(left)}px`;node.style.top=`${Math.round(top)}px`;placement=side;node.dataset.placement=side;return true;
      }
    }
    placement=null;return false;
  }
  function paint(){
    if(!current)return;
    const info=getUnlockPresentation({...current,title:getTitle(current),hasTitle:undefined},{language:getLanguage()});current={...current,...info};
    node.lang=info.language;node.dataset.unlockType=info.type;node.dataset.unlockId=info.id;node.dataset.rarity=info.rarity;node.dataset.calm=String(reduced());
    node.style.setProperty('--unlock-accent',info.color);node.style.setProperty('--unlock-ink',info.ink);
    seal.innerHTML=`<svg class="unlock-effect__medal" viewBox="0 0 48 48" focusable="false"><path class="unlock-effect__tails" d="m13 29-3 15 10-5 4 6 4-6 10 5-3-15Z"/><path class="unlock-effect__rim" d="m24 2 6 3 7 1 3 7 6 5-2 7 1 7-6 4-4 6-7-1-7 3-5-5-7-2 1-8-3-6 5-6 2-7 7-1 5-2Z"/><circle class="unlock-effect__face" cx="24" cy="24" r="17"/><g class="unlock-effect__glyph">${ICONS[info.type]}</g><path class="unlock-effect__shine" d="m8 22 17-17m-11 34L40 13"/></svg><span class="unlock-effect__spark s-one">✦</span><span class="unlock-effect__spark s-two">✧</span><span class="unlock-effect__spark s-three">✦</span><span class="unlock-effect__spark s-four">✧</span>`;
    label.textContent=info.label;title.textContent=info.title;rarityLabel.textContent=info.type==='skin'?info.rarityLabel:'';short.textContent=info.newLabel;announcement.textContent=info.announcement;
  }
  function cancelTimer(){if(timer!==null)clearTimer(timer);timer=null;}
  function next(){
    cancelTimer();node.hidden=true;current=null;placement=null;
    if(disposed||pending.length===0)return;
    current=pending.shift();paint();node.hidden=false;
    // Keep an unsafe item queued until a resize/cue change yields a clear edge.
    if(!place()){pending.unshift(current);current=null;node.hidden=true;return;}
    timer=setTimer(next,UNLOCK_EFFECT_LIMITS.durationMs);
  }
  function show(event){
    if(disposed)return false;
    const info=getUnlockPresentation(event,{language:getLanguage()});if(!info)return false;
    const key=`${info.type}:${info.id}`;if(seen.has(key))return false;
    seen.add(key);while(seen.size>UNLOCK_EFFECT_LIMITS.maxRemembered)seen.delete(seen.values().next().value);
    if(pending.length>=UNLOCK_EFFECT_LIMITS.maxQueue)pending.shift();
    pending.push(info);if(!current)next();return true;
  }
  function hide(){cancelTimer();pending.length=0;current=null;placement=null;node.hidden=true;announcement.textContent='';}
  function defer(){cancelTimer();if(pending.length>=UNLOCK_EFFECT_LIMITS.maxQueue)pending.shift();pending.unshift(current);current=null;placement=null;node.hidden=true;}
  function refresh(){
    if(disposed)return false;
    if(!current){if(pending.length)next();return Boolean(current);}
    paint();if(place())return true;
    defer();return false;
  }
  function reposition(){
    if(disposed)return false;
    if(!current){if(pending.length)next();return Boolean(current);}
    if(place())return true;
    defer();return false;
  }
  function destroy(){if(disposed)return;hide();disposed=true;resize?.disconnect();changes?.disconnect();win?.removeEventListener('resize',reposition);media?.removeEventListener?.('change',refresh);node.remove();if(INSTANCES.get(container)===api)INSTANCES.delete(container);}
  function getState(){return {visible:!node.hidden&&!disposed,current:current?{...current}:null,queued:pending.map(item=>({...item})),disposed,placement,density:node.dataset.density||null,limits:{...UNLOCK_EFFECT_LIMITS}};}
  if(win?.ResizeObserver){resize=new win.ResizeObserver(reposition);if(doc.getElementById('world'))resize.observe(doc.getElementById('world'));}
  if(win?.MutationObserver){
    // A standalone fixture may put #world directly in body. Never treat our own
    // hidden/content mutations as arena changes (especially while no edge fits).
    changes=new win.MutationObserver(records=>{if(records.some(record=>record.target!==node&&!node.contains(record.target)))reposition();});
    const targets=new Set([doc.getElementById('hud'),doc.getElementById('arena')||doc.getElementById('world')?.parentElement,doc.getElementById('nim-coach-host')].filter(Boolean));
    for(const target of targets)changes.observe(target,{attributes:true,childList:true,subtree:true,attributeFilter:['class','hidden','open','data-comfort-hand']});
    // observe() replaces options for an existing target. Preserve subtree
    // observation when body itself is the canvas host in an embedded layout.
    if(doc.body&&!targets.has(doc.body))changes.observe(doc.body,{attributes:true,attributeFilter:['class','data-comfort-hand']});
  }
  win?.addEventListener('resize',reposition,{passive:true});media?.addEventListener?.('change',refresh);
  const api=Object.freeze({show,hide,destroy,refresh,setLanguage:refresh,reposition,getState});INSTANCES.set(container,api);return api;
}
