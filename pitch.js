// Pitch detection: McLeod "normalized square difference" + parabolic interpolation.
// Tuning knobs for real mics/rooms:
const SILENCE_RMS = 0.008; // raise if room noise draws a line, lower for quiet singers
const CLARITY_MIN = 0.7;   // raise if breathy/noisy sounds show up as notes
const MIN_HZ = 60, MAX_HZ = 1500;
const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];

function detectPitch(buf, sampleRate) {
  const n = buf.length;
  let rms = 0;
  for (let i = 0; i < n; i++) rms += buf[i] * buf[i];
  if (Math.sqrt(rms / n) < SILENCE_RMS) return null;

  const maxLag = Math.min(Math.floor(sampleRate / MIN_HZ), n >> 1);
  const nsdf = new Float32Array(maxLag + 1);
  for (let tau = 0; tau <= maxLag; tau++) {
    let acf = 0, m = 0;
    for (let i = 0; i < n - tau; i++) {
      acf += buf[i] * buf[i + tau];
      m += buf[i] * buf[i] + buf[i + tau] * buf[i + tau];
    }
    nsdf[tau] = m ? (2 * acf) / m : 0;
  }

  // Highest point of each positive lobe, skipping the lobe at lag 0.
  const peaks = [];
  let tau = 0;
  while (tau < maxLag && nsdf[tau] > 0) tau++;
  while (tau < maxLag) {
    while (tau < maxLag && nsdf[tau] <= 0) tau++;
    let best = tau;
    while (tau < maxLag && nsdf[tau] > 0) { if (nsdf[tau] > nsdf[best]) best = tau; tau++; }
    if (tau < maxLag) peaks.push(best); // lobe closed inside the window
  }
  if (!peaks.length) return null;

  let top = 0;
  for (const p of peaks) top = Math.max(top, nsdf[p]);
  if (top < CLARITY_MIN) return null;
  const p = peaks.find(p => nsdf[p] >= 0.9 * top); // first strong peak = fundamental, avoids octave errors

  const a = nsdf[p - 1], b = nsdf[p], c = nsdf[p + 1];
  const shift = (a - c) / (2 * (a - 2 * b + c)) || 0;
  const freq = sampleRate / (p + shift);
  return freq >= MIN_HZ && freq <= MAX_HZ ? { freq, clarity: b } : null;
}

function describeNote(freq) {
  const midi = 69 + 12 * Math.log2(freq / 440);
  const nearest = Math.round(midi);
  return {
    midi,
    freq,
    name: NOTE_NAMES[((nearest % 12) + 12) % 12],
    octave: Math.floor(nearest / 12) - 1,
    cents: Math.round((midi - nearest) * 100),
  };
}

if (typeof module !== 'undefined') module.exports = { detectPitch, describeNote };
