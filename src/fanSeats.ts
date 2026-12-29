import { CanvasTexture, Color, Sprite, SpriteMaterial, Vector3 } from 'three';
import { CY, placeBuilt, places, RING } from './cellar';
import { BAR_PAD, BAR_SPOTS, FLOOR, fromBar, GONG_PAD, TUNNELS, WATCH } from './ecs/cellarPlan';
import { PARKAS } from './characters';
import { currentFight, REACH } from './fight';
import { ARENA } from './layout';
import { scene } from './render';
import { CHAMP } from './rikishi';
import { LEAST_WORDS } from './speech';
import { Expression, type Feeling } from './moods';
import type { XZ } from './util';
import { BOSS_COLOR, CLEAR, CROWD, LINE_FOR_RND_THRESHOLD, MAX_FANS, OURS, ROUTE_FAN2_Y_THRESHOLD, ROUTE_STEP_COUNT, SEAT_GAP, STEP_STEP_COUNT, inArena, inBox, navMap, spots, venueKey, wayAround } from './fanPaths';
import { LOOKS } from './swarm/kinds';
import type { Speech } from './swarm';

interface Seat { x: number; z: number; y: number; face: number; from: XZ }
const seatCache = new Map<string, Seat[]>();

function seatsFor(count2: number)
{
    const key         = `${count2}|${venueKey()}`;
    const cachedSeats = seatCache.get(key);
    let out: Seat[]   = [];

    if (cachedSeats)
    {
        return cachedSeats;
    }

    const { boxes } = navMap();
    const pads      = [BAR_PAD, GONG_PAD, WATCH];
    const facing    = (x: number, z: number) => Math.atan2(RING.x - x, RING.z - z);

    const collectMap = (): Seat[] =>
    {
        const selected = places.filter(placeBuilt);

        return selected.map(pl =>
        {
            // step out from the stand, the way the seat faces, to the floor in front of it (or from behind a chair by the ring)
            const step = (dir: number) =>
            {
                const at = { x: pl.pos.x, z: pl.pos.z };

                for (let index2 = 0; index2 < STEP_STEP_COUNT && inBox(at, boxes, CLEAR); index2++)
                {
                    at.x += Math.sin(pl.h) * 0.1 * dir;
                    at.z += Math.cos(pl.h) * 0.1 * dir;
                }

                return at;
            };

            const ahead = step(1);
            const from  = inBox(ahead, boxes, CLEAR) || !inArena(ahead) ? step(-1) : ahead;

            return { x: pl.pos.x, z: pl.pos.z, y: pl.pos.y - CY, face: pl.h, from };
        });
    };

    const benches: Seat[] = collectMap();
    const free            = (x: number, z: number) => !inBox({ x, z }, boxes, CLEAR + 0.05)
    && !(x > FLOOR.x0 - 0.3 && x < FLOOR.x1 + 0.3 && z > FLOOR.z0 - 0.3) && fromBar({ x, z }) > CROWD.r1 + 0.45
    && !pads.some(pad => Math.hypot(x - pad.x, z - pad.z) < pad.r + 0.35);
    let floor: Seat[] = [];
    const want        = count2 - benches.length;

    addEast();

    seatCache.set(key, out);

    return out;

    function addEast()
    {
        for (let gap = 0.9; want > 0 && gap >= SEAT_GAP - 1e-9; gap -= 0.05)
        {
            floor = [];

            { let row = 0;

                for (let  z = ARENA.z0 + 0.5; z <= ARENA.z1 - 0.5; row++, z += gap * 0.87)
                {
                    for (let x = ARENA.x0 + 0.5 + (row % 2 ? gap / 2 : 0); x <= ARENA.x1 - 0.5; x += gap)
                    {
                        if (free(x, z))
                        {
                            floor.push({ x, z, y: 0, face: facing(x, z), from: { x, z } });
                        }
                    }
                }
            }

            if (floor.length >= want)
            {
                break;
            }
        }

        floor.sort((seat2, second) => Math.hypot(seat2.x - RING.x, seat2.z - RING.z) - Math.hypot(second.x - RING.x, second.z - RING.z));
        const east   = (seat2: Seat, second: Seat) => second.x - seat2.x;
        const chosen = floor.slice(0, Math.max(0, count2 - benches.length)).sort(east);
        out = [...benches.filter(second => second.x >= RING.x).sort(east), ...chosen, ...benches.filter(second => second.x < RING.x).sort(east)];

        if (!out.length)
        {
            out.push({ x: RING.x, z: RING.z + 5, y: 0, face: Math.PI, from: { x: RING.x, z: RING.z + 5 } });
        }
    }
}

const room = () => seatsFor(MAX_FANS).length;

export interface Fan {
    x: number; z: number; y: number; h: number; way: XZ[]; seat: Seat | null; spot: XZ; routed: boolean; out: boolean;
    c: Color; t: number; key: number; speed: number; beat: number; ph: number; react: number;

    via: XZ | null; due: number;

    look: number; step: number; sit: number;
    face: Expression;
}
export const fans    = new Map<number, Fan>();
const PALETTE        = PARKAS.map(color2 => new Color(color2));
export const figures = (count2: number) => (count2 > MAX_FANS ? Math.ceil(count2 / 2) : count2);

const hash = (factor: number, i: number) =>
{
    const sine = Math.sin(factor * 12.9898 + i * 78.233) * 43758.5453;

    return sine - Math.floor(sine);
};

const tunnelOf = (factor: number) => TUNNELS[Math.floor(hash(factor, 10) * TUNNELS.length)];

export function sync()
{
    const right = currentFight().rush;
    const bout2 = currentFight().bout;
    const prep  = bout2.phase === 'prep';
    const want  = new Map<number, { c: Color; seat: Seat | null; spot: XZ; due: number }>();

    let seats: Seat[] = [];
    let floor: XZ[]   = [];

    applyBout2();

    // the last bout's fans go home
    for (const [factor, fan2] of fans)
    {
        if (want.has(factor))
        {
            continue;
        }

        // (at a walk: no longer due anywhere, so nothing hurries them)
        if (!fan2.out)
        {
            fan2.out = true;
            fan2.due = -1;
            fan2.via = null;
            go({ fan2, seat: null, spot: tunnelOf(factor).deep, delay: hash(factor, 1) * 1.2 });
        }
        else if (fan2.routed && !fan2.way.length)
        {
            fans.delete(factor);
        }
    }

    applyWidth2();

    function applyBout2()
    {
        const crowdOf = (count2: number) =>
        {
            seats = seatsFor(count2);
            floor = spots(count2);
        };

        const place = ({ key, index: i, mine, theirsAt, color: color2, at = theirsAt, due = -1 }: { key: number; index: number; mine: boolean; theirsAt: number; color: Color; at?: number; due?: number }) =>
        {
            let seat: Seat | null;

            const chooseSeat = (): Seat | null =>
            {
                if (mine)
                {
                    return seats[Math.min(i, seats.length - 1)];
                }

                if (prep)
                {
                    return null;
                }

                return seats[Math.max(0, seats.length - 1 - theirsAt)];
            };

            if (right)
            {

                seat = !mine && prep && at < floor.length ? null : seats[Math.min(i, seats.length - 1)];
            }
            else
            {
                seat = chooseSeat();
            }

            want.set(key, { c: color2, seat, spot: seat ?? floor[Math.min(at, floor.length - 1)], due });
        };

        if (right)
        {
            const count2 = Math.min(figures(right.n), room());
            const ours   = Math.min(count2, Math.round(right.turned * count2 / right.n));

            if (count2 > 0)
            {
                crowdOf(count2);
            }

            for (let i = 0; i < count2; i++)
            {
                place({ key: -1 - (bout2.n * 10000 + i), index: i, mine: i < ours, theirsAt: i - ours, color: i < ours ? OURS : BOSS_COLOR, at: i });
            }
        }
        else
        {
            const count3 = Math.max(bout2.crowd, bout2.came);
            const out    = prep ? bout2.came : bout2.fed;

            if (out > 0)
            {
                crowdOf(count3);
            }

            for (let i = 0; i < out; i++)
            {
                const mine = i < bout2.fed;
                const due  = mine ? -1 : (currentFight().queue[i - bout2.fed] ?? -1) + REACH;
                place({ key: bout2.n * 10000 + i, index: i, mine, theirsAt: i - bout2.fed, color: mine ? OURS : PALETTE[(i * 7) % PALETTE.length], at: i - bout2.fed, due });
            }
        }
    }

    function applyWidth2()
    {
        for (const [factor2, width2] of want)
        {
            let fan3 = fans.get(factor2);

            if (!fan3)
            {
                fan3 = {
                    ...from(factor2), y:      0, way:    [], seat:   null, spot:   tunnelOf(factor2).deep, routed: true, out:    false, c:      width2.c, t:      0, key:    factor2, via:    null, due:    -1,
                    speed:  0.8 + hash(factor2, 3) * 0.45, beat:   6 + hash(factor2, 4) * 5, ph:     hash(factor2, 5) * 6.28, react:  hash(factor2, 6) * 0.6,
                    look:   Math.floor(hash(factor2, 9) * LOOKS), step:   0, sit:    0, face:   new Expression(),
                };
                fans.set(factor2, fan3);
                go({ fan2: fan3, seat: width2.seat, spot: width2.spot, delay: right ? (Math.abs(factor2) % 60) * 0.03 + hash(factor2, 7) * 0.4 : hash(factor2, 7) * 0.3 });
            }

            fan3.due = width2.due;
            // (fed while the bar's open: up to a spot at it for their bowl, still in their own colour; then to their seat)
            const served = width2.c === OURS && fan3.c !== OURS;

            if (served && prep && !fan3.via)
            {
                fan3.via = spotAtBar(fan3);
            }

            if (!served || !prep)
            {
                fan3.c = width2.c;
                fan3.via = null;
            }

            if (width2.seat !== fan3.seat || width2.spot !== fan3.spot)
            {
                go({ fan2: fan3, seat: width2.seat, spot: width2.spot, delay: width2.seat && !fan3.seat ? hash(factor2, 8) * 0.5 : 0 });
            }
        }
    }
}

function spotAtBar(fan2: Fan)
{
    const busy   = new Map<XZ, number>();
    const count2 = BAR_SPOTS.length;
    const first  = Math.floor(hash(fan2.key, 14) * count2);

    for (const fan3 of fans.values())
    {
        if (fan3.via)
        {
            busy.set(fan3.via, (busy.get(fan3.via) ?? 0) + 1);
        }
    }

    let best = BAR_SPOTS[first];

    for (let j = 1; j < count2; j++)
    {
        const point = BAR_SPOTS[(first + j) % count2];

        if ((busy.get(point) ?? 0) < (busy.get(best) ?? 0))
        {
            best = point;
        }
    }

    return best;
}

function from(factor: number)
{
    const time   = tunnelOf(factor);
    const across = (hash(factor, 2) - 0.5) * 0.8;
    const back   = hash(factor, 11) * 1.2;

    return time.side === 'w'
        ? { x: time.deep.x - back, z: time.deep.z + across, h: Math.PI / 2 }
        : { x: time.deep.x + across, z: time.deep.z - back, h: 0 };
}

// Sends a fan off to a seat (or a spot on the floor), after `delay` seconds; the way's worked out when they set off.
function go({ fan2, seat, spot, delay }: { fan2: Fan; seat: Seat | null; spot: XZ; delay: number })
{
    fan2.seat = seat;
    fan2.spot = spot;
    fan2.routed = false;
    fan2.way = [];
    fan2.t = Math.min(fan2.t, -delay);
}

export function wayLeft(fan2: Fan)
{
    let count2 = 0;

    for (let i = 1; i < fan2.way.length; i++)
    {
        count2 += Math.hypot(fan2.way[i].x - fan2.way[i - 1].x, fan2.way[i].z - fan2.way[i - 1].z);
    }

    return count2;
}

export function route(fan2: Fan)
{
    const start     = { x: fan2.x, z: fan2.z };
    const way: XZ[] = [];

    // (up on a bench, they first step down in front of it)
    if (fan2.y > ROUTE_FAN2_Y_THRESHOLD)
    {
        const { boxes } = navMap();
        const distance  = { ...start };

        for (let index2 = 0; index2 < ROUTE_STEP_COUNT && inBox(distance, boxes, CLEAR); index2++)
        {
            distance.z += distance.z < RING.z ? 0.1 : -0.1;
        }

        way.push(distance);
        start.x = distance.x;
        start.z = distance.z;
    }

    const time   = tunnelOf(fan2.key);
    const to     = fan2.seat ? fan2.seat.from : fan2.spot;
    const across = (hash(fan2.key, 12) - 0.5) * 0.9;
    const inward = hash(fan2.key, 13) * 0.8;
    const mouth  = time.side === 'w' ? { x: time.mouth.x + inward, z: time.mouth.z + across } : { x: time.mouth.x + across, z: time.mouth.z + inward };

    addFan2();

    fan2.way = way;
    fan2.routed = true;

    function addFan2()
    {
        if (!inArena(start))
        {
            way.push(mouth);
            start.x = mouth.x;
            start.z = mouth.z;
        }

        if (fan2.via)
        {
            way.push(...wayAround({ point: start, second: fan2.via }));
            start.x = fan2.via.x;
            start.z = fan2.via.z;
        }

        if (inArena(to))
        {
            way.push(...wayAround({ point: start, second: to }));
        }
        else
        {
            way.push(...wayAround({ point: start, second: mouth }), { ...to });
        }

        if (fan2.seat && (fan2.seat.from.x !== fan2.seat.x || fan2.seat.from.z !== fan2.seat.z))
        {
            way.push({ x: fan2.seat.x, z: fan2.seat.z });
        }
    }
}

// ---------- every frame ----------

// Ways worked out a frame at most, so a boss's whole crowd setting off at once doesn't stall one.
export const ROUTES_A_FRAME = 200;
export const SIT_LEGS       = -1.45;
export const SIT_RATE       = 5;
export const HOME_PACE      = 2.6;
export const RUN            = 6;
// Where the fans who got their bowl this frame were when they did (for tests).
export const turned: (XZ & { key: number })[] = [];
export const shot                             = { hide: null as ((x: number, z: number) => boolean) | null, quiet: false };

export const LINES: Record<string, string[]> = {
    hungry:  ["Where's the chanko??", 'Oi! Soup!', "I'm starving here!", 'Hurry up, chef!', 'Chanko! Chanko!', 'Is this a soup bar or what?'],
    queue:   ['Smells good...', "What's in the pot?", 'Two bowls, quick!', 'Move up!', 'Chanko time!'],
    fed:     ["Now THAT's chanko!", 'Mm, the good stuff', `${CHAMP}! ${CHAMP}!`, 'Worth the wait'],
    turned:  ['Free soup? I switch sides!', `Forget {boss}, I'm with ${CHAMP}`, 'This chanko slaps'],
    boss:    ['{boss} will flatten him!', '{boss}! {boss}!', "Your guy's a pushover", 'Bet it all on {boss}'],
    sit:     ['Here we go!', "My money's on the big guy", 'Sit down in front!'],
    ours:    ['Push him out!', `${CHAMP.toUpperCase()}!`, 'Get him!', 'Throw him!'],
    theirs:  ['{boss}!!', 'Come on, {boss}!', 'Crush him!'],
    won:     ['Told ya!', 'What a fight!', `${CHAMP}! ${CHAMP}!`],
    lost:    ['Rigged!', 'Ugh, my money...', 'Next time...'],
    leaving: ['No chanko, no show', "I'm off", 'Waste of a night'],
};

export function feelingOf({ c: colour, out, seat, via }: Fan): Feeling
{
    const { bout, stall } = currentFight();
    const mine            = colour === OURS;

    switch (bout.phase)
    {
        case 'prep':
            if (seat && !via && mine)
            {
                return 'served';
            }

            return stall.length ? 'waiting' : 'hungry';
        case 'sit': return out ? 'letDown' : 'waiting';
        case 'fight': return 'cheering';
        case 'pay': return mine === bout.win ? 'won' : 'lost';
    }
}

export function lineFor(fan2: Fan): string
{
    const right = currentFight().rush;
    const bout2 = currentFight().bout;
    const mine  = fan2.c === OURS;

    if (fan2.out)
    {
        return bout2.phase === 'sit' ? 'leaving' : 'won';
    }

    return finishBoss();

    function finishBoss()
    {
        if (bout2.phase === 'prep')
        {
            if (fan2.seat && !fan2.via && mine)
            {
                return right ? 'turned' : 'fed';
            }

            if (right && right.walk > 0)
            {
                return 'boss';
            }

            {
                if (!currentFight().stall.length)
                {
                    return 'hungry';
                }

                if (right && rnd() < LINE_FOR_RND_THRESHOLD)
                {
                    return 'boss';
                }

                return 'queue';
            }
        }

        if (bout2.phase === 'sit')
        {
            return 'sit';
        }

        if (bout2.phase === 'fight')
        {
            return mine ? 'ours' : 'theirs';
        }

        return mine === bout2.win ? 'won' : 'lost';
    }
}

let talkSeed     = 11;
export const rnd = () => (talkSeed = (talkSeed * 16807) % 2147483647) / 2147483647;

export const speech: Speech[] = Array.from({ length: 4 }, () =>
{
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const tex    = new CanvasTexture(canvas);
    const sprite = new Sprite(new SpriteMaterial({ map: tex, depthTest: false }));
    sprite.renderOrder = 5;
    sprite.visible = false;
    scene.add(sprite);

    return { s: sprite, c: canvas, tex, fan: null, t: 0, text: '' };
});
// Seconds a bubble stays up, and until the next one.
export const SAY_FOR  = 2.4;
export const LEAST_PX = LEAST_WORDS * 160 / 44;
export const bubbleAt = new Vector3();
