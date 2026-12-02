/** Short, authored encouragement. This observer never writes to a run or player profile. */
export const NIM_COACH_LIMITS=Object.freeze({cooldownMs:18000,maxPerRound:4,maxPerVisit:12,durationMs:3200});

const COPY=Object.freeze({
  de:Object.freeze({
    'world-study':'Dein Ziel zuerst. Dann die Ablenkung.',
    'world-gaming':'Team-Signale behalten. Ablenkungen weg.',
    'world-sleep':'Ruhig bleiben. Nur Ablenkungen schneiden.',
    cut:'Zack. Ablenkung weg!',
    keep:'Gut erkannt. Das darf bleiben.',
    combo:'Starker Flow. Bleib bei deinem Ziel.',
    'useful-mistake':'Das war hilfreich. Lass es durch.',
    'distraction-missed':'Nächster Versuch. Ein gezielter Schnitt.',
    shield:'Dein Schild hilft. Schau aufs Ziel.',
    steady:'Ruhige Hand. Klare Entscheidungen.',
    'steady-sleep':'So ruhig wie ein Mondsee.',
    'steady-gaming':'Team im Blick. Du bleibst fokussiert.',
    'steady-study':'Prioritäten klar. Genau dein Ninja-Weg.'
  }),
  en:Object.freeze({
    'world-study':'Your goal first. Then the distraction.',
    'world-gaming':'Keep team signals. Slice distractions.',
    'world-sleep':'Stay calm. Slice only distractions.',
    cut:'Whoosh. Distraction gone!',
    keep:'Good call. That one stays.',
    combo:'Great flow. Stick to your goal.',
    'useful-mistake':'That was useful. Let it through.',
    'distraction-missed':'Next try. One precise slice.',
    shield:'Your shield helps. Check your goal.',
    steady:'Steady hands. Clear decisions.',
    'steady-sleep':'As calm as a moonlit lake.',
    'steady-gaming':'Team in sight. You stay focused.',
    'steady-study':'Clear priorities. That’s your ninja way.'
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
export function createNimCoachView({container,getLanguage=()=> 'de',portrait='',setTimer=setTimeout,clearTimer=clearTimeout}={}){
  if(!container?.ownerDocument||typeof container.replaceChildren!=='function')throw new TypeError('NIM coach needs a DOM container.');
  const doc=container.ownerDocument,node=doc.createElement('aside'),icon=doc.createElement('span'),text=doc.createElement('span');
  let current=null,timer=null,disposed=false;
  node.className='nim-coach';node.hidden=true;node.setAttribute('translate','no');
  node.setAttribute('role','status');node.setAttribute('aria-live','polite');node.setAttribute('aria-atomic','true');
  icon.className='nim-coach-icon';icon.setAttribute('aria-hidden','true');
  // Portrait is the caller's own trusted SVG, never account or server content.
  if(portrait)icon.innerHTML=portrait;else icon.textContent='✦';
  text.className='nim-coach-line';node.append(icon,text);container.replaceChildren(node);
  function hide(){clearTimer(timer);timer=null;current=null;node.hidden=true;text.textContent='';}
  function show(line){
    if(disposed||!line)return false;
    const translated=getNimCoachLine(line.id,{context:line.context,language:getLanguage()});if(!translated)return false;
    hide();current=translated;text.textContent=`NIM: ${translated.text}`;node.lang=translated.language;node.dataset.nimCoach=translated.id;node.hidden=false;
    timer=setTimer(hide,NIM_COACH_LIMITS.durationMs);return true;
  }
  function setLanguage(){
    if(!current||disposed)return;
    const translated=getNimCoachLine(current.id,{context:current.context,language:getLanguage()});
    current=translated;text.textContent=`NIM: ${translated.text}`;node.lang=translated.language;
  }
  function destroy(){if(disposed)return;hide();disposed=true;node.remove();}
  return Object.freeze({show,hide,setLanguage,destroy,getState:()=>({visible:!node.hidden&&!disposed,line:current?{...current}:null})});
}
