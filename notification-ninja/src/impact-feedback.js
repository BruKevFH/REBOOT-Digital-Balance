/**
 * Presentation only. This module receives already accepted game events. It owns
 * no game clock, game object, input, reward or score, and never delays an update.
 * The tiny hold applies to detached debris; live targets remain in real time.
 */
export const IMPACT_LIMITS = Object.freeze({marks: 8, lifetime: .19, hold: .038, comboHold: .048, holdGap: .075, pulse: .3});
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

const SOUND_PROFILES = Object.freeze(Array.from({length: 6}, (_, tier) => Object.freeze({
  pitch: 2 ** (tier / 12), body: 155 + tier * 9, brightness: 2300 + tier * 270,
  volume: .054, whoosh: .028, tail: .068
})));

/** Fixed, gentle timbres: a higher combo lifts pitch, never loudness. */
export function impactSoundProfile(event) {
  const combo = typeof event === 'object' ? finite(event?.combo, 1) : 1;
  return SOUND_PROFILES[clamp(Math.floor(Math.max(0, combo - 1) / 4), 0, 5)];
}

export function createImpactFeedback() {
  const marks = [];
  let elapsed = 0, holdRemaining = 0, pulseRemaining = 0, lastHoldAt = -Infinity;
  let calm = false, active = true, accepted = 0, holds = 0, lastCombo = 0;

  function clear() {
    marks.length = 0; holdRemaining = 0; pulseRemaining = 0; lastHoldAt = -Infinity; lastCombo = 0;
  }
  function setCalm(value) {
    const next = value === true;
    if (next && !calm) clear();
    calm = next;
  }
  function consume(event, fallbackPoints) {
    if (!active || !event || typeof event !== 'object') return false;
    if (['ended', 'level-complete', 'level-started', 'context-changed', 'pause', 'paused'].includes(event.type)) { clear(); return false; }
    if (calm) return false;
    if (event.type === 'combo-milestone' && [10, 25, 50].includes(event.milestone)) {
      pulseRemaining = IMPACT_LIMITS.pulse;
      lastCombo = event.milestone;
      return true;
    }
    if (event.type !== 'sliced' || event.kind !== 'distraction') return false;
    const x = Number.isFinite(event.x) ? event.x : event.object?.x, y = Number.isFinite(event.y) ? event.y : event.object?.y;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const points = Array.isArray(event.swipePoints) ? event.swipePoints : Array.isArray(event.points) ? event.points : fallbackPoints;
    const first = points?.[0], last = points?.[points.length - 1];
    const hasDirection = first && last && [first.x, first.y, last.x, last.y].every(Number.isFinite) && (first.x !== last.x || first.y !== last.y);
    const angle = finite(event.angle, hasDirection ? Math.atan2(last.y - first.y, last.x - first.x) : -.45);
    const combo = Math.floor(clamp(finite(event.combo, 1), 1, 1e6));
    const mark = {x, y, angle, radius: clamp(finite(event.object?.radius, 40), 16, 72), life: IMPACT_LIMITS.lifetime, total: IMPACT_LIMITS.lifetime, tier: Math.min(3, Math.floor(combo / 5))};
    if (marks.length === IMPACT_LIMITS.marks) marks.shift();
    marks.push(mark); accepted++;
    // Chained cuts share one physical beat instead of repeatedly extending it.
    if (elapsed - lastHoldAt >= IMPACT_LIMITS.holdGap) {
      holdRemaining = combo % 5 === 0 ? IMPACT_LIMITS.comboHold : IMPACT_LIMITS.hold;
      lastHoldAt = elapsed; holds++;
    }
    if (combo % 5 === 0 && !event.chain) { pulseRemaining = IMPACT_LIMITS.pulse; lastCombo = combo; }
    return true;
  }
  function advance(value) {
    if (!active) return;
    const dt = clamp(finite(value), 0, 1);
    elapsed += dt;
    holdRemaining = Math.max(0, holdRemaining - dt);
    pulseRemaining = Math.max(0, pulseRemaining - dt);
    // Compact the bounded pool in place; no arrays or game objects per frame.
    let write = 0;
    for (let read = 0; read < marks.length; read++) {
      const mark = marks[read]; mark.life -= dt;
      if (mark.life > 0) marks[write++] = mark;
    }
    marks.length = write;
  }
  function forEachMark(draw) { for (let i = 0; i < marks.length; i++) draw(marks[i]); }
  function destroy() { clear(); active = false; }
  return Object.freeze({consume, advance, clear, setCalm, forEachMark, destroy,
    getDebrisHold: () => holdRemaining,
    getPulse: () => pulseRemaining / IMPACT_LIMITS.pulse,
    getState: () => ({active, calm, marks: marks.length, accepted, holds, holdRemaining, pulse: pulseRemaining / IMPACT_LIMITS.pulse, combo: lastCombo, presentationOnly: true})
  });
}
