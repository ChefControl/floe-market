import { Group, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry } from 'three';
import { SHOPS } from './ecs/shopPlan';
import { lampPaint } from './farm/lampPaint';
import { glowMats } from './hall';
import { apart, dice } from './kit';
import { SHED_YARD } from './layout';
import { copyIn, copyOf, joined, partOf, type Solid } from './models';
import { inFrontOf, placed, type Spot, standing, still } from './models/places';
import { pointAt } from './pointers';
import { farmIcon, type FarmIcon } from './propsFarm';
import { canvasTex, type Draw, FONT, scene } from './render';

export const SHED_AT = SHOPS[3];

const LUCK   = 0x54ED;
const MIDDLE = { x: -13.85, z: 7.275 };
const DECK   = SHED_YARD.y;

const PLANTERS    = [{ x: 0.3, y: DECK, z: 1.405 }, { x: 1.5, y: DECK, z: 1.405 }];
const RAKE        = { x: -2.15, y: DECK, z: 0.485, lean: -0.16 };
const WHEELBARROW = { x: 0.95, y: 0, z: -1.875 };
const PALLET      = { x: -0.25, y: 0, z: -1.855 };
const SIGN        = { x: -1.85, y: 1.95, z: 0.125, width: 0.98, height: 0.29, lean: -0.45 };
const TAG         = { width: 0.2, height: 0.15, lean: -0.855 };
const LANTERN     = 0xB0250F;

interface Sack { paint?: string; icon: FarmIcon; at: Spot }

const PALLET_TOP = 0.085;

const SACKS: Sack[] = [
    { icon: 'leaves', at: { x: -0.25, y: PALLET_TOP, z: 0, turn: 0.08 } },
    { icon: 'fish', paint: 'blue', at: { x: 0.25, y: PALLET_TOP, z: 0.01, turn: -0.1 } },
    { icon: 'spring', paint: 'cream', at: { x: 0, y: PALLET_TOP + 0.19, z: 0.01, turn: 0.2 } },
];

// Everything here, hidden until the shed opens.
export const shed = new Group();
shed.position.set(MIDDLE.x, 0, MIDDLE.z);
shed.visible = false;
scene.add(shed);

export const sacks: Object3D[] = apart(() => SACKS.map(sackOf), dice(LUCK));

apart(() =>
{
    const house   = copyOf('fertilizerShed');
    const lantern = partOf(house, 'lantern') as Solid;
    const rake    = placed(copyOf('rake'), RAKE);
    rake.rotation.x = RAKE.lean;
    lantern.material = lampPaint(lantern, LANTERN);
    glowMats.push(lantern.material as MeshLambertMaterial);
    shed.add(lantern);
    shed.add(still([house, rake, placed(copyOf('wheelbarrow'), WHEELBARROW), placed(copyOf('pallet'), PALLET)]), standing('seedPlanter', PLANTERS), sign(), ...sacks);
}, dice(LUCK + 1));

// On the south end of the ridge, leaning back to face the camera.
function sign()
{
    const board = copyOf('shedSign');
    const words = written({ ...SIGN, pixels: 256, draw: drawSign });
    inFrontOf(partOf(board, 'panel'), words);

    return placed(new Group().add(joined(board), words), SIGN);
}

function drawSign(context: CanvasRenderingContext2D, width: number, height: number)
{
    farmIcon({ context, kind: 'sprig', x: width * 0.16, y: height / 2, scale: height * 0.8 });
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#4A2A1A';
    context.font = `800 42px ${FONT}`;
    context.fillText('Fertilizer', width * 0.61, height / 2 + 2);
}

function sackOf({ paint, icon, at }: Sack)
{
    const model = paint ? copyIn('compostSack', paint) : copyOf('compostSack');
    const label = written({ ...TAG, pixels: 64, draw: (context, width, height) => farmIcon({ context, kind: icon, x: width / 2, y: height / 2, scale: 40 }) });
    inFrontOf(partOf(model, 'tag'), label);
    const sack = new Group().add(joined(model), label);
    placed(sack, { ...at, x: PALLET.x + at.x, z: PALLET.z + at.z });
    sack.visible = false;

    return sack;
}

function written({ width, height, lean, pixels, draw }: { width: number; height: number; lean: number; pixels: number; draw: Draw })
{
    const { tex } = canvasTex(pixels, Math.round(pixels * height / width), draw);
    const words   = new Mesh(new PlaneGeometry(width, height), new MeshLambertMaterial({ map: tex, transparent: true }));
    words.rotation.x = lean;
    words.receiveShadow = true;

    return words;
}

export function openShed({ silent = false }: { silent?: boolean } = {}): Object3D[]
{
    shed.visible = true;

    if (!silent)
    {
        pointAt({ x: SHED_AT.x, y: SHED_YARD.y, z: SHED_AT.z }, '🌿', () => shed.visible);
    }

    return [shed];
}
