/** Short, authored encouragement. This observer never writes to a run or player profile. */
import {getThrowerLayout} from './throwers.js';

export const NIM_COACH_LIMITS=Object.freeze({cooldownMs:30000,maxPerRound:2,maxPerVisit:6,durationMs:3200});

const COPY=Object.freeze({
  de:Object.freeze({
    'world-study':'Lernziel zuerst. Ablenkungen weg.',
    'world-gaming':'Team-Signale behalten.',
    'world-sleep':'Ruhe schützen. Ablenkungen weg.',
    cut:'Ablenkung weg.',
    keep:'Gut erkannt. Das bleibt.',
    combo:'Guter Flow.',
    'useful-mistake':'Hilfreich: bitte durchlassen.',
    'distraction-missed':'Nächster Versuch. Gezielt wischen.',
    shield:'Schild hilft. Ziel im Blick.',
    steady:'Ruhig und klar.',
    'steady-sleep':'Ruhig wie ein Mondsee.',
    'steady-gaming':'Team im Blick.',
    'steady-study':'Lernziel im Blick.'
  }),
  en:Object.freeze({
    'world-study':'Study first. Slice distractions.',
    'world-gaming':'Keep team signals.',
    'world-sleep':'Protect rest. Slice distractions.',
    cut:'Distraction gone.',
    keep:'Good call. That stays.',
    combo:'Great flow.',
    'useful-mistake':'Useful: let it through.',
    'distraction-missed':'Next try. One clear slice.',
    shield:'Shield helps. Stay focused.',
    steady:'Calm and clear.',
    'steady-sleep':'Calm as a moonlit lake.',
    'steady-gaming':'Team in sight.',
    'steady-study':'Study goal in sight.'
  })
});
const contextOf=value=>['study','gaming','sleep'].includes(value)?value:'study';
const languageOf=value=>value==='en'?'en':'de';

/** Localise by a bounded ID, including an already visible caption after language changes. */
export function getNimCoachLine(id,{language='de',context='study'}={}){
  const lang=languageOf(language);
  if(!Object.hasOwn(COPY[lang],id))return null;
  return Object.freeze({id,context:contextOf(context),language:lang,text:COPY[lang][id],durationMs:NIM_COACH_LIMITS.durationMs});
}

/**
 * Call beginRound only after actual play starts; feed actual game events to consume.
 * A cooldown drops messages instead of queuing stale advice. The visit cap and world
 * memory survive endRound / clear, so repeated restarts cannot produce more chatter.
 */
export function createNimCoach({now=()=>globalThis.performance?.now?.()??Date.now(),getLanguage=()=> 'de',onLine=()=>{}}={}){
  let active=false,context='study',round=0,shown=0,totalShown=0,lastAt=-Infinity,clock=0,good=0,last=null;
  const seenWorlds=new Set(),used=new Set();
  function time(){const value=now();if(typeof value==='number'&&Number.isFinite(value))clock=Math.max(clock,value);return clock;}
  function eligible(){return active&&shown<NIM_COACH_LIMITS.maxPerRound&&totalShown<NIM_COACH_LIMITS.maxPerVisit&&time()-lastAt>=NIM_COACH_LIMITS.cooldownMs;}
  function emit(id){
    if(!eligible()||used.has(id))return null;
    const line=getNimCoachLine(id,{context,language:getLanguage()});if(!line)return null;
    used.add(id);if(id.startsWith('world-'))seenWorlds.add(context);
    shown++;totalShown++;lastAt=time();last=line;onLine(line);return line;
  }
  function beginRound({context:nextContext='study',announce=true}={}){
    active=true;context=contextOf(nextContext);round++;shown=0;good=0;used.clear();
    return announce&&!seenWorlds.has(context)?emit(`world-${context}`):null;
  }
  function consume(events=[],{context:nextContext=context,playing=true,paused=false}={}){
    if(!active||!playing||paused||!Array.isArray(events))return null;
    const batch=events.filter(event=>event&&typeof event==='object');
    // Results and phase transitions keep the stage free for their own essential UI.
    if(batch.some(event=>['ended','level-complete','tutorial-complete','boss-rush-next'].includes(event.type))){endRound();return null;}
    if(batch.some(event=>['boss-cue','boss-wave','boss-phase','boss-vulnerable','boss-blocked','context-changing','limit-reached'].includes(event.type)))return null;
    context=contextOf(batch.findLast(event=>event.type==='context-changed')?.to??nextContext);
    let mistake=null,combo=false,cut=false,kept=false;
    for(const event of batch){
      if(event.type==='useful-mistake'||event.type==='distraction-missed'){
        good=0;
        if(!mistake||event.type==='useful-mistake')mistake=event;
      }else if(event.type==='sliced'||event.type==='useful-passed'){
        good=Math.min(1000,good+1);cut||=event.type==='sliced';kept||=event.type==='useful-passed';
        if(event.type==='sliced'&&Number.isFinite(event.combo)&&event.combo>=5&&event.combo%5===0)combo=true;
      }else if(event.type==='combo-milestone'||event.type==='flow-started')combo=true;
    }
    if(!mistake&&!combo&&!cut&&!kept&&!batch.some(event=>['spawned','context-changed'].includes(event.type)))return null;
    if(!eligible())return null;
    const candidates=mistake?[mistake.protected?'shield':mistake.type]:[
      ...(combo?['combo']:[]),
      ...(!seenWorlds.has(context)?[`world-${context}`]:[]),
      ...(good>=8&&(cut||kept)?[`steady-${context}`,'steady']:[]),
      ...(kept?['keep']:[]),...(cut?['cut']:[])
    ];
    for(const id of candidates){const line=emit(id);if(line)return line;}
    return null;
  }
  function endRound(){active=false;good=0;}
  function getState(){return {active,context,round,shown,totalShown,last:last?{...last}:null,seenWorlds:[...seenWorlds],limits:{...NIM_COACH_LIMITS}};}
  return Object.freeze({beginRound,consume,endRound,clear:endRound,getState});
}

/**
 * Optional, pointer-transparent caption. It never pauses play or takes focus.
 * Hide it when a pause, time gate, guide, or menu opens; show only while playing.
 * Voice playback deliberately remains separate and opt-in.
 */
export function createNimCoachView({container,getLanguage=()=> 'de',getActors=()=>[],portrait='',setTimer=setTimeout,clearTimer=clearTimeout}={}){
  if(!container?.ownerDocument||typeof container.replaceChildren!=='function')throw new TypeError('NIM coach needs a DOM container.');
  const doc=container.ownerDocument,node=doc.createElement('aside'),icon=doc.createElement('span'),text=doc.createElement('span');
  let current=null,timer=null,disposed=false;
  node.className='nim-coach';node.hidden=true;node.setAttribute('translate','no');
  node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  icon.className='nim-coach-icon';icon.setAttribute('aria-hidden','true');
  // Portrait is the caller's own trusted SVG, never account or server content.
  if(portrait)icon.innerHTML=portrait;else icon.textContent='✦';
  text.className='nim-coach-line';node.append(icon,text);container.replaceChildren(node);
  function hide(){if(timer!==null)clearTimer(timer);timer=null;current=null;if(!node.hidden)node.hidden=true;if(text.textContent)text.textContent='';}
  function place(){
    if(disposed||node.hidden)return false;
    node.style.removeProperty('left');node.style.removeProperty('top');node.style.removeProperty('bottom');node.dataset.placement='lower-left';
    const canvas=doc.getElementById('world'),arena=canvas?.getBoundingClientRect();
    if(!arena?.width||!arena.height)return true;
    const caption=node.getBoundingClientRect(),gap=8;
    const source=getActors(),count=Array.isArray(source)?source.length:0;
    // The full authored silhouette, including headwear, scarf, raised gloves and
    // planted feet throughout throwing/celebration. Reserve every difficulty if
    // the renderer has not painted the new round yet. Coordinates never alter it.
    const difficulties=count===1?['easy']:count===2?['normal']:count===3?['hard']:['easy','normal','hard'];
    const actors=difficulties.flatMap(difficulty=>getThrowerLayout(canvas.clientWidth||arena.width,canvas.clientHeight||arena.height,difficulty));
    const occupied=actors.map(actor=>({left:arena.left+actor.x-(actor.facing===1?220:145)*actor.scale,right:arena.left+actor.x+(actor.facing===1?145:220)*actor.scale,top:arena.top+actor.y-335*actor.scale,bottom:arena.top+actor.y+15*actor.scale}));
    for(const element of doc.querySelectorAll('.hud-top,.hud-sidebar,#stop-button,.effect-chips,.super-dock,.super-ready-hint,#boss-hud,.boss-cue,.context-announcement.visible,.combo-pop.visible,.toast-root.visible')){
      if(element.checkVisibility?.({checkVisibilityCSS:true,checkOpacity:true})===false)continue;
      const rect=element.getBoundingClientRect();if(rect.width&&rect.height)occupied.push(rect);
    }
    const safe={left:Math.max(gap,arena.left),right:Math.min(doc.documentElement.clientWidth-gap,arena.right),top:Math.max(gap,arena.top+gap),bottom:Math.min(doc.documentElement.clientHeight-gap,arena.bottom-gap)};
    const clear=(left,top)=>left>=safe.left&&left+caption.width<=safe.right&&top>=safe.top&&top+caption.height<=safe.bottom&&!occupied.some(rect=>left<rect.right+gap&&left+caption.width>rect.left-gap&&top<rect.bottom+gap&&top+caption.height>rect.top-gap);
    if(clear(caption.left,caption.top))return true;
    // Try the upper-left edge first, then the opposite edge. Visible wave cues
    // and controls move the candidate below themselves; no cue is covered.
    const rows=[safe.top,...occupied.map(rect=>rect.bottom+gap)].sort((a,b)=>a-b);
    for(const [side,left] of [['upper-left',safe.left+gap],['upper-right',safe.right-caption.width-gap]])for(const top of rows){
      if(!clear(left,top))continue;
      node.style.left=`${left}px`;node.style.top=`${top}px`;node.style.bottom='auto';node.dataset.placement=side;return true;
    }
    return false;
  }
  function reposition(){if(current&&!node.hidden&&!place())hide();}
  const win=doc.defaultView,resize=win?.ResizeObserver?new win.ResizeObserver(reposition):null,changes=win?.MutationObserver?new win.MutationObserver(reposition):null;
  if(resize&&doc.getElementById('world'))resize.observe(doc.getElementById('world'));
  if(changes){
    for(const target of [doc.getElementById('hud'),doc.getElementById('arena')||doc.getElementById('world')?.parentElement])if(target)changes.observe(target,{attributes:true,childList:true,subtree:true,attributeFilter:['class','hidden','open']});
    if(doc.body)changes.observe(doc.body,{attributes:true,attributeFilter:['class','style','data-comfort-hand']});
  }
  win?.addEventListener('resize',reposition,{passive:true});
  function show(line){
    if(disposed||!line)return false;
    const translated=getNimCoachLine(line.id,{context:line.context,language:getLanguage()});if(!translated)return false;
    hide();current=translated;text.textContent=`NIM: ${translated.text}`;node.lang=translated.language;node.dataset.nimCoach=translated.id;node.hidden=false;
    if(!place()){hide();return false;}
    timer=setTimer(hide,NIM_COACH_LIMITS.durationMs);return true;
  }
  function setLanguage(){
    if(!current||disposed)return;
    const translated=getNimCoachLine(current.id,{context:current.context,language:getLanguage()});
    current=translated;text.textContent=`NIM: ${translated.text}`;node.lang=translated.language;
    reposition();
  }
  function destroy(){if(disposed)return;hide();disposed=true;resize?.disconnect();changes?.disconnect();win?.removeEventListener('resize',reposition);node.remove();}
  return Object.freeze({show,hide,setLanguage,destroy,getState:()=>({visible:!node.hidden&&!disposed,line:current?{...current}:null})});
}
