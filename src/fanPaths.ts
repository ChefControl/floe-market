import { currentFight } from './fight';
import { BufferGeometry, Color, Float32BufferAttribute, InstancedMesh, type MeshLambertMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellarBoxes } from './cellar';
import { BAR, FLOOR, fromBar, GONG_PAD } from './ecs/cellarPlan';
import { pushOutOfBox } from './ecs/obstacles';
import { crowdModel, SHIRT } from './characters';
import { isHigh, onQuality } from './graphics';
import { dice, quietly } from './kit';
import { ARENA } from './layout';
import { peoplePaint } from './models/people';
import { scene } from './render';
import { crowdStyle } from './wardrobe';
import type { XZ } from './util';

export const fanPathsState = {
    get looks()
    {
        return looks;
    },
    get shadows()
    {
        return shadows;
    },
};
const NEAR_THRESHOLD                      = 0.01;
const SIZE_COUNT                          = 60;
const SIZE_COUNT_2                        = 150;
export const STEP_STEP_COUNT              = 40;
export const ROUTE_FAN2_Y_THRESHOLD       = 0.05;
export const ROUTE_STEP_COUNT             = 40;
export const CHARGE_BOUT2_T_THRESHOLD     = 1.6;
export const UPD_SWARM_DISTANCE_THRESHOLD = 1e-6;
export const UPD_SWARM_LOOK_THRESHOLD     = 0.6;
export const UPD_SWARM_FAN2_PH_THRESHOLD  = 3.14;
export const ARMS_THRESHOLD               = 0.3;
export const UPD_SWARM_FANS_SIZE_LIMIT    = 150;
export const LINE_FOR_RND_THRESHOLD       = 0.4;
export const TALK_FANS_SIZE_LIMIT         = 60;
export const TALK_MOVES_LIMIT             = 8;
export const SWARM_FAN2_Y_THRESHOLD       = 0.05;
export const MAX_FANS                     = 520;
export const BOSS_COLOR                   = new Color(0x7A4FB0);
export const OURS                         = new Color(0xFF6B4A);
export const LOOKS                        = 12;
export const PER                          = Math.ceil(MAX_FANS / LOOKS * 1.5);
type Part = 'body' | 'arm' | 'leg';
interface Piece { im: InstancedMesh; shirt: boolean }
// (the arms: the left one, then the right one)
interface Look { parts: Record<Part, Piece[]>; armAt: Vector3[]; legAt: Vector3[]; height: number }
let looks: Look[] | null = null;

const allMeshes = () =>
{
    const result = [];

    for (const piece of (looks ?? []).flatMap(left => [...left.parts.body, ...left.parts.arm, ...left.parts.leg]))
    {
        result.push(piece.im);
    }

    return result;
};

interface Half { position: number[]; color: number[]; normal: number[]; uv: number[] }

const emptyHalf = (): Half => ({ position: [], color: [], normal: [], uv: [] });

function split(geometry2: BufferGeometry): [BufferGeometry | null, BufferGeometry | null]
{
    const flat        = geometry2.index ? geometry2.toNonIndexed() : geometry2;
    const pos         = flat.attributes.position;
    const col         = flat.attributes.color;
    const nor         = flat.attributes.normal;
    const map         = flat.attributes.uv;
    const out: Half[] = [emptyHalf(), emptyHalf()];
    const shirt       = new Color(SHIRT);
    const near        = (first2: number, second: number) => Math.abs(first2 - second) < NEAR_THRESHOLD;

    for (let time = 0; time < pos.count; time += 3)
    {
        const isShirt = near(col.getX(time), shirt.r) && near(col.getY(time), shirt.g) && near(col.getZ(time), shirt.b);
        const object  = out[isShirt ? 0 : 1];

        for (let index2 = time; index2 < time + 3; index2++)
        {
            object.position.push(pos.getX(index2), pos.getY(index2), pos.getZ(index2));
            object.normal.push(nor.getX(index2), nor.getY(index2), nor.getZ(index2));
            object.uv.push(map.getX(index2), map.getY(index2));

            if (isShirt)
            {
                object.color.push(1, 1, 1);
            }
            else
            {
                object.color.push(col.getX(index2), col.getY(index2), col.getZ(index2));
            }
        }
    }

    return out.map(({ position, color, normal, uv }) =>
    {
        if (!position.length)
        {
            return null;
        }

        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(position, 3));
        geo.setAttribute('color', new Float32BufferAttribute(color, 3));
        geo.setAttribute('normal', new Float32BufferAttribute(normal, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));

        return geo;
    }) as [BufferGeometry | null, BufferGeometry | null];
}

// One shape of both halves, so an arm is one draw: its white takes the fan's colour (whiteInColour).
function together(shape: BufferGeometry)
{
    return mergeGeometries(split(shape).filter(half => half !== null));
}

const SNAP = 0.04;

function withShadow(geometry2: BufferGeometry)
{
    const pos             = geometry2.attributes.position;
    const col             = geometry2.attributes.color;
    const nor             = geometry2.attributes.normal;
    const count2          = pos.count;
    const snap            = (value: number) => Math.round(value / SNAP) * SNAP;
    const point: number[] = [];

    addSame();

    const model = point.length / 3;
    const out   = new BufferGeometry();

    const all = (first2: { array: ArrayLike<number> }, extra: number[]) =>
    {
        const values2 = new Float32Array(first2.array.length + extra.length);
        values2.set(first2.array);
        values2.set(extra, first2.array.length);

        return values2;
    };

    out.setAttribute('position', new Float32BufferAttribute(all(pos, point), 3));
    out.setAttribute('color', new Float32BufferAttribute(all(col, new Array<number>(model * 3).fill(0)), 3));
    out.setAttribute('normal', new Float32BufferAttribute(all(nor, new Array<number>(model * 3).fill(0)), 3));
    out.setAttribute('uv', new Float32BufferAttribute(all(geometry2.attributes.uv, new Array<number>(model * 2).fill(0)), 2));
    out.setDrawRange(0, count2);
    geometry2.dispose();

    return out;

    function addSame()
    {
        for (let time = 0; time < count2; time += 3)
        {
            const value = [0, 1, 2].map(i => [snap(pos.getX(time + i)), snap(pos.getY(time + i)), snap(pos.getZ(time + i))]);
            const same  = (first2: number[], second: number[]) => first2[0] === second[0] && first2[1] === second[1] && first2[2] === second[2];

            if (same(value[0], value[1]) || same(value[1], value[2]) || same(value[0], value[2]))
            {
                continue;
            }

            point.push(...value[0], ...value[1], ...value[2]);
        }
    }
}

const WHITE_IN_COLOUR = `
vColor = vec4(color, 1.0);
#ifdef USE_INSTANCING_COLOR
    if (min(color.r, min(color.g, color.b)) > 0.999)
    {
        vColor.rgb = instanceColor.rgb;
    }
#endif
`;

// Each fan's own colour goes on what's white, and leaves a hand or a stripe as it is.
function whiteInColour(material: MeshLambertMaterial)
{
    material.onBeforeCompile = shader =>
    {
        shader.vertexShader = shader.vertexShader.replace('#include <color_vertex>', WHITE_IN_COLOUR);
    };

    material.customProgramCacheKey = () => 'whiteInColour';

    return material;
}

let fanPaint: { plain: MeshLambertMaterial; shirts: MeshLambertMaterial } | null = null;

export function makeLooks()
{
    fanPaint ??= quietly(() => ({ plain: peoplePaint.clone(), shirts: whiteInColour(peoplePaint.clone()) }), dice(0xFA45));
    looks = Array.from({ length: LOOKS }, (_, factor) =>
    {
        const person = crowdModel(crowdStyle(100_000 + factor), factor % 2 ? 'hooligan' : 'yakuza');
        const second = person.baked();

        const halves = (geometry2: BufferGeometry) =>
        {
            const result = [];

            for (const x of split(geometry2).map((x, i) => [x, i === 0] as const))
            {
                if (x[0])
                {
                    result.push([x[0], x[1]] as const);
                }
            }

            return result;
        };

        const pieces = (geos: BufferGeometry[], per: number) =>
        {
            const mapped = geos.flatMap(geometry2 => halves(geometry2).map(height2 => [...height2, !second.body.includes(geometry2) || geometry2 === second.casts] as const));

            return mapped.map(([geometry2, shirt, casts]) => pieceOf({ shape: geometry2, shirt, casts, room: PER * per }));
        };

        const arms = second.arms.map(arm => pieceOf({ shape: together(arm), shirt: true, casts: true, room: PER }));

        return {
            parts:  { body: pieces(second.body, 1), arm: arms, leg: pieces([second.leg], 2) },
            armAt:  person.arms.map(group => group.position.clone()), legAt:  person.legs.map(group => group.position.clone()), height: person.style.height,
        };
    });
}

function pieceOf({ shape, shirt, casts, room }: { shape: BufferGeometry; shirt: boolean; casts: boolean; room: number }): Piece
{
    const im = new InstancedMesh(casts ? withShadow(shape) : shape, shirt ? fanPaint!.shirts : fanPaint!.plain, room);
    // (on Low, none of them casts a shadow: hundreds of fans drawn again, for a few pixels each)
    im.count = 0;
    im.castShadow = casts && shadows && isHigh();
    im.receiveShadow = false;
    im.frustumCulled = false;
    im.userData.casts = casts;
    im.userData.below = true; // (only ever in the cellar: hidden while the player's upstairs, levelCull.ts)

    if (casts)
    {
        const own = im.geometry.drawRange.count;
        im.userData.shadowFrom = own; // (where its shadow's copy starts, as kit.ts has it)
        im.onBeforeShadow = () => im.geometry.setDrawRange(own, Infinity);
        im.onAfterShadow = () => im.geometry.setDrawRange(0, own);
    }

    if (shirt)
    {
        im.setColorAt(0, OURS);
    }

    scene.add(im);

    return { im, shirt };
}

let madeHigh = isHigh();
onQuality(() =>
{
    if (isHigh() === madeHigh)
    {
        return;
    }

    madeHigh = isHigh();

    for (const im of allMeshes())
    {
        scene.remove(im);
        im.geometry.dispose();
        im.dispose();
    }

    looks = null;
});
export const CROWD    = { r0: 0.85, r1: 1.45 };
const STAND_GAP       = 0.55;
export const SEAT_GAP = 0.6;
const spotCache       = new Map<string, { x: number; z: number }[]>();

export function spots(count2: number)
{
    const chooseSize = () =>
    {
        if (count2 <= SIZE_COUNT)
        {
            return 60;
        }

        if (count2 <= SIZE_COUNT_2)
        {
            return 150;
        }

        return MAX_FANS;
    };

    const size        = chooseSize();
    const key         = `${size}|${+currentFight().slide}`;
    const cachedSpots = spotCache.get(key);
    let out: XZ[]     = [];

    if (cachedSpots)
    {
        return cachedSpots;
    }

    // (none in the square, or anything else's footprint, or on the gong's pad: the player rings it from there)
    const { boxes } = navMap();
    const z0        = Math.min(FLOOR.z0, BAR.z0 - CROWD.r1);
    const width2    = FLOOR.x1 - FLOOR.x0;
    const height2   = FLOOR.z1 - z0;

    const fits = (point: XZ) =>
    {
        const distance = fromBar(point);

        return !inBox(point, boxes, 0.15) && distance > CROWD.r0 && (point.z >= FLOOR.z0 || distance < CROWD.r1)
      && Math.hypot(point.x - GONG_PAD.x, point.z - GONG_PAD.z) > GONG_PAD.r + 0.2;
    };

    // (packed a little closer each time until they all fit: the square takes a bite out of the floor)
    addFloor();

    out.sort((first2, second) => fromBar(first2) - fromBar(second));
    spotCache.set(key, out);

    return out;

    function addFloor()
    {
        for (let gap = Math.max(STAND_GAP, Math.min(0.9, Math.sqrt(width2 * height2 / size / 0.87) * 0.95)); ; gap *= 0.97)
        {
            let seed  = 7;
            const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
            out = [];

            { let row = 0;

                for (let  z = z0 + gap / 2; z <= FLOOR.z1; row++, z += gap * 0.87)
                {
                    for (let x = FLOOR.x0 + gap / 2 + (row % 2 ? gap / 2 : 0); x <= FLOOR.x1; x += gap)
                    {
                        const other = { x: x + (rnd() - 0.5) * gap * 0.3, z: z + (rnd() - 0.5) * gap * 0.3 };

                        if (fits(other))
                        {
                            out.push(other);
                        }
                    }
                }
            }

            if (out.length >= size || gap * 0.97 < STAND_GAP)
            {
                break;
            }
        }
    }
}

type Box = [number, number, number, number];
const OUT                                                                     = 0.4;
export const CLEAR                                                            = 0.3;
const NEAR                                                                    = 0.05;
let nav: { key: string; boxes: Box[]; nodes: XZ[]; sees: boolean[][] } | null = null;
export const venueKey                                                         = () => `${currentFight().tier}|${+currentFight().slide}`;
export const inArena                                                          = (point: XZ) => point.x > ARENA.x0 + 0.2 && point.x < ARENA.x1 - 0.2 && point.z > ARENA.z0 + 0.2 && point.z < ARENA.z1 - 0.2;

export function inBox(point: XZ, boxes: Box[], model: number)
{
    return boxes.some(([cx, cz, hx, hz]) => Math.abs(point.x - cx) < hx + model && Math.abs(point.z - cz) < hz + model);
}

function clear({ point, point2, boxes, model = CLEAR }: { point: XZ; point2: XZ; boxes: Box[]; model?: number })
{
    return !boxes.some(([cx, cz, hx, hz]) =>
    {
        const x0 = cx - hx - model;
        const x1 = cx + hx + model;
        const z0 = cz - hz - model;
        const z1 = cz + hz + model;
        let t0   = 0;
        let t1   = 1;
        const dx = point2.x - point.x;
        const dz = point2.z - point.z;

        return finishClear();

        function finishClear()
        {
            for (const [pp, qq] of [[-dx, point.x - x0], [dx, x1 - point.x], [-dz, point.z - z0], [dz, z1 - point.z]])
            {
                if (pp === 0)
                {
                    if (qq <= 0)
                    {
                        return false;
                    }

                    continue;
                }

                const radius = qq / pp;

                if (pp < 0)
                {
                    if (radius > t1)
                    {
                        return false;
                    }

                    if (radius > t0)
                    {
                        t0 = radius;
                    }
                }
                else
                {
                    if (radius < t0)
                    {
                        return false;
                    }

                    if (radius < t1)
                    {
                        t1 = radius;
                    }
                }
            }

            return t0 < t1;
        }
    });
}

export function navMap()
{
    const key = venueKey();

    if (nav?.key === key)
    {
        return nav;
    }

    const boxes       = cellarBoxes().filter(([cx, cz, hx, hz]) => cx + hx > ARENA.x0 && cx - hx < ARENA.x1 && cz + hz > ARENA.z0 && cz - hz < ARENA.z1) as Box[];
    const nodes: XZ[] = [];

    for (const [cx, cz, hx, hz] of boxes)
    {
        for (const sx of [-1, 1])
        {
            for (const sz of [-1, 1])
            {
                const other = { x: cx + sx * (hx + OUT), z: cz + sz * (hz + OUT) };

                if (inArena(other) && !inBox(other, boxes, CLEAR))
                {
                    nodes.push(other);
                }
            }
        }
    }

    const sees = nodes.map(point => nodes.map(second => point !== second && clear({ point, point2: second, boxes })));
    nav = { key, boxes, nodes, sees };

    return nav;
}

export function wayAround({ point, second, first = true }: { point: XZ; second: XZ; first?: boolean }): XZ[]
{
    const { boxes, nodes, sees } = navMap();

    // (caught in something's footprint: out of it first, the shortest way)
    if (first && inBox(point, boxes, NEAR))
    {
        const out = { ...point };

        for (const [cx, cz, hx, hz] of boxes)
        {
            pushOutOfBox(out, { x: cx, z: cz, hx: hx + NEAR * 2, hz: hz + NEAR * 2 });
        }

        return [out, ...wayAround({ point: out, second, first: false })];
    }

    if (clear({ point, point2: second, boxes }))
    {
        return [second];
    }

    const count2 = nodes.length;
    const dist   = new Array<number>(count2).fill(Infinity);
    const prev   = new Array<number>(count2).fill(-1);
    const done   = new Array<boolean>(count2).fill(false);

    // (the first and last legs can run closer to things: a fan may be standing nearer one than the map's corners are)
    return tracePath();

    function tracePath()
    {
        for (let i = 0; i < count2; i++)
        {
            if (clear({ point, point2: nodes[i], boxes, model: NEAR }))
            {
                dist[i] = Math.hypot(nodes[i].x - point.x, nodes[i].z - point.z);
            }
        }

        let best  = -1;
        let bestD = Infinity;

        applyHypot();

        if (best < 0)
        {
            return [second];
        }

        const way: XZ[] = [second];

        for (let index3 = best; index3 >= 0; index3 = prev[index3])
        {
            way.unshift(nodes[index3]);
        }

        return way;

        function applyHypot()
        {
            for (;;)
            {
                let progress = -1;

                for (let i = 0; i < count2; i++)
                {
                    if (!done[i] && dist[i] < Infinity && (progress < 0 || dist[i] < dist[progress]))
                    {
                        progress = i;
                    }
                }

                if (progress < 0 || dist[progress] >= bestD)
                {
                    break;
                }

                done[progress] = true;

                if (clear({ point: nodes[progress], point2: second, boxes, model: NEAR }))
                {
                    const distance = dist[progress] + Math.hypot(second.x - nodes[progress].x, second.z - nodes[progress].z);

                    if (distance < bestD)
                    {
                        bestD = distance;
                        best = progress;
                    }
                }

                for (let index2 = 0; index2 < count2; index2++)
                {
                    if (done[index2] || !sees[progress][index2])
                    {
                        continue;
                    }

                    const distance2 = dist[progress] + Math.hypot(nodes[index2].x - nodes[progress].x, nodes[index2].z - nodes[progress].z);

                    if (distance2 < dist[index2])
                    {
                        dist[index2] = distance2;
                        prev[index2] = progress;
                    }
                }
            }
        }
    }
}

let shadows = true;

export function setShadows(on: boolean)
{
    shadows = on;
    allMeshes().forEach(im =>
    {
        im.castShadow = on && !!im.userData.casts && isHigh();
    });
}
