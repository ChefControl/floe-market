import { BoxGeometry, Group, type Mesh } from 'three';
import { decal, drawTile } from './decals';
import { highBuilt, isHigh, onQuality } from './graphics';
import { at, Build, quietly } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { popIn } from './pop';
import { present } from './propsWorld';
import { bake, mesh, scene, type Part } from './render';
import { toast } from './ui';
import { FY, type XZ } from './util';
import { simulation } from './simulation';

export const PRESENT = {
    x:    20.3, z:    7.6, half: 0.7, cost: 100, paid: 0, icon: '🎁',
    tip:  { name: 'A present for her', desc: "Maybe she will take me back (she won't)" },
};
const tile = decal(PRESENT.half * 2, (context, width, height) => drawTile({ context, width, height, progress: PRESENT }));
tile.mesh.position.set(PRESENT.x, FY + 0.012, PRESENT.z);

export function redrawPresentTile()
{
    drawTile({ context: tile.ctx, width: 256, height: 256, progress: PRESENT });
    tile.tex.needsUpdate = true;
}

document.fonts?.ready?.then(redrawPresentTile).catch(() =>
{});

export const onPresentTile = (point: XZ) => Math.abs(point.x - PRESENT.x) < PRESENT.half && Math.abs(point.z - PRESENT.z) < PRESENT.half;

const WALL = 24.4;
const CELL = 0.3;
const COLS = [0, 1, 2, 3, 4].map(i => WALL - 0.2 - i * CELL); // against the wall first
const ROWS = [0, 1, 2, 3, 4, 5].map(i => HOUSE_PATH_Z + 0.85 + i * CELL);

const HEART = { c: 1.6, r: 2 };

const TOP     = 2.1;
const WRAPS   = [0xD8394B, 0x2E9E8F, 0xF2C14E, 0xE58FB4, 0x7B5EA7, 0x3D7CC9, 0xF4F1EA];
const RIBBONS = [0xF2C14E, 0xFFFFFF, 0xD8394B];

interface Gift { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; wrap: number; ribbon: number }
// Presents left so far (once the pile's up to the eaves, more are counted but not drawn).
export const presents = { n: 0 };
const gifts: Gift[]   = [];
const heights         = COLS.map(() => ROWS.map(() => 0));

const covers = { x0: WALL, z0: Infinity, z1: -Infinity };

function nextGift(i: number): Gift | null
{
    let color     = -1;
    let radius    = -1;
    let bestScore = Infinity;

    applyHeart();

    if (color < 0)
    {
        return null;
    }

    // Sizes, turns and colours from low-discrepancy sequences: the same pile every load, and no Math.random.
    const apply      = (factor: number) => (i * factor) % 1;
    const width      = 0.22 + apply(0.618034) * 0.12;
    const distance   = 0.22 + apply(0.754878) * 0.12;
    const height2    = 0.15 + apply(0.569840) * 0.15;
    const gift: Gift = {
        x:      COLS[color] + (apply(0.414214) - 0.5) * 0.06, y:      FY + heights[color][radius], z:      ROWS[radius] + (apply(0.302776) - 0.5) * 0.06,
        w:      width, h:      height2, d:      distance, yaw:    (apply(0.7236068) - 0.5) * 0.9, wrap:   WRAPS[i % WRAPS.length], ribbon: RIBBONS[(i * 2 + (i >> 2)) % RIBBONS.length],
    };
    heights[color][radius] += height2;
    covers.x0 = Math.min(covers.x0, COLS[color] - CELL / 2);
    covers.z0 = Math.min(covers.z0, ROWS[radius] - CELL / 2);
    covers.z1 = Math.max(covers.z1, ROWS[radius] + CELL / 2);

    return gift;

    function applyHeart()
    {
        for (let ci = 0; ci < COLS.length; ci++)
        {
            for (let ri = 0; ri < ROWS.length; ri++)
            {
                const height = heights[ci][ri];
                const score  = height + Math.hypot(ci - HEART.c, ri - HEART.r) * 0.16;

                if (height <= TOP && score < bestScore)
                {
                    bestScore = score;
                    color = ci;
                    radius = ri;
                }
            }
        }
    }
}

const BOX = new BoxGeometry(1, 1, 1);

function parts(gift: Gift, object: [number, number, number]): [colour: number, Part][]
{
    const [x, y, z]                     = object;
    const rot: [number, number, number] = [0, gift.yaw, 0];
    const cosine                        = Math.cos(gift.yaw);
    const sine                          = Math.sin(gift.yaw);
    const bow                           = (factor: number): Part => ({ geo: BOX, at: [x + factor * 0.035 * cosine, y + gift.h + 0.03, z - factor * 0.035 * sine], rot: [0, gift.yaw, factor * 0.6], scale: [0.07, 0.05, 0.035] });

    return [
        [gift.wrap, { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [gift.w, gift.h, gift.d] }],
        [gift.ribbon, { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [gift.w + 0.012, gift.h + 0.012, 0.045] }],
        [gift.ribbon, { geo: BOX, at: [x, y + gift.h / 2, z], rot, scale: [0.045, gift.h + 0.012, gift.d + 0.012] }],
        [gift.ribbon, bow(1)], [gift.ribbon, bow(-1)],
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
        present({ build, width: gift.w, height: gift.h, depth: gift.d, wrap: gift.wrap, ribbon: gift.ribbon, matrix: at({ x: gift.x - object[0], y: gift.y - object[1], z: gift.z - object[2], ry: gift.yaw }) });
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

export function givePresents({ count = 1, silent = false }: { count?: number; silent?: boolean } = {})
{
    let added = false;

    for (let index = 0; index < count; index++)
    {
        presents.n++;
        const gift = nextGift(presents.n);
        added = !!gift;

        if (gift)
        {
            gifts.push(gift);
        }
        else
        {
            presents.n += count - index - 1;
            break;
        } // the pile's full: the rest are only counted
    }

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
    blockPile();

    if (!silent)
    {
        toast(presents.n === 1 ? 'You left a present at her door' : SNUBS[(presents.n - 2) % SNUBS.length], 'present');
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

function blockPile()
{
    const { x0, z0, z1 } = covers;
    simulation.obstacles.boxes.presents = gifts.length ? [{ x: (x0 + WALL) / 2, z: (z0 + z1) / 2, hx: (WALL - x0) / 2 + 0.25, hz: (z1 - z0) / 2 + 0.25 }] : [];
}
