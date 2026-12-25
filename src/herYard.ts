import { Group, MeshBasicMaterial, type Object3D } from 'three';
import { HER_DOOR, HER_WALL, RAIN_PAD } from './ecs/home';
import { chimney } from './fx';
import { apart, dice, seasonLayer } from './kit';
import { HOUSE_PATH_Z, YARD } from './layout';
import { placed, plainerOnLow, type Spot, standing, still } from './modelPlaces';
import { copyOf, type Finished, joined, meshesOf, partOf, pieceOf, type Solid } from './models';
import { scene } from './render';
import { shelter, SNOWY } from './season';
import { card, halo, noShine, shineMesh } from './shine';
import { FY, V } from './util';
import { treeGroup } from './world';

const HOUSE  = { ...HER_DOOR, w: 4, d: 5.6, h: 2.5 };
const SMOKE  = { x: 0.88, y: 4.5, z: -1.4 };
const GROUND = -0.02;

// The fence stands just outside where the player may walk.
const FENCE = { x: YARD.x0 - 0.45, z0: YARD.z0 - 0.45, z1: YARD.z1 + 0.45 };
const GATE  = { z0: HOUSE_PATH_Z - 0.55, z1: HOUSE_PATH_Z + 0.55 };
const PANEL = 1.1;

const POSTS = [[FENCE.z0], [GATE.z0], [GATE.z1], [FENCE.z1]].map(([z]): Spot => ({ x: FENCE.x, y: FY, z }));

// A panel's outside is on its +z side, and it runs along +x from its left end.
const NORTH = Math.PI;
const SOUTH = 0;
const WEST  = -Math.PI / 2;

interface Row { x: number; z: number; turn: number; length: number; panels: number }

const ACROSS = HER_WALL - FENCE.x;

const ROWS: Row[] = [
    { x: FENCE.x, z: FENCE.z1, turn: SOUTH, length: ACROSS, panels: 5 },
    { x: HER_WALL, z: FENCE.z0, turn: NORTH, length: ACROSS, panels: 5 },
    { x: FENCE.x, z: FENCE.z0, turn: WEST, length: GATE.z0 - FENCE.z0, panels: 2 },
    { x: FENCE.x, z: GATE.z1, turn: WEST, length: FENCE.z1 - GATE.z1, panels: 2 },
];

const LUCK       = 0x4E27A;
const SHINE_LUCK = 0x5419C;

const LAMP    = { x: RAIN_PAD.x, y: FY, z: FENCE.z0 + 0.24 };
const LANTERN = V(LAMP.x, FY + 2.4, LAMP.z + 0.44);
const POOL    = { across: V(1.9, 0, 0), up: V(0, 0, -1.7), power: 0.85, cover: 1 };
const SPILL   = { across: V(2.4, 0, 0), up: V(0, 0, -1.5), power: 0.35, cover: 1 };
// Her windows on the side that the camera sees.
const PANES     = [{ x: HOUSE.x - 0.85, y: FY + 1.35, z: HOUSE.z + 2.84 }, { x: HOUSE.x + 0.85, y: FY + 1.35, z: HOUSE.z + 2.84 }];
const PANE_GLOW = { across: V(0.85, 0, 0), up: V(0, 0.8, 0), power: 0.55 };

apart(() =>
{
    scene.add(
        lit('herHouse', 'windows', { x: HOUSE.x, y: FY, z: HOUSE.z, turn: WEST }),
        // Its foot stands clear of the fence, and its lantern hangs over the edge of the circle.
        lit('streetLamp', 'glass', LAMP),
        standing('mailbox', [{ x: FENCE.x - 0.95, y: GROUND, z: HOUSE_PATH_Z + 0.95 }]),
        fence(),
    );
}, dice(LUCK));
scene.add(apart(lamplight, dice(SHINE_LUCK)));

chimney(V(HOUSE.x + SMOKE.x, FY + SMOKE.y, HOUSE.z + SMOKE.z));
scene.add(treeGroup([[30.5, HOUSE_PATH_Z - 3.8, 1.2, 0], [31.2, HOUSE_PATH_Z + 3.2, 1, 0], [24.5, HOUSE_PATH_Z + 5.2, 0.9, 0]]));
shelter({ x0: HER_WALL - 0.4, x1: HER_WALL + HOUSE.w + 0.4, z0: HOUSE.z - HOUSE.d / 2 - 0.3, z1: HOUSE.z + HOUSE.d / 2 + 0.3, top: FY + HOUSE.h + 1.6, on: () => true });

// In the evening her lamp and her windows light the yard too.
function lamplight()
{
    const shine = noShine();
    halo(shine, { at: LANTERN, reach: 0.8, power: 0.9, cover: 0.85 });
    card(shine, { ...POOL, at: V(LANTERN.x, FY + 0.005, LANTERN.z) });

    for (const { x, y, z } of PANES)
    {
        card(shine, { ...PANE_GLOW, at: V(x, y, z) });
    }

    card(shine, { ...SPILL, at: V(HOUSE.x, 0, HOUSE.z + 3.3) });

    return shineMesh(shine);
}

// Its lamplight is as warm in the rain and at dusk as at noon.
function lit(name: string, glass: string, spot: Spot)
{
    const model   = placed(copyOf(name), spot);
    const pane    = partOf(model, glass) as Solid;
    const { map } = pane.material as Finished;
    pane.material = new MeshBasicMaterial({ name: pane.material.name, map });

    return still([model]);
}

function fence()
{
    const wood  = plainerOnLow(inRows('panel', 'post'), inRows('low', 'post'));
    const snow  = joined(inRows('panelSnow', 'postSnow'));
    const whole = new Group().add(wood);

    for (const mesh of meshesOf(snow))
    {
        mesh.castShadow = false;
        whole.add(seasonLayer(mesh, SNOWY));
    }

    return whole;
}

// The whole fence made of one kind of panel and one kind of post.
function inRows(panel: string, post: string)
{
    const all = new Group();

    for (const row of ROWS)
    {
        addRow(all, row, panel);
    }

    for (const spot of POSTS)
    {
        all.add(placed(pieceOf('picketFence', post), spot));
    }

    return all;
}

function addRow(to: Object3D, { x, z, turn, length, panels }: Row, name: string)
{
    const step = length / panels;

    for (let i = 0; i < panels; i++)
    {
        const panel = placed(pieceOf('picketFence', name), { x: x + Math.cos(turn) * step * i, y: FY, z: z - Math.sin(turn) * step * i, turn });
        panel.scale.x = step / PANEL;
        to.add(panel);
    }
}
