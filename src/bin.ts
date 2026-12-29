import { Group, type Object3D } from 'three';
import { cellar } from './cellar';
import { copyOf, joined, partOf } from './models';
import { standing } from './models/places';
import { BIN_SPOTS, binNear, binToUse, throwAway, type BinSpot } from './ecs/bins';
import { reach } from './ecs/hands';
import { isTouch } from './hint';
import { fly, keepModel } from './holder';
import { keyHeld } from './input';
import { quietly } from './kit';
import { stage } from './layout';
import { player } from './player';
import { scene } from './render';
import { toss as clunk } from './sfx';
import type { TipContent } from './ui';
import { V } from './util';
import { simulation } from './simulation';

const PEDAL_DIP = 0.28;

interface Bin {
    spot: BinSpot;
    g:    Group;

    lid:   Group;
    // The pedal that lifts the lid, on a bin that has one that moves.
    pedal: Object3D | null;
    open:  number;
    hold:  number;
}

function pedalBin(group: Group)
{
    const model = quietly(() => copyOf('pedalBin'));
    const cover = partOf(model, 'lid');
    const lid   = quietly(() => new Group());
    lid.position.copy(cover.position);
    cover.removeFromParent();
    cover.position.set(0, 0, 0);
    lid.add(quietly(() => joined(cover)));
    group.add(model, lid);

    return { lid, pedal: partOf(model, 'pedal') };
}

function drum(group: Group)
{
    group.add(standing('rustyDrum'));

    return { lid: quietly(() => new Group()), pedal: null };
}

// How each of them looks, in the order of BIN_SPOTS.
const LOOKS = [
    { make: pedalBin, turn: 0.75 },
    { make: pedalBin, turn: Math.PI / 2 },
    { make: pedalBin, turn: Math.PI / 2 },
    { make: drum, turn: 0.6 },
    { make: drum, turn: 1.6 },
];

export const BINS: Bin[] = BIN_SPOTS.map((spot, i) =>
{
    const { make, turn } = LOOKS[i];
    const group          = new Group();
    group.position.copy(spot);
    group.rotation.y = turn;
    const { lid, pedal } = make(group);
    (spot.down ? cellar : scene).add(group);

    return { spot, g: group, lid, pedal, open: 0, hold: 0 };
});

function binHere()
{
    const spot = binNear(simulation.places, simulation.player);

    return spot && BINS[BIN_SPOTS.indexOf(spot)];
}

export const mayPick = ({ inside }: { inside: boolean }) => reach(simulation.hands, inside);

export function toss()
{
    const spot = binToUse(simulation);

    if (!spot)
    {
        return;
    }

    const { x, y, z } = spot;
    const thrown      = simulation.hands.arms.landed.slice().reverse();

    for (const [i, goods] of thrown.entries())
    {
        const mesh2 = keepModel(goods);
        fly({ object: mesh2, toFn: () => V(x, y + 0.8, z), dur: 0.28 + i * 0.015, arc: 0.5, done: () => scene.remove(mesh2) });
    }

    throwAway(simulation);
    player.back.layout(player.h);
    BINS[BIN_SPOTS.indexOf(spot)].hold = 0.7;
    clunk(spot);
}

const TIP: TipContent = { name: 'Bin', desc: isTouch() ? "Tap Toss to throw away what you're carrying" : "Press E to throw away what you're carrying" };
// The bin's tip, when the player's at one with something in their arms.
export const binTip = () => (player.back.totalCount && binHere() ? TIP : null);

// ---------- every frame ----------
const btn   = document.getElementById('toss')!;
const touch = isTouch();
btn.addEventListener('pointerdown', event =>
{
    event.preventDefault();
    toss();
});
btn.addEventListener('contextmenu', event => event.preventDefault());
let wasE = false;

export function updBins(dt: number)
{
    for (const second of BINS)
    {
        second.g.visible = stage.n >= second.spot.stage;
        second.hold = Math.max(0, second.hold - dt);
        second.open += ((second.hold > 0 ? 1 : 0) - second.open) * Math.min(1, dt * (second.hold > 0 ? 16 : 6));
        second.lid.rotation.x = -second.open * 1.7;

        if (second.pedal)
        {
            second.pedal.rotation.x = second.open * PEDAL_DIP;
        }
    }

    const at   = player.held ? null : binHere();
    const full = player.back.totalCount > 0;
    btn.hidden = !(touch && at && full);
    // E pressed (not held: a held E is for buying, on a tile)
    const enabled = keyHeld('e');

    if (enabled && !wasE && at && full)
    {
        toss();
    }

    wasE = enabled;
}
