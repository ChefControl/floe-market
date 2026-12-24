import { oldLook } from './oldLooks';
import { pitchScene } from './offerState';
import { between, noise, tone } from './audio';
import { Hatch } from './fugu';
import { HatchFx } from './hatchFx';
import { STAND as STANDS } from './ecs/offer';
import { HATCH_AT } from './layout';
import { scene } from './render';
import { FY, V, type XZ } from './util';
import type { Line } from './offerDialogue';

export const offerStageState = {
    get hatch()
    {
        return hatch;
    },
    get fx()
    {
        return fx;
    },
    get bass()
    {
        return bass;
    },
};
export { offer, offerPlaying } from './offerState';
export const GLOW_SECOND_THRESHOLD       = 0.25;
export const SHOVE_CURVE_FIRST_THRESHOLD = 0.07;
export const ENTRY_FACTOR_THRESHOLD      = 0.5;
export const HATCH                       = V(HATCH_AT.x, FY, HATCH_AT.z);
export const STAND                       = V(STANDS.x, FY, STANDS.z);
export const offerCam                    = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0), shake: 0, close: 0, near: 0, creep: 0 };
let hatch: Hatch | null                  = null;
let fx: HatchFx | null                   = null;
// ---------- the page ----------
export const elementById = (id: string) => document.getElementById(id)!;
export const root        = elementById('offer');
export const alertEl     = elementById('offerAlert');
const blinkEl            = elementById('offerBlink');
export const sayEl       = elementById('offerSay');
export const nameEl      = sayEl.querySelector('b')!;

export const named = (who: string) =>
{
    nameEl.textContent = who;
};

const lineEl        = elementById('offerLine');
export const pickEl = elementById('offerPick');
export const liveEl = elementById('offerLive');
const captionEl     = elementById('offerCaption');
const note          = ({ item, distance, vol, object = {} }: { item: number; distance: number; vol: number; object?: { t?: number; to?: number; type?: OscillatorType; at?: XZ } }) =>
    tone({ f: item, f2: object.to, d: distance, t: object.t, at: object.at, bus: object.at ? 'sfx' : 'cue', type: object.type ?? 'triangle', a: 0.008, v: Math.min(1, vol * 2) });
const hiss = ({ distance, vol, kind, item, time = 0 }: { distance: number; vol: number; kind: BiquadFilterType; item: number; time?: number }) =>
    noise({ f: item, kind, d: distance, t: time, a: 0.01, v: Math.min(1, vol * 2), bus: 'cue' });

export const sfx = {
    alert: () =>
    {
        note({ item: 880, distance: 0.08, vol: 0.08 });
        note({ item: 1175, distance: 0.16, vol: 0.08, object: { t: 0.08 } });
    },
    blink: () => note({ item: 660, distance: 0.06, vol: 0.05 }),
    bang:  () =>
    {
        note({ item: 140, distance: 0.3, vol: 0.45, object: { to: 50, type: 'sine' } });
        hiss({ distance: 0.25, vol: 0.25, kind: 'lowpass', item: 900 });
    },
    roar: () =>
    {
        hiss({ distance: 1.4, vol: 0.12, kind: 'bandpass', item: 500 });
        hiss({ distance: 1.1, vol: 0.06, kind: 'bandpass', item: 1200, time: 0.15 });
    },
    climb: () => [0, 0.12, 0.24, 0.36].forEach(time => note({ item: 220, distance: 0.05, vol: 0.08, object: { t: time } })),
    // a low mumble rather than a beep
    voice: () => note({ item: between(105, 140), distance: 0.08, vol: 0.17 }),

    stop: () => note({ item: between(88, 98), distance: 0.16, vol: 0.17 }),
    puff: () => note({ item: 180, distance: 0.28, vol: 0.1, object: { to: 760 } }),
    calm: () =>
    {
        note({ item: 620, distance: 0.35, vol: 0.06, object: { to: 140 } });
        hiss({ distance: 0.3, vol: 0.03, kind: 'bandpass', item: 900 });
    },
    pick: () =>
    {
        note({ item: 523, distance: 0.07, vol: 0.07 });
        note({ item: 784, distance: 0.12, vol: 0.07, object: { t: 0.06 } });
    },
    taiko: () =>
    {
        note({ item: 120, distance: 0.55, vol: 0.6, object: { to: 42, type: 'sine' } });
        hiss({ distance: 0.14, vol: 0.3, kind: 'lowpass', item: 420 });
    },

    creak: () =>
    {
        note({ item: 310, distance: 0.5, vol: 0.05, object: { to: 240, type: 'sawtooth' } });
        hiss({ distance: 0.45, vol: 0.03, kind: 'bandpass', item: 1400 });
    },

    thud: (value: number) =>
    {
        note({ item: 110, distance: 0.22, vol: 0.4 * value, object: { to: 48, type: 'sine' } });
        hiss({ distance: 0.16, vol: 0.18 * value, kind: 'lowpass', item: 700 });
    },

    knock: () =>
    {
        for (const time of [0, 0.16])
        {
            note({ item: 150, distance: 0.12, vol: 0.3, object: { t: time, to: 90, type: 'sine', at: HATCH } });
        }
    },
};
let bass: { next: number; i: number } | null = null;

export const startMusic = () =>
{
    bass = { next: -Infinity, i: 0 };
};

export const stopMusic = () =>
{
    bass = null;
};

export const pitch = (again: boolean): Line[] => again
    ? [
        { f: 'Back so soon? Honest money getting boring?', fx: ['glint'] },
        { f: "Offer stands. Ring's downstairs. You in?" },
    ]
    : [
        { f: 'Hello, Chef.' },
        { f: 'All this off raw fish and rice. Honest money. Slow money.' },
        { f: 'Downstairs, the big boys wrestle. Sumo. No refs, no rules, no refunds.', fx: ['glint'] },
        { f: 'Legal? Not even close.', fx: ['puff', 'shake'] },
        { f: "But the crowd's starving. Cook 'em chanko, take on my boys, I keep thirty percent. You in?", fx: ['calm'] },
    ];
export const PEEK   = V(HATCH_AT.x - 0.095, FY - 1.085, HATCH_AT.z + 0.12);
export const SHOVES = [0.6, 2.0];
export const BLAST  = 3.4;
export const RISE   = BLAST + 0.7;
export const TALK   = BLAST + 5.0;

export const at = (dt: number, run: () => void) =>
{
    pitchScene.show?.cues.push({ t: pitchScene.show.t + dt, run });
};

export function blink({ on, slow = false }: { on: boolean; slow?: boolean })
{
    blinkEl.classList.toggle('slow', slow);
    blinkEl.classList.toggle('on', on);

    if (on)
    {
        sfx.blink();
    }
}

export function flash()
{
    blinkEl.classList.remove('slow');
    blinkEl.classList.add('flash', 'on');
    at(0.05, () =>
    {
        blinkEl.classList.add('slow');
        blinkEl.classList.remove('on');
    });
    at(0.6, () => blinkEl.classList.remove('flash'));
}

export function caption(text: string | null)
{
    captionEl.classList.toggle('on', !!text);

    if (text)
    {
        captionEl.textContent = text;
        liveEl.textContent = text;
    }
}

export function placeHatch()
{
    if (hatch)
    {
        return hatch;
    }

    hatch = new Hatch();
    hatch.position.copy(HATCH);
    // turned round, so its lid swings up on the sea's side, away from the player
    hatch.rotation.y = Math.PI;
    scene.add(hatch);
    oldLook('fuguHatch', { parent: hatch, old: [] });
    fx = new HatchFx(HATCH);

    return hatch;
}

// The line so far, and the rest of it held in place unseen (so the centred line doesn't shift as it types).
export function shown(said: string, rest: string)
{
    lineEl.textContent = said;
    lineEl.dataset.rest = rest;
}
