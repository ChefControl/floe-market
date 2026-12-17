import type { Gift } from './ecs/giftPile';
import { BoxGeometry, Group, type Mesh } from 'three';
import { decal, drawTile } from './decals';
import { highBuilt, isHigh, onQuality } from './graphics';
import { at, Build, quietly } from './kit';
import { popIn } from './pop';
import { present } from './propsWorld';
import { bake, mesh, scene, type Part } from './render';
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

const { pile: { gifts } } = presents;
// How many of them are drawn.
let drawn = 0;

const wrapOf   = ({ n }: Gift) => WRAPS[n % WRAPS.length];
const ribbonOf = ({ n }: Gift) => RIBBONS[(n * 2 + (n >> 2)) % RIBBONS.length];

const BOX = new BoxGeometry(1, 1, 1);

function parts(gift: Gift, object: [number, number, number]): [colour: number, Part][]
{
    const [x, y, z]                     = object;
    const rot: [number, number, number] = [0, gift.yaw, 0];
    const cosine                        = Math.cos(gift.yaw);
    const sine                          = Math.sin(gift.yaw);
    const bow                           = (factor: number): Part => ({ geo: BOX, at: [x + factor * 0.035 * cosine, y + gift.h + 0.03, z - factor * 0.035 * sine], rot: [0, gift.yaw, factor * 0.6], scale: [0.07, 0.05, 0.035] });

    return [
        [wrapOf(gift), { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [gift.w, gift.h, gift.d] }],
        [ribbonOf(gift), { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [gift.w + 0.012, gift.h + 0.012, 0.045] }],
        [ribbonOf(gift), { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [0.045, gift.h + 0.012, gift.d + 0.012] }],
        [ribbonOf(gift), bow(1)], [ribbonOf(gift), bow(-1)],
    ];
}

const pile = new Group();
scene.add(pile);
let newest: Group | null = null;

const pileHi = quietly(() => new Group());
scene.add(pileHi);
let newestLo: Group | null = null;
let newestHi: Mesh | null  = null;

function showPile()
{
    const enabled = isHigh();
    pile.visible = !enabled;
    pileHi.visible = enabled;

    if (newestLo)
    {
        newestLo.visible = !enabled;
    }

    if (newestHi)
    {
        newestHi.visible = enabled;
    }
}

showPile();
onQuality(showPile);

function bakeHigh(gs: Gift[], object: [number, number, number])
{
    const build = new Build();

    for (const gift of gs)
    {
        present({ build, width: gift.w, height: gift.h, depth: gift.d, wrap: wrapOf(gift), ribbon: ribbonOf(gift), matrix: at({ x: gift.x - object[0], y: gift.y - object[1], z: gift.z - object[2], ry: gift.yaw }) });
    }

    return build.mesh();
}

function rebuild(upTo: number)
{
    pile.children.forEach(object => (object as Mesh).geometry.dispose());
    pile.clear();
    const byColour = new Map<number, Part[]>();

    for (const gift of gifts.slice(0, upTo))
    {
        for (const [colour, part] of parts(gift, [gift.x, gift.y, gift.z]))
        {
            if (!byColour.has(colour))
            {
                byColour.set(colour, []);
            }

            byColour.get(colour)!.push(part);
        }
    }

    for (const [colour, ps] of byColour)
    {
        pile.add(mesh({ geo: bake(ps), material: colour, x: 0, y: 0, z: 0, cast: true }));
    }

    pileHi.children.forEach(object => (object as Mesh).geometry.dispose());
    pileHi.clear();

    if (!upTo)
    {
        return;
    }

    const hi = quietly(() => bakeHigh(gifts.slice(0, upTo), [0, 0, 0]));

    if (highBuilt)
    {
        pileHi.add(hi);
    }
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
    const added = gifts.length > drawn;
    drawn = gifts.length;

    const folding = !!newest;

    if (newest)
    {
        scene.remove(newest);
        newestLo!.children.forEach(object => (object as Mesh).geometry.dispose());
        newestHi?.geometry.dispose();
        newest = newestLo = newestHi = null;
    }

    // a full pile only needs baking again to fold the last one to pop in back into it
    addGifts();

    if (!silent)
    {
        toast(presents.given === 1 ? 'You left a present at her door' : SNUBS[(presents.given - 2) % SNUBS.length], 'present');
    }

    function addGifts()
    {
        if (silent || !added)
        {
            if (silent || folding)
            {
                rebuild(gifts.length);
            }
        }
        else
        {
            // the newest is its own group, at its base so it grows up out of the pile
            rebuild(gifts.length - 1);
            const gift2 = gifts[gifts.length - 1];
            newest = new Group();
            newest.position.set(gift2.x, gift2.y, gift2.z);
            const lo: Mesh[] = [];

            for (const [colour, part] of parts(gift2, [0, 0, 0]))
            {
                lo.push(mesh({ geo: bake([part]), material: colour, x: 0, y: 0, z: 0, cast: true }));
            }

            [newestLo, newestHi] = quietly(() => [new Group(), bakeHigh([gift2], [gift2.x, gift2.y, gift2.z])]);

            if (!highBuilt)
            {
                newestHi = null;
            }

            newestLo.add(...lo);
            newest.add(newestLo);

            if (newestHi)
            {
                newest.add(newestHi);
            }

            showPile();
            scene.add(newest);
            popIn(newest);
        }
    }
}
