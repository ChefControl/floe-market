// The world's own sound, quietly under everything else: the sea, with gulls over it; the wind, strongest in winter;
// birdsong by day, cicadas in summer and crickets at stage 2's dusk; the rain at her house; and in the restaurant,
// the murmur of its diners; and (stage 3) the ring's crowd under the dock, roaring with each bout, and only that
// down in the cellar, where everything up in the world is shut out. The steady ones are loops of filtered noise whose levels follow the player and the season;
// the calls come now and then, from somewhere near.
//
// Sea, wind and diners are brown noise (the low rumble of the real thing, not white noise's hiss), and they move:
// the sea comes in as waves with calm between, the wind in gusts. Steady hiss, even quiet, wears on the ear. If the
// ambience's guard ever finds something gone wrong with them (audio.ts), they're built again.
import { bed, between, clipBed, audioTime, ear, glide, onAudio, onBroken, prefs, rnd, tone } from './audio';
import { level, stage } from './layout';
import { crowd as ring, ringHears } from './ringSound';
import { rainIntensity } from './rain';
import { sushi } from './restaurant';
import { current, type Season } from './season';
import type { XZ } from './util';

type Bed = ReturnType<typeof bed>;
let beds: Record<'sea' | 'wash' | 'wind' | 'gust' | 'rain' | 'crowd' | 'cicadas' | 'ring' | 'voices' | 'shouts', Bed> | null = null;
/**
 * The beds, starting silent: any already playing stop. The wind is two, a low one and a higher one for the gusts, and
 * so are the ring crowd's voices, a low hubbub and higher shouts: nothing moves a filter as it goes (audio.ts's bed).
 */
function lay() {
  if (beds) Object.values(beds).forEach(second => second.stop());
  beds = {
    sea: bed({ kind: 'lowpass', f: 420, q: 0.5, soft: true, smooth: 800 }),
    wash: bed({ kind: 'bandpass', f: 800, q: 0.5, soft: true, smooth: 1600 }),
    wind: bed({ kind: 'bandpass', f: 330, q: 0.8, soft: true, smooth: 1200 }),
    // (from a set place in the noise, so the game's random numbers run as they did with one wind)
    gust: bed({ kind: 'bandpass', f: 650, q: 0.8, soft: true, smooth: 1200, from: 1.5 }),
    rain: bed({ kind: 'bandpass', f: 2200, q: 0.4, smooth: 3500 }),
    crowd: bed({ kind: 'bandpass', f: 500, q: 1.2, soft: true, smooth: 1200, am: [3.3, 0.5] }),
    cicadas: bed({ kind: 'bandpass', f: 4200, q: 10, am: [15, 0.9] }),
    // the ring's room: a low rumble under the crowd (their voices are ringSound.ts's, people not noise)
    ring: bed({ kind: 'bandpass', f: 520, q: 0.7, soft: true, smooth: 1600 }),
    voices: bed({ kind: 'bandpass', f: 850, q: 1.6, smooth: 3000, am: [0.6, 0.5] }),
    // (from a set place in the noise, so sound's random numbers run as they did with one bed of voices)
    shouts: bed({ kind: 'bandpass', f: 1300, q: 1.6, smooth: 3000, am: [0.6, 0.5], from: 2.1 }),
  };
}
onAudio(lay);
onBroken(bus => { if (bus === 'amb') lay(); });

/** How hard the wind blows in each season. */
const WIND: Record<Season, number> = { winter: 0.27, spring: 0.1, summer: 0.04, fall: 0.19 };
const ease = (factor: number) => factor * factor * (3 - 2 * factor);
/** A wave, `p` (0 to 1) of the way through: it rises, breaks, and runs back out. */
const wave = (point: number) => (point < 0.3 ? ease(point / 0.3) : (1 - (point - 0.3) / 0.7) ** 2);
/** How big the sea is now: waves of two lengths, rolling in out of step, with calm between them. */
const swell = () => 0.2 + 0.8 * Math.max(wave((audioTime() / 7.3) % 1), 0.7 * wave((audioTime() / 11.1 + 0.4) % 1));
/** How hard the wind is gusting now, 0 to 1, rising and falling over a quarter of a minute or so. */
const gust = () => (0.5 + 0.5 * Math.sin(audioTime() * 0.21) * Math.sin(audioTime() * 0.083 + 2)) ** 2;
/** Where the restaurant's diners are heard from: the middle of the bar. */
const BAR = { x: 0, z: 10 };

/** How close the player is to the sea, 1 on the dock fading to 0 inland. The bay is north of z -6.6, west of x 7.5. */
function nearSea() {
  const off = Math.max(0, ear.z + 6.6) + Math.max(0, ear.x - 7.5);
  return Math.max(0, 1 - off / 26);
}

// ---------- calls ----------
/** A gull or two over the water, "kee-ow". */
function gulls() {
  const at = { x: ear.x + between(-10, 10), z: -14 };
  const count = 1 + Math.floor(rnd() * 3);
  for (let i = 0; i < count; i++) {
    tone({ at, bus: 'amb', t: i * 0.34, f: between(1500, 1800), f2: 1000, type: 'triangle', a: 0.04, d: 0.28, v: 0.08, vib: [11, 30] });
  }
}
/** A small bird in the trees: a few quick chirps. */
function chirps(at: XZ) {
  const count = 2 + Math.floor(rnd() * 3), item = between(2600, 3400);
  for (let i = 0; i < count; i++) tone({ at, bus: 'amb', t: i * 0.09, f: item, f2: item * 1.4, d: 0.05, v: 0.05 });
}
/** A cricket: a short trill. */
function cricket(at: XZ) {
  for (let i = 0; i < 3; i++) tone({ at, bus: 'amb', t: i * 0.05, f: 4400, a: 0.005, d: 0.025, v: 0.03 });
}
const nearby = () => ({ x: ear.x + between(-12, 12), z: ear.z + between(-9, 9) });

const next = { gull: 4, bird: 3, cricket: 2 };
/** The ring crowd's recorded murmur, looping (audio.ts's clipBed), once it's loaded. */
let murmur: { g: GainNode } | null = null;

export function updAmbience() {
  if (!beds || prefs.mute.amb) return;
  // down in the cellar, nothing from up in the world: not the sea, the sky or the restaurant's diners
  const season = current(), dusk = stage.n >= 2, out = level.down ? 0 : 1, dry = (1 - rainIntensity()) * out;
  // the sea, wave after wave, and a soft wash as each one breaks
  const sea = nearSea() * out, width = swell(), group = gust();
  glide(beds.sea.g.gain, 0.22 * sea * width, 0.25);
  glide(beds.wash.g.gain, 0.3 * sea * Math.max(0, width - 0.75), 0.2);
  // the wind, in gusts, a little higher as it blows harder: from the low wind over to the high one, as loud all along
  const wind = WIND[season] * dry * (0.3 + 0.7 * group);
  glide(beds.wind.g.gain, wind * Math.cos(group * Math.PI / 2), 0.8);
  glide(beds.gust.g.gain, wind * Math.sin(group * Math.PI / 2), 0.8);
  // (softer than it was, about 8 dB down, so the song at her house comes through it)
  glide(beds.rain.g.gain, 0.2 * rainIntensity() * out, 0.5);
  // the diners: louder with more of them, and closer
  const near = Math.max(0, 1 - Math.hypot(ear.x - BAR.x, ear.z - BAR.z) / 20);
  glide(beds.crowd.g.gain, dusk ? 0.19 * Math.min(1, sushi.diners.length / 14) * near * out : 0, 0.6);
  // the ring's crowd: as loud as they're worked up, and as much of it as carries to where the player is
  // (as much of it as reaches the player: ringSound.ts works that out, room by room)
  const entry = stage.n === 3 ? ring.excite : 0, factor = ringHears();
  // the recorded murmur of the crowd, once it's loaded, louder as they're worked up (and the rumble under it quieter)
  if (stage.n === 3) murmur ??= clipBed('murmur');
  if (murmur) glide(murmur.g.gain, stage.n === 3 ? (0.15 + 0.5 * entry) * factor : 0, 0.3);
  glide(beds.ring.g.gain, stage.n === 3 ? (murmur ? 0.08 + 0.1 * entry : 0.22 + 0.3 * entry) * factor : 0, 0.25);
  // (the synthesised voices, till it is: higher as they're worked up, from the hubbub over to the shouts)
  const voices = stage.n === 3 && !murmur ? 0.08 * entry * entry * factor : 0, up = Math.min(1, entry) * Math.PI / 2;
  glide(beds.voices.g.gain, voices * Math.cos(up), 0.2);
  glide(beds.shouts.g.gain, voices * Math.sin(up), 0.2);
  glide(beds.cicadas.g.gain, season === 'summer' ? 0.03 * dry : 0, 1.5);

  if (audioTime() > next.gull) {
    next.gull = audioTime() + between(7, 18);
    if (sea > 0.3 && dry > 0.5) gulls();
  }
  if (audioTime() > next.bird) {
    next.bird = audioTime() + between(2.5, 7);
    if (!dusk && (season === 'spring' || season === 'summer') && dry > 0.5) chirps(nearby());
  }
  if (audioTime() > next.cricket) {
    next.cricket = audioTime() + between(1.2, 3);
    if (dusk && (season === 'summer' || season === 'fall') && dry > 0.5) cricket(nearby());
  }
}
