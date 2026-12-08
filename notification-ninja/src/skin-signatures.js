/** Original cosmetic choreography: held tools and spells, never scored objects. */
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
export const SIGNATURE_BEATS=freeze([0,.12,.25,.37,.5,.65,.82,1]);
const poly=(points,fill='light',stroke='ink',width=3)=>({kind:'poly',points,fill,stroke,width});
const line=(points,stroke='light',width=4)=>({kind:'line',points,fill:null,stroke,width});
const oval=(x,y,rx,ry,fill='light',stroke='ink',width=3)=>({kind:'oval',x,y,rx,ry,fill,stroke,width});
const path=(commands,fill='light',stroke='ink',width=3)=>({kind:'path',commands,fill,stroke,width});
const f=(x=0,y=0,angle=0,sx=1,sy=sx,alpha=1)=>({x,y,angle,sx,sy,alpha});
const still=(x=0,y=0)=>Array.from({length:8},()=>f(x,y));
const track=(frames)=>{if(frames.length===7)frames=[...frames,frames[0]];return frames;};
const piece=(id,layer,shapes,frames,{hand=false}={})=>({id,layer,shapes,track:track(frames),hand});
const blade=[poly([[-5,-2],[-7,-58],[0,-78],[7,-58],[5,-2]],'steel'),poly([[0,-73],[1,-5],[5,-5],[6,-57]],'ice',null),line([[-13,0],[13,0]],'gold',6),line([[0,1],[0,20]],'dark',8),line([[0,5],[0,16]],'scarf',3)];
const dagger=[poly([[0,-33],[-6,-15],[-3,0],[3,0],[6,-15]],'steel'),line([[-8,1],[8,1]],'gold',4),line([[0,2],[0,12]],'dark',6)];
const sun=[oval(0,0,43,43,'gold','ink',4),oval(0,0,31,31,'warm','gold',4),...[-1,1].flatMap(n=>[oval(n*34,0,3,3,'light',null),oval(0,n*34,3,3,'light',null)]),poly([[0,-12],[4,-4],[12,0],[4,4],[0,12],[-4,4],[-12,0],[-4,-4]],'light','ink',2),...Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return line([[Math.cos(a)*47,Math.sin(a)*47],[Math.cos(a)*53,Math.sin(a)*53]],'gold',5);})];
const crystal=(height=53)=>[poly([[0,-height],[-16,-height*.55],[-10,1],[10,1],[16,-height*.55]],'ice'),poly([[0,-height],[0,0],[10,0],[16,-height*.55]],'water','ink',2),line([[0,-height+8],[0,-8]],'light',3)];
const feather=()=>[poly([[0,-34],[12,-22],[10,-5],[0,23],[-9,7],[-13,-11]],'light'),line([[0,-27],[-1,17]],'scarf',3)];
const flame=(fill='warm')=>[poly([[0,-56],[10,-34],[8,-21],[18,-31],[20,-8],[11,7],[0,12],[-11,4],[-17,-9],[-8,-29],[-6,-12],[2,-25]],fill),poly([[0,-27],[7,-9],[3,5],[-5,4],[-8,-7]],'gold',null)];
const waveRaw=[path([['M',0,0],['C',-17,-14,-56,-19,-45,-43],['C',-26,-75,2,-44,-19,-29],['C',-38,-18,-62,-41,-60,-58],['C',-56,-91,-20,-91,-10,-77]],null,'water',12),path([['M',0,-2],['C',-19,-16,-52,-20,-42,-43],['C',-28,-66,-8,-49,-20,-34]],null,'ice',4)];
const wave=waveRaw.map(shape=>({...shape,commands:shape.commands.map(([command,...numbers])=>[command,...numbers.map(value=>value*.6)])}));
const wing=[poly([[0,0],[-19,-26],[-47,-43],[-72,-38],[-57,-26],[-87,-28],[-73,-11],[-98,-8],[-75,6],[-89,18],[-58,20],[-36,35],[-12,20]],'dark'),line([[-13,4],[-49,-10],[-70,-10]],'scarf',4),line([[-17,14],[-46,8],[-60,14]],'light',3)];
const paperFox=[poly([[-23,-24],[-20,-46],[-6,-32],[8,-34],[23,-47],[25,-21],[15,0],[-4,8],[-21,-4]],'warm'),poly([[-22,-19],[-5,-3],[17,-18],[11,0],[-3,8],[-17,-1]],'light'),poly([[-15,-24],[-10,-21],[-15,-18]],'ink',null),poly([[10,-24],[15,-21],[10,-18]],'ink',null),poly([[-5,-7],[4,-7],[0,-3]],'ink',null)];
const bow=[path([['M',3,-64],['C',-38,-49,-39,19,3,33]],null,'moon',8),path([['M',3,-64],['L',13,-16],['L',3,33]],null,'light',2.5),line([[0,-23],[5,-10]],'gold',7)];
const arrow=[line([[-8,0],[-43,-29]],'light',4),poly([[-43,-29],[-28,-28],[-37,-17]],'moon'),line([[-13,-2],[-4,3],[-8,-7]],'gold',3)];
const lotusPetal=[path([['M',0,0],['C',-22,-11,-20,-44,0,-55],['C',20,-43,23,-12,0,0],['Z']], 'pink'),path([['M',0,-6],['C',-5,-16,-6,-32,0,-43]],null,'light',3)];
const tail=[path([['M',0,0],['C',20,-30,18,-65,-4,-74],['C',-21,-81,-27,-62,-16,-50],['C',-4,-35,-6,-18,-18,-5],['L',0,0],['Z']], 'warm'),path([['M',-3,-74],['C',-21,-81,-27,-62,-16,-50],['L',-5,-40],['L',-8,-61],['L',0,-58],['Z']], 'light','ink',2)];
const whipJoints=[
 [[0,0],[-20,-12],[-40,-20],[-59,-31],[-63,-53]],
 [[0,0],[-22,-18],[-44,-21],[-55,-40],[-43,-52]],
 [[0,0],[-10,-26],[-17,-52],[-39,-70],[-65,-64]],
 [[0,0],[-26,-12],[-53,-32],[-62,-56],[-48,-76]],
 [[0,0],[-26,4],[-53,-2],[-69,-21],[-70,-47]],
 [[0,0],[-22,-8],[-44,-17],[-47,-40],[-32,-47]],
 [[0,0],[-20,-12],[-40,-20],[-59,-31],[-63,-53]]
];
const whipParts=Array.from({length:4},(_,segment)=>{
 const frames=whipJoints.map(joints=>segmentFrame({x:joints[segment][0],y:joints[segment][1]},{x:joints[segment+1][0],y:joints[segment+1][1]}));
 for(let i=1;i<frames.length;i++){while(frames[i].angle-frames[i-1].angle>180)frames[i].angle-=360;while(frames[i].angle-frames[i-1].angle< -180)frames[i].angle+=360;}
 return piece('tide-water-rope-'+segment,'front',[path([['M',0,0],['Q',20,-4,40,0]],null,'ink',14),path([['M',0,0],['Q',20,-4,40,0]],null,'water',10),path([['M',0,-1],['Q',20,-5,40,-1]],null,'ice',3)],frames,{hand:true});
});
const hands=(...points)=>track(points);
export const SIGNATURE_TIMELINES=freeze({
 'mint-katana':[0,.085,.12,.15,.185,.52,.82,1],
 'solar-aegis':[0,.075,.16,.19,.24,.55,.82,1],
 'arctic-forge':[0,.10,.27,.39,.50,.66,.82,1],
 'cyber-tonfa':[0,.095,.125,.155,.20,.245,.72,1],
 'dawn-war-fan':[0,.10,.23,.38,.53,.69,.84,1],
 'raven-mantle':[0,.09,.19,.245,.31,.60,.82,1],
 'royal-kunai-seal':[0,.08,.22,.38,.52,.66,.82,1],
 'origami-familiar':[0,.08,.20,.28,.37,.57,.82,1],
 'moon-longbow':[0,.07,.28,.40,.425,.65,.82,1],
 'lotus-hand-bloom':[0,.11,.26,.44,.58,.73,.86,1],
 'ember-claw':[0,.08,.105,.135,.16,.19,.68,1],
 'tidal-whip':[0,.08,.19,.26,.295,.51,.80,1]
});
const entry=(name,de,en,rarity,period,hand,parts,story)=>({name,de,en,rarity,period,hand,parts,story,beats:SIGNATURE_TIMELINES[name]});

// A recognisable tool is visible from frame zero; the first accent starts at
// 12% of the loop (0.70–0.94s). These are twelve different staged actions.
export const SKIN_SIGNATURES=freeze({
 default:entry('mint-katana','Klingenwirbel','Blade flourish','common',5.8,
  hands([-61,-111],[-86,-142],[-98,-160],[-78,-125],[-111,-141],[-77,-119],[-65,-112]),[
   piece('mint-held-katana','front',blade,[f(0,0,-25,.8),f(0,0,-60,.9),f(0,0,-5,1),f(0,0,80,1),f(0,0,20,1),f(0,0,-30,.85),f(0,0,-25,.8)],{hand:true}),
   piece('mint-cut-ribbon','back',[path([['M',-115,-215],['C',-146,-164,-123,-90,-70,-73]],null,'mint',7),path([['M',-119,-205],['C',-134,-163,-116,-105,-82,-88]],null,'light',2)], [f(0,0,0,1,1,.12),f(0,0,0,1,1,.3),f(0,0,0,1,1,.8),f(0,0,0,1,1,.55),f(0,0,0,1,1,.18),f(0,0,0,1,1,.12),f(0,0,0,1,1,.12)])
  ],['draw','raise','cross-cut','reverse-cut','blade-catch','sheathe','ready']),
 solar:entry('solar-aegis','Sonnen-Schildstoß','Solar shield bash','uncommon',6.3,
  hands([-65,-115],[-87,-146],[-91,-136],[-96,-140],[-85,-125],[-72,-119],[-66,-115]),[
   piece('solar-round-aegis','front',sun,[f(-1,-8,0,1.2),f(-1,-12,-12,1.24),f(-1,-8,8,1.3),f(-1,-8,-8,1.32),f(-1,-5,15,1.26),f(0,-5,0,1.22),f(-1,-8,0,1.2)],{hand:true}),
   piece('solar-impact-chevron','back',[poly([[-142,-174],[-121,-186],[-127,-168],[-112,-161],[-137,-148],[-130,-165]],'gold','ink',2)], [f(0,0,0,1,1,.1),f(0,0,0,1,1,.1),f(0,0,0,1,1,.2),f(0,0,0,1,1,.85),f(0,0,0,1,1,.1),f(0,0,0,1,1,.1),f(0,0,0,1,1,.1)])
  ],['guard','brace','charge','shield-bash','recoil','salute','guard']),
 mint:entry('arctic-forge','Eiskristalle formen','Crystal forging','rare',6.8,
  hands([-64,-108],[-84,-133],[-111,-151],[-111,-151],[-91,-130],[-78,-119],[-64,-108]),[
   piece('arctic-main-crystal','front',crystal(),[f(-1,-6,-8,.55),f(-1,-8,-10,.7),f(0,-8,-10,1),f(0,-8,-7,1.08),f(-1,-10,14,.77),f(-1,-6,-8,.55),f(-1,-6,-8,.55)],{hand:true}),
   piece('arctic-crystal-fan-left','back',crystal(42),[f(-107,-135,-31,.4),f(-115,-149,-35,.6),f(-121,-161,-39,.85),f(-122,-168,-48,.9),f(-116,-151,-36,.6),f(-108,-136,-31,.4),f(-107,-135,-31,.4)]),
   piece('arctic-crystal-fan-right','back',crystal(35),[f(-78,-125,22,.45),f(-88,-140,26,.7),f(-98,-143,32,.9),f(-99,-146,44,.95),f(-86,-135,28,.65),f(-78,-125,22,.45),f(-78,-125,22,.45)])
  ],['summon','frost-palm','forge','crystal-crown','disperse','catch','summon']),
 neon:entry('cyber-tonfa','Cyber-Tonfa-Kombo','Cyber tonfa combo','epic',5.9,
  hands([-61,-111],[-112,-132],[-77,-160],[-111,-148],[-78,-123],[-99,-137],[-61,-111]),[
   piece('neon-energy-tonfa','front',[poly([[-7,12],[-8,-48],[-2,-60],[6,-48],[7,12]],'violet'),poly([[-2,-49],[1,-49],[2,8],[-2,8]],'light',null),line([[0,-10],[-19,-10]],'dark',7),line([[-1,-5],[-17,-5]],'pink',3)], [f(0,0,-60,.9),f(0,0,50,1),f(0,0,-65,1.1),f(0,0,90,1),f(0,0,-15,.9),f(0,0,50,.95),f(0,0,-60,.9)],{hand:true}),
   piece('neon-hologram-slash','back',[poly([[-128,-217],[-80,-191],[-116,-160],[-75,-133],[-113,-109]],null,'violet',7),line([[-137,-209],[-97,-188],[-127,-163]],'cyan',3)], [f(0,0,0,1,1,.18),f(0,0,0,1,1,.55),f(0,0,0,1,1,.2),f(0,0,0,1,1,.85),f(0,0,0,1,1,.25),f(0,0,0,1,1,.6),f(0,0,0,1,1,.18)])
  ],['idle-tonfa','side-hit','uppercut','reverse-hit','reset','pulse','idle-tonfa']),
 dawn:entry('dawn-war-fan','Sonnenfächer öffnen','Sunrise fan flourish','uncommon',7.1,
  hands([-63,-110],[-86,-136],[-101,-146],[-90,-142],[-103,-128],[-78,-117],[-63,-110]),[
   ...Array.from({length:5},(_,i)=>piece('dawn-fan-leaf-'+i,'front',[poly([[0,0],[-8,-50],[9,-57],[13,-48]],i%2?'warm':'gold'),line([[0,-2],[3,-48]],'light',2)], [f(0,0,-18+i*5,.76),f(0,0,-46+i*18,.92),f(0,0,-74+i*34,1),f(0,0,-64+i*31,1),f(0,0,-28+i*26,.96),f(0,0,-21+i*9,.8),f(0,0,-18+i*5,.76)],{hand:true})),
   piece('dawn-fan-tassel','front',[line([[0,0],[0,24]],'scarf',3),poly([[-4,23],[5,23],[2,34],[-3,34]],'scarf')],[f(0,0,0,.8),f(0,0,-25,1),f(0,0,18,1),f(0,0,-18,1),f(0,0,20,1),f(0,0,-5,.85),f(0,0,0,.8)],{hand:true})
  ],['folded-fan','lift','fan-open','sunrise-salute','sweep','fold','folded-fan']),
 shadow:entry('raven-mantle','Rabenflügel entfalten','Raven-wing flare','rare',7.3,
  hands([-61,-112],[-85,-126],[-105,-142],[-99,-145],[-85,-130],[-73,-120],[-61,-112]),[
   piece('shadow-left-raven-wing','back',wing,[f(-43,-114,7,.85),f(-45,-119,14,.8),f(-46,-125,22,1),f(-45,-113,-12,1),f(-44,-118,15,.85),f(-43,-115,7,.87),f(-43,-114,7,.85)]),
   piece('shadow-right-raven-wing','back',wing,[f(43,-114,-7,-.85,.85),f(45,-119,-14,-.8,.8),f(46,-125,-22,-1,1),f(45,-113,12,-1,1),f(44,-118,-15,-.85,.85),f(43,-115,-7,-.87,.87),f(43,-114,-7,-.85,.85)]),
   piece('shadow-feather-blade','front',feather(),[f(0,-6,-12,.9),f(-2,-8,-40,1),f(-3,-8,-65,1.1),f(-1,-7,22,1),f(0,-5,-5,.9),f(0,-5,-12,.9),f(0,-6,-12,.9)],{hand:true})
  ],['cloak','listen','wings-open','wingbeat','feather-catch','cloak-close','cloak']),
 grandmaster:entry('royal-kunai-seal','Klingen mit Ki lenken','Royal blade command','legendary',7.8,
  hands([-62,-114],[-82,-144],[-87,-155],[-87,-155],[-93,-147],[-74,-127],[-62,-114]),[
   piece('royal-command-seal','front',[oval(0,-9,24,24,'gold'),oval(0,-9,17,17,'dark','light',2),line([[-10,-18],[10,-18],[0,-18],[0,3],[-9,-6],[10,-6]],'gold',4)], [f(0,0,0,.6),f(0,0,0,.8),f(0,0,0,1),f(0,0,90,1),f(0,0,180,.95),f(0,0,270,.7),f(0,0,360,.6)],{hand:true}),
   ...[0,1,2].map(i=>piece('royal-levitating-kunai-'+i,'front',dagger,[f(-123,-231+i*32,(i-1)*12,.9),f(-124+i*4,-242+i*31,(i-1)*24,1.1),f(-126+i*10,-255+i*35,(i-1)*28,1.25),f(-126+i*10,-258+i*35,(i-1)*35,1.3),f(-125+i*10,-253+i*34,180+(i-1)*28,1.25),f(-123+i*4,-239+i*32,300+(i-1)*12,1),f(-123,-231+i*32,360+(i-1)*12,.9)]))
  ],['royal-seal','raise-palm','levitate-blades','command','blade-turn','dismiss','royal-seal']),
 'focus-fox':entry('origami-familiar','Origami-Fuchs beschwören','Origami fox familiar','rare',6.6,
  hands([-62,-110],[-84,-134],[-76,-148],[-96,-130],[-78,-143],[-78,-122],[-62,-110]),[
   piece('fox-origami-familiar','front',paperFox,[f(0,-7,-13,.87),f(-4,-9,0,.75),f(-4,-9,13,.92),f(-4,-9,-18,.9),f(-4,-9,13,.9),f(-1,-7,0,.88),f(0,-7,-13,.87)],{hand:true}),
   piece('fox-playful-tail','back',tail,[f(44,-59,-20,.8),f(48,-67,12,1),f(47,-73,-12,1.1),f(52,-66,18,1.08),f(48,-76,-15,1),f(46,-65,-4,.9),f(44,-59,-20,.8)])
  ],['folded-friend','beckon','fox-appears','play-left','play-right','fold-away','folded-friend']),
 'night-guardian':entry('moon-longbow','Mondbogen spannen','Moonbow draw','epic',7.6,
  hands([-62,-114],[-92,-136],[-106,-143],[-106,-143],[-82,-136],[-74,-120],[-62,-114]),[
   piece('night-crescent-bow','front',bow,[f(0,0,5,.9),f(-2,0,-8,.8),f(-2,0,-8,1),f(-2,0,-8,1.03),f(0,0,9,.9),f(0,0,5,.92),f(0,0,5,.9)],{hand:true}),
   piece('night-moon-arrow','front',arrow,[f(-69,-123,-8,.52),f(-90,-144,-8,.75),f(-94,-150,-8,.85),f(-94,-150,-8,.85),f(-112,-169,-8,.75,.75,.25),f(-69,-123,-8,.52,.52,.15),f(-69,-123,-8,.52)])
  ],['moonbow','nock','draw','aim','release','lower','moonbow']),
 lotus:entry('lotus-hand-bloom','Lotus aus der Hand entfalten','Palm lotus bloom','epic',7.4,
  hands([-61,-112],[-81,-130],[-95,-135],[-95,-135],[-91,-131],[-73,-119],[-61,-112]),[
   ...[-2,-1,0,1,2].map((n,i)=>piece('lotus-unfolding-petal-'+i,'front',lotusPetal,[f(0,-2,n*7,.52),f(0,-3,n*17,.7),f(0,-4,n*35,.9),f(0,-4,n*43,1),f(0,-3,n*32,.9),f(0,-2,n*12,.62),f(0,-2,n*7,.52)],{hand:true})),
   piece('lotus-golden-heart','front',[oval(0,-9,9,10,'gold','ink',2),line([[-3,-13],[3,-13]],'light',2)],[f(0,-4,0,.65),f(0,-4,0,.75),f(0,-4,0,1),f(0,-4,0,1.05),f(0,-4,0,.95),f(0,-4,0,.75),f(0,-4,0,.65)],{hand:true})
  ],['lotus-bud','palm-up','bloom','five-petals','gather','bud-close','lotus-bud']),
 ember:entry('ember-claw','Glutkrallen-Kombo','Ember claw combo','legendary',6.1,
  hands([-67,-112],[-100,-157],[-77,-127],[-116,-146],[-79,-125],[-94,-137],[-67,-112]),[
   ...[-1,0,1].map((n,i)=>piece('ember-flame-claw-'+i,'front',flame(i===1?'warm':'scarf'),[f(n*10,-3,n*18,.42),f(n*12,-6,-28+n*16,.85),f(n*11,-5,40+n*18,.64),f(n*12,-7,23+n*18,1),f(n*10,-3,-5+n*17,.55),f(n*12,-5,-16+n*16,.8),f(n*10,-3,n*18,.42)],{hand:true})),
   piece('ember-fire-tail','back',[path([['M',50,-77],['C',91,-87,93,-130,75,-153],['L',100,-135],['L',101,-166],['C',137,-128,115,-76,70,-58],['Z']],'warm'),path([['M',61,-75],['C',95,-94,103,-113,94,-134]],null,'gold',7)], [f(0,-16,-2,.78),f(0,-22,-4,1),f(0,-16,2,.8),f(0,-24,-5,1.1),f(0,-16,2,.82),f(0,-21,-3,1),f(0,-16,-2,.78)])
  ],['embers','claw-rise','claw-cross','triple-rake','recoil','flare','embers']),
 tide:entry('tidal-whip','Wasserpeitsche schwingen','Tidal whip curl','legendary',7.0,
  hands([-63,-112],[-80,-131],[-78,-148],[-79,-142],[-71,-130],[-84,-119],[-63,-112]),[
   ...whipParts,
   piece('tide-whip-drop','front',[oval(0,0,5,8,'ice','ink',2)],whipJoints.map(joints=>f(joints[4][0],joints[4][1],-20,.85)),{hand:true}),
   piece('tide-breaking-fin','back',[path([['M',52,-69],['C',93,-69,116,-107,91,-135],['C',118,-115,124,-133,112,-146],['C',145,-116,124,-71,86,-56],['Z']],'water'),path([['M',63,-69],['C',96,-78,105,-102,96,-115]],null,'ice',5)], [f(0,-34,0,.72),f(0,-38,-4,.85),f(0,-40,-8,1),f(0,-36,6,.93),f(0,-32,13,.8),f(0,-34,4,.83),f(0,-34,0,.72)])
  ],['coiled-water','gather','lift-whip','curl','sweep','reel-in','coiled-water'])
});

const safe=id=>typeof id==='string'&&Object.hasOwn(SKIN_SIGNATURES,id)?id:'default';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const mix=(a,b,t)=>Object.fromEntries(Object.keys(a).map(key=>[key,lerp(a[key],b[key],t)]));
const color=(value,palette,mono=false)=>value===null?'none':mono?'#092b35':({ink:'#092b35',steel:'#e4f6e8',gold:'#ffd36d',warm:'#ffaf67',ice:'#c9f8ff',water:'#65d6de',violet:'#ba8bff',cyan:'#88fff0',pink:'#f4b1d5',moon:'#d2d3ff',mint:'#71efc8'}[value]||palette[value]||'#092b35');
const interpolate=(items,index,t)=>items[index].map((v,n)=>lerp(v,items[index+1][n],t));
const elbowFor=hand=>{const lift=-108-hand.y,spread=-53-lift-hand.x;return {x:-65-lift-spread,y:-135-lift};};
export function signatureFrame(skinId,{time=0,reducedMotion=false,calmEffects=false,actionWeight=1}={}){
 const id=safe(skinId),direction=SKIN_SIGNATURES[id],quiet=reducedMotion===true||calmEffects===true,clock=quiet||!Number.isFinite(time)?0:Math.max(0,time),phase=(clock/direction.period)%1;
 let index=direction.beats.findIndex((beat,n)=>n<7&&phase>=beat&&phase<direction.beats[n+1]);if(index<0)index=0;
 const t=(phase-direction.beats[index])/(direction.beats[index+1]-direction.beats[index]),blend=Number.isFinite(actionWeight)?clamp(actionWeight,0,1):1;
 const position=interpolate(direction.hand,index,t),rest=direction.hand[0],hand={x:lerp(rest[0],position[0],blend),y:lerp(rest[1],position[1],blend)},lift=-108-hand.y,spread=-53-lift-hand.x;
 return {id,period:direction.period,phase,beat:index,story:direction.story[index],animated:!quiet,hand,elbow:elbowFor(hand),arm:{lift,spread,angle:Math.atan2(hand.y+153,hand.x+36)*180/Math.PI-130},parts:direction.parts.map(part=>({id:part.id,layer:part.layer,hand:part.hand,frame:mix(part.track[index],part.track[index+1],t)}))};
}
function partFrame(definition,part,index){const source=part.track[index];return {...source,x:source.x+(part.hand?definition.hand[index][0]:0),y:source.y+(part.hand?definition.hand[index][1]:0)};}
const cssTransform=frame=>`translate(${frame.x}px,${frame.y}px) rotate(${frame.angle}deg) scale(${frame.sx},${frame.sy})`;
const svgTransform=frame=>`translate(${frame.x} ${frame.y}) rotate(${frame.angle}) scale(${frame.sx} ${frame.sy})`;
function animatedGroup(id,period,frames,content,classes='player-avatar-signature-piece',timing='default'){
 const initial=frames[0],style=`animation-name:skin-signature-${timing};--signature-period:${period}s;${frames.map((frame,index)=>`--signature-${index}:${cssTransform(frame)};--signature-opacity-${index}:${frame.alpha}`).join(';')}`;
 return `<g class="${classes}" data-signature-piece="${id}" transform="${svgTransform(initial)}" opacity="${initial.alpha}" style="${style}">${content}</g>`;
}
function shapeSVG(shape,palette,mono){const style=`fill="${color(shape.fill,palette,mono)}" stroke="${color(shape.stroke,palette,mono)}" stroke-width="${shape.width}" stroke-linejoin="round" stroke-linecap="round"`;
 if(shape.kind==='oval')return `<ellipse cx="${shape.x}" cy="${shape.y}" rx="${shape.rx}" ry="${shape.ry}" ${style}/>`;
 if(shape.kind==='path')return `<path d="${shape.commands.map(command=>command.join(' ')).join(' ')}" ${style}/>`;
 return `<${shape.kind==='line'?'polyline':'polygon'} points="${shape.points.map(point=>point.join(',')).join(' ')}" ${style}/>`;
}
export function skinSignatureSVG(skinId,palette,{layer='front',monochrome=false}={}){
 const id=safe(skinId),definition=SKIN_SIGNATURES[id];
 return `<g class="player-avatar-signature" data-skin-signature="${definition.name}" data-signature-layer="${layer}" data-signature-rarity="${definition.rarity}">${definition.parts.filter(part=>part.layer===layer).map(part=>animatedGroup(part.id,definition.period,part.track.map((_,index)=>partFrame(definition,part,index)),part.shapes.map(shape=>shapeSVG(shape,palette,monochrome)).join(''),'player-avatar-signature-piece',id)).join('')}</g>`;
}
function segmentFrame(start,end){const dx=end.x-start.x,dy=end.y-start.y;return f(start.x,start.y,Math.atan2(dy,dx)*180/Math.PI,Math.hypot(dx,dy)/40,1);}
/** Portrait free-arm joints follow precisely the same eight-point hand track. */
export function skinSignatureArmSVG(skinId,palette,{part='glove'}={}){
 const id=safe(skinId),definition=SKIN_SIGNATURES[id],handFrames=definition.hand.map(([x,y])=>({x,y})),elbows=handFrames.map(elbowFor),shoulder={x:-36,y:-153};
 const frames=handFrames.map((hand,index)=>part==='upper'?segmentFrame(shoulder,elbows[index]):part==='forearm'?segmentFrame(elbows[index],hand):f(hand.x,hand.y));
 // Keep the bone's angle continuous across atan2's ±180° seam. Without
 // unwrapping, CSS takes a nearly full turn while the elbow moves a few pixels.
 for(let i=1;i<frames.length;i++){while(frames[i].angle-frames[i-1].angle>180)frames[i].angle-=360;while(frames[i].angle-frames[i-1].angle< -180)frames[i].angle+=360;}
 const ink=color('ink',palette),light=color('light',palette),dark=color('dark',palette),arm=color('arm',palette);
 const content=part==='glove'?`<circle r="15" fill="${dark}" stroke="${ink}" stroke-width="4"/><path d="m-7-3 10-2m-6 7 9-2" fill="none" stroke="${light}" stroke-width="2.5" stroke-linecap="round"/>`:`<path d="M0 0H40" fill="none" stroke="${ink}" stroke-width="25" stroke-linecap="round"/><path d="M0 0H40" fill="none" stroke="${arm}" stroke-width="18" stroke-linecap="round"/>`;
 return animatedGroup(id+'-free-arm-'+part,definition.period,frames,content,'player-avatar-signature-arm',id);
}
function drawShape(ctx,shape,palette){ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=shape.width;
 if(shape.kind==='oval')ctx.ellipse(shape.x,shape.y,shape.rx,shape.ry,0,0,Math.PI*2);
 else if(shape.kind==='path')for(const [command,...args] of shape.commands){if(command==='M')ctx.moveTo(...args);else if(command==='L')ctx.lineTo(...args);else if(command==='C')ctx.bezierCurveTo(...args);else if(command==='Q')ctx.quadraticCurveTo(...args);else if(command==='Z')ctx.closePath();}
 else {shape.points.forEach((point,index)=>index?ctx.lineTo(...point):ctx.moveTo(...point));if(shape.kind==='poly')ctx.closePath();}
 if(shape.fill!==null){ctx.fillStyle=color(shape.fill,palette);ctx.fill();}if(shape.stroke!==null){ctx.strokeStyle=color(shape.stroke,palette);ctx.stroke();}
}
export function drawSkinSignature(ctx,skinId,palette,options={}){
 const frame=signatureFrame(skinId,options),definition=SKIN_SIGNATURES[frame.id],layer=options.layer||'front',weight=Number.isFinite(options.actionWeight)?clamp(options.actionWeight,0,1):1;
 const actualHand=options.hand&&Number.isFinite(options.hand.x)&&Number.isFinite(options.hand.y)?options.hand:frame.hand;
 definition.parts.forEach((part,index)=>{if(part.layer!==layer)return;const value=frame.parts[index].frame,anchor=part.hand?actualHand:{x:0,y:0};ctx.save();ctx.translate(value.x+anchor.x,value.y+anchor.y);ctx.rotate(value.angle*Math.PI/180);ctx.scale(value.sx,value.sy);ctx.globalAlpha*=value.alpha*(.35+.65*weight);for(const shape of part.shapes)drawShape(ctx,shape,palette);ctx.restore();});
 return frame;
}
