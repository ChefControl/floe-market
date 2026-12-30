import { Sphere, Vector3 } from 'three';
import { groove } from './band';
import { CY, parts } from './cellar';
import { GLASS_AT_REST, glassIn, sitter, stander } from './crowd/figure';
import { AT_BAR, AUDIENCE, BOOTHS, COUPLES, type Drink, type Guest, TALKERS } from './crowd/guests';
import { type Piece, together } from './crowd/together';
import { AUDIENCE_CHAIRS, BAR_STOOLS, BOOTH_SEATS, CHAT, DANCERS, STAGE, WAITER_ROUND } from './ecs/cellarPlan';
import { DEN } from './ecs/floorPlan';
import { Hood } from './family';
import { wear } from './family/wear';
import { dice, quietly } from './kit';

const CROWD_THRESHOLD              = 1.1;
const UPD_CROWD_LAST_BAR_VALUE     = 15;
const UPD_CROWD_DISTANCE_THRESHOLD = 0.05;
const LUCK                         = 0xC10B;
const CHAIR                        = 0.47;
const BOOTH                        = 0.51;
const STOOL                        = 0.85;
const WINE_EVERY                   = 3;
const APART                        = 0.36;
const REST                         = GLASS_AT_REST.sitting;

function shrimp()
{
    const hood                = new Hood();
    const [legLeft, legRight] = hood.legs;

    return wear(hood, 'shrimpWaiter', { head: hood.head, armRight: hood.arms[1], legLeft, legRight });
}

interface Sitter { g: Hood; sip: number; every: number; nod: number; claps: boolean; watch: { x: number; z: number } | null; mate?: Hood; turn: number }
const luck              = dice(LUCK);
const sitters: Sitter[] = [];
const watchStage        = { x: STAGE.x, z: STAGE.z + 0.3 };

const pieces: Piece[] = [];

function seat({ guest, at, height, drink, partial = {} }: { guest: Guest; at: { x: number; z: number; face: number }; height: number; drink: Drink; partial?: Partial<Sitter> })
{
    const { hood, pieces: worn } = quietly(() => sitter(guest, height, drink), luck);
    pieces.push(...worn);
    stand(hood, at);
    const count            = sitters.length;
    const newcomer: Sitter = { g: hood, sip: 2 + (count * 2.9) % 9, every: 8 + (count * 2.3) % 7, nod: [0.08, 0.05, 0.1, 0.03, 0.09, 0.06, 0.07, 0.04][count % 8], claps: true, watch: null, turn: (count * 3.7) % 11, ...partial };
    sitters.push(newcomer);

    return newcomer;
}

function stand(hood: Hood, { x, z, face }: { x: number; z: number; face: number })
{
    hood.position.set(x, CY, z);
    hood.rotation.y = face;
}

const audience: Sitter[] = [];
AUDIENCE.forEach((guest, i) =>
{
    if (guest)
    {
        audience.push(seat({ guest, at: AUDIENCE_CHAIRS[i], height: CHAIR, drink: i % WINE_EVERY === 1 ? 'wine' : 'whisky', partial: { watch: watchStage } }));
    }
});

// (those sat at the same table are together: now and then one turns to the other for a word)
for (const guest of audience)
{
    const mate = audience.filter(second => second !== guest).sort((x, y) => x.g.position.distanceTo(guest.g.position) - y.g.position.distanceTo(guest.g.position))[0];

    if (mate && mate.g.position.distanceTo(guest.g.position) < CROWD_THRESHOLD)
    {
        guest.mate = mate.g;
    }
}

// (in the booths round the walls, facing each other across their tables, talking)
BOOTHS.forEach((pair, index) =>
{
    const placed = pair.map((guest, index2) => (guest ? seat({ guest, at: BOOTH_SEATS[index][index2], height: BOOTH, drink: index2 ? 'wine' : 'whisky', partial: { claps: false } }) : null));

    if (placed[0] && placed[1])
    {
        placed[0].mate = placed[1].g;
        placed[1].mate = placed[0].g;
        placed[1].turn = placed[0].turn + 4;
    }
});
// (three at the bar, sat on the stools either side of where you order, their backs to the room)
const bar = AT_BAR.map(({ stool, guest }) => seat({ guest, at: { ...BAR_STOOLS[stool], face: Math.PI }, height: STOOL, drink: 'whisky', partial: { claps: false, nod: 0.05 } }));

// (the two at the high table by the bar, taking turns)
const talkers = TALKERS.map((guest, index) =>
{
    const { hood, pieces: worn } = quietly(() => stander(guest), luck);
    pieces.push(...worn, glassIn(hood, index ? 'wine' : 'whisky', GLASS_AT_REST.standing));
    stand(hood, index ? CHAT.b : CHAT.a);

    return hood;
});

const dancers = COUPLES.map(guest =>
{
    const { hood, pieces: worn } = quietly(() => stander(guest), luck);
    pieces.push(...worn);

    return hood;
});

const room = new Sphere(new Vector3((DEN.x0 + DEN.x1) / 2, CY + 1, (DEN.z0 + DEN.z1) / 2), Math.hypot(DEN.x1 - DEN.x0, DEN.z1 - DEN.z0) / 2 + 1);
parts.den.add(...sitters.map(({ g: hood }) => hood), ...talkers, ...dancers, ...quietly(() => together(pieces, room), luck));

// (the waiter)
const waiter = quietly(shrimp);
waiter.position.set(WAITER_ROUND[0].x, CY, WAITER_ROUND[0].z);
parts.den.add(waiter);
let leg   = 0;
let next  = 1;
let pause = 0;

const collectMap = () =>
{
    const result = [];

    for (const sitter2 of sitters.filter(sitter2 => !sitter2.claps && !bar.includes(sitter2)))
    {
        result.push(sitter2.g);
    }

    return result;
};

export const crowd = { audience: audience.map(sitter2 => sitter2.g), booths: collectMap(), bar: bar.map(sitter2 => sitter2.g), talkers, dancers, waiter };

let time    = 0;
let clap    = 0;
let lastBar = 0;
let turn    = 0;

export function updCrowd(dt: number)
{
    time += dt;

    // the end of the tune, each time round: a round of applause from the audience
    if (lastBar === UPD_CROWD_LAST_BAR_VALUE && groove.bar === 0)
    {
        clap = 2.6;
    }

    lastBar = groove.bar;
    clap = Math.max(0, clap - dt);

    for (const sitter2 of sitters)
    {
    // a word with whoever they're with now and then (the booths, all the time, taking turns)
        const cycle = sitter2.watch ? 14 : 8;

        const placeSitter2 = () =>
        {
            const into    = (time + sitter2.turn) % cycle;
            const talking = !!sitter2.mate && into < (sitter2.watch ? 2.2 : 3.6);
            sitter2.g.watch = talking ? sitter2.mate!.position : sitter2.watch;
            sitter2.g.talking = talking;

            if (talking && Math.floor((time + sitter2.turn) * 4) !== Math.floor((time + sitter2.turn - dt) * 4))
            {
                sitter2.g.syllable();
            }

            sitter2.g.update(dt);
            sitter2.g.head.rotation.x += groove.beat * sitter2.nod;
            sitter2.sip -= dt;

            if (sitter2.sip < -1.6)
            {
                sitter2.sip += sitter2.every;
            }

            const sip = sitter2.sip < 0 ? Math.sin(Math.PI * -sitter2.sip / 1.6) : 0;

            if (sitter2.claps && clap > 0)
            {
                const factor = Math.min(1, clap / 0.4, (2.6 - clap) / 0.25);
                const open   = Math.abs(Math.sin(time * 17));

                for (const [i, group] of sitter2.g.arms.entries())
                {
                    const sd = i ? 1 : -1;
                    group.rotation.set(REST - factor * 0.45, 0, -sd * factor * (0.78 - 0.28 * open));
                }
            }
            else
            {
                sitter2.g.arms[0].rotation.set(talking ? -0.95 + Math.sin(time * 3.3) * 0.25 : REST, 0, 0.05);
                sitter2.g.arms[1].rotation.set(REST - sip * 1.16, 0, -0.05 - sip * 0.52);
            }
        };

        placeSitter2();
    }

    // the two at the high table: one talking a while, hands going, the other nodding, then the other way about
    const who = Math.floor(time / 4.5) % 2;
    talkers.forEach((hood, index) =>
    {
        const on = index === who;
        hood.talking = on;

        if (on && Math.floor(time * 4) !== Math.floor((time - dt) * 4))
        {
            hood.syllable();
        }

        hood.update(dt);

        if (!on)
        {
            hood.head.rotation.x += Math.max(0, Math.sin(time * 2.4)) * 0.06;
        }

        hood.arms[0].rotation.set(on ? -0.95 + Math.sin(time * 3.1 + index) * 0.3 : -0.25, 0, on ? 0.25 - Math.sin(time * 2.3) * 0.15 : 0.05);
        hood.arms[1].rotation.set(GLASS_AT_REST.standing, 0, -0.1);
    });
    dance(dt);
    // the waiter: from the bar round the tables and the booths, a pause at each
    const hood     = waiter;
    const to       = WAITER_ROUND[next];
    const dx       = to.x - hood.position.x;
    const dz       = to.z - hood.position.z;
    const distance = Math.hypot(dx, dz);

    placeHood();

    function placeHood()
    {
        if (pause > 0)
        {
            pause -= dt;
            leg *= 0.8;
        }
        else if (distance < UPD_CROWD_DISTANCE_THRESHOLD)
        {
            pause = WAITER_ROUND[next].stop ? 1.6 : 0.3;
            next = (next + 1) % WAITER_ROUND.length;
        }
        else
        {
            const step = Math.min(distance, 0.85 * dt);
            hood.position.x += dx / distance * step;
            hood.position.z += dz / distance * step;
            let turnTo = Math.atan2(dx, dz) - hood.rotation.y;
            turnTo = Math.atan2(Math.sin(turnTo), Math.cos(turnTo));
            hood.rotation.y += turnTo * Math.min(1, dt * 8);
            leg += dt * 7;
        }

        hood.update(dt);
        hood.legs.forEach((left, i) =>
        {
            left.rotation.x = Math.sin(leg + i * Math.PI) * 0.45 * (pause > 0 ? 0 : 1);
        });
        hood.arms[1].rotation.x = -Math.sin(leg + Math.PI) * 0.3 * (pause > 0 ? 0 : 1);
    }
}

// Round and round, slowly, facing each other, swaying with the music.
function dance(dt: number)
{
    turn += dt * 0.35;
    dancers.forEach((hood, index) =>
    {
        const at    = DANCERS[index >> 1];
        const angle = turn * (index >> 1 ? -1 : 1) + (index & 1) * Math.PI;
        const x     = at.x + Math.sin(angle) * APART;
        const z     = at.z + Math.cos(angle) * APART;
        hood.position.set(x, CY, z);
        hood.rotation.y = angle + Math.PI;
        hood.update(dt);
        hood.body.rotation.z = groove.sway * 0.07;
        hood.head.rotation.x += groove.beat * 0.03;

        for (const [i, arm] of hood.arms.entries())
        {
            arm.rotation.set(-1.2 + (i === (index & 1) ? -0.25 : 0), 0, (i ? -1 : 1) * 0.35);
        }

        for (const [i, left] of hood.legs.entries())
        {
            left.rotation.x = Math.sin(time * 2.2 + i * Math.PI) * 0.12;
        }
    });
}
