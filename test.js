// Run: node test.js
const assert = require('assert');
const { detectPitch, describeNote } = require('./pitch.js');

const SR = 44100, N = 2048;
const wave = (f, fn) => Float32Array.from({ length: N }, (_, i) => fn((2 * Math.PI * f * i) / SR));
const centsOff = (got, want) => Math.abs(1200 * Math.log2(got / want));

for (const f of [82.4, 110, 220, 261.63, 440, 880, 1200]) {
  const r = detectPitch(wave(f, x => 0.5 * Math.sin(x)), SR);
  assert(r && centsOff(r.freq, f) < 5, `sine ${f} Hz -> ${r && r.freq}`);
}

// Voice-like tone with a weak fundamental and strong 2nd harmonic: must not jump an octave.
const voice = x => 0.3 * Math.sin(x) + 0.5 * Math.sin(2 * x) + 0.3 * Math.sin(3 * x) + 0.1 * Math.sin(4 * x);
for (const f of [130.81, 196, 329.63]) {
  const r = detectPitch(wave(f, voice), SR);
  assert(r && centsOff(r.freq, f) < 5, `voice ${f} Hz -> ${r && r.freq}`);
}

assert.strictEqual(detectPitch(new Float32Array(N), SR), null, 'silence');
let seed = 1;
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) - 0.5;
assert.strictEqual(detectPitch(Float32Array.from({ length: N }, () => 0.4 * rand()), SR), null, 'noise');

const a4 = describeNote(440);
assert.deepStrictEqual([a4.name, a4.octave, a4.cents], ['A', 4, 0]);
const c4 = describeNote(261.63);
assert.deepStrictEqual([c4.name, c4.octave, c4.cents], ['C', 4, 0]);
const sharp = describeNote(466.16 * 2 ** (20 / 1200));
assert.deepStrictEqual([sharp.name, sharp.octave, sharp.cents], ['A♯', 4, 20]);

console.log('ok');
