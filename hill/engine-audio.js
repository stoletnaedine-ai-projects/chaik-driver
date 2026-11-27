'use strict';

// A four-cylinder, four-stroke loop at 800 rpm. The sixteen complete cycles
// include small differences in firing time and strength between cylinders.
function engineLoop(context) {
 const rate = 24000, cycles = 16, firingHz = 800 / 30;
 const buffer = context.createBuffer(1, Math.round(rate * cycles * 4 / firingHz), rate);
 const samples = buffer.getChannelData(0);
 const strengths = [1, .81, .94, .87], offsets = [0, .0009, -.0004, .0006];
 let seed = 73;
 function noise() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
 }
 for (let firing = 0; firing < cycles * 4; firing++) {
  const cyl = firing % 4;
  const begin = Math.round(rate * (firing / firingHz + offsets[cyl] + .0008 * noise()));
  const strength = strengths[cyl] * (1 + .07 * noise());
  for (let i = 0; i < rate * .11; i++) {
   const t = i / rate, attack = 1 - Math.exp(-t * 1050);
   const exhaust = .57 * Math.exp(-48*t) * Math.sin(2*Math.PI*86*t)
                 + .24 * Math.exp(-75*t) * Math.sin(2*Math.PI*177*t);
   const knock = Math.exp(-150*t) * (.15 * Math.sin(2*Math.PI*710*t) + .13 * noise());
   samples[(begin+i+samples.length)%samples.length] += strength * attack * (exhaust + knock);
  }
 }
 return buffer;
}

function engineSettings(speed, low, throttle, slip) {
 const travel = Math.abs(speed);
 const load = throttle ? 1 : 0;
 const spin = Math.max(0, Math.min(slip, 1)) * load;
 const rpm = Math.min(4050, 800 + Math.min(2300, travel * (low ? 265 : 144))
                              + 270 * load + 1760 * spin);
 return { rpm, volume:.21 + .085*load + .048*spin + .045*Math.min(1,travel/12),
          cutoff:500 + rpm*.32 + 500*load, scrub:spin*.065 };
}

function engineAudio(button) {
 const Audio = window.AudioContext || window.webkitAudioContext;
 const key = 'chaik-driver.hill.engine-muted';
 let muted = false, awake = false, context, motor, tone, level, tyre, output;
 try { muted = localStorage.getItem(key) === '1'; } catch {}
 function label() {
  const playing = Boolean(awake && !muted && context && context.state === 'running');
  button.textContent = playing ? 'Звук · вкл' : 'Звук · выкл';
  button.setAttribute('aria-pressed', String(playing));
 }
 function build() {
  context = new Audio();
  output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  motor = context.createBufferSource();
  motor.buffer = engineLoop(context);
  motor.loop = true;
  tone = context.createBiquadFilter();
  tone.type = 'lowpass'; tone.frequency.value = 760; tone.Q.value = .65;
  level = context.createGain(); level.gain.value = .21;
  motor.connect(tone); tone.connect(level); level.connect(output);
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
  motor.start(); noise.start();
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
  motor.playbackRate.setTargetAtTime(s.rpm/800, now, throttle ? .105 : .22);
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
