import { mayPick } from './bin';
import { BAR_PAD, BIN_PADS, BINS, COUNTER_PAD, type Ing, machineAt, machinePad, type Pad, POT_PAD, WATCH } from './ecs/cellarPlan';
import { CY, KITCHEN_BINS } from './cellar';
import {
    batchBowls, bowlPrice, COUNTER_CAP, LEDGE_CAP, PER_BATCH, POT_CAP, currentFight, fillMachine, ICON, inPot, lineRoom, mach, playerAtPot, STALL_CAP, takeBowl, takeReady,
    toLedge, toStall, doneCount,
} from './fight';
import { cargoOf } from './cargo';
import type { Kind } from './ecs/goods';
import { fly } from './holder';
import { kindOf, newBowl, newCuredFish, newMushroom, newReadyRice, newRice, newFillet } from './items';
import { player } from './player';
import { scene } from './render';
import { barAt, counterAt, ledgeAt, machineSpot } from './ringKitchen';
import { pick, put, toss } from './sfx';
import type { TipContent } from './ui';
import { d2xz, V, type XZ } from './util';
import { simulation } from './simulation';

const CHIPS_VALUE_LIMIT = 10;

const RAW: Record<'rice' | 'fish', Kind> = { rice: 'rice', fish: 'fish' };
export const READY: Record<Ing, Kind>    = { rice: 'rrice', fish: 'cfish', mush: 'mush' };
const MAKE_READY                         = { rice: newReadyRice, fish: newCuredFish, mush: newMushroom };

const STEP = 0.07;
const at   = (point: XZ, pad: Pad) => d2xz(point, pad) < pad.r * pad.r;

function machineHere(point: XZ): { k: Ing; i: number } | null
{
    let best: { k: Ing; i: number } | null = null;
    let bd                                 = Infinity;

    for (const ing2 of inPot())
    {
        const fight = currentFight().lines[ing2].n;

        for (let i = 0; i < fight; i++)
        {
            const pad      = machinePad(ing2, i, fight);
            const distance = d2xz(point, pad);

            if (distance < pad.r * pad.r && distance < bd)
            {
                bd = distance;
                best = { k: ing2, i };
            }
        }
    }

    return best;
}

const REACH = 1.6;

function machinesNear(point: XZ, here: { k: Ing; i: number })
{
    const { k }         = here;
    const fight         = currentFight().lines[k].n;
    const out: number[] = [];

    for (let i = 0; i < fight; i++)
    {
        if (k !== 'mush' || d2xz(point, machinePad(k, i, fight)) < REACH * REACH)
        {
            out.push(i);
        }
    }

    return out.sort((first, second) => d2xz(point, machineAt(k, first)) - d2xz(point, machineAt(k, second)));
}

function handIn(kind: Kind, to: () => ReturnType<typeof V>)
{
    const mesh = player.back.takeKind(kind)!;
    fly({ object: mesh, toFn: to, dur: 0.25, arc: 0.6, done: () => scene.remove(mesh) });
    put();
}

let clunk = 0;

function binSpare()
{
    const ing2 = (Object.keys(READY) as Ing[]).find(i => currentFight().pantry[i] >= LEDGE_CAP && player.back.count(READY[i]));

    if (!ing2)
    {
        return false;
    }

    const mesh   = player.back.takeKind(READY[ing2])!;
    const vector = KITCHEN_BINS[0];
    fly({ object: mesh, toFn: () => V(vector.x, vector.y + 0.8, vector.z), dur: 0.28, arc: 0.6, done: () => scene.remove(mesh) });

    if (clunk <= 0)
    {
        toss(vector);
    }

    clunk = 0.4;

    return true;
}

const { wait } = simulation.hands;

export function cellarWork(point: XZ, dt: number)
{
    wait.pick -= dt;
    wait.drop -= dt;
    clunk -= dt;
    const back = player.back;

    // the dumbwaiter's plates: rice or fish, only as much as the racks (or the barrels) have room for
    for (const factor of ['rice', 'fish'] as const)
    {
        if (!mayPick({ inside: at(point, BIN_PADS[factor]) }))
        {
            continue;
        }

        // (counting what's still flying into their arms)
        while (wait.pick <= 0 && back.hasRoom() && back.all().filter(mesh => kindOf(mesh) === RAW[factor]).length < lineRoom(factor))
        {
            wait.pick += STEP;
            const mesh = factor === 'rice' ? newRice() : newFillet();
            mesh.position.set(BINS[factor].x, CY + 0.7, BINS[factor].z);
            back.receive({ mesh, dur: 0.22, arc: 0.7 });
            pick();
        }
    }

    const here = machineHere(point);

    placePlayer2();

    placePlayer();

    function placePlayer2()
    {
        if (here)
        {
            const { k } = here;
            const take  = mayPick({ inside: true });

            const placeBack = () =>
            {
                for (const i of machinesNear(point, here))
                {
                    const fight = currentFight().lines[k].m[i];

                    while (take && wait.pick <= 0 && fight && doneCount(k, fight) > 0)
                    {
                        const swap = !back.hasRoom();

                        if (swap && (k === 'mush' || !back.count(RAW[k])))
                        {
                            break;
                        }

                        takeReady(k, i);

                        if (swap && fillMachine(k, i))
                        {
                            handIn(RAW[k as 'rice' | 'fish'], () => machineSpot(k, i));
                        }

                        wait.pick += STEP;
                        const mesh2 = MAKE_READY[k]();
                        mesh2.position.copy(machineSpot(k, i));
                        back.receive({ mesh: mesh2, dur: 0.22, arc: 0.7 });
                        pick();
                    }
                }
            };

            placeBack();

            if (k !== 'mush')
            {
                for (const i of machinesNear(point, here))
                {
                    while (wait.drop <= 0 && back.count(RAW[k]) && fillMachine(k, i))
                    {
                        wait.drop += STEP;
                        handIn(RAW[k], () => machineSpot(k, i));
                    }
                }
            }
        }

        // the pot: ready ones onto the ledge, and it cooks while the player's there
        if (at(point, POT_PAD))
        {
            for (const ing2 of inPot())
            {
                while (wait.drop <= 0 && back.count(READY[ing2]) && toLedge(ing2))
                {
                    wait.drop += STEP;
                    handIn(READY[ing2], () => ledgeAt(ing2));
                }
            }

            playerAtPot(dt);
        }
    }

    function placePlayer()
    {
        if (!currentFight().slide && mayPick({ inside: at(point, COUNTER_PAD) }))
        {
            while (wait.pick <= 0 && currentFight().counter.length && (back.hasRoom() || binSpare()))
            {
                wait.pick += STEP;
                const mesh3 = newBowl({ mush: takeBowl()! });
                mesh3.position.copy(counterAt());
                back.receive({ mesh: mesh3, dur: 0.22, arc: 0.7 });
                pick();
            }
        }

        // the soup square: bowls out in the counters' holes for the fans, each flying to its own
        if (at(point, BAR_PAD))
        {
            while (wait.drop <= 0 && back.count('bowl') && currentFight().stall.length < STALL_CAP)
            {
                const mesh4 = back.items.find(x => kindOf(x) === 'bowl');

                if (!mesh4 || !toStall(!!cargoOf(mesh4).mush))
                {
                    break;
                }

                wait.drop += STEP;
                const hole = barAt(currentFight().stall.length - 1);
                handIn('bowl', () => hole);
            }
        }

        if (wait.pick < 0)
        {
            wait.pick = 0;
        }

        if (wait.drop < 0)
        {
            wait.drop = 0;
        }
    }
}

export function stowCarried()
{
    for (const mesh of player.back.takeAll())
    {
        const kind2 = kindOf(mesh);

        if (kind2 === 'bowl')
        {
            if (currentFight().counter.length < COUNTER_CAP)
            {
                currentFight().counter.unshift(!!cargoOf(mesh).mush);
            }
        }
        else
        {
            const ing = (Object.keys(READY) as Ing[]).find(i => READY[i] === kind2);

            if (ing)
            {
                toLedge(ing);
            }
        }

        scene.remove(mesh);
    }
}

const chips = (value: number) => (value < CHIPS_VALUE_LIMIT ? value.toFixed(2).replace(/0$/, '').replace(/\.0$/, '') : Math.round(value).toLocaleString('en-US'));

export function cellarTip(point: XZ): TipContent | null
{
    // (a title and one line of icons and numbers: what's there, and where it goes)
    if (at(point, BIN_PADS.rice))
    {
        const count2 = lineRoom('rice');

        return { name: 'Rice 🌾', desc: count2 ? `→ the drying racks · room for ${count2}` : 'The drying racks are full' };
    }

    if (at(point, BIN_PADS.fish))
    {
        const count3 = lineRoom('fish');

        return { name: 'Fish 🐟', desc: count3 ? `→ the salt barrels · room for ${count3}` : 'The salt barrels are full' };
    }

    const here = machineHere(point);

    if (here)
    {
        const { k, i }    = here;
        const machineKind = mach(k);
        const fight       = currentFight().lines[k].m[i];
        const ready       = fight ? doneCount(k, fight) : 0;
        const going       = k === 'mush' ? 0 : (fight?.items.length ?? 0) - ready;

        return { name: `${machineKind.name} ${i + 1} ${ICON[k]}`, desc: `${ready} ready${k === 'mush' ? '' : ` · ${going} in`} · ${machineKind.cap} per ${machineKind.time} s` };
    }

    return finishBonus();

    function finishBonus()
    {
        if (at(point, POT_PAD))
        {
            const ledge = inPot().map(ing2 => `${ICON[ing2]} ${currentFight().pantry[ing2]}/${PER_BATCH}`).join(' · ');
            const show  = currentFight().bonus.t > 0 ? ` · 🔥 +${currentFight().bonus.pct}%` : '';

            return { name: 'The pot · stand here to cook', desc: `${ledge} → 🍲 ${batchBowls()}${show} · ${currentFight().pot.length}/${POT_CAP} in the pot` };
        }

        if (!currentFight().slide && at(point, COUNTER_PAD))
        {
            return { name: 'Bowls 🍲', desc: `${currentFight().counter.length}/${COUNTER_CAP} → the soup bar` };
        }

        if (at(point, BAR_PAD))
        {
            return { name: 'The soup bar', desc: `${currentFight().stall.length}/${STALL_CAP} out · ${currentFight().queue.length} waiting · a bowl pays 🐡 ${chips(bowlPrice(currentFight().beaten >= 1))}` };
        }

        if (at(point, WATCH))
        {
            return { name: 'The watch spot 👁️', desc: 'Watch the fight up close' };
        }

        return null;
    }
}
