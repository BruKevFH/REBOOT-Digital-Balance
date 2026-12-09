/* Native Web Audio evidence for the original Dojo score. Source fixture only;
 * no game profile, credentials, production service, build, or external audio. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const output = process.env.NINJA_DOJO_ACOUSTICS_OUTPUT || '/tmp/ninja-dojo-acoustics-319';
const executablePath = process.env.NINJA_CHROMIUM || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
const sampleRate = 24000;
function annotateFailure(title, error, details) {
  if (!process.env.GITHUB_ACTIONS) return;
  const message = (error?.stack || String(error)) + (details ? '\n' + JSON.stringify(details, null, 2) : '');
  const escaped = message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  console.error('::error title=' + title + '::' + escaped);
}
const fixture = `<!doctype html><meta charset="utf-8"><title>Dojo native acoustic fixture</title>
<button id="unlock">Unlock native audio</button><script type="module">
import * as score from '/notification-ninja/src/dojo-score.js';
import * as instruments from '/notification-ninja/src/dojo-instruments.js';
const NativeAudioContext = window.AudioContext;
const connect = AudioNode.prototype.connect;
window.contexts = [];
window.nativeSources = new Set();
window.nativeVoiceCount = () => [...window.nativeSources].filter(source => !source.ended && source.startCalled && source.stopAt > source.context.currentTime).length;
window.AudioContext = class extends NativeAudioContext {
  constructor(options) {
    super(options);
    this.probe = this.createAnalyser();
    this.probe.fftSize = 4096;
    this.probe.smoothingTimeConstant = 0;
    this.gateProbe = this.createAnalyser();
    this.gateProbe.fftSize = 256;
    this.gateProbe.smoothingTimeConstant = 0;
    this.probeSink = this.createGain();
    this.probeSink.gain.value = 0;
    connect.call(this.probe, this.probeSink);
    connect.call(this.gateProbe, this.probeSink);
    connect.call(this.probeSink, this.destination);
    window.contexts.push(this);
  }
  trackSource(source) {
    const record = { context: this, startCalled: false, stopAt: Infinity, ended: false };
    const start = source.start.bind(source), stop = source.stop.bind(source);
    source.start = (...args) => { const result = start(...args); record.startCalled = true; window.nativeSources.add(record); return result; };
    source.stop = (when = 0) => { const result = stop(when); record.stopAt = when; return result; };
    source.addEventListener('ended', () => { record.ended = true; window.nativeSources.delete(record); });
    return source;
  }
  createBufferSource() { return this.trackSource(super.createBufferSource()); }
  createOscillator() { return this.trackSource(super.createOscillator()); }
};
AudioNode.prototype.connect = function(destination, ...args) {
  if (destination === this.context.destination && this.context.probe && this !== this.context.probe) {
    connect.call(this, this.context.probe);
    connect.call(this, this.context.gateProbe);
  }
  return connect.call(this, destination, ...args);
};
const { createAudio } = await import('/notification-ninja/src/audio.js');
window.audio = createAudio();
window.fixtureHidden = false;
Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.fixtureHidden });
window.engineState = { scene: 'playing', levelId: 'study', context: 'study' };
window.tick = false;
window.timer = setInterval(() => { if (window.tick) window.audio.update(window.engineState, .025); }, 25);
document.getElementById('unlock').addEventListener('click', async () => { window.unlockResult = await window.audio.unlock(); });
window.modules = { score, instruments };
window.measureLive = async (milliseconds = 220, fast = false) => {
  const context = window.contexts.at(-1), analyser = fast ? context?.gateProbe : context?.probe, samples = new Float32Array(analyser?.fftSize || 4096);
  let energy = 0, count = 0, peak = 0, nonfinite = 0;
  const end = performance.now() + milliseconds;
  do {
    analyser?.getFloatTimeDomainData(samples);
    for (const value of samples) { if (!Number.isFinite(value)) nonfinite++; energy += value * value; peak = Math.max(peak, Math.abs(value)); count++; }
    await new Promise(resolve => setTimeout(resolve, 16));
  } while (performance.now() < end);
  return { rms: Math.sqrt(energy / count), peak, nonfinite, frames: count, nativeVoices: window.nativeVoiceCount(), stats: window.audio.getStats() };
};
window.measureGate = async () => {
  const context = window.contexts[0], startedAt = window.gateStartedAt ?? context.currentTime;
  while (context.currentTime - startedAt < .025) await new Promise(resolve => setTimeout(resolve, 2));
  const measuredAfterSeconds = context.currentTime - startedAt;
  return { ...await window.measureLive(40, true), measuredAfterSeconds, sourceStopDeadlinesSeconds: window.gateStopDeadlines || [] };
};
window.renderDojo = async (kind, id) => {
  const rate = ${sampleRate}, offline = new OfflineAudioContext(1, rate * (kind === 'score' ? 100 : 5), rate);
  const { getDojoScoreStep, DOJO_SCORE_STYLES, DOJO_SCORE_IDENTITY } = score;
  const { createDojoInstrumentSource, getDojoInstrumentCacheStats, releaseDojoInstrumentCache, synthesizeDojoInstrument } = instruments;
  const bus = offline.createGain();
  // A fixed reference mix permits comparison of the authored arrangements.
  // The live engine below measures its real master limiter and scene gains.
  bus.gain.value = kind === 'score' ? .4 * .4 : 1;
  bus.connect(offline.destination);
  let end = 0, events = [], starts = [], repeatedBuffer = false, deterministic = null, terminalZeroSamples = null;
  const creationTimes = [], startedAt = performance.now();
  if (kind === 'score') {
    const style = DOJO_SCORE_STYLES[id];
    const interval = 60 / style.bpm / 2;
    for (let step = 0; step < 128; step++) {
      for (const event of getDojoScoreStep(id, step, { flow: false, boss: id === 'boss' })) {
        const beforeSource = performance.now(), voice = createDojoInstrumentSource(offline, event), gain = offline.createGain();
        creationTimes.push(performance.now() - beforeSource);
        gain.gain.value = event.velocity;
        const start = .05 + step * interval + (event.offset || 0);
        voice.source.connect(gain); gain.connect(bus); voice.source.start(start);
        end = Math.max(end, start + voice.duration);
        starts.push(start);
        events.push({ ...event, step, actualDuration: voice.duration });
      }
    }
  } else {
    const event = { instrument: id, midi: 62, duration: 1.2, velocity: 1, seed: 319 };
    const first = createDojoInstrumentSource(offline, event);
    const firstCreatedAt = performance.now();
    const second = createDojoInstrumentSource(offline, event);
    creationTimes.push(firstCreatedAt - startedAt, performance.now() - firstCreatedAt);
    repeatedBuffer = first.source.buffer === second.source.buffer;
    first.source.connect(bus); first.source.start(.05); end = .05 + first.duration;
    const a = synthesizeDojoInstrument(id, { ...event, sampleRate: rate });
    const b = synthesizeDojoInstrument(id, { ...event, sampleRate: rate });
    deterministic = a.length === b.length && a.every((value, i) => value === b[i]);
    terminalZeroSamples = Array.from(first.source.buffer.getChannelData(0).slice(-32));
    events.push(event);
  }
  const before = getDojoInstrumentCacheStats(offline);
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0).slice(0, Math.ceil((end + .35) * rate));
  const cacheAfterRender = getDojoInstrumentCacheStats(offline);
  releaseDojoInstrumentCache(offline);
  const after = getDojoInstrumentCacheStats(offline);
  const bytes = new Uint8Array(samples.buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return { pcm: btoa(binary), sampleRate: rate, end, events, starts, repeatedBuffer, deterministic, terminalZeroSamples, creationTimes, before, cacheAfterRender, after, identity: DOJO_SCORE_IDENTITY };
};
window.ready = true;
</script>`;

const server = http.createServer((req, res) => {
  const pathname = new URL(req.url, 'http://fixture').pathname;
  if (pathname === '/fixture') { res.setHeader('content-type', 'text/html'); res.end(fixture); return; }
  if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
  if (!/^\/notification-ninja\/src\/[a-z0-9-]+\.js$/.test(pathname)) { res.writeHead(404); res.end(); return; }
  try { res.setHeader('content-type', 'text/javascript'); res.end(fs.readFileSync(path.join(root, pathname))); }
  catch { res.writeHead(404); res.end(); }
});

function stats(samples, from = 0, to = samples.length) {
  let energy = 0, sum = 0, peak = 0, nonfinite = 0, clipped = 0;
  for (let i = from; i < Math.min(to, samples.length); i++) {
    const value = samples[i];
    if (!Number.isFinite(value)) nonfinite++;
    energy += value * value; sum += value; peak = Math.max(peak, Math.abs(value)); if (Math.abs(value) >= 1) clipped++;
  }
  const count = Math.min(to, samples.length) - from;
  return { frames: count, rms: Math.sqrt(energy / count), mean: sum / count, peak, nonfinite, clipped };
}

function spectrum(samples, start = 0, size = 4096) {
  const real = new Float64Array(size), imaginary = new Float64Array(size);
  for (let i = 0; i < size; i++) real[i] = (samples[start + i] || 0) * (.5 - .5 * Math.cos(2 * Math.PI * i / (size - 1)));
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    while (j & bit) { j ^= bit; bit >>= 1; }
    j ^= bit;
    if (i < j) [real[i], real[j]] = [real[j], real[i]];
  }
  for (let span = 2; span <= size; span *= 2) {
    for (let startAt = 0; startAt < size; startAt += span) for (let i = 0; i < span / 2; i++) {
      const angle = -2 * Math.PI * i / span, a = startAt + i, b = a + span / 2;
      const r = real[b] * Math.cos(angle) - imaginary[b] * Math.sin(angle), im = real[b] * Math.sin(angle) + imaginary[b] * Math.cos(angle);
      real[b] = real[a] - r; imaginary[b] = imaginary[a] - im; real[a] += r; imaginary[a] += im;
    }
  }
  return Array.from({ length: size / 2 }, (_, i) => Math.hypot(real[i], imaginary[i]));
}

function acousticSignature(samples, rate, single = false) {
  const frames = single ? [.065, .14, .3] : [1, 3, 5, 9, 13, 17, 21, 25];
  const bins = new Array(48).fill(0);
  let weighted = 0, magnitude = 0;
  for (const time of frames) {
    const fft = spectrum(samples, Math.floor(time * rate));
    for (let i = 1; i < fft.length; i++) {
      const hz = i * rate / 4096, value = fft[i];
      weighted += hz * value; magnitude += value;
      const band = Math.max(0, Math.min(47, Math.floor(Math.log2(Math.max(40, hz) / 40) / Math.log2(rate / 2 / 40) * 48)));
      bins[band] += value;
    }
  }
  const total = bins.reduce((a, b) => a + b, 0) || 1;
  const envelope = [];
  for (let from = 0; from < samples.length; from += Math.floor(rate / 8)) envelope.push(stats(samples, from, Math.min(samples.length, from + Math.floor(rate / 8))).rms);
  return { centroid: weighted / (magnitude || 1), spectrum: bins.map(value => value / total), envelope };
}

function pitch(samples, rate, expected) {
  // The measured lag is selected from waveform correlation, then interpolated.
  // A narrow expected range avoids reporting an octave as a tuning error.
  const from = Math.floor(rate * .075), length = Math.floor(rate * .16), low = Math.floor(rate / (expected * 1.15)), high = Math.ceil(rate / (expected * .85));
  const correlations = [];
  for (let lag = low; lag <= high; lag++) {
    let dot = 0, a = 0, b = 0;
    for (let i = 0; i < length; i++) { const x = samples[from + i], y = samples[from + i + lag]; dot += x * y; a += x * x; b += y * y; }
    correlations[lag] = dot / Math.sqrt(a * b || 1);
  }
  let best = low;
  for (let lag = low + 1; lag <= high; lag++) if (correlations[lag] > correlations[best]) best = lag;
  const left = correlations[best - 1] ?? correlations[best], middle = correlations[best], right = correlations[best + 1] ?? correlations[best];
  const offset = (left - right) / (2 * (left - 2 * middle + right) || 1);
  const measured = rate / (best + Math.max(-.5, Math.min(.5, offset)));
  return { expected, measured, cents: 1200 * Math.log2(measured / expected), correlation: middle };
}

function distance(a, b) { return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]), 0); }
function pcmFrom(result) { const bytes = Buffer.from(result.pcm, 'base64'); return new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)); }
function wav(samples, rate) {
  const buffer = Buffer.alloc(44 + samples.length * 2);
  buffer.write('RIFF', 0); buffer.writeUInt32LE(buffer.length - 8, 4); buffer.write('WAVEfmt ', 8); buffer.writeUInt32LE(16, 16); buffer.writeUInt16LE(1, 20); buffer.writeUInt16LE(1, 22); buffer.writeUInt32LE(rate, 24); buffer.writeUInt32LE(rate * 2, 28); buffer.writeUInt16LE(2, 32); buffer.writeUInt16LE(16, 34); buffer.write('data', 36); buffer.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((value, i) => buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), 44 + i * 2));
  return buffer;
}
function verifySignal(signal, label) {
  assert.equal(signal.nonfinite, 0, `${label}: finite PCM`);
  assert(signal.rms > 1e-5, `${label}: audible energy ${signal.rms}`);
  assert(signal.peak < .95, `${label}: peak below clipping ${signal.peak}`);
  assert.equal(signal.clipped, 0, `${label}: no clipped samples`);
  assert(Math.abs(signal.mean) < .02, `${label}: no DC offset ${signal.mean}`);
}
function timings(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { calls: values.length, totalMs: values.reduce((a, b) => a + b, 0), maxMs: Math.max(...values), p95Ms: sorted[Math.floor((sorted.length - 1) * .95)] };
}
function verifyVoices(value, label) {
  const current = value.stats || value;
  for (const field of ['activeVoices', 'allocatedVoices', 'musicVoices', 'effectVoices', 'retiringVoices', 'musicBanks'])
    assert(Number.isInteger(current[field]) && current[field] >= 0, `${label}: actual bounded ${field} is exposed`);
  assert.equal(current.maxVoices, 32);
  assert(current.activeVoices <= 32 && current.allocatedVoices <= 32 && current.musicVoices <= 20 && current.effectVoices <= 12, `${label}: reserved native voice budgets ${JSON.stringify(current)}`);
  assert(current.musicBanks <= 2, `${label}: at most two music banks`);
  if ('nativeVoices' in value) assert(value.nativeVoices <= 32, `${label}: native start/stop observation agrees with the 32-source budget`);
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const report = { ok: false, browser: 'native Chromium', sampleRate, sourceFixture: true, scoreMixGain: .16, scores: [], instruments: [], scoreComparisons: [], instrumentComparisons: [], lifecycle: [], errors: [], blockedRequests: [] };
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  let browser;
  try {
    browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--autoplay-policy=user-gesture-required'] });
    report.browserVersion = browser.version();
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.route('**/*', route => { if (new URL(route.request().url()).origin === origin) return route.continue(); report.blockedRequests.push(route.request().url()); return route.abort(); });
    const page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    await page.goto(`${origin}/fixture`);
    await page.waitForFunction(() => window.ready, null, { timeout: 10000 }).catch(error => { throw new Error(`${error.message}; modules: ${report.errors.join('; ')}`); });
    const api = await page.evaluate(() => ({ styles: Object.keys(window.modules.score.DOJO_SCORE_STYLES), instruments: window.modules.instruments.DOJO_INSTRUMENT_IDS, identity: window.modules.score.DOJO_SCORE_IDENTITY }));
    report.identity = api.identity;
    assert.deepEqual(api.styles.sort(), ['boss', 'gaming', 'master', 'menu', 'sleep', 'study']);
    assert.equal(api.identity.phraseSteps, 128);
    for (const id of ['menu', 'study', 'gaming', 'sleep', 'master', 'boss']) {
      const rendered = await page.evaluate(id => window.renderDojo('score', id), id), samples = pcmFrom(rendered);
      const signal = stats(samples), tail = stats(samples, Math.ceil((rendered.end + .1) * sampleRate));
      verifySignal(signal, id); assert(tail.peak < 1e-7, `${id}: silence after natural tails`);
      assert(rendered.events.length >= 25, `${id}: a complete phrase emits real notes, including the sparse sleep arrangement`);
      assert(rendered.events.some(event => event.step >= 120), `${id}: final phrase bar rendered`);
      for (const event of rendered.events) {
        assert(Number.isFinite(event.midi) && Number.isFinite(event.duration) && Number.isFinite(event.velocity));
        assert(event.velocity > 0 && event.velocity <= 1);
        if (!['wood', 'taiko', 'wind'].includes(event.instrument))
          assert([2, 4, 5, 9, 11].includes(((Math.round(event.midi) % 12) + 12) % 12), `${id}: original D/E/F/A/B pentatonic score`);
      }
      assert(rendered.before.entries <= 48, `${id}: bounded sample cache`); assert.equal(rendered.after.entries, 0, `${id}: released cache`);
      const signature = acousticSignature(samples, sampleRate), excerptPath = path.join(output, `score-${id}-opening.wav`), cadencePath = path.join(output, `score-${id}-cadence.wav`);
      fs.writeFileSync(excerptPath, wav(samples.slice(0, 10 * sampleRate), sampleRate));
      fs.writeFileSync(cadencePath, wav(samples.slice(Math.max(0, Math.floor((rendered.end - 8) * sampleRate))), sampleRate));
      assert(rendered.before.reused > 0, `${id}: complete score reuses native PCM buffers`);
      report.scores.push({ id, duration: samples.length / sampleRate, eventCount: rendered.events.length, signal, tail, signature, cache: rendered.before, sourceCreation: timings(rendered.creationTimes), cacheAfterRelease: rendered.after, excerpts: [excerptPath, cadencePath] });
    }
    for (let i = 0; i < report.scores.length; i++) for (let j = i + 1; j < report.scores.length; j++) {
      const a = report.scores[i], b = report.scores[j], spectralDistance = distance(a.signature.spectrum, b.signature.spectrum);
      if ([a.id, b.id].every(id => ['master', 'study'].includes(id))) {
        assert(spectralDistance < 1e-8, 'Master preserves the actual selected study context');
      } else assert(spectralDistance > .025, `${a.id}/${b.id}: distinct rendered musical timbres ${spectralDistance}`);
      report.scoreComparisons.push({ a: a.id, b: b.id, spectralDistance, eventCountDifference: Math.abs(a.eventCount - b.eventCount) });
    }
    for (const id of api.instruments) {
      const rendered = await page.evaluate(id => window.renderDojo('instrument', id), id), samples = pcmFrom(rendered), signal = stats(samples), tail = stats(samples, Math.ceil((rendered.end + .1) * sampleRate));
      verifySignal(signal, id); assert(tail.peak < 1e-7, `${id}: complete natural release`); assert(rendered.repeatedBuffer, `${id}: reuses a native AudioBuffer`); assert(rendered.deterministic, `${id}: identical seeded synthesis`);
      assert.deepEqual(rendered.terminalZeroSamples, new Array(32).fill(0), `${id}: all final 32 native PCM samples are zero`);
      const signature = acousticSignature(samples, sampleRate, true), tuning = ['koto', 'shamisen', 'shakuhachi', 'rin', 'pulse'].includes(id) ? pitch(samples, sampleRate, 440 * 2 ** ((62 - 69) / 12)) : null;
      if (tuning) { assert(Math.abs(tuning.cents) < 70, `${id}: measured fundamental ${JSON.stringify(tuning)}`); assert(tuning.correlation > .25, `${id}: periodic note waveform`); }
      const artifact = path.join(output, `instrument-${id}-D4.wav`); fs.writeFileSync(artifact, wav(samples, sampleRate));
      report.instruments.push({ id, signal, tail, signature, tuning, deterministic: rendered.deterministic, repeatedBuffer: rendered.repeatedBuffer, sourceCreation: timings(rendered.creationTimes), terminalZeroSamples: 32, cache: rendered.before, cacheAfterRelease: rendered.after, artifact });
    }
    for (let i = 0; i < report.instruments.length; i++) for (let j = i + 1; j < report.instruments.length; j++) {
      const a = report.instruments[i], b = report.instruments[j], spectralDistance = distance(a.signature.spectrum, b.signature.spectrum);
      assert(spectralDistance > .015, `${a.id}/${b.id}: different actual timbre ${spectralDistance}`);
      report.instrumentComparisons.push({ a: a.id, b: b.id, spectralDistance });
    }
    await page.evaluate(() => { window.audio.setEnabled(true); window.audio.setMix({ musicVolume: .6, effectsVolume: .5 }); window.audio.update(window.engineState); });
    assert.equal(await page.evaluate(() => window.contexts.length), 0, 'construction, mix, enabled, and update do not construct AudioContext');
    report.lifecycle.push({ check: 'lazy-before-native-click', contexts: 0 });
    await page.evaluate(() => window.audio.setMix({ muted: true }));
    await page.locator('#unlock').click();
    await page.waitForFunction(() => window.unlockResult !== undefined);
    assert.equal(await page.evaluate(() => window.contexts.length), 0, 'a muted real gesture does not allocate an audio device');
    report.lifecycle.push({ check: 'muted-native-click-stays-lazy', contexts: 0 });
    await page.evaluate(() => { delete window.unlockResult; window.audio.setMix({ muted: false }); });
    await page.locator('#unlock').click();
    await page.waitForFunction(() => window.unlockResult !== undefined);
    assert.equal(await page.evaluate(() => window.unlockResult), true, 'native click unlocks');
    assert.equal(await page.evaluate(() => window.contexts.length), 1);
    await page.evaluate(() => { window.tick = true; window.audio.update(window.engineState); });
    await page.waitForTimeout(300);
    const live = await page.evaluate(() => window.measureLive(350));
    assert(live.rms > 1e-5 && live.peak > 1e-4 && live.nonfinite === 0, `native engine produces PCM ${JSON.stringify(live)}`);
    assert(live.peak < .95); verifyVoices(live, 'live output'); report.lifecycle.push({ check: 'live-native-output', ...live });
    await page.evaluate(() => { window.engineState.musicPaused = true; window.audio.update(window.engineState); window.audio.play('useful-passed'); });
    const lessonCue = await page.evaluate(() => window.measureLive(300));
    assert(lessonCue.rms > 1e-5 && lessonCue.peak > 1e-4, 'a paused score still permits genuine lesson feedback');
    assert.equal(lessonCue.stats.musicVoices, 0); assert.equal(lessonCue.stats.musicGain, 0); assert.equal(lessonCue.stats.playing, false); verifyVoices(lessonCue, 'lesson cues');
    report.lifecycle.push({ check: 'music-paused-native-effects-continue', ...lessonCue });
    await page.evaluate(() => { window.engineState.musicPaused = false; window.audio.update(window.engineState); });
    await page.evaluate(() => { window.audio.setMix({ musicVolume: 0, effectsVolume: .7 }); window.audio.play('achievement-unlocked'); });
    const effectsOnly = await page.evaluate(() => window.measureLive(300));
    assert(effectsOnly.rms > 1e-5 && effectsOnly.peak > 1e-4, 'effects still reach their independent bus when music is zero');
    assert.equal(effectsOnly.stats.musicVoices, 0); assert.equal(effectsOnly.stats.musicGain, 0); assert.equal(effectsOnly.stats.effectsVolume, .7); verifyVoices(effectsOnly, 'effects only');
    report.lifecycle.push({ check: 'independent-effects-bus-with-music-zero', ...effectsOnly });
    await page.evaluate(() => { window.audio.setMix({ musicVolume: .6, effectsVolume: 0 }); window.audio.update(window.engineState); });
    const musicOnly = await page.evaluate(() => window.measureLive(400));
    assert(musicOnly.rms > 1e-5 && musicOnly.peak > 1e-4, 'music still reaches its independent bus when effects are zero');
    assert.equal(musicOnly.stats.effectVoices, 0); assert.equal(musicOnly.stats.effectsVolume, 0); verifyVoices(musicOnly, 'music only');
    report.lifecycle.push({ check: 'independent-music-bus-with-effects-zero', ...musicOnly });
    await page.evaluate(() => window.audio.setMix({ effectsVolume: .5 }));
    for (const control of ['paused', 'muted', 'controlled-hidden', 'inactive-scene', 'disabled']) {
      await page.evaluate(control => {
        window.audio.play('achievement-unlocked');
        window.gateStartedAt = window.contexts[0].currentTime;
        if (control === 'paused') window.engineState.paused = true;
        if (control === 'muted') window.audio.setMix({ muted: true });
        if (control === 'controlled-hidden') window.fixtureHidden = true;
        if (control === 'inactive-scene') window.engineState.scene = 'intro';
        if (control === 'disabled') window.audio.setEnabled(false);
        window.audio.update(window.engineState);
        window.gateStopDeadlines = [...window.nativeSources].map(source => source.stopAt - window.gateStartedAt).filter(seconds => seconds > 0);
      }, control);
      const quiet = await page.evaluate(() => window.measureGate());
      assert(quiet.peak < 1e-6, `${control}: silent native output ${JSON.stringify(quiet)}`); assert.equal(quiet.stats.musicVoices, 0);
      assert(quiet.sourceStopDeadlinesSeconds.every(seconds => seconds <= .02), `${control}: every native source stop is scheduled within 20 ms`);
      assert.equal(quiet.stats.activeVoices, 0); assert.equal(quiet.nativeVoices, 0); verifyVoices(quiet, control);
      report.lifecycle.push({ check: control, ...quiet });
      await page.evaluate(() => { window.engineState.paused = false; window.engineState.scene = 'playing'; window.fixtureHidden = false; window.audio.setEnabled(true); window.audio.setMix({ muted: false }); window.audio.update(window.engineState); });
      await page.waitForTimeout(150);
    }
    await page.evaluate(() => { window.tick = false; window.audio.update({ scene: 'playing', paused: true }); window.audio.play('achievement-unlocked'); window.audio.setMix({ muted: true }); window.audio.setMix({ muted: false }); });
    await page.waitForTimeout(250);
    const canceled = await page.evaluate(() => window.measureLive(450));
    assert(canceled.peak < 1e-6, `canceled future effects do not return after unmute ${JSON.stringify(canceled)}`); assert.equal(canceled.stats.activeVoices, 0);
    report.lifecycle.push({ check: 'pending-sources-canceled-no-ghost-output', ...canceled });
    const stress = await page.evaluate(async () => {
      let maxVoices = 0, maxAllocated = 0, maxNative = 0, maxMusic = 0, maxEffects = 0, maxBanks = 0, peak = 0, energy = 0, count = 0, nonfinite = 0, latest;
      window.tick = false;
      window.audio.setMix({ musicVolume: 1, effectsVolume: 1 });
      const context = window.contexts[0], data = new Float32Array(context.probe.fftSize);
      for (let i = 0; i < 80; i++) {
        const mode = ['study', 'gaming', 'sleep', 'master'][i % 4];
        window.engineState = { scene: 'playing', levelId: mode, levelIndex: i % 4, context: mode === 'master' ? ['study', 'gaming', 'sleep'][i % 3] : mode, mode: i % 5 === 0 ? 'boss' : 'open', flow: i % 2, speedFactor: 1.5 };
        window.audio.update(window.engineState);
        window.audio.play(i % 2 ? 'boss-phase' : 'achievement-unlocked');
        latest = window.audio.getStats(); maxVoices = Math.max(maxVoices, latest.activeVoices);
        maxAllocated = Math.max(maxAllocated, latest.allocatedVoices); maxNative = Math.max(maxNative, window.nativeVoiceCount());
        maxMusic = Math.max(maxMusic, latest.musicVoices); maxEffects = Math.max(maxEffects, latest.effectVoices); maxBanks = Math.max(maxBanks, latest.musicBanks);
        context.probe.getFloatTimeDomainData(data);
        for (const sample of data) { peak = Math.max(peak, Math.abs(sample)); energy += sample * sample; count++; if (!Number.isFinite(sample)) nonfinite++; }
        await new Promise(resolve => setTimeout(resolve, 8));
      }
      const tail = await window.measureLive(180); peak = Math.max(peak, tail.peak);
      window.audio.setMix({ muted: true });
      return { maxVoices, maxAllocated, maxNative, maxMusic, maxEffects, maxBanks, peak, rms: Math.sqrt(energy / count), nonfinite, latest, final: window.audio.getStats() };
    });
    assert(stress.rms > 1e-5 && stress.peak > 1e-4, 'stress test must render audible PCM'); assert.equal(stress.nonfinite, 0); assert(stress.peak < .95, `actual stress output is bounded ${stress.peak}`);
    assert(stress.maxVoices <= 32 && stress.maxAllocated <= 32 && stress.maxNative <= 32, 'native transitions have at most 32 allocated sources'); assert(stress.maxMusic <= 20 && stress.maxEffects <= 12); assert(stress.maxBanks <= 2, 'native transitions have at most two music banks'); assert.equal(stress.final.activeVoices, 0); verifyVoices(stress.final, 'stress final'); report.lifecycle.push({ check: '80-native-transitions', ...stress });
    await page.evaluate(() => window.audio.dispose());
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => window.contexts[0].state), 'closed');
    report.lifecycle.push({ check: 'dispose-closes-native-context', state: 'closed' });
    assert.deepEqual(report.errors, []); assert.deepEqual(report.blockedRequests, []);
    report.ok = true;
  } catch (error) {
    report.failure = error.stack || String(error);
    annotateFailure('Native dojo acoustics failed', error, {
      browserVersion: report.browserVersion, pageErrors: report.errors,
      completedScores: report.scores.map(value => value.id),
      completedInstruments: report.instruments.map(value => value.id),
      completedLifecycleChecks: report.lifecycle.map(value => value.check)
    });
    throw error;
  }
  finally {
    fs.writeFileSync(path.join(output, 'results.json'), JSON.stringify(report, null, 2));
    await browser?.close(); await new Promise(resolve => server.close(resolve));
    console.log(JSON.stringify({ ok: report.ok, scores: report.scores.length, instruments: report.instruments.length, scoreComparisons: report.scoreComparisons.length, instrumentComparisons: report.instrumentComparisons.length, lifecycleChecks: report.lifecycle.length, output }));
  }
})().catch(error => { annotateFailure('Native dojo acoustics exited', error); console.error(error); process.exitCode = 1; });
