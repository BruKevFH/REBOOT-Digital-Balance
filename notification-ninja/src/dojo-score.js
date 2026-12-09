/** Original Notification Ninja score. No recorded or third-party music. */
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
export const DOJO_SCORE_IDENTITY=freeze({
  id:'sakura-five-notes-v1',name:'Five steps through the dojo',
  // D–E–F–A–B: a Kumoi-inspired pentatonic colour, not a claim of a traditional composition.
  pitchClasses:[2,4,5,9,11],scale:[0,2,3,7,9],leitmotif:[0,3,1,2,4],
  bars:16,eighthsPerBar:8,phraseSteps:128,maxVariationPhrases:2,maxRepeatSteps:256,original:true,recordedSamples:false
});
export const DOJO_SCORE_STYLES=freeze({
  menu:{id:'menu',bpm:76,root:62,instrument:'koto',answer:'shakuhachi',arrangement:'courtyard',leadGain:.27,drumGain:.16},
  study:{id:'study',bpm:94,root:62,instrument:'koto',answer:'shakuhachi',arrangement:'sunlit-paper',leadGain:.31,drumGain:.23},
  gaming:{id:'gaming',bpm:108,root:62,instrument:'shamisen',answer:'koto',arrangement:'neon-temple',leadGain:.32,drumGain:.29},
  sleep:{id:'sleep',bpm:68,root:50,instrument:'koto',answer:'shakuhachi',arrangement:'moon-garden',leadGain:.22,drumGain:.08},
  boss:{id:'boss',bpm:116,root:50,instrument:'shamisen',answer:'shakuhachi',arrangement:'sensei-challenge',leadGain:.34,drumGain:.34},
  master:{id:'master',bpm:94,root:62,instrument:'koto',answer:'shakuhachi',arrangement:'balanced-dojo',leadGain:.29,drumGain:.22}
});
const MASTER_CONTEXTS=freeze(Object.fromEntries(['study','gaming','sleep'].map(id=>[id,{...DOJO_SCORE_STYLES[id],id:'master',arrangement:'balanced-'+id}])));
const safe=id=>typeof id==='string'&&Object.hasOwn(DOJO_SCORE_STYLES,id)?id:'study';
export function dojoScoreStyle(id,{context='study',boss=false}={}){
  if(boss)return DOJO_SCORE_STYLES.boss;
  id=safe(id);return id==='master'?(typeof context==='string'&&Object.hasOwn(MASTER_CONTEXTS,context)?MASTER_CONTEXTS[context]:MASTER_CONTEXTS.study):DOJO_SCORE_STYLES[id];
}
// Sixteen authored bars. Each tuple is [eighth in bar, scale degree, held eighths].
// Four-bar question/answer units deliberately leave space for cuts and narration.
const BARS=freeze([
 [[0,0,3],[3,3,1],[4,1,2],[6,2,2]],
 [[1,4,2],[4,3,2],[6,0,2]],
 [[0,1,2],[3,2,1],[4,3,3]],
 [[0,4,2],[3,2,1],[4,1,2],[7,0,1]],
 [[0,0,2],[3,3,1],[4,5,2],[6,4,1]],
 [[1,3,2],[4,1,3]],
 [[0,2,2],[3,1,1],[5,4,2]],
 [[0,3,3],[4,0,3]],
 [[0,5,2],[2,4,1],[4,3,2],[7,1,1]],
 [[1,2,2],[4,4,2],[6,3,2]],
 [[0,1,3],[4,0,3]],
 [[0,2,2],[3,4,1],[5,3,2]],
 [[0,0,2],[3,3,1],[4,1,2],[6,2,2]],
 [[1,4,3],[5,3,2]],
 [[0,1,2],[3,2,1],[4,3,2]],
 [[0,0,4]]
]);
const PEDALS=freeze([0,0,3,0,2,2,1,0,0,4,3,2,1,3,0,0]);
const note=(root,degree)=>root+DOJO_SCORE_IDENTITY.scale[((degree%5)+5)%5]+Math.floor(degree/5)*12;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
/**
 * One eighth-note of an authored arrangement. The caller owns transport,
 * crossfades, voice limits and the browser gesture gate. This pure planner
 * never touches an AudioContext, clock, account, save or random generator.
 */
export function getDojoScoreStep(id,step,{context='study',flow=false,boss=false,pace=1}={}){
  const style=dojoScoreStyle(id,{context,boss}),safeStep=Number.isSafeInteger(step)&&step>=0?step:0;
  const position=safeStep%DOJO_SCORE_IDENTITY.phraseSteps,bar=Math.floor(position/8),eighth=position%8,cycle=Math.floor(safeStep/128);
  const eighthSeconds=30/style.bpm/clamp(Number.isFinite(pace)?pace:1,1,1.18),events=[];
  const add=(instrument,midi,duration,velocity,offset=0)=>events.push({instrument,midi,duration:clamp(duration,.045,2.8),velocity:clamp(velocity,0,.5),offset:clamp(offset,0,.08)});
  const sleep=style.arrangement.includes('sleep')||style.arrangement==='moon-garden',menu=style.id==='menu',gaming=style.arrangement.includes('gaming')||style.arrangement==='neon-temple',challenge=style.id==='boss';
  const line=BARS[bar];
  const lead=line.find(item=>item[0]===eighth);
  // The recurring five-note call is kept in every world; orchestration, rests
  // and answers change. Alternate long phrases use a restrained octave reply.
  if(lead){
    const [at,degree,held]=lead,allowed=sleep?(bar%2===0&&(at===0||at===4)):menu?(bar%2===0||at===4):true;
    if(allowed){
      const lift=!sleep&&!menu&&cycle%2===1&&bar>=8&&bar<=11?5:0;
      add(style.instrument,note(style.root,degree+lift),eighthSeconds*held+((gaming||challenge) ? .18 : .55),style.leadGain*(at===0?1:.82),at%2?.009:0);
    }
  }
  // The flute sings an answer rather than doubling every pluck. No major-triad pad.
  if((bar===3||bar===7||bar===11||bar===15)&&eighth===0){
    const degree=bar===3?4:bar===7?3:bar===11?1:0;
    add(style.answer,note(sleep?62:style.root+12,degree),sleep?2.45:menu?2.1:challenge?1.5:1.9,sleep?.145:menu?.15:challenge?.19:.17,.022);
  }
  // A low string pedal leaves whole bars of silence in the moon garden.
  if(eighth===0&&(sleep?bar%4===0:menu?bar%2===0:true)){
    add(sleep?'koto':gaming?'pulse':'koto',note(38,PEDALS[bar]),sleep?1.9:menu?1.6:1.15,sleep?.14:menu?.18:gaming?.21:.19);
  }
  if(!sleep&&!menu){
    if(eighth===0||eighth===4&&(gaming||challenge)||eighth===6&&challenge&&bar%2===1)
      add('taiko',eighth===0?38:eighth===4?33:40,challenge?.62:.5,style.drumGain*(eighth===0?1:.7));
    if(eighth===2||eighth===6&&(gaming||bar%2===1))
      add('wood',eighth===2?67:74,.095,gaming?.12:challenge?.15:.085,.012);
    if(gaming&&eighth%2===1&&!lead&&bar%4!==3)
      add('pulse',note(50,[0,3,1,3][Math.floor(eighth/2)]),.22,.13,.008);
  }else if(menu&&bar%4===0&&eighth===0)add('wood',62,.13,.075,.035);
  // Small temple-bowl punctuation separates phrases, rather than a constant jingle.
  if(eighth===0&&(bar===0||bar===8))add('rin',note(74,bar===8?3:0),2.5,sleep?.08:menu?.095:.12,.038);
  if(sleep&&eighth===0&&bar%4===2)add('wind',62,2.8,.07);
  if(flow&&!sleep&&!menu&&eighth===7&&bar%4!==3)
    add('shamisen',note(style.root,bar%2?3:1),.3,.16,.012);
  // The densest step has four events; the caller still owns the global voice
  // budget because note tails can overlap later steps and gameplay effects.
  return events;
}
