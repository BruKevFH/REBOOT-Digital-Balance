const escape=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const finite=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0;
const count=value=>finite(value)?Math.min(Number.MAX_SAFE_INTEGER,Math.floor(value)):null;
export const SESSION_RECAP_TTL_MS=10*60*1000;
export const SESSION_RECAP_STORAGE_KEY='notification-ninja.session-recap.v1';

/** Only facts supplied by the game are shown. Leaving never grants a reward. */
export function normalizeSessionRecap(value={},state={}){
  const source=value&&typeof value==='object'?value:{};
  const normalized=finite(source.timeMs)&&typeof source.activeTime==='boolean';
  const active=normalized?source.activeTime:finite(source.activeMs),fallback=finite(state.usedMs)?state.usedMs:0;
  return Object.freeze({
    timeMs:Math.min(31536000000,normalized?source.timeMs:active?source.activeMs:fallback),
    activeTime:active,
    rounds:count(source.rounds),
    correctDecisions:count(source.correctDecisions),
    nextMission:typeof source.nextMission==='string'?source.nextMission.trim().slice(0,160):''
  });
}

/** A tab-local, one-use note for the homepage. It never writes account/game progress. */
export function publishSessionRecap(value={}, {state={},storage,now=()=>Date.now()}={}){
  try{
    const target=storage===undefined?globalThis.sessionStorage:storage,at=now();
    if(!target?.setItem||!finite(at))return false;
    target.setItem(SESSION_RECAP_STORAGE_KEY,JSON.stringify({version:1,at,...normalizeSessionRecap(value,state)}));
    return true;
  }catch{return false;}
}

export function readSessionRecap({storage,now=()=>Date.now()}={}){
  try{
    const target=storage===undefined?globalThis.sessionStorage:storage;
    if(!target?.getItem||!target?.removeItem)return null;
    const raw=target.getItem(SESSION_RECAP_STORAGE_KEY);target.removeItem(SESSION_RECAP_STORAGE_KEY);
    if(typeof raw!=='string'||raw.length>1024)return null;
    const value=JSON.parse(raw),stamp=now();
    if(value?.version!==1||!finite(value.at)||!finite(stamp)||stamp-value.at<0||stamp-value.at>SESSION_RECAP_TTL_MS||!finite(value.timeMs)||typeof value.activeTime!=='boolean')return null;
    return normalizeSessionRecap(value);
  }catch{return null;}
}

export function formatSessionRecapTime(milliseconds){
  const seconds=Math.floor(Math.max(0,Math.min(31536000000,finite(milliseconds)?milliseconds:0))/1000);
  const minutes=Math.floor(seconds/60),tail=String(seconds%60).padStart(2,'0');
  return minutes<60?`${minutes}:${tail}`:`${Math.floor(minutes/60)}:${String(minutes%60).padStart(2,'0')}:${tail}`;
}

export function renderSessionRecap(value={}, {language='de',state={},compact=false}={}){
  const english=language==='en',recap=normalizeSessionRecap(value,state);
  const copy=english?{
    achieved:'What you accomplished',active:'Time playing',time:'Time in dojo',decisions:'Good decisions',rounds:'Runs played',next:'Next time, start here',waiting:'Your dojo will be waiting.'
  }:{
    achieved:'Das hast du geschafft',active:'Aktiv gespielt',time:'Zeit im Dojo',decisions:'Gute Entscheidungen',rounds:'Runs gespielt',next:'Hier geht’s nächstes Mal weiter',waiting:'Dein Dojo wartet auf dich.'
  };
  const secondary=recap.correctDecisions!==null?{value:recap.correctDecisions,label:copy.decisions}:recap.rounds!==null?{value:recap.rounds,label:copy.rounds}:null;
  return `<section class="session-recap${compact?' session-recap-compact':''}" data-session-recap translate="no" lang="${english?'en':'de'}" aria-label="${copy.achieved}"><h3 class="session-recap-heading">${copy.achieved}</h3><div class="session-recap-stats${secondary?'':' session-recap-stats-single'}"><div class="session-recap-stat"><strong>${formatSessionRecapTime(recap.timeMs)}</strong><span>${recap.activeTime?copy.active:copy.time}</span></div>${secondary?`<div class="session-recap-stat"><strong>${secondary.value.toLocaleString(english?'en-US':'de-DE')}</strong><span>${secondary.label}</span></div>`:''}</div><div class="session-recap-next"><span aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 18 18 6M6 6h12v12"/></svg></span><div><h3>${copy.next}</h3><p>${escape(recap.nextMission||copy.waiting)}</p></div></div></section>`;
}
