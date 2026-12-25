import type { Gift } from './ecs/giftPile';
import { BufferAttribute, BufferGeometry, Color, Group, Mesh } from 'three';
import { decal, drawTile } from './decals';
import { apart, dice } from './kit';
import { joined, meshesOf, pieceOf, type Solid } from './models';
import { popIn } from './pop';
import { scene } from './render';
import { toast } from './ui';
import { simulation } from './simulation';

export const PRESENT_TIP = { name: 'A present for her', desc: "Maybe she will take me back (she won't)" };

const { presents }   = simulation;
const { tile: spot } = presents;

const drawOn = (context: CanvasRenderingContext2D, width: number, height: number) => drawTile({ context, width, height, progress: { ...spot, icon: '🎁' } });
const tile   = decal(spot.half * 2, drawOn);
tile.mesh.position.set(spot.x, spot.y + 0.012, spot.z);

export function redrawPresentTile()
{
    drawOn(tile.ctx, 256, 256);
    tile.tex.needsUpdate = true;
}

document.fonts?.ready?.then(redrawPresentTile).catch(() =>
{});

const WRAPS   = [0xD8394B, 0x2E9E8F, 0xF2C14E, 0xE58FB4, 0x7B5EA7, 0x3D7CC9, 0xF4F1EA];
const RIBBONS = [0xF2C14E, 0xFFFFFF, 0xD8394B];
const BOXES   = ['box', 'boxDots', 'boxStripes'];

const wrapOf   = ({ n }: Gift) => WRAPS[n % WRAPS.length];
const ribbonOf = ({ n }: Gift) => RIBBONS[(n * 2 + (n >> 2)) % RIBBONS.length];
const boxOf    = ({ n }: Gift) => BOXES[n % BOXES.length];

const MODEL = { width: 0.28, height: 0.225, depth: 0.28 };
// The model's picture is a little grey, so that its edges can be lighter than the paper.
const LIFT       = 1.1;
const SAME_STACK = 0.1;
const LUCK       = 0x61F75;

const { pile: { gifts } } = presents;
// How many of them are drawn.
let drawn = 0;

const pile = apart(() => new Group(), dice(LUCK));
scene.add(pile);
let newest: Group | null = null;

// The picture holds only light and shade: each piece's own colour is in its corners.
const paper = apart(() => (pieceOf('presentBox', 'box') as Solid).material.clone(), dice(LUCK));
paper.vertexColors = true;

const shapes = new Map<string, BufferGeometry>();
const tint   = new Color();

function shapeIn(part: string, colour: number)
{
    const key  = `${part} ${colour}`;
    const kept = shapes.get(key);

    if (kept)
    {
        return kept;
    }

    const shape     = new BufferGeometry().copy((pieceOf('presentBox', part) as Solid).geometry);
    const { count } = shape.attributes.position;
    const colours   = new Float32Array(count * 3);
    tint.setHex(colour);
    // No further than white, or gold turns to lemon.
    tint.multiplyScalar(Math.min(LIFT, 1 / Math.max(tint.r, tint.g, tint.b)));

    for (let i = 0; i < count; i++)
    {
        tint.toArray(colours, i * 3);
    }

    shape.setAttribute('color', new BufferAttribute(colours, 3));
    shapes.set(key, shape);

    return shape;
}

// Without its bow, which only shows where nothing stands on it.
function wrapped(gift: Gift)
{
    const box     = new Mesh(shapeIn(boxOf(gift), wrapOf(gift)), paper);
    const ribbon  = new Mesh(shapeIn('ribbon', ribbonOf(gift)), paper);
    const present = new Group().add(box, ribbon);

    for (const { scale } of [box, ribbon])
    {
        scale.set(gift.w / MODEL.width, gift.h / MODEL.height, gift.d / MODEL.depth);
    }

    present.position.set(gift.x, gift.y, gift.z);
    present.rotation.y = gift.yaw;

    return present;
}

function bowOn(gift: Gift)
{
    const bow = new Mesh(shapeIn('bow', ribbonOf(gift)), paper);
    bow.position.set(gift.x, gift.y + gift.h, gift.z);
    bow.rotation.y = gift.yaw;

    return bow;
}

const madeOf = (some: Gift[]) => apart(() => joined(new Group().add(...some.map(wrapped), ...topOnes(some).map(bowOn))), dice(LUCK));

// The last one put down on each stack.
function topOnes(some: Gift[])
{
    const tops: Gift[] = [];

    for (let i = some.length - 1; i >= 0; i--)
    {
        const gift = some[i];

        if (!tops.some(top => Math.abs(top.x - gift.x) < SAME_STACK && Math.abs(top.z - gift.z) < SAME_STACK))
        {
            tops.push(gift);
        }
    }

    return tops;
}

function rebuild(upTo: number)
{
    empty(pile);

    if (!upTo)
    {
        return;
    }

    pile.add(...madeOf(gifts.slice(0, upTo)).children);
}

function empty(group: Group)
{
    for (const mesh of meshesOf(group))
    {
        mesh.geometry.dispose();
    }

    group.clear();
}

const SNUBS = [
    "She didn't come to the door",
    "The curtains moved. Then they didn't",
    'Her porch light went off',
    "She's seen it. She isn't coming out",
    'Another one for the pile',
];

// Draws the presents left since the last time.
export function showPresents({ silent = false }: { silent?: boolean } = {})
{
    const added   = gifts.length > drawn;
    const folding = !!newest;
    drawn = gifts.length;
    takeNewest();

    if (added && !silent)
    {
        rebuild(gifts.length - 1);
        dropIn(gifts[gifts.length - 1]);
    }
    else if (silent || folding)
    {
        // A full pile only needs making again to take in the last one that popped in.
        rebuild(gifts.length);
    }

    if (!silent)
    {
        toast(presents.given === 1 ? 'You left a present at her door' : SNUBS[(presents.given - 2) % SNUBS.length], 'present');
    }
}

function takeNewest()
{
    if (newest)
    {
        scene.remove(newest);
        empty(newest);
        newest = null;
    }
}

// The newest is a group of its own, at its base, so that it grows up out of the pile.
function dropIn(gift: Gift)
{
    newest = madeOf([{ ...gift, x: 0, y: 0, z: 0 }]);
    newest.position.set(gift.x, gift.y, gift.z);
    scene.add(newest);
    popIn(newest);
}
