import type { StageN } from './layout';
import { audioContext, bell, between, buses, deg, every, hushFor, marimba, noise, onAudio, onBroken, pluck, rnd, streak, tone } from './audio';
import type { Season } from './season';
import type { XZ } from './util';

const REVIEW_STARS_LIMIT    = 3;
const WIN_STEP_COUNT        = 8;
const JACKPOT_STEP_COUNT    = 16;
const WATER_ECHO_STEP_COUNT = 2400;

export function step(on: 'wood' | Season)
{
    if (on === 'wood')
    {
        tone({ f: between(125, 155), f2: 85, type: 'triangle', d: 0.05, v: 0.04 });
        noise({ f: 1700, q: 1.4, d: 0.02, v: 0.025 });
    }
    else if (on === 'winter')
    {
    // crunch: two quick bites of noise, kept below the ear's sharpest band since they come with every step
        noise({ f: between(700, 1000), q: 0.8, d: 0.03, v: 0.07 });
        noise({ t: 0.025, f: between(1100, 1400), q: 0.8, d: 0.045, v: 0.045 });
    }
    else
    {
        noise({ f: between(450, 650), kind: 'lowpass', q: 0.6, d: 0.06, v: on === 'fall' ? 0.07 : 0.045 });
    }
}

export function cast(from: XZ, src: 'player' | 'turret' | 'net')
{
    if (src === 'net')
    {
        return;
    }

    if (src === 'turret')
    {
        tone({ at: from, f: 120, f2: 55, type: 'triangle', d: 0.16, v: 0.28 });
        noise({ at: from, f: 900, q: 1.2, d: 0.05, v: 0.1 });
    }

    noise({ at: from, f: 700, f2: 2600, q: 2.5, a: 0.03, d: 0.16, v: 0.1 });
}

export function splash(at: XZ)
{
    noise({ at, f: 2400, f2: 500, kind: 'lowpass', q: 0.8, d: 0.32, v: 0.2 });
    tone({ at, f: 420, f2: 160, d: 0.1, v: 0.1 });
}

export function flop(at: XZ)
{
    tone({ at, f: 240, f2: 90, d: 0.09, v: 0.18 });
    noise({ at, f: 900, q: 1, d: 0.05, v: 0.07 });
}

export function chop(at: XZ, i: number)
{
    noise({ at, f: 2400 + i * 300, q: 1.6, d: 0.035, v: 0.15 });
    tone({ at, f: 190 + i * 25, f2: 95, type: 'triangle', d: 0.07, v: 0.2 });
}

export function pick()
{
    const count = streak('pick') % 6;
    tone({ f: deg(count, 1), d: 0.06, v: 0.06 });
    tone({ f: deg(count, 2), d: 0.03, v: 0.02 });
}

export function toss(at: XZ)
{
    tone({ at, f: 120, f2: 70, a: 0.006, d: 0.22, v: 0.22, type: 'triangle' });
    noise({ at, f: 900, f2: 500, q: 1.2, a: 0.004, d: 0.12, v: 0.08 });
    noise({ at, t: 0.18, f: 1400, q: 2, a: 0.003, d: 0.06, v: 0.05 });
}

export function put()
{
    const count = Math.min(streak('put'), 10);
    marimba(deg(7 - count), { d: 0.12, v: 0.065 });
}

export function coin()
{
    if (!every('coin', 0.045))
    {
        return;
    }

    const item = deg(3 + streak('coin', 0.3) % 5, 1);
    tone({ f: item, type: 'triangle', d: 0.09, v: 0.055 });
    tone({ f: item * 1.5, t: 0.03, d: 0.14, v: 0.045 });
}

export function till(at: XZ)
{
    if (!every('till', 0.1))
    {
        return;
    }

    noise({ at, f: 3500, q: 0.7, a: 0.02, d: 0.12, v: 0.05 });
    bell(deg(9, 1), { at, v: 0.05, d: 0.4 });
}

export function review(stars: number, at: XZ)
{
    if (!every('review', 0.12))
    {
        return;
    }

    if (stars <= 1)
    {
        tone({ at, f: 220, f2: 140, type: 'triangle', d: 0.28, v: 0.16 });
    }
    else if (stars < REVIEW_STARS_LIMIT)
    {
        marimba(deg(2), { at, v: 0.11 });
        marimba(deg(0), { at, t: 0.09, v: 0.11 });
    }
    else
    {
        for (let i = 0; i < stars - 2; i++)
        {
            marimba(deg(5 + i * 2), { at, t: i * 0.07, v: 0.11, d: 0.3 });
        }
    }
}

export function pay(factor: number)
{
    if (!every('pay', 0.05))
    {
        return;
    }

    tone({ f: deg(Math.floor(factor * 5), 1), type: 'triangle', d: 0.04, v: 0.05 });
}

export function unlock()
{
    [0, 2, 4, 5, 7].forEach((count, i) => marimba(deg(count, 1), { t: i * 0.06, v: 0.15 }));
    bell(deg(10, 1), { t: 0.32, v: 0.08, d: 1 });
}

export function pop()
{
    if (!every('pop', 0.05))
    {
        return;
    }

    tone({ f: between(280, 340), f2: 700, d: 0.09, v: 0.07 });
}

export function chime()
{
    if (!every('chime', 0.5))
    {
        return;
    }

    bell(deg(7, 1), { v: 0.07, d: 0.6 });
    bell(deg(9, 1), { t: 0.12, v: 0.07, d: 0.8 });
}

export function levelUp()
{
    [0, 3, 5].forEach((count, i) => marimba(deg(count, 1), { t: i * 0.07, v: 0.14 }));
    tone({ f: deg(5, 2), t: 0.21, d: 0.5, v: 0.04, vib: [6, 8] });
}

export function fanfare(stageN: StageN)
{
    if (stageN === 1)
    {
        [0, 2, 3, 4, 5, 7, 9, 10].forEach((distance, i) => marimba(deg(distance, 1), { t: i * 0.055, v: 0.15 }));
        [0, 3, 5].forEach(distance => bell(deg(distance, 1), { t: 0.5, v: 0.06, d: 1.6 }));
    }
    else if (stageN === 2)
    {
        tone({ f: 80, f2: 42, d: 0.5, v: 0.4 });
        noise({ f: 300, kind: 'lowpass', d: 0.25, v: 0.18 });
        [0, 3, 5, 7, 10].forEach((distance, i) => pluck(deg(distance), { t: 0.25 + i * 0.04, v: 0.1, d: 1.4 }));
    }
    else
    {
    // a soft taiko, like the gloop band's: low, barely bending, eased in
        for (const time of [0, 0.3, 0.6])
        {
            tone({ t: time, f: 66, f2: 50, a: 0.015, d: 0.45, v: 0.4 });
            noise({ t: time, f: 320, kind: 'lowpass', a: 0.012, d: 0.08, v: 0.12 });
        }

        [0, 3, 5, 7].forEach((distance, i) => pluck(deg(distance - 5), { t: 0.9 + i * 0.05, v: 0.1, d: 1.2 }));
    }
}

export function seasonSting(season: Season)
{
    if (season === 'winter')
    {
        [9, 7, 5].forEach((count, i) => bell(deg(count, 1), { t: i * 0.14, v: 0.06, d: 1.2 }));
    }
    else if (season === 'spring')
    {
        [0, 1].forEach(i => tone({ t: i * 0.11, f: 2700, f2: 3900, d: 0.06, v: 0.04 }));
        [0, 2, 4].forEach((count, i) => marimba(deg(count, 1), { t: 0.25 + i * 0.08, v: 0.1 }));
    }
    else if (season === 'summer')
    {
        [0, 3, 5, 7].forEach(count => marimba(deg(count, 1), { v: 0.08, d: 0.7 }));
    }
    else
    {
        [5, 4, 2, 0].forEach((count, i) => marimba(deg(count), { t: i * 0.12, v: 0.12, d: 0.5 }));
    }
}

export function tick()
{
    noise({ f: 2200, q: 2, d: 0.012, v: 0.04 });
}

let hall: ConvolverNode | null = null;

function gongHall()
{
    if (hall)
    {
        return hall;
    }

    const audio  = audioContext()!;
    const  count = Math.floor(audio.sampleRate * 4.5);
    const  ir    = audio.createBuffer(2, count, audio.sampleRate);

    for (let ch = 0; ch < 2; ch++)
    {
        const values = ir.getChannelData(ch);
        let lp       = 0;

        for (let i = 0; i < count; i++)
        {
            lp += 0.2 * (rnd() * 2 - 1 - lp);
            values[i] = lp * (1 - i / count) ** 3;
        }
    }

    hall = audio.createConvolver();
    hall.buffer = ir;
    hall.connect(buses.cue);

    return hall;
}

onBroken(bus =>
{
    if (bus === 'cue' && hall)
    {
        hall.disconnect();
        hall = null;
    }
});

const GONG_PARTIALS = [[1, 0.16, 6.5, 0.01], [1.48, 0.1, 5.2, 0.01], [2.02, 0.08, 4.4, 0.04], [2.58, 0.06, 3.6, 0.12],
    [3.16, 0.045, 3, 0.25], [3.94, 0.035, 2.5, 0.35], [4.71, 0.025, 2.1, 0.45], [5.62, 0.018, 1.7, 0.5]] as const;

export function gong(at: XZ & { y: number })
{
    const sends: [AudioNode, number][] | undefined = audioContext() ? [[gongHall(), 0.55]] : undefined;
    const  F0                                      = 73;

    for (const [factor, value, distance, first] of GONG_PARTIALS)
    {
        const item = F0 * factor;
        // each partial a pair a hair apart, beating slowly against itself
        tone({ at, bus: 'cue', sends, f: item, f2: item * 0.988, a: first, d: distance, v: value });
        tone({ at, bus: 'cue', sends, f: item, f2: item * 0.988, a: first + 0.02, d: distance * 0.8, v: value * 0.6, detune: 7 });
    }

    tone({ at, bus: 'cue', f: 52, f2: 44, a: 0.01, d: 0.5, v: 0.3 });
    noise({ at, bus: 'cue', f: 260, kind: 'lowpass', a: 0.01, d: 0.16, v: 0.08 });
    noise({ at, bus: 'cue', sends, f: 1100, f2: 800, q: 1.4, a: 0.35, d: 2.4, v: 0.025 });
    hushFor(1.1);
}

export function win()
{
    for (let i = 0; i < WIN_STEP_COUNT; i++)
    {
        tone({ t: i * 0.05, f: deg(i + 3, 1), type: 'triangle', d: 0.12, v: 0.06 });
    }

    bell(deg(10, 1), { t: 0.4, v: 0.07 });
}

export function lose()
{
    marimba(deg(3), { v: 0.08 });
    marimba(deg(1), { t: 0.15, v: 0.08, d: 0.6 });
}

export function deal()
{
    noise({ f: 1300, f2: 700, q: 0.9, a: 0.01, d: 0.06, v: 0.06 });
}

export function push()
{
    marimba(deg(5), { v: 0.08, d: 0.5 });
}

export function cardSlide()
{
    noise({ f: 1900, f2: 900, q: 0.8, a: 0.03, d: 0.13, v: 0.045 });
}

export function cardLand()
{
    noise({ f: 650, kind: 'lowpass', q: 0.7, a: 0.008, d: 0.04, v: 0.05 });
}

export function clack()
{
    noise({ f: 1000, q: 1.6, a: 0.008, d: 0.02, v: 0.03 });
}

export function reelStop()
{
    tone({ f: 190, f2: 130, type: 'triangle', a: 0.008, d: 0.09, v: 0.1 });
    noise({ f: 700, kind: 'lowpass', a: 0.008, d: 0.05, v: 0.05 });
}

export function jackpot()
{
    for (let i = 0; i < JACKPOT_STEP_COUNT; i++)
    {
        tone({ t: i * 0.06, f: deg((i % 8) + 3, 1), type: 'triangle', a: 0.008, d: 0.12, v: 0.06 });
    }

    [0, 3, 5].forEach((count, i) => bell(deg(count, 1), { t: 1.0 + i * 0.1, v: 0.06, d: 1.4 }));
}

export function coinPing()
{
    bell(deg(9, 1), { v: 0.07, d: 0.7 });
}

export function coinEdge()
{
    tone({ f: 2400, d: 0.04, v: 0.035 });
    tone({ f: 3600, t: 0.01, d: 0.03, v: 0.02 });
}

export function coinDrop()
{
    tone({ f: 210, f2: 140, type: 'triangle', a: 0.008, d: 0.12, v: 0.1 });
    noise({ f: 800, kind: 'lowpass', a: 0.008, d: 0.06, v: 0.05 });
}

export function clink(at: XZ)
{
    if (!every('clink', 0.08))
    {
        return;
    }

    tone({ at, f: 1900, d: 0.03, v: 0.04 });
    tone({ at, f: 2900, d: 0.02, v: 0.025 });
}

export function swish(at: XZ)
{
    noise({ at, f: 1400, f2: 500, q: 1.2, a: 0.02, d: 0.12, v: 0.05 });
}

export function tock({ at, yours }: { at: XZ; yours: boolean })
{
    tone({ at, f: yours ? 540 : 450, f2: yours ? 380 : 320, type: 'triangle', a: 0.003, d: 0.07, v: 0.2 });
    noise({ at, f: 1500, q: 2, a: 0.002, d: 0.03, v: 0.07 });
}

export function thud(at: XZ)
{
    noise({ at, f: 500, kind: 'lowpass', q: 0.6, a: 0.004, d: 0.08, v: 0.08 });
}

// A driver's horn: two short beeps, or one long one when they're cross.
export function honk({ at, cross = false }: { at: XZ; cross?: boolean })
{
    const beep = (time: number, hold: number) =>
    {
        tone({ at, t: time, f: 392, type: 'square', lp: 1400, a: 0.01, hold, d: 0.05, v: 0.05 });
        tone({ at, t: time, f: 494, type: 'square', lp: 1400, a: 0.01, hold, d: 0.05, v: 0.045 });
    };

    if (cross)
    {
        beep(0, 0.5);
    }
    else
    {
        beep(0, 0.07);
        beep(0.16, 0.07);
    }
}

export function shipHorn({ at, long = true }: { at: XZ; long?: boolean })
{
    if (!audioContext() || !brass)
    {
        return;
    }

    const sends: [AudioNode, number][] = [[waterEcho(), 0.35]];
    const  hold                        = long ? 1.4 : 0.35;

    for (const [item, value] of [[110, 0.08], [130.8, 0.065]])
    {
        for (const detune of [-7, 7])
        {
            tone({ at, sends, f: item, wave: brass, scoop: 0.95, detune, lp: 1000, q: 0.7, a: 0.09, hold, d: 0.6, v: value * 0.7 });
        }
    }
}

let brass: PeriodicWave | null = null;
onAudio(() =>
{
    const count = 14;
    const  re   = new Float32Array(count + 1);
    const  im   = new Float32Array(count + 1);

    for (let index = 1; index <= count; index++)
    {
        im[index] = 1 / index ** 0.9;
    }

    brass = audioContext()!.createPeriodicWave(re, im);
});

let echo: ConvolverNode | null = null;

function waterEcho()
{
    if (echo)
    {
        return echo;
    }

    const audio  = audioContext()!;
    const  count = Math.floor(audio.sampleRate * 2.6);
    const  ir    = audio.createBuffer(2, count, audio.sampleRate);

    for (let ch = 0; ch < 2; ch++)
    {
        const values = ir.getChannelData(ch);
        const  slap  = Math.floor(audio.sampleRate * (0.32 + ch * 0.03));
        let lp       = 0;

        for (let i = 0; i < count; i++)
        {
            lp += 0.15 * (rnd() * 2 - 1 - lp);
            values[i] = lp * (1 - i / count) ** 3;
        }

        for (let i = 0; i < WATER_ECHO_STEP_COUNT; i++)
        {
            values[slap + i] += 0.5 * (rnd() * 2 - 1) * (1 - i / 2400) ** 2;
        }
    }

    echo = audio.createConvolver();
    echo.buffer = ir;
    echo.connect(buses.sfx);

    return echo;
}

onBroken(bus =>
{
    if (bus === 'sfx' && echo)
    {
        echo.disconnect();
        echo = null;
    }
});

export function boop(at: XZ)
{
    tone({ at, f: deg(4, 1), f2: deg(4), a: 0.012, d: 0.16, v: 0.16 });
    tone({ at, f: 160, f2: 110, type: 'triangle', a: 0.01, d: 0.1, v: 0.1 });
}

export function click()
{
    tone({ f: 1400, f2: 900, d: 0.025, v: 0.04 });
}

document.addEventListener('click', event =>
{
    if ((event.target as Element | null)?.closest?.('button'))
    {
        click();
    }
});

export function sceneIn()
{
    tone({ f: 180, f2: 60, a: 0.06, d: 1.3, v: 0.14 });
    noise({ f: 480, q: 0.5, a: 0.08, d: 1.1, v: 0.045 });
}

export function shoveSound()
{
    tone({ f: 125, f2: 72, type: 'triangle', a: 0.008, d: 0.22, v: 0.26 });
    noise({ f: 1300, q: 1, a: 0.008, d: 0.06, v: 0.12 });
}

export function slowSound()
{
    tone({ f: 170, f2: 70, a: 0.06, d: 1.3, v: 0.12 });
    noise({ f: 600, f2: 1500, q: 0.9, a: 0.08, d: 1.3, v: 0.06 });
    tone({ t: 1.35, f: 1250, f2: 1650, type: 'triangle', a: 0.01, d: 0.3, v: 0.09 });
    tone({ t: 1.37, f: 1900, f2: 2200, a: 0.01, d: 0.22, v: 0.035 });
}

export function swooshSound()
{
    noise({ f: 2200, f2: 500, q: 0.8, a: 0.02, d: 0.22, v: 0.1 });
    tone({ f: 260, f2: 120, a: 0.02, d: 0.2, v: 0.05 });
}

export function throwSound(other: number)
{
    if (other === 0)
    {
        tone({ f: 105, f2: 70, type: 'triangle', a: 0.008, d: 0.18, v: 0.22 });
        noise({ f: 450, kind: 'lowpass', q: 0.7, a: 0.008, d: 0.09, v: 0.1 });

        return;
    }

    tone({ f: 95, f2: 50, type: 'triangle', a: 0.01, d: other > 1 ? 0.7 : 0.5, v: other > 1 ? 0.4 : 0.32 });
    noise({ f: 900, q: 0.6, a: 0.01, d: other > 1 ? 0.3 : 0.2, v: other > 1 ? 0.2 : 0.14 });
}
