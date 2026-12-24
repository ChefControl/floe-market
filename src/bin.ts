import { BackSide, CylinderGeometry, FrontSide, Group, MeshLambertMaterial, type Object3D, TorusGeometry } from 'three';
import { cellar } from './cellar';
import { BIN_SPOTS, binNear, binToUse, throwAway, type BinSpot } from './ecs/bins';
import { reach } from './ecs/hands';
import { isTouch } from './hint';
import { fly, keepModel } from './holder';
import { keyHeld } from './input';
import { stage } from './layout';
import { player } from './player';
import { G, mesh, scene } from './render';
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

const part = ({ group, geo, color: color2, x, y, z, sx, sy, sz }: { group: Group; geo: Parameters<typeof mesh>[0]['geo']; color: number; x: number; y: number; z: number; sx: number; sy: number; sz: number }) =>
{
    const mesh2 = mesh({ geo, material: color2, x, y, z, cast: true });
    mesh2.scale.set(sx, sy, sz);
    group.add(mesh2);

    return mesh2;
};

function hinge(group: Group, y: number, distance: number)
{
    const lid = new Group();
    lid.position.set(0, y, -distance / 2);
    group.add(lid);

    return lid;
}

function pedal(group: Group)
{
    const STEEL = 0xB8C0C8;
    group.add(mesh({ geo: new CylinderGeometry(0.27, 0.25, 0.72, 16), material: STEEL, x: 0, y: 0.36, z: 0, cast: true }));
    part({ group, geo: G.cyl, color: 0x8A939C, x: 0, y: 0.06, z: 0, sx: 0.27, sy: 0.06, sz: 0.27 });
    part({ group, geo: G.box, color: 0x5A626A, x: 0, y: 0.05, z: 0.3, sx: 0.16, sy: 0.03, sz: 0.1 });
    const lid = hinge(group, 0.73, 0.54);
    part({ group: lid, geo: G.cyl, color: 0xD0D6DC, x: 0, y: 0.02, z: 0.27, sx: 0.28, sy: 0.04, sz: 0.28 });
    part({ group: lid, geo: G.cyl, color: 0x8A939C, x: 0, y: 0.05, z: 0.27, sx: 0.06, sy: 0.03, sz: 0.06 });

    return lid;
}

function drum(group: Group)
{
    const RUST   = 0x8E4A2E;
    const right  = 0.32;
    const height = 0.9;
    group.add(mesh({ geo: new CylinderGeometry(right, right, height, 18, 1, true), material: new MeshLambertMaterial({ color: RUST, side: FrontSide }), x: 0, y: height / 2, z: 0, cast: true }));
    group.add(mesh({ geo: new CylinderGeometry(right - 0.01, right - 0.01, height - 0.02, 18, 1, true), material: new MeshLambertMaterial({ color: 0x24140E, side: BackSide }), x: 0, y: height / 2, z: 0 }));
    group.add(mesh({ geo: new CylinderGeometry(right - 0.01, right - 0.01, 0.02, 18), material: 0x1A0E0A, x: 0, y: 0.12, z: 0 }));
    // its rolled rim, and the ribs round it
    const rim = mesh({ geo: new TorusGeometry(right, 0.022, 5, 20), material: 0x6E3A24, x: 0, y: height, z: 0 });
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    for (const y of [0.3, 0.6])
    {
        const mesh2 = mesh({ geo: new TorusGeometry(right + 0.005, 0.02, 5, 18), material: 0x5E2E1C, x: 0, y, z: 0 });
        mesh2.rotation.x = Math.PI / 2;
        group.add(mesh2);
    }

    part({ group, geo: G.box, color: 0xC9A23A, x: 0, y: 0.62, z: right, sx: 0.22, sy: 0.12, sz: 0.01 });
    // rubbish in the bottom: a crumpled paper, a fish bone, a chopstick
    part({ group, geo: G.sphere, color: 0xE8E4D8, x: -0.08, y: 0.17, z: 0.05, sx: 0.07, sy: 0.05, sz: 0.07 });
    part({ group, geo: G.box, color: 0xD9D2C0, x: 0.08, y: 0.15, z: -0.06, sx: 0.16, sy: 0.02, sz: 0.03 });
    part({ group, geo: G.box, color: 0xB08A5A, x: 0, y: 0.15, z: 0.1, sx: 0.02, sy: 0.02, sz: 0.22 }).rotation.y = 0.7;
    // the lid, leaning on its side
    const lid = part({ group, geo: G.cyl, color: 0x5E2E1C, x: right + 0.1, y: 0.3, z: 0.1, sx: 0.34, sy: 0.03, sz: 0.34 });
    lid.rotation.set(0.15, 0, Math.PI / 2 - 0.25);

    return hinge(group, height, 0.64);
}

// How each of them looks, in the order of BIN_SPOTS.
const LOOKS = [
    { make: pedal, turn: -0.4 },
    { make: pedal, turn: Math.PI / 2 },
    { make: pedal, turn: Math.PI / 2 },
    { make: drum, turn: 0.6 },
    { make: drum, turn: 1.6 },
];

export const BINS: Bin[] = BIN_SPOTS.map((spot, i) =>
{
    const { make, turn } = LOOKS[i];
    const group          = new Group();
    group.position.copy(spot);
    group.rotation.y = turn;
    const lid = make(group);
    (spot.down ? cellar : scene).add(group);

    return { spot, g: group, lid, pedal: null, open: 0, hold: 0 };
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
