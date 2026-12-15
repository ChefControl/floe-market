// The casino yacht's room tone: three real recordings under the lounge band. Everything else the game plays is
// synthesised, but a room full of people is the one thing synthesis never makes convincing, so these are real:
//
// - the dining room below: a restaurant's murmur, looped, very faint and muffled, as if through the deck, anywhere aboard;
// - the bar: chatter and laughter, looped, coming up as you walk over to the bar across the stern;
// - the slot machines: a real machine's spins, one each time a guest by the door pulls a lever (casinoSalon.ts), from
//   that machine, while its reels go round.
//
// They're fetched the first time the player walks out towards the yacht, and play on the ambience bus (the loops built
// again if its guard finds something gone wrong there, as the beds are). Credits (the slot machines' recording asks for
// one) are under Credits & Copyrights in the settings, and in docs/game.md.
import { audioContext, buses, onBroken, panOf, prefs, rnd } from './audio';
import { BAR, onGuestPull, ROW, SPINS } from './casinoSalon';
import { harborK } from './music';
import { player } from './player';
import { aboard, casinoBoat, SHIP } from './layout';
import { FY, type XZ } from './util';
import diningUrl from './sounds/dining.mp3';
import barUrl from './sounds/bar.mp3';
import slotsUrl from './sounds/slots.mp3';

type Room = 'dining' | 'bar';
/** Each looped recording, and how loud it is at its loudest: next to the bar about as loud as the restaurant's diners,
 *  and the dining room below well under that. */
const ROOMS: Record<Room, { url: string; v: number; lp: number }> = {
  dining: { url: diningUrl, v: 0.08, lp: 420 },
  bar: { url: barUrl, v: 0.25, lp: 6000 },
};
/** Each loop's level and pan, once it's loaded (and for the tests). */
export const roomTones: Partial<Record<Room, { g: GainNode; pan: StereoPannerNode; src: AudioBufferSourceNode }>> = {};
/** The slot machines' recording, once it's loaded: its spins are louder than the old loop was, so they play at this,
 *  next to the machine a little over where the loop sat; and a spin's fade, after its sound ends. */
let slots: AudioBuffer | null = null;
const SLOTS_V = 0.15, FADE = 0.15;
let loading = false;

/**
 * `buf`, cut to a length Chrome can loop. Chrome 152 works out where a loop ends as its length ÷ the sample rate × the
 * sample rate, and for some lengths that comes out a hair past the end: the dining room's 4,111,488 frames at 48 kHz
 * give 4,111,488.0000000005. Then the recording sticks at the end of its first time round and writes nothing more, and
 * the low-pass after it is handed its own last output to filter again, every 128 frames: it rings louder and louder at
 * about 316 Hz (a horn) till its numbers run out, a second later, and it's NaN for good. Later Chromes don't stick there
 * (crbug.com/553218226); here the recording loses the frame or two it takes, and loops exactly in any of them.
 */
export function loopable(buf: AudioBuffer) {
  const { length, sampleRate: rate, numberOfChannels: channels } = buf;
  let n = length;
  while (n > 1 && (n / rate) * rate !== n) n--;
  if (n === length) return buf;
  const cut = audioContext()!.createBuffer(channels, n, rate);
  for (let c = 0; c < channels; c++) cut.getChannelData(c).set(buf.getChannelData(c).subarray(0, n));
  return cut;
}

/** Plays `name`'s recording, `buf`, on a loop into the ambience, silent till set() turns it up. */
function play(name: Room, buf: AudioBuffer) {
  const c = audioContext()!, src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner();
  src.buffer = buf; src.loop = true;
  lp.type = 'lowpass'; lp.frequency.value = ROOMS[name].lp;
  g.gain.value = 0;
  src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(buses.amb);
  // each starts somewhere in its loop, so a visit doesn't always open on the same laugh
  src.start(0, rnd() * buf.duration);
  roomTones[name] = { g, pan, src };
}

function load() {
  loading = true;
  for (const [name, r] of Object.entries(ROOMS) as [Room, typeof ROOMS[Room]][]) {
    fetch(r.url).then(res => res.arrayBuffer()).then(b => audioContext()!.decodeAudioData(b)).then(buf => play(name, loopable(buf)))
      .catch(() => { /* offline, or no such file: the yacht without its room tone */ });
  }
  fetch(slotsUrl).then(res => res.arrayBuffer()).then(b => audioContext()!.decodeAudioData(b)).then(buf => { slots = buf; })
    .catch(() => { /* the guests' machines spin without it */ });
}
onBroken(bus => {
  if (bus !== 'amb') return;
  for (const [name, r] of Object.entries(roomTones) as [Room, NonNullable<typeof roomTones[Room]>][]) {
    r.src.stop(); r.pan.disconnect();
    play(name, r.src.buffer!);
  }
});

/** 1 within a metre of `d` metres away, fading to nothing 5 metres off. */
const closeness = (d: number) => {
  const k = Math.max(0, Math.min(1, (5 - d) / 4));
  return k * k * (3 - 2 * k);
};
/** The nearest point to `p` on the line from `a` to `b`. */
function nearest(p: XZ, a: XZ, b: XZ): XZ {
  const dx = b.x - a.x, dz = b.z - a.z, len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2)) : 0;
  return { x: a.x + t * dx, z: a.z + t * dz };
}
const dist = (a: XZ, b: XZ) => Math.hypot(a.x - b.x, a.z - b.z);
/** The bar's counter along the floor. */
const COUNTER = [{ x: SHIP.x + BAR.x, z: SHIP.z + BAR.z0 }, { x: SHIP.x + BAR.x, z: SHIP.z + BAR.z1 }] as const;
/** Whether the player's up in the salon. */
const upstairs = (p: { x: number; y: number; z: number }) => aboard(p) && p.y > FY + 1.0;

function set(name: Room, k: number, from?: XZ) {
  const r = roomTones[name];
  if (!r) return;
  const context = audioContext();
r.g.gain.setTargetAtTime(ROOMS[name].v * k, context!.currentTime, 0.4);
  if (from) r.pan.pan.setTargetAtTime(panOf(from), context!.currentTime, 0.2);
}

/** Follows the player round the yacht: call every frame. */
export function updRoomTone() {
  if (!audioContext() || !casinoBoat.open || prefs.mute.amb) return;
  if (!loading && harborK() > 0) load();
  const p = player.g.position;
  set('dining', aboard(p) ? 1 : 0);
  const bar = nearest(p, ...COUNTER);
  set('bar', upstairs(p) ? closeness(dist(p, bar)) : 0, bar);
}

/** A guest pulls the lever of `machine` along the row: its spin `k` from the recording, from that machine, as loud as
 *  the player's close to it, for as long as its reels go round. */
function spin(machine: number, k: number) {
  const context = audioContext();
if (!context || !slots || prefs.mute.amb) return;
  const p = player.g.position, at = { x: SHIP.x + ROW.x, z: SHIP.z + ROW.zs[machine] };
  const v = upstairs(p) ? SLOTS_V * closeness(dist(p, at)) : 0;
  if (v <= 0) return;
  const c = context, { at: from, len } = SPINS[k], t = c.currentTime;
  const src = c.createBufferSource(), lp = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner();
  src.buffer = slots;
  lp.type = 'lowpass'; lp.frequency.value = 6000;
  g.gain.setValueAtTime(v, t); g.gain.setTargetAtTime(0, t + len, FADE / 3);
  pan.pan.value = panOf(at);
  src.connect(lp); lp.connect(g); g.connect(pan); pan.connect(buses.amb);
  src.start(t, from, len + FADE);
  src.onended = () => pan.disconnect();
}
onGuestPull.push(spin);
