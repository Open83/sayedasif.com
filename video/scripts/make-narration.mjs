// Text-to-speech for Version B, offline: Kokoro (82M, ONNX) through kokoro-js. The model (about 90 MB) is downloaded once from
// Hugging Face into the cache; after that no network is needed and no audio leaves this machine.
//
//   node scripts/make-narration.mjs                 voice af_heart
//   VOICE=bf_emma node scripts/make-narration.mjs   another voice
//
// Reads script.md (one "## N Title" block per scene, one sentence per line), writes public/audio/scene-N.wav and
// src/timings.generated.json (scene and sentence timings that Remotion uses to set scene lengths and sync captions).
import { KokoroTTS } from 'kokoro-js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VOICE = process.env.VOICE || 'af_heart';
const SPEED = Number(process.env.SPEED || 1.0);
const SR = 24000;
const GAP = 0.32;   // seconds of silence between sentences
const LEAD = 0.45;  // silence before the first sentence of a scene
const TAIL = 0.7;   // silence after the last one

// What is spoken differs from what is written on screen in a few places.
const CAPTION = [
  [/H-MAC/g, 'HMAC'],
  [/Thirty-four of the thirty-seven/g, '34 of the 37'],
  [/fifteen-minute/g, '15-minute'],
  [/sayedasif dot com/g, 'sayedasif.com'],
  [/APIs/g, 'APIs'],
];
const caption = (s) => CAPTION.reduce((t, [a, b]) => t.replace(a, b), s);

const md = fs.readFileSync(path.join(root, 'script.md'), 'utf8').replace(/\r\n/g, '\n'); // CRLF-safe
const scenes = [];
for (const block of md.split(/^## /m).slice(1)) {
  const [head, ...rest] = block.split('\n');
  const m = head.match(/^(\d+)\s+(.*)$/);
  if (!m) continue;
  const sentences = rest.map((l) => l.trim()).filter(Boolean);
  scenes.push({ id: Number(m[1]), title: m[2].trim(), sentences });
}

const tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' });

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) buf.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  return buf;
}

fs.mkdirSync(path.join(root, 'public', 'audio'), { recursive: true });
const out = { voice: VOICE, speed: SPEED, sampleRate: SR, scenes: [] };
let words = 0;

for (const sc of scenes) {
  const chunks = [new Float32Array(Math.round(LEAD * SR))];
  let t = LEAD;
  const timed = [];
  for (const [i, sentence] of sc.sentences.entries()) {
    const audio = await tts.generate(sentence, { voice: VOICE, speed: SPEED });
    const data = audio.audio;
    const dur = data.length / audio.sampling_rate;
    timed.push({ text: sentence, caption: caption(sentence), start: +t.toFixed(3), end: +(t + dur).toFixed(3) });
    chunks.push(data);
    t += dur;
    words += sentence.split(/\s+/).length;
    if (i < sc.sentences.length - 1) { chunks.push(new Float32Array(Math.round(GAP * SR))); t += GAP; }
  }
  chunks.push(new Float32Array(Math.round(TAIL * SR)));
  t += TAIL;
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const all = new Float32Array(total);
  let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  const file = `audio/scene-${sc.id}.wav`;
  fs.writeFileSync(path.join(root, 'public', file), wav(all));
  out.scenes.push({ id: sc.id, title: sc.title, file, duration: +(total / SR).toFixed(3), sentences: timed });
  console.log(`scene ${sc.id} ${sc.title}: ${(total / SR).toFixed(1)} s, ${sc.sentences.length} sentences`);
}

const total = out.scenes.reduce((n, s) => n + s.duration, 0);
out.totalSeconds = +total.toFixed(2);
out.words = words;
out.wordsPerMinute = Math.round((words / total) * 60);
fs.writeFileSync(path.join(root, 'src', 'timings.generated.json'), JSON.stringify(out, null, 2));
console.log(`total ${total.toFixed(1)} s, ${words} words, ${out.wordsPerMinute} wpm (including pauses)`);
