import {signatureFrame} from './skin-signatures.js';
/**
 * Original, cosmetic-only character direction. The same backpiece geometry is
 * drawn by Canvas in a round and SVG in the collection; nothing changes a
 * thrower's hand point, collision geometry, inventory or earning rules.
 */
const freeze=value=>{if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}return value;};
const poly=(points,fill='hood',stroke='ink',width=4)=>({type:'poly',points,fill,stroke,width});
const line=(points,stroke='light',width=3)=>({type:'line',points,stroke,width});
const oval=(x,y,rx,ry,fill='hood',stroke='ink',rotation=0)=>({type:'oval',x,y,rx,ry,fill,stroke,rotation,width:4});
const entry=(pose,de,en,base,spread,period,sway,shapes)=>({pose,de,en,base,spread,period,sway,shapes});

/** Each outline remains recognisable in a single flat colour. */
export const SKIN_MOTION=freeze({
  default:entry('ready','Bereit zum Schnitt','Ready to slice',0,0,5.8,1.5,[
    poly([[-32,-100],[-69,-119],[-63,-98],[-87,-87],[-59,-79],[-74,-57],[-36,-76]],'scarf'),
    line([[-43,-92],[-63,-87],[-55,-77]],'light',3)
  ]),
  solar:entry('sun-guard','Sonnenwache','Sun guard',9,0,6.3,1.2,[
    poly([[-29,-164],[-65,-181],[-87,-151],[-78,-125],[-63,-126],[-61,-109],[-42,-114],[-32,-99],[0,-126],[32,-99],[42,-114],[61,-109],[63,-126],[78,-125],[87,-151],[65,-181],[29,-164]],'body'),
    line([[-72,-151],[-53,-151],[-45,-129]],'light',5),line([[72,-151],[53,-151],[45,-129]],'light',5)
  ]),
  mint:entry('ice-edge','Klarer Stand','Clear stance',3,6,6.8,.7,[
    poly([[-35,-127],[-64,-99],[-58,-57],[-74,-24],[-40,-35],[-28,-12],[-12,-64],[11,-48],[25,-15],[52,-35],[64,-73],[47,-126]],'hood'),
    poly([[-53,-91],[-49,-47],[-38,-53],[-29,-92]],'light'),
    poly([[37,-94],[53,-77],[43,-41],[30,-33]],'arm')
  ]),
  neon:entry('pulse-step','Leichter Puls','Light pulse',15,4,5.9,1.8,[
    poly([[-39,-184],[-59,-210],[-81,-197],[-70,-174],[-94,-158],[-70,-148],[-58,-126],[-32,-141]],'dark'),
    poly([[39,-184],[59,-210],[81,-197],[70,-174],[94,-158],[70,-148],[58,-126],[32,-141]],'dark'),
    line([[-61,-198],[-70,-181],[-57,-163],[-69,-151]],'scarf',5),line([[61,-198],[70,-181],[57,-163],[69,-151]],'light',5)
  ]),
  dawn:entry('fan-salute','Gruß am Morgen','Morning salute',20,-2,7.1,1.1,[
    poly([[-23,-111],[-98,-100],[-112,-123],[-110,-148],[-96,-170],[-75,-181],[-54,-179],[-19,-122]],'scarf'),
    line([[-26,-116],[-100,-121]],'light'),line([[-26,-116],[-100,-143]],'light'),line([[-26,-116],[-83,-166]],'light'),line([[-26,-116],[-61,-167]],'light')
  ]),
  shadow:entry('feather-guard','Leise Wache','Quiet guard',-4,9,7.3,.8,[
    poly([[-24,-176],[-59,-190],[-84,-175],[-67,-168],[-90,-143],[-66,-149],[-82,-117],[-58,-128],[-62,-94],[-26,-121],[26,-121],[62,-94],[58,-128],[82,-117],[66,-149],[90,-143],[67,-168],[84,-175],[59,-190],[24,-176]],'dark'),
    line([[-60,-171],[-49,-151],[-53,-126]],'scarf',3),line([[60,-171],[49,-151],[53,-126]],'arm',3)
  ]),
  grandmaster:entry('royal-bow','Ruhiger Meister','Calm master',12,-3,7.8,.5,[
    poly([[-33,-181],[-67,-178],[-77,-155],[-66,-146],[-71,-63],[-51,-48],[-35,-62],[-37,-140],[37,-140],[35,-62],[51,-48],[71,-63],[66,-146],[77,-155],[67,-178],[33,-181]],'light'),
    line([[-58,-158],[-58,-71],[-50,-63]],'scarf',4),line([[58,-158],[58,-71],[50,-63]],'body',4)
  ]),
  'focus-fox':entry('fox-listen','Wachsamer Fuchs','Watchful fox',6,10,6.6,1.6,[
    poly([[23,-100],[49,-121],[78,-112],[101,-89],[111,-56],[98,-29],[76,-16],[48,-18],[34,-38],[50,-34],[67,-45],[75,-61],[60,-73],[43,-69]],'body'),
    poly([[78,-112],[101,-89],[111,-56],[98,-29],[76,-16],[67,-35],[85,-52],[88,-72],[72,-87]],'light'),
    line([[51,-104],[72,-99],[85,-83]],'scarf',3)
  ]),
  'night-guardian':entry('moon-watch','Mondwache','Moon watch',-7,-3,7.6,.6,[
    poly([[-28,-176],[-61,-176],[-73,-146],[-67,-103],[-83,-63],[-72,-26],[-47,-35],[-22,-21],[0,-34],[22,-21],[47,-35],[72,-26],[83,-63],[67,-103],[73,-146],[61,-176],[28,-176]],'hood'),
    line([[-60,-147],[-53,-99],[-67,-60],[-57,-43]],'light',3),line([[60,-147],[53,-99],[67,-60],[57,-43]],'arm',3),
    oval(56,-76,5,7,'light',null),oval(-57,-57,3,4,'light',null)
  ]),
  lotus:entry('petal-poise','Blütenbalance','Petal balance',17,-6,7.4,1,[
    poly([[-31,-118],[-59,-101],[-69,-64],[-53,-38],[-31,-57],[-12,-28],[0,-52],[18,-29],[34,-56],[57,-40],[69,-69],[53,-104],[31,-118]],'scarf'),
    line([[-47,-99],[-50,-66],[-39,-57]],'light',3),line([[44,-98],[49,-72],[40,-59]],'light',3)
  ]),
  ember:entry('ember-crouch','Glut bereit','Ember ready',-10,13,6.1,1.2,[
    poly([[-32,-108],[-62,-128],[-67,-103],[-91,-117],[-84,-87],[-116,-93],[-104,-68],[-82,-47],[-91,-29],[-56,-35],[-35,-57],[-22,-83]],'scarf'),
    poly([[-62,-101],[-64,-79],[-91,-81],[-71,-64],[-55,-64],[-47,-45],[-35,-63],[-35,-84]],'light')
  ]),
  tide:entry('wave-turn','Fließender Stand','Flowing stance',4,-9,7,1.7,[
    poly([[26,-160],[59,-159],[84,-140],[108,-136],[97,-113],[77,-105],[86,-81],[111,-77],[94,-57],[69,-60],[55,-82],[57,-112],[36,-127]],'arm'),
    poly([[25,-143],[50,-120],[43,-98],[49,-68],[73,-46],[80,-24],[51,-31],[29,-53],[21,-87]],'scarf'),
    line([[49,-145],[72,-132],[87,-132]],'light',4),line([[35,-115],[36,-79],[57,-47]],'light',3)
  ])
});

const safeId=id=>typeof id==='string'&&Object.hasOwn(SKIN_MOTION,id)?id:'default';
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

/**
 * Each outfit has its own little piece of acting. Only the free arm, loose
 * fabric, eyes and accessories move: boots and the physical throwing arm do not.
 */
export const SKIN_ACTING=freeze({
  default:{gesture:'scarf-flick',lift:8,spread:4,turn:-8,cape:7,stretchX:.1,stretchY:0},
  solar:{gesture:'sun-brace',lift:10,spread:6,turn:9,cape:3,stretchX:.13,stretchY:.025},
  mint:{gesture:'ice-check',lift:9,spread:5,turn:-11,cape:3.2,stretchX:.06,stretchY:.025},
  neon:{gesture:'double-pulse',lift:13,spread:8,turn:13,cape:6,stretchX:.1,stretchY:.04},
  dawn:{gesture:'fan-salute',lift:16,spread:3,turn:-18,cape:8,stretchX:.1,stretchY:.035},
  shadow:{gesture:'feather-sweep',lift:10,spread:7,turn:11,cape:5,stretchX:.07,stretchY:.025},
  grandmaster:{gesture:'royal-orbit',lift:8,spread:4,turn:-9,cape:4,stretchX:.055,stretchY:.025},
  'focus-fox':{gesture:'tail-listen',lift:12,spread:7,turn:-13,cape:5,stretchX:.09,stretchY:0},
  'night-guardian':{gesture:'moon-watch',lift:9,spread:8,turn:11,cape:4,stretchX:.08,stretchY:.025},
  lotus:{gesture:'petal-bloom',lift:12,spread:5,turn:-15,cape:5,stretchX:.12,stretchY:.025},
  ember:{gesture:'ember-flick',lift:14,spread:9,turn:15,cape:7,stretchX:.12,stretchY:.04},
  tide:{gesture:'tidal-roll',lift:11,spread:10,turn:-13,cape:6,stretchX:.1,stretchY:.03}
});

const actingWave=(id,p)=>{
  switch(id){
    case 'default':return Math.sin(p)**3;
    case 'solar':return (.75*(1-Math.cos(p))+.25*(1-Math.cos(2*p)))*.625;
    case 'mint':return Math.sin(p)*Math.abs(Math.sin(p));
    case 'neon':return (Math.sin(p)+.35*Math.sin(3*p))/1.1;
    case 'dawn':return (1-Math.cos(p))*.5;
    case 'shadow':return Math.sin(p)*.7+Math.sin(2*p)*.3;
    case 'grandmaster':return Math.sin(p)*.65+Math.sin(p*.5)**2*.35;
    case 'focus-fox':return (Math.sin(p)+.25*Math.sin(2*p))/1.15;
    case 'night-guardian':return Math.sin(p)*Math.sin(p*.5);
    case 'lotus':return (1-Math.cos(p))*(.8+.2*Math.cos(p))/.6*.5;
    case 'ember':return Math.sin(p)*(.75+.25*Math.cos(3*p));
    case 'tide':return Math.sin(p)*.7+(1-Math.cos(p))*.15;
    default:return Math.sin(p);
  }
};

/** All temporal values stop at their authored resting pose for either comfort setting. */
export function skinMotion(skinId,{time=0,reducedMotion=false,calmEffects=false}={}){
  const id=safeId(skinId),direction=SKIN_MOTION[id],acting=SKIN_ACTING[id],quiet=reducedMotion===true||calmEffects===true;
  const clock=!quiet&&Number.isFinite(time)?Math.max(0,time):0;
  const phase=clock*Math.PI*2/direction.period,wave=quiet?0:Math.sin(phase),gesture=quiet?0:actingWave(id,phase),breath=quiet?0:(1-Math.cos(phase))*.5;
  const blinkPhase=(clock/(direction.period*.83)+.18)%1,blink=quiet?0:Math.max(0,1-Math.abs(blinkPhase-.78)/.035),signature=signatureFrame(id,{time:clock,reducedMotion,calmEffects});
  return {id,pose:direction.pose,gesture:acting.gesture,supportLift:signature.arm.lift,supportSpread:signature.arm.spread,supportAngle:signature.arm.angle,signatureId:signature.id,signatureBeat:signature.beat,capeTurn:wave*acting.cape*Math.PI/180,capeScaleX:1+wave*acting.stretchX,capeScaleY:1+wave*acting.stretchY,scarfPhase:phase,scarfAmplitude:quiet?0:13+acting.spread,eyeOpen:1-blink*.88,breath,animated:!quiet,period:direction.period};
}

export function skinPoseLabel(skinId,language='de'){return SKIN_MOTION[safeId(skinId)][language==='en'?'en':'de'];}
export function skinSilhouette(skinId){return SKIN_MOTION[safeId(skinId)].shapes;}

const color=(token,palette)=>token===null?'none':token==='ink'?'#092b35':palette[token]||'#092b35';

// Small, original ornaments give each rarity an animated material finish. Their
// four-beat tracks are shared literally by Canvas and CSS/SVG, with no emitters,
// additive glow, random particles or ever-growing animation state.
const diamond=(r,fill='light')=>poly([[0,-r],[r*.6,0],[0,r],[-r*.6,0]],fill,'ink',2.2);
const sparkle=(r,fill='light')=>poly([[0,-r],[r*.27,-r*.27],[r,0],[r*.27,r*.27],[0,r],[-r*.27,r*.27],[-r,0],[-r*.27,-r*.27]],fill,'ink',1.7);
const petal=(fill='scarf')=>({...oval(0,0,6,13,fill,'ink',0),width:2});
const feather=(fill='light')=>poly([[0,-16],[7,-6],[5,4],[-1,15],[-5,4],[-6,-8]],fill,'ink',2);
const crown=()=>poly([[-11,4],[-13,-7],[-5,-2],[0,-12],[5,-2],[13,-7],[11,4]],'light','ink',2.2);
const pose=(x,y,angle=0,scale=1,opacity=1)=>({x,y,angle,scale,opacity});
const piece=(name,period,shapes,track)=>({name,period,shapes,track});
const drift=(name,period,shapes,x,y,dx,dy,turn=0,scale=1)=>piece(name,period,shapes,[pose(x,y),pose(x+dx,y+dy,turn,scale,.88),pose(x,y),pose(x-dx,y-dy,-turn,2-scale,.88)]);
const orbit=(name,period,shapes,cx,cy,rx,ry,offset=0)=>piece(name,period,shapes,Array.from({length:4},(_,i)=>{const a=offset+i*Math.PI*.5;return pose(cx+Math.cos(a)*rx,cy+Math.sin(a)*ry,Math.sin(a)*12,1,.85+Math.sin(a)*.1);}));
export const SKIN_FINISHES=freeze({
  default:{rarity:'common',finish:'woven-flick',pieces:[drift('brass-stitch',3.8,[diamond(6,'scarf'),line([[-10,9],[-6,13]],'light',2)],-87,-127,-9,-10,-14)]},
  solar:{rarity:'uncommon',finish:'sun-sweep',pieces:[
    drift('sun-ray-left',4.2,[poly([[-5,9],[0,-14],[5,9]],'light','ink',2)],-87,-191,-8,-12,-22),
    drift('sun-ray-right',4.2,[poly([[-5,9],[0,-14],[5,9]],'scarf','ink',2)],87,-191,8,-12,22)
  ]},
  mint:{rarity:'rare',finish:'ice-float',pieces:[
    drift('ice-shard-left',5.1,[diamond(13)],-87,-204,-8,-14,-13),
    drift('ice-shard-right',5.1,[diamond(9,'scarf')],87,-137,7,12,17),
    drift('ice-shard-tip',5.1,[diamond(6)],75,-253,7,-8,9)
  ]},
  neon:{rarity:'epic',finish:'prism-cycle',pieces:[
    piece('prism-left',3.5,[diamond(15,'scarf'),line([[-4,-3],[4,3]],'light',2)],[pose(-89,-219,-12),pose(-99,-233,12,1.12,.7),pose(-89,-219,32),pose(-78,-201,-12,.9,.82)]),
    piece('prism-right',3.5,[diamond(11,'light')],[pose(89,-174,18),pose(79,-192,-12,.9,.82),pose(89,-174,-24),pose(99,-157,12,1.12,.7)]),
    drift('prism-band',3.5,[line([[-7,-9],[7,0],[-7,9]],'scarf',4)],88,-246,9,-7,14)
  ]},
  dawn:{rarity:'uncommon',finish:'sunrise-ribbons',pieces:[
    drift('fan-tassel',4.9,[poly([[-5,-11],[5,-11],[3,12],[0,17],[-3,12]],'light','ink',2)],-106,-100,-10,-13,-24),
    drift('sunrise-mark',4.9,[line([[-7,4],[0,-4],[7,4]],'scarf',4)],83,-206,4,-13,15)
  ]},
  shadow:{rarity:'rare',finish:'feather-drift',pieces:[
    drift('jade-feather-left',6.1,[feather('scarf'),line([[0,-10],[-1,9]],'light',2)],-90,-217,-9,-15,-24),
    drift('jade-feather-right',6.1,[feather('arm')],90,-154,8,12,28)
  ]},
  grandmaster:{rarity:'legendary',finish:'crown-orbit',pieces:[
    orbit('crown-satellite',6.8,[crown()],0,-280,75,13,Math.PI),
    orbit('gold-seal',6.8,[diamond(8,'scarf')],0,-280,75,13,0),
    drift('brocade-seal',6.8,[sparkle(8)],-86,-155,-6,-10,-20)
  ]},
  'focus-fox':{rarity:'rare',finish:'fox-tail-swish',pieces:[
    drift('fox-tassel',4.3,[poly([[-9,-5],[0,-12],[10,-5],[4,6],[0,12],[-4,6]],'scarf','ink',2),diamond(4)],106,-53,7,-13,26),
    drift('fox-alert',4.3,[line([[-7,6],[-4,-5],[4,-9]],'light',4)],-84,-249,-7,-9,-20)
  ]},
  'night-guardian':{rarity:'epic',finish:'moon-satellites',pieces:[
    orbit('moon-star',7.2,[sparkle(10)],0,-222,89,37,Math.PI),
    orbit('moon-mote',7.2,[diamond(6,'scarf')],0,-222,89,37,0),
    drift('moon-ribbon',7.2,[line([[-6,-11],[3,0],[-6,11]],'light',3)],-88,-147,-5,-11,-18)
  ]},
  lotus:{rarity:'epic',finish:'petal-bloom',pieces:[
    drift('petal-left',5.8,[petal()],-88,-208,-9,-16,-35,1.14),
    drift('petal-right',5.8,[petal('light')],86,-164,10,14,32,1.12),
    drift('petal-bud',5.8,[petal('arm')],74,-251,7,-8,28,1.06)
  ]},
  ember:{rarity:'legendary',finish:'ember-spiral',pieces:[
    orbit('ember-left',3.9,[poly([[0,-13],[7,-2],[5,9],[-3,12],[-7,3],[-3,-4]],'scarf','ink',2)],0,-166,99,68,Math.PI),
    orbit('ember-right',3.9,[sparkle(9)],0,-166,99,68,0),
    drift('ember-crown',3.9,[diamond(7,'scarf')],-70,-283,-6,-8,-20)
  ]},
  tide:{rarity:'legendary',finish:'pearl-current',pieces:[
    orbit('pearl-left',6.4,[{...oval(0,0,7,7,'light','ink'),width:2},line([[-4,-2],[0,-5],[3,-3]],'arm',2)],0,-185,93,61,Math.PI),
    orbit('pearl-right',6.4,[{...oval(0,0,6,6,'scarf','ink'),width:2}],0,-185,93,61,0),
    drift('tide-curl',6.4,[line([[-8,2],[-3,-6],[5,-5],[9,1],[4,6],[-1,4]],'light',3)],-84,-265,-7,-9,-18)
  ]}
});

export function skinFinish(skinId){return SKIN_FINISHES[safeId(skinId)];}

/** Linear four-beat motion is also the SVG keyframe timeline. */
export function skinFinishFrame(piece,{time=0,reducedMotion=false,calmEffects=false}={}){
  const quiet=reducedMotion===true||calmEffects===true,clock=!quiet&&Number.isFinite(time)?Math.max(0,time):0;
  const position=(clock/piece.period%1)*4,index=Math.floor(position),a=piece.track[index],b=piece.track[(index+1)%4],t=position-index;
  return Object.fromEntries(Object.keys(a).map(key=>[key,a[key]+(b[key]-a[key])*t]));
}

const shapeSVG=(shape,resolve)=>{
  const style=`fill="${shape.type==='line'?'none':resolve(shape.fill)}" stroke="${resolve(shape.stroke)}" stroke-width="${shape.width}" stroke-linejoin="round" stroke-linecap="round"`;
  return shape.type==='oval'?`<ellipse cx="${shape.x}" cy="${shape.y}" rx="${shape.rx}" ry="${shape.ry}" transform="rotate(${shape.rotation*180/Math.PI} ${shape.x} ${shape.y})" ${style}/>`:`<${shape.type==='line'?'polyline':'polygon'} points="${shape.points.map(point=>point.join(',')).join(' ')}" ${style}/>`;
};
const transformCSS=frame=>`translate(${frame.x}px,${frame.y}px) rotate(${frame.angle}deg) scale(${frame.scale})`;
const transformSVG=frame=>`translate(${frame.x} ${frame.y}) rotate(${frame.angle}) scale(${frame.scale})`;

/** Shared original geometry in the renderer's local player coordinates. */
export function skinSilhouetteSVG(skinId,palette,{monochrome=false,ornaments=true,finishSpread=1}={}){
  const id=safeId(skinId),resolve=token=>monochrome&&token!==null?'#092b35':color(token,palette);
  // Portraits have a broader hood. Spread the ornament rail there without
  // stretching a crystal, feather or pearl, or changing the arena geometry.
  const spread=Number.isFinite(finishSpread)?clamp(finishSpread,1,1.5):1,project=frame=>({...frame,x:frame.x*spread});
  const finish=skinFinish(id),pieces=ornaments?finish.pieces.map(item=>`<g class="player-avatar-finish-piece" data-skin-ornament="${item.name}" transform="${transformSVG(project(item.track[0]))}" opacity="${item.track[0].opacity}" style="--finish-duration:${item.period}s;${item.track.map((frame,index)=>`--finish-${index}:${transformCSS(project(frame))};--finish-alpha-${index}:${frame.opacity}`).join(';')}">${item.shapes.map(shape=>shapeSVG(shape,resolve)).join('')}</g>`).join(''):'';
  return `<g data-skin-silhouette="${id}" data-skin-finish="${finish.finish}" data-skin-finish-rarity="${finish.rarity}"><g class="player-avatar-silhouette">${skinSilhouette(id).map(shape=>shapeSVG(shape,resolve)).join('')}</g>${pieces?`<g class="player-avatar-finish">${pieces}</g>`:''}</g>`;
}

function drawShape(ctx,shape,palette){
  ctx.beginPath();ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=shape.width;
  if(shape.type==='oval')ctx.ellipse(shape.x,shape.y,shape.rx,shape.ry,shape.rotation,0,Math.PI*2);
  else {shape.points.forEach((point,index)=>index?ctx.lineTo(...point):ctx.moveTo(...point));if(shape.type==='poly')ctx.closePath();}
  if(shape.type!=='line'){ctx.fillStyle=color(shape.fill,palette);ctx.fill();}
  if(shape.stroke!==null){ctx.strokeStyle=color(shape.stroke,palette);ctx.stroke();}
}
export function drawSkinSilhouette(ctx,skinId,palette,options={}){
  const motion=skinMotion(skinId,options);ctx.save();ctx.translate(0,-140);ctx.rotate(motion.capeTurn);ctx.scale(motion.capeScaleX,motion.capeScaleY);ctx.translate(0,140);
  for(const shape of skinSilhouette(motion.id))drawShape(ctx,shape,palette);
  ctx.restore();
  if(options.ornaments!==false)for(const item of skinFinish(motion.id).pieces){
    const frame=skinFinishFrame(item,options);ctx.save();ctx.translate(frame.x,frame.y);ctx.rotate(frame.angle*Math.PI/180);ctx.scale(frame.scale,frame.scale);ctx.globalAlpha*=frame.opacity*.28;
    for(const shape of item.shapes)drawShape(ctx,shape,palette);ctx.restore();
  }
  return motion;
}
