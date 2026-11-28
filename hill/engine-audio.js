'use strict';

// Each recording-speed band has its own exhaust pulses. Overlapping bands keep
// the pipe resonance and combustion noise in roughly the same register at speed.
const engineBands = [740, 1450, 2450];
function engineLoop(context, rpm) {
 const rate = 24000, beats = 96, interval = 30 / rpm;
 const buffer = context.createBuffer(1, Math.round(rate * beats * interval), rate);
 const samples = buffer.getChannelData(0);
 const strengths = [1, .82, .94, .88];
 let seed = rpm;
 function noise() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
 }
 for (let beat = 0; beat < beats; beat++) {
  const start = Math.round(rate * interval * (beat + .028 * noise()));
  const power = strengths[beat % 4] * (1 + .12 * noise());
  const width = (.0047 + .0007 * noise()) * (1 - .12 * (rpm / 2450));
  let flow = 0, clatter = 0;
  for (let i = 0; i < rate * .085; i++) {
   const t = i / rate, phase = t / width, air = noise();
   // Initial pressure front and negative tail, plus the short reflection in the pipe.
   const puff = (1 - phase) * Math.exp(-phase) * (1 - Math.exp(-t * 2200));
   const pipe = Math.sin(2 * Math.PI * 81 * t) * Math.exp(-92 * t);
   flow += .13 * (air - flow);
   clatter += .34 * (air - clatter);
   const breath = flow * Math.exp(-t * 66);
   const tick = (clatter - flow) * Math.exp(-Math.abs(t - .004) * 310);
   const index = (start + i + samples.length) % samples.length;
   samples[index] += power * (.9 * puff + .19 * pipe + .86 * breath + .29 * tick);
  }
 }
 let bias = 0, energy = 0, peak = 0;
 for (const v of samples) bias += v / samples.length;
 for (let i = 0; i < samples.length; i++) {
  const v = samples[i] -= bias;
  energy += v*v;
  peak = Math.max(peak, Math.abs(v));
 }
 const gain = Math.min(.23 / Math.sqrt(energy/samples.length), .9 / peak);
 for (let i = 0; i < samples.length; i++) samples[i] *= gain;
 return buffer;
}

function engineSettings(speed, low, throttle, slip) {
 const travel = Math.abs(speed), load = Number(Boolean(throttle));
 const spin = Math.max(0, Math.min(slip, 1)) * load;
 const rpm = Math.min(2850, 740 + Math.min(1740, travel * (low ? 192 : 113)) + 155*load + 690*spin);
 return {rpm, volume:.32 + .18*load + .035*spin, cutoff:760 + 480*load + .13*rpm, scrub:spin*.08};
}

function engineAudio(button) {
 const Audio = window.AudioContext || window.webkitAudioContext;
 const key = 'chaik-driver.hill.engine-muted';
 let muted = false, awake = false, context, motors, tone, level, tyre, output;
 try { muted = localStorage.getItem(key) === '1'; } catch {}
 function label() {
  const playing = Boolean(awake && !muted && context && context.state === 'running');
  button.textContent = playing ? 'Звук · вкл' : 'Звук · выкл';
  button.setAttribute('aria-pressed', String(playing));
 }
 let rpm = engineBands[0], lastUpdate = 0;
 function build() {
  context = new Audio();
  output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  tone = context.createBiquadFilter();
  tone.type = 'lowpass'; tone.frequency.value = 760; tone.Q.value = .65;
  level = context.createGain(); level.gain.value = .21;
  motors = engineBands.map((base, i) => {
   const source = context.createBufferSource(), mix = context.createGain();
   source.buffer = engineLoop(context, base);
   source.loop = true; source.playbackRate.value = rpm/base;
   mix.gain.value = i === 0 ? 1 : 0;
   source.connect(mix); mix.connect(tone);
   return {source, mix, base};
  });
  tone.connect(level); level.connect(output);
  // A separate band of rough noise makes tyre scrub audible under the engine.
  const noiseBuffer = context.createBuffer(1, 32768, 24000);
  const data = noiseBuffer.getChannelData(0);
  for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
  const noise = context.createBufferSource();
  noise.buffer = noiseBuffer; noise.loop = true;
  const grit = context.createBiquadFilter();
  grit.type = 'bandpass'; grit.frequency.value = 980; grit.Q.value = .73;
  tyre = context.createGain(); tyre.gain.value = 0;
  noise.connect(grit); grit.connect(tyre); tyre.connect(output);
  context.onstatechange = label;
  const start = context.currentTime;
  for (const band of motors) band.source.start(start);
  noise.start(start);
 }
 function wake() {
  if (!Audio || muted || document.hidden) return;
  try {
   if (!context) build();
   if (!awake) {
    awake = true;
    output.gain.cancelScheduledValues(context.currentTime);
    output.gain.setTargetAtTime(.84, context.currentTime, .035);
   }
   if (context.state !== 'running') {
    context.resume().then(label, label);
   }
   label();
  } catch { button.disabled = true; button.textContent = 'Звук недоступен'; }
 }
 function quiet() {
  awake = false;
  if (context) {
   output.gain.cancelScheduledValues(context.currentTime);
   output.gain.setTargetAtTime(0, context.currentTime, .012);
   // Fade before suspending. Recheck in case the player has already returned.
   setTimeout(()=>{if (!awake && context.state === 'running') context.suspend().catch(()=>{});}, 80);
  }
  label();
 }
 function update(speed, low, throttle, slip) {
  if (!awake || !context || context.state !== 'running') return;
  const s = engineSettings(speed,low,throttle,slip), now = context.currentTime;
  const dt = Math.min(.1, now-lastUpdate);
  lastUpdate = now;
  rpm += (s.rpm-rpm)*(1-Math.exp(-dt/(s.rpm>rpm ? .24 : .39)));
  const upper = rpm < engineBands[1] ? 1 : 2;
  const blend = Math.max(0, Math.min(1, Math.log(rpm/engineBands[upper-1]) /
                                           Math.log(engineBands[upper]/engineBands[upper-1])));
  for (const [i, band] of motors.entries()) {
   const weight = i===upper-1 ? Math.cos(blend*Math.PI/2) : i===upper ? Math.sin(blend*Math.PI/2) : 0;
   band.source.playbackRate.setTargetAtTime(rpm/band.base, now, .035);
   band.mix.gain.setTargetAtTime(weight, now, .035);
  }
  level.gain.setTargetAtTime(s.volume, now, .10);
  tone.frequency.setTargetAtTime(s.cutoff, now, .12);
  tyre.gain.setTargetAtTime(s.scrub, now, .085);
 }
 button.disabled = !Audio;
 if (!Audio) button.textContent = 'Звук недоступен';
 else {
  label();
  button.addEventListener('click',()=>{
   muted = Boolean(awake && !muted);
   try { localStorage.setItem(key, muted ? '1' : '0'); } catch {}
   if (muted) quiet(); else wake();
  });
 }
 return {wake,quiet,update};
}
