import { offer, pitchScene } from './offerState';

export { offer, offerPlaying } from './offerState';

import { Vector3 } from 'three';
import { audioContext, between, noise, onAudio, onTick, tone } from './audio';
import { stage3On } from './flags';
import { Fugu, Hatch } from './fugu';
import { HatchFx } from './hatchFx';
import { HATCH_AT, stage } from './layout';
import { player } from './player';
import { pointAt } from './pointers';
import { rainIntensity } from './rain';
import { camera, cameraScale, scene } from './render';
import { requestSave } from './deviceSave';
import { nightK, setNight, staging } from './stage';
import { toast } from './ui';
import { stageBuilt, tiles } from './upgradeTiles';
import { d2xz, FY, money, V, type XZ } from './util';
import { viewSize } from './viewSize';

const GLOW_SECOND_THRESHOLD       = 0.25;
const SHOVE_CURVE_FIRST_THRESHOLD = 0.07;
const UPD_OFFER_STAND_T_THRESHOLD = 0.8;
const ENTRY_FACTOR_THRESHOLD      = 0.5;

export const HATCH = V(HATCH_AT.x, FY, HATCH_AT.z);
const STAND        = V(HATCH_AT.x - 0.5, FY, HATCH_AT.z + 2.1);

export const offerCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0), shake: 0, close: 0, near: 0, creep: 0 };

let closeTo = 0;

let hatch: Hatch | null = null;
let fugu: Fugu | null   = null;
let fx: HatchFx | null  = null;

// ---------- the page ----------
const elementById = (id: string) => document.getElementById(id)!;
const root        = elementById('offer');
const  alertEl    = elementById('offerAlert');
const  blinkEl    = elementById('offerBlink');
const  sayEl      = elementById('offerSay');

const nameEl = sayEl.querySelector('b')!;

const named = (who: string) =>
{
    nameEl.textContent = who;
};

const lineEl     = elementById('offerLine');
const  pickEl    = elementById('offerPick');
const  liveEl    = elementById('offerLive');
const  captionEl = elementById('offerCaption');

const note = ({ item, distance, vol, object = {} }: { item: number; distance: number; vol: number; object?: { t?: number; to?: number; type?: OscillatorType; at?: XZ } }) =>
    tone({ f: item, f2: object.to, d: distance, t: object.t, at: object.at, bus: object.at ? 'sfx' : 'cue', type: object.type ?? 'triangle', a: 0.008, v: Math.min(1, vol * 2) });
const hiss = ({ distance, vol, kind, item, time = 0 }: { distance: number; vol: number; kind: BiquadFilterType; item: number; time?: number }) =>
    noise({ f: item, kind, d: distance, t: time, a: 0.01, v: Math.min(1, vol * 2), bus: 'cue' });
const sfx = {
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

// A sleazy little walking bass from under the dock while he talks, scheduled a moment ahead on the audio clock.
const BASS                                   = [55, 0, 55, 65.41, 0, 73.42, 77.78, 82.41, 98, 0, 82.41, 73.42, 0, 65.41, 55, 0];
const BASS_STEP                              = 60 / 92 / 2;
let bass: { next: number; i: number } | null = null;

const startMusic = () =>
{
    bass = { next: -Infinity, i: 0 };
};

const stopMusic = () =>
{
    bass = null;
};

function updBass()
{
    const context = audioContext();

    if (!bass || !context || context.state !== 'running')
    {
        return;
    }

    const now = context.currentTime;

    if (bass.next < now - 5)
    {
        bass.next = now + 0.05;
    }

    while (bass.next < now + 0.25)
    {
    // (a step whose time has gone by, while the page was held up, is let go: the bass keeps its beat)
        const item = bass.next >= now ? BASS[bass.i] : 0;

        if (item)
        {
            tone({ f: item * 2, t: bass.next - now, d: BASS_STEP * 0.95, type: 'triangle', a: 0.008, v: 0.33, bus: 'scene' });
        }

        bass.next += BASS_STEP * (bass.i % 2 ? 0.7 : 1.3);
        bass.i = (bass.i + 1) % BASS.length;
    }
}

onAudio(() => onTick(updBass));
// True while he's on: the game's music makes room (music.ts).

// ---------- what he says ----------
type Fx = 'puff' | 'calm' | 'shake' | 'glint';
interface Line { f: string; fx?: Fx[] }
interface Choice { icon: string; label: string; main?: boolean; go: () => void }

const pitch = (again: boolean): Line[] => again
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

function answers(asked: boolean): Choice[]
{
    return [
        {
            icon:  '🤝', label: 'Deal me in', main:  true,
            go:    () => say([{ f: 'Smart chef. Bring cash. Tell nobody.', fx: ['glint'] }, { f: 'See you downstairs.' }], () => finish(2)),
        },
        ...(asked ? [] : [{
            icon:  '🚔', label: 'Is this legal?',
            go:    () => say([{ f: "Kid. I'm a pufferfish in a trench coat.", fx: ['puff', 'shake'] }, { f: 'Next question.', fx: ['calm'] }],
                () => ask(answers(true))),
        }]),
        {
            icon:  '🚶', label: 'Not today',
            go:    () => say([{ f: "Your loss. I'll be under the dock when honest gets old." }], () => finish(1)),
        },
    ];
}

let mode: 'watch' | 'line' | 'pick' = 'watch';

let climb: { from: number; to: number; t: number; dur: number } | null = null;

let dusk: { from: number; to: number; t: number; dur: number } | null = null;

let shoveAt: { amp: number; t: number } | null = null;
let standT                                     = 0;

let waiting = false;
let  armed  = true;
let knockT  = 0;

const RANGE  = 1.7;
const  CLEAR = 2.6;
const  ON    = 0.6;

const PEEK = V(HATCH_AT.x - 0.095, FY - 1.085, HATCH_AT.z + 0.12);

const SHOVES  = [0.6, 2.0];
const  BLAST  = 3.4;
const  RISE   = BLAST + 0.7;
const  REVEAL = BLAST + 2.6;
const  TALK   = BLAST + 5.0;

const at = (dt: number, run: () => void) =>
{
    pitchScene.show?.cues.push({ t: pitchScene.show.t + dt, run });
};

const free = () => stage.n === 2 && !staging() && rainIntensity() === 0 && ['shop', 'roulette', 'blackjack', 'slots', 'look', 'korki'].every(id => elementById(id).hidden);

function blink({ on, slow = false }: { on: boolean; slow?: boolean })
{
    blinkEl.classList.toggle('slow', slow);
    blinkEl.classList.toggle('on', on);

    if (on)
    {
        sfx.blink();
    }
}

function flash()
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

function caption(text: string | null)
{
    captionEl.classList.toggle('on', !!text);

    if (text)
    {
        captionEl.textContent = text;
        liveEl.textContent = text;
    }
}

function placeHatch()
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
    fx = new HatchFx(HATCH);

    return hatch;
}

function summon()
{
    waiting = true;
    placeHatch();
    root.hidden = false;
    alertEl.classList.add('on');
    pointAt({ x: HATCH.x, y: HATCH.y + 1, z: HATCH.z }, '❗', () => waiting);
    toast('Something is knocking under the dock');
}

function knock(dt: number)
{
    knockT -= dt;

    if (knockT > 0)
    {
        return;
    }

    knockT = 2.2;
    hatch!.knock();
    sfx.knock();
}

function begin(then: () => void)
{
    pitchScene.show = { t: 0, cues: [], blast: null };
    waiting = false;
    mode = 'watch';
    player.held = true;
    player.moving = false;
    root.hidden = false;
    alertEl.classList.add('on');
    sfx.alert();
    at(0.3, () => blink({ on: true }));
    at(0.38, () => blink({ on: false }));
    at(0.45, () => blink({ on: true }));
    at(0.53, () => blink({ on: false }));
    at(0.6, () => blink({ on: true }));
    at(0.75, () =>
    {
        alertEl.classList.remove('on');
        const hatch2 = placeHatch();
        hatch2.open = hatch2.openTo = 0;
        hatch2.lit(true);
        fugu ??= new Fugu();
        hatch2.through(fugu);
        scene.add(fugu);
        fugu.visible = false;
        fugu.rotation.y = Math.atan2(STAND.x - HATCH.x, STAND.z - HATCH.z);
        fugu.puff = fugu.puffTo = 0;
        player.g.position.copy(STAND);
        player.h = Math.atan2(HATCH.x - STAND.x, HATCH.z - STAND.z);
        player.g.rotation.y = player.h;
        offerCam.k = 1;
        offerCam.near = offerCam.creep = 0;
        document.body.classList.add('offer');
    });
    at(1.0, () => blink({ on: false, slow: true }));
    at(1.2, then);
}

function peek()
{
    begin(() =>
    {
        fugu!.visible = true;
        fugu!.position.copy(PEEK);
        // in the dark under the lid: just his shades, looking out at the chef (that's the camera, edging in)
        fugu!.stare(true);
        closeTo = 1;
        named('???');
        fugu!.rotation.y = Math.atan2(1.7, 2.8) - 0.25;
        hatch!.peekTo = 1;
        sfx.creak();
        // (the one glint, as he says it)
        at(1.0, () => say([{ f: 'Psst. Chef.', fx: ['glint'] }, { f: 'Want real money? Come back tonight.' }], () => ask([
            { icon: '🌙', label: 'Wait for nightfall', main: true, go: () => nightfall(false) },
            {
                icon:  '🚶', label: 'Not now',
                go:    () => say([{ f: "Suit yourself. I ain't going anywhere." }], () =>
                {
                    mode = 'watch';
                    duck(0.5);
                    at(1.0, () =>
                    {
                        leave("He'll be under the dock. Walk back over when you're ready");
                        // still knocking, with its "!"
                        waiting = true;
                        root.hidden = false;
                        alertEl.classList.add('on');
                    });
                }),
            },
        ])));
    });
}

function duck(value: number)
{
    climb = { from: fugu!.position.y, to: -1.9, t: 0, dur: 0.3 };
    closeTo = 0;
    at(0.25, () =>
    {
        hatch!.peekTo = 0;
    });
    at(0.35, () =>
    {
        fugu!.visible = false;
        fugu!.stare(false);
    });
    at(0.7, () => sfx.thud(value));
}

function nightfall(again: boolean)
{
    mode = 'watch';
    pickEl.hidden = true;

    if (fugu!.visible)
    {
        duck(0.6);
    }

    at(0.6, () =>
    {
        dusk = { from: nightK(), to: 1, t: 0, dur: 3.2 };
        caption('That night…');
    });
    at(3.4, () => caption(null));
    at(4.2, () => encounter(again));
}

function encounter(again: boolean)
{
    const fugu2 = fugu!;
    fugu2.position.set(HATCH.x, -1.9, HATCH.z + 0.05);
    fugu2.rotation.y = Math.atan2(STAND.x - HATCH.x, STAND.z - HATCH.z);
    fugu2.shade(0.03);
    named('Mr. Fugu');
    // eye to eye with the chef: his head tipped down to theirs (he's the taller, up on his lift), and held still
    fugu2.gaze = 0.1;
    fugu2.steady = true;
    fugu2.visible = false;

    for (const [i, time] of SHOVES.entries())
    {
        at(time, () =>
        {
            shoveAt = { amp: [0.17, 0.36][i], t: 0 };
            fx!.dust(i > 0);
            sfx.thud(i ? 0.8 : 0.55);
            offerCam.shake = i ? 0.12 : 0.06;
        });
    }

    at(BLAST, () =>
    {
        pitchScene.show!.blast = pitchScene.show!.t;
        hatch!.openTo = 1;
        fx!.blast();
        flash();
        fugu2.visible = true;
        offerCam.shake = 0.5;
        sfx.bang();
        sfx.roar();
    });
    at(RISE, () =>
    {
        climb = { from: -1.9, to: FY + 0.08, t: 0, dur: 2.4 };
        sfx.climb();
    });
    at(TALK, () =>
    {
        startMusic();
        say(pitch(again), () => ask(answers(false)));
    });
}

export function meet(again = false)
{
    begin(() => nightfall(again));
}

function light(dt: number)
{
    const hatch2  = hatch!;
    const  time   = pitchScene.show!.t;
    const  second = pitchScene.show!.blast === null ? -1 : time - pitchScene.show!.blast;

    if (shoveAt)
    {
        shoveAt.t += dt;
    }

    const scale = shoveAt ? shoveCurve(shoveAt.t, shoveAt.amp) : 0;
    hatch2.jolt = second < 0 ? scale : 0;
    const flick = 1 + 0.12 * Math.sin(time * 23) + 0.08 * Math.sin(time * 61);
    // before the blast, a glow through the cracks as the lid's thrown up; after, a blaze dying back to a glow
    const glow   = second < 0 ? 0.06 * nightK() + (scale / 0.36) * 1.1 : (second < GLOW_SECOND_THRESHOLD ? 4 - 9.6 * second : Math.max(0.75, 1.6 - 0.28 * (second - 0.25))) * flick;
    const reveal = second < 0 ? 0 : ease((second - (REVEAL - BLAST)) / 2.2);
    const dim    = 1 - 0.55 * reveal;
    hatch2.light.intensity = glow * 7 * dim;
    hatch2.spot.intensity = 7 * ease((second - (REVEAL - BLAST) - 0.6) / 2.0);
    fx!.glow = glow;
    fx!.shine = second < 0 ? 0 : 0.7 * ease((second - 0.15) / 0.7) * (1 - 0.85 * reveal) * Math.min(1, glow);

    if (second >= 0)
    {
        fugu!.shade(0.03 + 0.97 * reveal);
    }

    offerCam.near = second < 0 ? 0 : ease((second - (REVEAL - BLAST)) / 4);
    offerCam.creep = second < 0 ? 0 : ease((second - (REVEAL - BLAST) - 4) / 14);
}

function shoveCurve(first: number, amp: number)
{
    if (first < SHOVE_CURVE_FIRST_THRESHOLD)
    {
        return amp * Math.sin(first / 0.07 * Math.PI / 2);
    }

    const second = first - 0.07;

    return amp * Math.exp(-second * 9) * Math.abs(Math.cos(second * 15));
}

const ease = (factor: number) =>
{
    factor = Math.min(1, Math.max(0, factor));

    return factor * factor * (3 - 2 * factor);
};

// ---------- talking ----------
let lines: Line[]             = [];
let then: (() => void) | null = null;
// The line being typed out: how many letters are showing, and how long until the next.
let typing: { text: string; n: number; wait: number } | null = null;

function say(ls: Line[], next: () => void)
{
    lines = ls.slice();
    then = next;
    pickEl.hidden = true;
    nextLine();
}

function nextLine()
{
    const line = lines.shift();

    if (!line)
    {
        typing = null;
        sayEl.classList.remove('on', 'done');
        fugu!.talking = false;
        const callback = then;
        then = null;
        callback?.();

        return;
    }

    const activeLine = line;
applyShake();

function applyShake()
{
for (const fx2 of activeLine.fx ?? [])
    {
        if (fx2 === 'puff')
        {
            fugu!.puffTo = 1;
            sfx.puff();
        }

        if (fx2 === 'calm')
        {
            fugu!.puffTo = 0;
            sfx.calm();
        }

        if (fx2 === 'shake')
        {
            fugu!.shake();
            offerCam.shake = 0.3;
        }

        if (fx2 === 'glint')
        {
            fugu!.glint();
        }
    }
}

    mode = 'line';
    typing = { text: line.f, n: 0, wait: 0 };
    shown('', line.f);
    sayEl.classList.add('on');
    sayEl.classList.remove('done');
    liveEl.textContent = nameEl.textContent + ': ' + line.f;
    fugu!.talking = true;
}

// Seconds per letter, and the pauses: only a breath at a comma (a list rattles off), and a beat at a full stop.
const LETTER = 0.042;
const  COMMA = 0.09;
const  STOP  = 0.75;

function typeOn(dt: number)
{
    if (!typing || typing.n >= typing.text.length)
    {
        return;
    }

    typing.wait -= dt;

    const activeTyping = typing;
applyTyping();

function applyTyping()
{
while (activeTyping.wait <= 0 && activeTyping.n < activeTyping.text.length)
    {
        const ch    = activeTyping.text[activeTyping.n++];
        const  next = activeTyping.text[activeTyping.n];
        // the end of a sentence (the last of a "?!"), with more to say after it
        const stop = '.!?'.includes(ch) && !'.!?'.includes(next ?? 'x');

        if (stop)
        {
            fugu!.point();
            sfx.stop();
            activeTyping.wait += next === undefined ? 0 : STOP;
        }
        else
        {
            activeTyping.wait += ch === ',' || ch === ':' ? COMMA : LETTER;

            if (ch.trim())
            {
                fugu!.syllable();
            }
            else
            {
                fugu!.word();
            }

            if (ch.trim() && activeTyping.n % 2)
            {
                sfx.voice();
            }
        }
    }
}

    shown(typing.text.slice(0, typing.n), typing.text.slice(typing.n));

    if (typing.n >= typing.text.length)
    {
        sayEl.classList.add('done');
        fugu!.talking = false;
    }
}

// The line so far, and the rest of it held in place unseen (so the centred line doesn't shift as it types).
function shown(said: string, rest: string)
{
    lineEl.textContent = said;
    lineEl.dataset.rest = rest;
}

function advance()
{
    if (mode !== 'line' || !typing)
    {
        return;
    }

    if (typing.n < typing.text.length)
    {
        typing.n = typing.text.length;
        shown(typing.text, '');
        sayEl.classList.add('done');
        fugu!.talking = false;
    }
    else
    {
        nextLine();
    }
}

function ask(cs: Choice[])
{
    mode = 'pick';
    pickEl.replaceChildren(...cs.map(choice =>
    {
        const button = document.createElement('button');
        button.type = 'button';

        if (choice.main)
        {
            button.className = 'main';
        }

        button.innerHTML = '<span class="ic" aria-hidden="true"></span><span></span>';
        button.firstChild!.textContent = choice.icon;
        button.lastChild!.textContent = choice.label;
        button.addEventListener('click', () =>
        {
            if (mode !== 'pick')
            {
                return;
            }

            sfx.pick();
            choice.go();
        });

        return button;
    }));
    pickEl.hidden = false;
    (pickEl.firstChild as HTMLElement).focus({ preventScroll: true });
}

function finish(answer: 1 | 2)
{
    mode = 'watch';
    offer.answer = Math.max(offer.answer, answer) as 1 | 2;
    requestSave();
    stopMusic();
    climb = { from: fugu!.position.y, to: -1.8, t: 0, dur: 0.5 };

    if (answer === 2)
    {
    // the deal's struck: the ring's drums under the dock, and his price, at the hatch
        for (const time of [0.5, 0.95, 1.4])
        {
            at(time, () =>
            {
                sfx.taiko();
                offerCam.shake = 0.35;
            });
        }

        at(2.2, () => leave(`Deal. Buy into the ring at the hatch: ${money(tiles.find(tile => tile.id === 'dohyo')!.cost)}`));
    }
    else
    {
        at(0.55, () =>
        {
            hatch!.openTo = 0;
            sfx.bang();
        });
        at(1.2, () => leave("Mr. Fugu's hatch stays on the dock. Stand on it to hear him out again"));
    }
}

function leave(news: string)
{
    closeTo = 0;
    pitchScene.show = null;
    mode = 'watch';
    climb = null;
    shoveAt = null;

    applyHatch2();

function applyHatch2()
{
if (fugu)
    {
        scene.remove(fugu);
        fugu.shade(1);
        fugu.stare(false);
        fugu.gaze = 0;
        fugu.steady = false;
    }

    if (hatch)
    {
        hatch.lift.visible = false;
        hatch.peekTo = 0;
        hatch.jolt = 0;
        hatch.light.visible = hatch.openTo > 0;
        hatch.spot.visible = false;
    }
}

    if (fx)
    {
        fx.glow = fx.shine = 0;
    }

    caption(null);

    // and the night lifts
    if (nightK() > 0)
    {
        dusk = { from: nightK(), to: 0, t: 0, dur: 5 };
    }

    player.held = false;
    document.body.classList.remove('offer');
    pickEl.hidden = true;
    root.hidden = true;
    standT = 0;
    // (once a visit: walk off and come back for more)
    armed = false;
    toast(news);
}

// ---------- every frame ----------
export function updOffer(dt: number)
{
    // (stage 3 not open yet: no hatch, and nobody knocks)
    if (!stage3On())
    {
        return;
    }

    advanceDusk();

function advanceDusk()
{
hatch?.update(dt);
    fx?.update(dt);
    offerCam.shake = Math.max(0, offerCam.shake - dt);
    offerCam.close += (closeTo - offerCam.close) * Math.min(1, dt * 0.9);

    if (dusk)
    {
        dusk.t += dt;
        const factor = Math.min(1, dusk.t / dusk.dur);
        setNight(dusk.from + (dusk.to - dusk.from) * ease(factor));

        if (factor >= 1)
        {
            dusk = null;
        }
    }
}

    if (!pitchScene.show)
    {
        offerCam.k = Math.max(0, offerCam.k - dt);
        const distance = d2xz(player.g.position, HATCH);
        const clear    = offer.answer === 0 ? CLEAR : ON + 0.4;

        if (distance > clear * clear)
        {
            armed = true;
        }

        const advanceOffer = () =>
{
if (offer.answer === 0)
        {
            if (!waiting && stage.n === 2 && !staging() && stageBuilt(2))
            {
                summon();
            }

            if (waiting)
            {
                knock(dt);

                if (armed && free() && distance < RANGE * RANGE)
                {
                    peek();
                }
            }
        }
        else if (offer.answer === 1 && armed && free() && distance < ON * ON)
        {
            // standing on the hatch for a moment brings him back up (once he's in, it's the way down to the ring: stage.ts)
            standT += dt;

            if (standT > UPD_OFFER_STAND_T_THRESHOLD)
            {
                meet(true);
            }
        }
        else
        {
            standT = 0;
        }
};
advanceOffer();

        return;
    }

    pitchScene.show.t += dt;
    updBass();

    const sceneNow = pitchScene.show;
return finishClimb();

function finishClimb()
{
for (const cue of sceneNow.cues.filter(cue2 => cue2.t <= sceneNow!.t))
    {
        sceneNow.cues.splice(sceneNow.cues.indexOf(cue), 1);
        cue.run();
    }

    // (a cue may have ended the scene: "Not now")
    if (!sceneNow || !fugu)
    {
        return;
    }

    if (climb)
    {
        climb.t += dt;
        const factor2 = Math.min(1, climb.t / climb.dur);
        // smoothly, on the lift: easing off, rising, and slowing to a stop
        const entry = factor2 < ENTRY_FACTOR_THRESHOLD ? 2 * factor2 * factor2 : 1 - 2 * (1 - factor2) * (1 - factor2);
        fugu.position.y = climb.from + (climb.to - climb.from) * entry;

        if (factor2 >= 1)
        {
            climb = null;
        }
    }

    // the lift under his feet, all the way
    if (hatch)
    {
        hatch.lift.visible = fugu.visible;
        hatch.lift.position.y = fugu.position.y - HATCH.y;
    }

    if (hatch && fx)
    {
        light(dt);
    }

    fugu.update(dt);
    typeOn(dt);
}
}

const toScreen = (vector: Vector3) =>
{
    const vector2 = vector.clone().project(camera);

    return { x: (vector2.x + 1) / 2 * viewSize.w, y: (1 - vector2.y) / 2 * viewSize.h };
};

const near = V(0, 0, 0);
const  ots = V(0, 0, 0);

export function drawOffer()
{
    const back = cameraScale() > 1 ? 1.35 : 1;
    // (pulling back up and aside more than back, which would put it in the restaurant's front beam)
    offerCam.pos.set(HATCH.x + 1.6 * back, HATCH.y + 2.4 * back, HATCH.z + 4.8 + 0.6 * (back - 1));
    offerCam.look.set(HATCH.x - 0.6, HATCH.y + (cameraScale() > 1 ? 0.2 : 0.6), HATCH.z);
    // the peek: a slow move in on the crack, from the same angle (so it still looks into it)
    const close2 = offerCam.close;

    applyHatch();

function applyHatch()
{
if (close2 > 0)
    {
        offerCam.pos.lerp(near.set(HATCH.x + 1.45 * back, HATCH.y + 1.3 * back, HATCH.z + 0.1 + 2.45 * back), close2);
        offerCam.look.lerp(near.set(HATCH.x - 0.1, HATCH.y + 0.1, HATCH.z - 0.1), close2);
    }

    const near2 = offerCam.near;

    if (near2 > 0)
    {
        const phone = cameraScale() > 1;
        ots.set(HATCH.x + (phone ? 0.0 : 0.15), HATCH.y + (phone ? 1.5 : 1.4), HATCH.z + (phone ? 4.5 : 4.47));
        near.set(HATCH.x - (phone ? 0.12 : 0.49), HATCH.y + (phone ? 1.12 : 1.23), HATCH.z - 0.07);
        ots.lerp(near, 0.09 * offerCam.creep);
        offerCam.pos.lerp(ots, near2);
        offerCam.look.lerp(near, near2);
    }
}

    if (root.hidden)
    {
        return;
    }

    // the "!" floats over the hatch
    const first = toScreen(V(HATCH.x, HATCH.y + 1.4, HATCH.z));
    alertEl.style.left = first.x + 'px';
    alertEl.style.top = first.y + 'px';

    return finishHead();

function finishHead()
{
if (!fugu)
    {
        return;
    }

    const head = toScreen(fugu.head.getWorldPosition(near).add(V(0, 0.07, 0)));
    root.style.setProperty('--fx', head.x + 'px');
    root.style.setProperty('--fy', head.y + 'px');
    // over his head, like everyone's speech bubbles, with its tail pointing down at him (kept on the screen)
    const offsetWidth2 = sayEl.offsetWidth;
    const  x           = Math.max(12, Math.min(head.x - offsetWidth2 / 2, viewSize.w - offsetWidth2 - 12));
    sayEl.style.left = x + 'px';
    sayEl.style.top = Math.max(sayEl.offsetHeight + 16, head.y - 70) + 'px';
    sayEl.style.setProperty('--tail', Math.max(22, Math.min(offsetWidth2 - 22, head.x - x)) + 'px');
}
}

export function loadOffer(answer: number)
{
    offer.answer = (Math.min(2, Math.max(0, answer)) | 0) as 0 | 1 | 2;

    if (!stage3On())
    {
        return;
    }

    const hatch2 = placeHatch();
    hatch2.open = hatch2.openTo = offer.answer === 2 ? 1 : 0;
    hatch2.light.visible = hatch2.openTo > 0;
    hatch2.update(0);
}

if (stage3On())
{
    placeHatch();
}

window.addEventListener('keydown', event =>
{
    if (!pitchScene.show)
    {
        return;
    }

    if (mode === 'line' && [' ', 'Enter', 'z', 'Z'].includes(event.key))
    {
        event.preventDefault();
        advance();
    }

    if (mode === 'pick' && event.key.startsWith('Arrow'))
    {
        const bs        = [...pickEl.children] as HTMLElement[];
        const i         = bs.indexOf(document.activeElement as HTMLElement);
        const  distance = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 1;
        bs[(i + distance + bs.length) % bs.length]?.focus();
    }
});
window.addEventListener('pointerdown', event =>
{
    if (pitchScene.show && mode === 'line' && !(event.target as Element).closest?.('button'))
    {
        advance();
    }
});
