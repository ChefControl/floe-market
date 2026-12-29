// Draws what the player's hands do down in the cellar (src/ecs/cellarHands.ts), and the tips where they stand.
import type { Vector3 } from 'three';
import { BAR_PAD, BIN_PADS, BINS, COUNTER_PAD, LADDER_PAD, type Pad, POT_PAD, WATCH } from './ecs/cellarPlan';
import { CY, KITCHEN_BINS } from './cellar';
import type { Place } from './ecs/cellar';
import { machineHere } from './ecs/cellarHands';
import { batchBowls, bowlPrice, COUNTER_CAP, currentFight, doneCount, ICON, inPot, lineRoom, mach, PER_BATCH, POT_CAP, STALL_CAP } from './fight';
import { fly, keepModel } from './holder';
import { newBowl, newCuredFish, newFillet, newMushroom, newReadyRice, newRice } from './items';
import { player } from './player';
import { scene } from './render';
import { barAt, counterAt, ledgeAt, machineSpot } from './ringKitchen';
import { pick, put, toss } from './sfx';
import type { TipContent } from './ui';
import { d2xz, V, type XZ } from './util';
import { simulation } from './simulation';

const CHIPS_VALUE_LIMIT = 10;
const CLUNK_EVERY       = 0.4;

const MODELS = { rice: newRice, fish: newFillet, rrice: newReadyRice, cfish: newCuredFish, mush: newMushroom };

const { cellar: under } = simulation;
const { watch }         = under;

function spotOf(place: Place): Vector3
{
    switch (place.at)
    {
        case 'bin':
            return V(BINS[place.ing].x, CY + 0.7, BINS[place.ing].z);
        case 'machine':
            return machineSpot(place.ing, place.i);
        case 'ledge':
            return ledgeAt(place.ing);
        case 'counter':
            return counterAt();
        case 'bar':
            return barAt(place.i);
    }
}

watch.picked = (goods, from) =>
{
    const { kind, mush } = goods.cargo;
    const mesh           = kind === 'bowl' ? newBowl({ mush: !!mush }) : MODELS[kind as keyof typeof MODELS]();
    mesh.position.copy(spotOf(from));
    player.back.show(goods, mesh);
    pick();
};

watch.handedIn = (goods, to) =>
{
    const mesh = keepModel(goods);
    const spot = spotOf(to);
    fly({ object: mesh, toFn: () => spot, dur: 0.25, arc: 0.6, done: () => scene.remove(mesh) });
    put();
};

// Seconds until the next thing thrown in the bin is heard.
let clunk = 0;

export const updClunk = (dt: number) =>
{
    clunk -= dt;
};

watch.thrownOut = goods =>
{
    const mesh  = keepModel(goods);
    const [bin] = KITCHEN_BINS;
    fly({ object: mesh, toFn: () => V(bin.x, bin.y + 0.8, bin.z), dur: 0.28, arc: 0.6, done: () => scene.remove(mesh) });

    if (clunk <= 0)
    {
        toss(bin);
    }

    clunk = CLUNK_EVERY;
};

// ---------- tips ----------
const at = (point: XZ, pad: Pad) => d2xz(point, pad) < pad.r * pad.r;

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

    const here = machineHere(under, point);

    if (here)
    {
        const { ing, i }  = here;
        const machineKind = mach(ing);
        const fight       = currentFight().lines[ing].m[i];
        const ready       = fight ? doneCount(ing, fight) : 0;
        const going       = ing === 'mush' ? 0 : (fight?.items.length ?? 0) - ready;

        return { name: `${machineKind.name} ${i + 1} ${ICON[ing]}`, desc: `${ready} ready${ing === 'mush' ? '' : ` · ${going} in`} · ${machineKind.cap} per ${machineKind.time} s` };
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

        if (at(point, LADDER_PAD))
        {
            return { name: 'The ladder 🪜', desc: 'Up to the dock' };
        }

        return null;
    }
}
