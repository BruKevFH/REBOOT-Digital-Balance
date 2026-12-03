/** Drawing geometry only: the shared actor origin and throwing hand stay intact. */
export const NINJA_SOLE_Y=2.5;
const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
export function ninjaGrounding(actor={},crouch=0){
  const x=finite(actor.x),y=finite(actor.y),scale=Math.max(.001,finite(actor.scale,1)),facing=actor.facing===-1?-1:1;
  const bodyOffset=finite(crouch);
  return {
    x,y,scale,facing,bodyOffset,feetOffset:-bodyOffset,bootTop:-30-bodyOffset,bootHeight:30,
    groundY:y+NINJA_SOLE_Y*scale,
    leftFootX:x-28.5*scale*facing,rightFootX:x+29.5*scale*facing
  };
}
