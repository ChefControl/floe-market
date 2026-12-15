import { Group, MeshBasicMaterial, type Object3D } from 'three';
import { CY, lights, stallTape } from './cellar';
import { MAMA, MAMA_COUNTER as kitShapes, TILL } from './cellarPlan';
import { stallDoor } from './doorway';
import { currentFight, on, restoLevel } from './fight';
import { apart, dice } from './kit';
import { lineShows, lineToMama, mamaLeg } from './bowlLine';
import { level, RESTO, stage } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { updRestoSound } from './restoSound';
import { spotBusy, spotlight } from './spotlight';
import { staging } from './stageView';
import { popText } from './ui';
import { BELT_V, CHUTE, DRESS_CLEARED_LIMIT, DRESS_ST_LIMIT, EATING_DINER_EAT_THRESHOLD, GAP, LAP, LAPS, LIT_THRESHOLD, LOOK_OF_COUNT, LOOK_OF_COUNT_2, LZ1, OPENING, STAGE_OF_COUNT, STAGE_OF_COUNT_2, TAKER_THRESHOLD, TAKER_THRESHOLD_2, UPD_RESTO_CHIPS_LIMIT, UPD_RESTO_STAGE_N_VALUE, UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD, UPD_RESTO_THRESHOLD_LIMIT, along, compute, matrix, type Built } from './diningRoom';

export { resto, OPENING } from './diningRoom';
import './diningFixtures';
import { build } from './diningTables';

let built: Built | null = null;
export interface Ruin { wreck: Group; clearing: Group; patched: Group; mended: Group; closed: Group; crates: number[] }
// ---------- keeping it in step ----------
let made    = false;
let time    = 0;
let due     = 0;
let sending = 0;
let sendT   = 0;
let chips   = 0;
let chipsT  = 0;
let busy    = 0;
let dressed = -1;

on.resto = (bowls, got) =>
{
    // (a bowl down the belt for every few sold: ladled across from the pot onto it, under the floor to her counter)
    sending = Math.min(sending + bowls / 4, 12);
    chips += got;
    busy += bowls;
};

const stageOf = (count: number) =>
{
    const chooseStageOf = () =>
    {
        if (count >= STAGE_OF_COUNT)
        {
            return 3;
        }

        if (count >= STAGE_OF_COUNT_2)
        {
            return 2;
        }

        if (count >= 2)
        {
            return 1;
        }

        return 0;
    };

    return (chooseStageOf());
};

const lookOf = (count: number) =>
{
    const chooseLookOf = () =>
    {
        if (count >= LOOK_OF_COUNT)
        {
            return 2;
        }

        if (count >= LOOK_OF_COUNT_2)
        {
            return 1;
        }

        return 0;
    };

    return (chooseLookOf());
};

// Her light's brightness, as made (none while it's a wreck, a little as it's cleared).
let LIGHT = -1;
const tmp = compute(0, 0, 0);

export const restoShows = () => built && ({
    stage:  stageOf(dressed), mama:   built.mama.visible, says:   built.says.text, diners: built.diners.filter(diner => diner.p.visible).length,
    wreck:  built.ruin.wreck.visible, belt:   mamaLeg(), under:  lineShows(true),
});

function dress({ second, count, up }: { second: Built; count: number; up: boolean })
{
    const st              = stageOf(count);
    const look            = lookOf(count);
    const ruin2           = second.ruin;
    const lit: Object3D[] = [];

    const show = ({ object, on }: { object: Object3D; on: boolean }) =>
    {
        if (on && !object.visible && up)
        {
            lit.push(object);
        }

        object.visible = on;
    };

    // (being cleared, a step a level: the rubble stacked; then the floor patched and the tables up; then the stools)
    const chooseCleared = () =>
    {
        if (st === 1)
        {
            return count - 1;
        }

        if (st > 1)
        {
            return 3;
        }

        return 0;
    };

    const cleared = chooseCleared();
    show({ object: ruin2.wreck, on: st === 0 });
    show({ object: ruin2.clearing, on: st === 1 });
    show({ object: ruin2.patched, on: st === 2 });
    show({ object: ruin2.mended, on: cleared >= 2 && st <= 2 });
    ruin2.closed.visible = st < 2;
    second.tables.forEach((table, i) =>
    {
        show({ object: table.g, on: cleared >= 2 && !(st === 2 && ruin2.crates.includes(i)) });
        table.set.visible = st >= DRESS_ST_LIMIT;
    });
    placeMatrix();

    function placeMatrix()
    {
        show({ object: second.stools, on: cleared >= DRESS_CLEARED_LIMIT });
        second.mama.visible = st >= 2;

        const chooseMaterial = () =>
        {
            if (st < 2)
            {
                return 0;
            }

            if (st === 2)
            {
                return 1;
            }

            return 2;
        };

        second.noren.material = second.norens[chooseMaterial()];
        second.shopNoren.material = second.shopNorens[st < 2 ? 0 : 1];
        second.board.rotation.z = st < 2 ? 0.1 : 0;
        // (the lanterns dark till it opens; her light out while it's a wreck, a little more light in each step it's cleared)
        matrix.paper.emissiveIntensity = st < 2 ? 0 : 0.9;
        matrix.red.emissiveIntensity = st < 2 ? 0 : 1;
        matrix.paper.color.setHex(st < 2 ? 0x6E675A : 0xFFF1D6);
        matrix.red.color.setHex(st < 2 ? 0x5A2620 : 0xE0392B);

        if (LIGHT < 0)
        {
            LIGHT = lights[13].intensity;
        }

        const chooseIntensity = (): number =>
        {
            if (st === 0)
            {
                return 0;
            }

            if (st === 1)
            {
                return LIGHT * (0.15 + 0.15 * cleared);
            }

            return LIGHT;
        };

        lights[13].intensity = chooseIntensity();
        second.looks.forEach((group, i) =>
        {
            show({ object: group, on: st >= DRESS_ST_LIMIT && i <= look });
        });
        second.board.material = second.boards[st >= DRESS_ST_LIMIT && look >= 2 ? 1 : 0];
        second.counter.material = second.counters[st >= DRESS_ST_LIMIT && look >= 2 ? 1 : 0];

        // (and the moment she opens, with the bowl line in to bring her bowls: a word from her)
        if (st >= 2 && !up)
        {
            second.opened = true;
        }
    }

    if (up && st === 2 && !second.opened)
    {
        second.opened = true;
        second.says.say(OPENING);
    }

    // its own close-up, once the arena's is over (two goes, the arena first: cellarLooks.ts)
    if (lit.length)
    {
        spotNext = { on: [second.middle], t: 0, seen: false };
    }
}

let spotNext: { on: Object3D[]; t: number; seen: boolean } | null = null;
// Not with a boss in, nor while a scene has the player (as for the arena's).
const free = () => !currentFight().rush && !player.held && !staging();

export function updResto(dt: number)
{
    if (stage.n !== UPD_RESTO_STAGE_N_VALUE)
    {
        return;
    }

    if (!made)
    {
        made = true;
        built = apart(build, dice(0x4E571));
    }

    const second = built!;
    time += dt;
    // how far it's come, as the arena's been fixed up
    const lv = restoLevel();

    addLast();

    function addLast()
    {
        if (lv !== dressed)
        {
            dress({ second, count: lv, up: dressed >= 0 && lv > dressed });
            dressed = lv;
        }

        // the bowls onto the bowl line, a few a second (her word, too, once it's in for her)
        if (stageOf(dressed) >= 2 && !second.opened && currentFight().slide)
        {
            second.opened = true;
            second.says.say(OPENING);
        }

        sendT -= dt;

        if (sending >= 1 && sendT <= 0)
        {
            sending -= 1;
            sendT = 0.35;
            lineToMama(() =>
            {
                due += 1;
            });
        }

        // the bowls up out of the slot and round the counter: one in as there's room behind the last
        busy *= Math.exp(-dt / 90);

        const collectMap = () =>
        {
            const result = [];

            for (const width of second.bowls.filter(bowl2 => bowl2.d >= 0))
            {
                result.push(width.d);
            }

            return result;
        };

        const last = Math.min(...collectMap(), Infinity);

        if (due >= 1 && last > GAP)
        {
            const free = second.bowls.find(bowl2 => bowl2.d < 0);

            if (free)
            {
                free.d = 0;
                free.o.visible = true;
            }

            due -= 1;
        }
    }

    due = Math.min(due, 8);

    placeBowl2();

    function placeBowl2()
    {
        for (const bowl2 of second.bowls)
        {
            if (bowl2.d < 0)
            {
                continue;
            }

            const was = bowl2.d;
            bowl2.d += BELT_V * dt;
            bowl2.o.position.copy(along(bowl2.d, tmp));

            // someone at the counter takes it as it passes (along its front), if they've finished their last
            if (bowl2.d > CHUTE)
            {
                const at    = (distance: number) => along(distance, compute(0, 0, 0));
                const p0    = at(was);
                const p1    = at(bowl2.d);
                const taker = Math.abs(p1.z - LZ1) < TAKER_THRESHOLD && second.diners.find(diner => diner.p.visible && diner.seat.counter && diner.eat <= 0 && Math.abs(diner.seat.x - p1.x) < TAKER_THRESHOLD_2 && Math.sign(diner.seat.x - p0.x) !== Math.sign(diner.seat.x - p1.x));

                if (taker)
                {
                    taker.eat = 9;
                    bowl2.d = -1;
                    bowl2.o.visible = false;
                    continue;
                }
            }

            if (bowl2.d > CHUTE + LAP * LAPS)
            {
                bowl2.d = -1;
                bowl2.o.visible = false;
            }
        }
    }

    // the diners, once it's open: as many in as it's been busy (a couple of regulars always), eating
    placePlaceSpotNext();

    function placePlaceSpotNext()
    {
        const count = stageOf(restoLevel()) < 2 ? 0 : Math.min(second.diners.length, 2 + Math.round(busy / 8));
        placeSpotNext();

        function placeSpotNext()
        {
            second.diners.forEach((diner, i) =>
            {
                const want = i < count;

                if (want !== diner.p.visible)
                {
                    diner.p.visible = want;

                    if (want)
                    {
                        popIn(diner.p);
                    }
                }

                if (!want)
                {
                    return;
                }

                if (!diner.p.upToDate)
                {
                    diner.p.redress();

                    for (const left of diner.p.legs)
                    {
                        left.rotation.x = -1.45;
                    }
                }

                diner.t += dt;
                diner.eat -= dt;
                const eating = diner.eat > 0 && (!diner.seat.counter || diner.eat < EATING_DINER_EAT_THRESHOLD);
                diner.p.arms[0].rotation.x = eating ? -1.9 + Math.sin(diner.t * 9) * 0.3 : -0.7;
                diner.p.arms[1].rotation.x = -0.7;
                diner.p.body.scale.y = 1 + Math.sin(diner.t * 2.4) * 0.012;
            });
            // Mama: breathing, an eye on whoever's at her counter
            const pp = player.g.position;
            second.mama.watch = level.down && Math.abs(pp.x - MAMA.x) < UPD_RESTO_THRESHOLD_LIMIT && pp.z > RESTO.z0 && pp.z < RESTO.z1 + 0.5 ? pp : null;
            second.mama.update(dt);
            second.says.upd(dt);
            updRestoSound({ dt, open: stageOf(restoLevel()) >= 2, busy: Math.min(1, busy / 60) });

            if (spotNext)
            {
                spotNext.t += dt;

                if (spotBusy())
                {
                    spotNext.seen = true;
                }
                else if (spotNext.seen || spotNext.t > 1)
                {
                    if (free())
                    {
                        spotlight(spotNext.on, { close: 0.72, when: free });
                    }

                    spotNext = null;
                }
            }

            // chips over the till, a second's worth at a time
            chipsT -= dt;

            if (chipsT <= 0)
            {
                chipsT = 1;

                if (chips > 0 && level.down)
                {
                    popText(`+🐡 ${chips < UPD_RESTO_CHIPS_LIMIT ? chips.toFixed(1).replace(/\.0$/, '') : Math.round(chips)}`, { x: TILL.x, y: CY + kitShapes.h + 0.6, z: TILL.z });
                }

                chips = 0;
            }
        }

        const torn = currentFight().den.way || stallDoor.torn;
        second.tapeWhole.visible = !torn;
        second.tapeTorn.visible = torn;
        stallTape.up = !torn;
        const swing = torn ? 1.25 : 0.55;
        second.stallB.rotation.y += (swing - second.stallB.rotation.y) * Math.min(1, dt * 5);
        const lit = stallDoor.flicker <= 0 || Math.floor(time * 14) % 3 === 0 || Math.sin(time * 61) > LIT_THRESHOLD;
        second.bulb.material = lit ? second.bulbOn : second.bulbOff;
        second.leak.visible = currentFight().beaten >= 2 && stallDoor.open < UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD;
        (second.leak.material as MeshBasicMaterial).opacity = 0.3 + 0.12 * Math.sin(time * 2.1);
    }
}
