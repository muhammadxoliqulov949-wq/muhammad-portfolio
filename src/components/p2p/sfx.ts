/**
 * sfx — saytning kichik ovozlari, fayllarsiz (Web Audio bilan sintez qilinadi).
 *
 * Standart holatda O'CHIQ. Faqat mehmon tugmani bosganda yoqiladi va tanlov
 * localStorage'da saqlanadi. Brauzer AudioContext'ni faqat foydalanuvchi
 * harakatidan keyin ishga tushirishga ruxsat beradi — shuning uchun kontekst
 * birinchi bosishda yaratiladi.
 */
const KEY = "p2p-sound";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let lastTick = 0;

export function soundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

function audio(): AudioContext | null {
  if (!soundOn()) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* private rejim */
  }
  window.dispatchEvent(new CustomEvent("p2p:sound", { detail: on }));
  if (on) chime();
}

function blip(freq: number, dur: number, type: OscillatorType, gain: number, at = 0, slideTo?: number) {
  const a = audio();
  if (!a || !master) return;
  const t = a.currentTime + at;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Klaviatura chiqillashi — juda qisqa shovqin portlashi. */
export function tick() {
  const a = audio();
  if (!a || !master) return;
  const now = performance.now();
  if (now - lastTick < 45) return;
  lastTick = now;
  const len = Math.floor(a.sampleRate * 0.018);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = 2400 + Math.random() * 1600;
  const g = a.createGain();
  g.gain.value = 0.5;
  src.connect(f).connect(g).connect(master);
  src.start();
}

/** Tugma ustiga kelish — yumshoq "tink". */
export function hover() {
  blip(1320, 0.08, "sine", 0.05);
}

/** Deploy / tasdiq — ikki notali yoqimli akkord. */
export function chime() {
  blip(784, 0.5, "sine", 0.12);
  blip(1175, 0.7, "sine", 0.08, 0.09);
}

/** Sahifa o'tishi — pastga sirpanuvchi "whoosh". */
export function whoosh() {
  blip(420, 0.35, "triangle", 0.06, 0, 140);
}

/** Bug ezildi — pastga tushuvchi qisqa "plop". */
export function splat() {
  blip(300, 0.12, "square", 0.05, 0, 70);
}

/** Stiker topildi — ko'tariluvchi uch nota. */
export function collectSound() {
  blip(880, 0.18, "sine", 0.1);
  blip(1109, 0.18, "sine", 0.09, 0.08);
  blip(1319, 0.4, "sine", 0.08, 0.16);
}
