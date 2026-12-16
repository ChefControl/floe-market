import { offer, pitchScene } from './offerState';
import { audioContext, onAudio, onTick, tone } from './audio';
import { Fugu } from './fugu';
import { stage } from './layout';
import { player, holdPlayer, placePlayer, freePlayer } from './player';
import { pointAt } from './pointers';
import { rainIntensity } from './rain';
import { scene } from './render';
import { requestSave } from './deviceSave';
import { nightK, staging } from './stage';
import { toast } from './ui';
import { tiles } from './upgradeTiles';
import { FY, money } from './util';
import { BLAST, GLOW_SECOND_THRESHOLD, HATCH, PEEK, RISE, SHOVES, SHOVE_CURVE_FIRST_THRESHOLD, STAND, TALK, alertEl, at, blink, caption, elementById, flash, liveEl, nameEl, named, offerCam, offerStageState, pickEl, pitch, placeHatch, root, sayEl, sfx, shown, startMusic, stopMusic } from './offerStage';

export const offerDialogueState = {
    get closeTo()
    {
        return closeTo;
    },
    get fugu()
    {
        return fugu;
    },
    get mode()
    {
        return mode;
    },
    get climb()
    {
        return climb;
    },
    set climb(value)
    {
        climb = value;
    },
    get dusk()
    {
        return dusk;
    },
    set dusk(value)
    {
        dusk = value;
    },
    get standT()
    {
        return standT;
    },
    set standT(value)
    {
        standT = value;
    },
    get waiting()
    {
        return waiting;
    },
    get armed()
    {
        return armed;
    },
    set armed(value)
    {
        armed = value;
    },
    get typing()
    {
        return typing;
    },
};
let closeTo           = 0;
let fugu: Fugu | null = null;
// A sleazy little walking bass from under the dock while he talks, scheduled a moment ahead on the audio clock.
const BASS      = [55, 0, 55, 65.41, 0, 73.42, 77.78, 82.41, 98, 0, 82.41, 73.42, 0, 65.41, 55, 0];
const BASS_STEP = 60 / 92 / 2;

export function updBass()
{
    const context = audioContext();

    if (!offerStageState.bass || !context || context.state !== 'running')
    {
        return;
    }

    const now = context.currentTime;

    if (offerStageState.bass.next < now - 5)
    {
        offerStageState.bass.next = now + 0.05;
    }

    while (offerStageState.bass.next < now + 0.25)
    {
    // (a step whose time has gone by, while the page was held up, is let go: the bass keeps its beat)
        const item = offerStageState.bass.next >= now ? BASS[offerStageState.bass.i] : 0;

        if (item)
        {
            tone({ f: item * 2, t: offerStageState.bass.next - now, d: BASS_STEP * 0.95, type: 'triangle', a: 0.008, v: 0.33, bus: 'scene' });
        }

        offerStageState.bass.next += BASS_STEP * (offerStageState.bass.i % 2 ? 0.7 : 1.3);
        offerStageState.bass.i = (offerStageState.bass.i + 1) % BASS.length;
    }
}

onAudio(() => onTick(updBass));
// True while he's on: the game's music makes room (music.ts).

// ---------- what he says ----------
type Fx = 'puff' | 'calm' | 'shake' | 'glint';
export interface Line { f: string; fx?: Fx[] }
interface Choice { icon: string; label: string; main?: boolean; go: () => void }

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

let mode: 'watch' | 'line' | 'pick'                                    = 'watch';
let climb: { from: number; to: number; t: number; dur: number } | null = null;
let dusk: { from: number; to: number; t: number; dur: number } | null  = null;
let shoveAt: { amp: number; t: number } | null                         = null;
let standT                                                             = 0;
let waiting                                                            = false;
let armed                                                              = true;
let knockT                                                             = 0;
export const RANGE                                                     = 1.7;
export const CLEAR                                                     = 2.6;
export const ON                                                        = 0.6;
const REVEAL                                                           = BLAST + 2.6;
export const free                                                      = () => stage.n === 2 && !staging() && rainIntensity() === 0 && ['shop', 'roulette', 'blackjack', 'slots', 'look', 'korki'].every(id => elementById(id).hidden);

export function summon()
{
    waiting = true;
    placeHatch();
    root.hidden = false;
    alertEl.classList.add('on');
    pointAt({ x: HATCH.x, y: HATCH.y + 1, z: HATCH.z }, '❗', () => waiting);
    toast('Something is knocking under the dock');
}

export function knock(dt: number)
{
    knockT -= dt;

    if (knockT > 0)
    {
        return;
    }

    knockT = 2.2;
    offerStageState.hatch!.knock();
    sfx.knock();
}

function begin(then: () => void)
{
    pitchScene.show = { t: 0, cues: [], blast: null };
    waiting = false;
    mode = 'watch';
    holdPlayer('offer');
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
        placePlayer({ x: STAND.x, y: STAND.y, z: STAND.z, h: Math.atan2(HATCH.x - STAND.x, HATCH.z - STAND.z) });
        player.g.rotation.y = player.h;
        offerCam.k = 1;
        offerCam.near = offerCam.creep = 0;
        document.body.classList.add('offer');
    });
    at(1.0, () => blink({ on: false, slow: true }));
    at(1.2, then);
}

export function peek()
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
        offerStageState.hatch!.peekTo = 1;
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
        offerStageState.hatch!.peekTo = 0;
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
            offerStageState.fx!.dust(i > 0);
            sfx.thud(i ? 0.8 : 0.55);
            offerCam.shake = i ? 0.12 : 0.06;
        });
    }

    at(BLAST, () =>
    {
        pitchScene.show!.blast = pitchScene.show!.t;
        offerStageState.hatch!.openTo = 1;
        offerStageState.fx!.blast();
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

export function light(dt: number)
{
    const hatch2 = offerStageState.hatch!;
    const time   = pitchScene.show!.t;
    const second = pitchScene.show!.blast === null ? -1 : time - pitchScene.show!.blast;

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
    offerStageState.fx!.glow = glow;
    offerStageState.fx!.shine = second < 0 ? 0 : 0.7 * ease((second - 0.15) / 0.7) * (1 - 0.85 * reveal) * Math.min(1, glow);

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

export const ease = (factor: number) =>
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

export function nextLine()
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

    mode = 'line';
    typing = { text: line.f, n: 0, wait: 0 };
    shown('', line.f);
    sayEl.classList.add('on');
    sayEl.classList.remove('done');
    liveEl.textContent = nameEl.textContent + ': ' + line.f;
    fugu!.talking = true;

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
            offerStageState.hatch!.openTo = 0;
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

    if (offerStageState.fx)
    {
        offerStageState.fx.glow = offerStageState.fx.shine = 0;
    }

    caption(null);

    // and the night lifts
    if (nightK() > 0)
    {
        dusk = { from: nightK(), to: 0, t: 0, dur: 5 };
    }

    // the next stage's show may have started by now, and they can walk about in it
    freePlayer();
    document.body.classList.remove('offer');
    pickEl.hidden = true;
    root.hidden = true;
    standT = 0;
    // (once a visit: walk off and come back for more)
    armed = false;
    toast(news);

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

        if (offerStageState.hatch)
        {
            offerStageState.hatch.lift.visible = false;
            offerStageState.hatch.peekTo = 0;
            offerStageState.hatch.jolt = 0;
            offerStageState.hatch.light.visible = offerStageState.hatch.openTo > 0;
            offerStageState.hatch.spot.visible = false;
        }
    }
}
