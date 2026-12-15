import { Box3, BufferAttribute, BufferGeometry, Color, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, Ray } from 'three';
import { cellar, CY, POT_TOP, potMesh } from './cellar';
import { POT } from './cellarPlan';
import { dice } from './kit';
import { V } from './util';
import type { Cut, Set, TopCut } from './soupSeason';

export const soupSurfaceState = {
    get topCut()
    {
        return topCut;
    },
    get set()
    {
        return set;
    },
    set set(value)
    {
        set = value;
    },
};
export const BACK_ASP_THRESHOLD           = 1.25;
const WAVE_WAVES_LENGTH                   = 24;
const CUT_TOP_INDEX_LIMIT                 = 6;
const RING_AT_ROOM_THRESHOLD              = 0.06;
const UPD_DRAWN_END2_WHIRL_THRESHOLD      = 0.03;
export const UPD_STEW_THRESHOLD_LIMIT     = 3;
export const UPD_STEW_END2_RISE_THRESHOLD = 0.05;
export const UPD_STEW_AGE_THRESHOLD       = 0.55;
export const UPD_STEW_LV_THRESHOLD        = 0.85;
export const BUILD_STEP_COUNT             = 6;
export const BUILD_PATCH_COUNT            = 6;
const STARS_ITEM_THRESHOLD                = 0.75;
const STARS_ITEM_THRESHOLD_2              = 0.5;
const STARS_ITEM_THRESHOLD_3              = 0.25;
export const TAP_CHOP_THRESHOLD           = 0.4;
export const TAP_COLOR2_SCORE_THRESHOLD   = 0.5;
export const UPDATE_THRESHOLD             = 0.6;
export const SC_DISTANCE_THRESHOLD        = 0.35;
export const SEASON_STEP_LINES_COUNT      = 3;
export const STOP_DISTANCE_THRESHOLD      = 0.025;
export const STOP_DISTANCE_THRESHOLD_2    = 0.07;
export const STOP_DISTANCE_THRESHOLD_3    = 0.13;
export const STOP_SEASON2_SCORE_THRESHOLD = 0.5;
export const UPDATE_LV_THRESHOLD          = 0.05;
export const UPDATE_THIS__STARS_VALUE     = 3;
export const DOWN_THRESHOLD_LIMIT         = 4;
export const MOVE_THRESHOLD_LIMIT         = 24;
export const START_SHOW_RUN_STEP_LIMIT    = 3;
export const FINISH_TIER_PCT_LIMIT        = 50;
export const FINISH_TIER_PCT_LIMIT_2      = 35;
export const UPD_SHOW_STATE_T_THRESHOLD   = 0.5;
export const UPD_SHOW_STATE_T_THRESHOLD_2 = 0.85;
export const UPD_SHOW_STATE_T_THRESHOLD_3 = 0.9;
export const AT_POT_STAGE_N_VALUE         = 3;
export const ON_STAGE_N_VALUE             = 3;
export const STIR_S                       = 5;
export const STIR_GRACE                   = 0.6;
export const CUT_V                        = 0.72 / 4.2;
export const STIR_BAND                    = 0.15;
export const STEW_Y                       = CY + POT_TOP - 0.06;
export const STEW_R                       = 0.78;
export const effectOrigin                 = V(0, 0, 0);
export const BOARD                        = V(POT.x, CY + 0.92, POT.z + 1.3);
// How far apart a cut's ends must be from the knife (metres along the board) for a clean cut, a good one, a ragged one.
export const CLEAN  = 0.024;
export const GOOD   = 0.05;
export const RAGGED = 0.075;

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

export const lerp    = (first2: number, second: number, factor: number) => first2 + (second - first2) * factor;
export const clamp   = (value: number, first2: number, second: number) => Math.max(first2, Math.min(second, value));
export const rnd     = (first2: number, second: number) => first2 + Math.random() * (second - first2);
export const showCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
export type Shot = { eye: [number, number, number]; at: [number, number, number] };

export const SHOTS: Record<'wide' | 'cut' | 'throw' | 'season' | 'stir', Shot> = {
    wide:   { eye: [0.3, 2.9, 3.7], at: [0, 1.0, 0.75] },
    cut:    { eye: [0.32, 2.05, 2.45], at: [0, 0.86, 1.3] },
    throw:  { eye: [0.15, 2.7, 3.5], at: [0, 1.1, 0.6] },
    season: { eye: [0.35, 2.95, 2.2], at: [0, 1.35, 0.15] },
    stir:   { eye: [0.2, 3.4, 1.55], at: [0, 1.32, 0.02] },
};
export const cleared: Object3D[] = [];
// The biggest thing (metres, any way) that's put away: people and props, never the room.
const CLEAR_MAX = 2.6;
const bb        = new Box3();
const sight     = new Ray();
const hit       = V(0, 0, 0);
const size      = V(0, 0, 0);
const subject   = () => [
    ...[-0.8, -0.5, 0, 0.5].flatMap(x => [-0.18, 0.18].map(z => V(BOARD.x + x, BOARD.y + 0.05, BOARD.z + z))),
    ...[[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([x, z]) => V(POT.x + x, STEW_Y + 0.05, POT.z + z)),
    V(POT.x + 0.12, CY + 1.95, POT.z + 0.2),
];
const boardBox = () => new Box3(V(BOARD.x + BOARD_L - 0.02, BOARD.y - 0.9, BOARD.z - 0.25), V(BOARD.x + BOARD_R + 0.02, BOARD.y + 0.3, BOARD.z + 0.25));

export function clearShot()
{
    const eye   = showCam.pos;
    const marks = subject();
    const board = boardBox();

    for (const object of cellar.children)
    {
        if (!object.visible || object === set?.g || object === potMesh || object.name === 'potFlight' || object.name === 'potSteam')
        {
            continue;
        }

        bb.setFromObject(object);

        if (bb.isEmpty() || Math.max(...bb.getSize(size).toArray()) > CLEAR_MAX)
        {
            continue;
        }

        if (bb.intersectsBox(board))
        {
            object.visible = false;
            cleared.push(object);
            continue;
        }

        if (marks.some(vector => bb.containsPoint(vector)))
        {
            continue;
        }

        const blocks = marks.some(vector =>
        {
            sight.set(eye, vector.clone().sub(eye).normalize());

            return !!sight.intersectBox(bb, hit) && hit.distanceTo(eye) < vector.distanceTo(eye) - 0.05;
        });

        if (blocks)
        {
            object.visible = false;
            cleared.push(object);
        }
    }
}

export const ROW: { k: Cut; lens: number[]; d: number }[] = [
    { k: 'cabbage', lens: [0.1, 0.1], d: 0.16 }, { k: 'carrot', lens: [0.1, 0.1], d: 0.08 }, { k: 'tofu', lens: [0.1, 0.1], d: 0.13 },
    { k: 'fish', lens: [0.15, 0.15, 0.15], d: 0.17 },
];
const ROW_GAP = 0.03;

export const PIECES = (() =>
{
    const out: { item: number; n: number; x: number; len: number }[] = [];
    let x                                                            = 0;
    ROW.forEach((radius, item) =>
    {
        radius.lens.forEach((len, index) =>
        {
            out.push({ item, n: index, x: x + len / 2, len });
            x += len;
        });
        x += ROW_GAP;
    });

    return out;
})();
export const LINES              = PIECES.flatMap((point, i) => (PIECES[i + 1]?.item === point.item ? [{ i, x: point.x + point.len / 2 }] : []));
export const BROTH_R            = 0.8;
const CUT_RINGS                 = 5;
const FOAM_N                    = 36;
const FOAM_W                    = 0.05;
const FOAM_WOB                  = 0.018;
export const CREAM              = 0xFBF3E2;
export const FOAM_K             = 0.45;
const RING_MIN                  = 0.0115;
export const RING_N             = 8;
const DASHI                     = 0xE3BC72;
const TINTS: [number, number][] = [[0xFBF3E2, 0.3], [0x5A2610, 0.72], [0xB8692A, 0.78]];
export const DYE_V              = 0.45;
export const WHIRL_DIP          = 0.05;

export const end2 = {
    t: 0, whirl: 0, swirl: 0, boil: 0.15, rise: 0, puff: 0,

    was: new Color(DASHI), now: new Color(DASHI), dye: null as { x: number; z: number; t: number } | null,
};
export const waves: { x: number; z: number; t: number; a: number }[]                                                              = [];
export const bits: { o: Object3D; a: number; r: number; t: number; tip: number; up: boolean; gloop: boolean; placed?: boolean }[] = [];
const tint                                                                                                                        = new Color();
export const shadeC                                                                                                               = new Color();
export const cream                                                                                                                = new Color(CREAM);

export function seasoned(levels: number[], out = new Color())
{
    out.setHex(DASHI);
    TINTS.forEach(([color2, width], j) =>
    {
        if (levels[j] > 0)
        {
            out.lerp(tint.setHex(color2), width * Math.min(1, levels[j] / 0.5));
        }
    });

    return out;
}

export const wave = ({ x, z, first2, ring = true }: { x: number; z: number; first2: number; ring?: boolean }) =>
{
    waves.push({ x, z, t: end2.t, a: first2 });

    if (waves.length > WAVE_WAVES_LENGTH)
    {
        waves.shift();
    }

    if (ring && first2 >= RING_MIN)
    {
        ringAt(x, z, first2);
    }
};

export function stewH(x: number, z: number)
{
    const dx       = x - POT.x;
    const dz       = z - POT.z;
    const distance = Math.hypot(dx, dz) / BROTH_R;

    if (distance >= 1)
    {
        return 0;
    }

    let height = 0;

    for (const wave2 of waves)
    {
        const age    = end2.t - wave2.t;
        const behind = age * 0.8 - Math.hypot(x - wave2.x, z - wave2.z);

        if (behind > 0)
        {
            height += wave2.a * Math.exp(-age * 1.6 - behind * 3) * Math.sin(behind * 32);
        }
    }

    const th = Math.atan2(dz, dx);
    height += end2.whirl * (-WHIRL_DIP * (1 - distance * distance) + 0.012 * distance * Math.sin(3 * th - end2.swirl * 2 + distance * 9));
    height += end2.boil * 0.012 * Math.sin(dx * 21 + end2.t * 6.3) * Math.sin(dz * 17 - end2.t * 5.1);

    return height * (1 - distance ** 6);
}

let topCut: TopCut | null = null;

function cutTop(): TopCut
{
    const callback      = dice(0x50B9);
    const jit           = (first2: number) => (callback() * 2 - 1) * first2;
    const shore         = BROTH_R - FOAM_W;
    const pts: number[] = [0, 0];
    const first         = [0];

    addPts();

    function addPts()
    {
        for (let row2 = 1; row2 <= CUT_RINGS; row2++)
        {
            first.push(pts.length / 2);

            { let index = 0;

                for (let  index2 = row2 * 6; index < index2; index++)
                {
                    const angle = (index + jit(0.32)) / index2 * Math.PI * 2;
                    const rad   = (row2 + jit(0.3)) / (CUT_RINGS + 1) * shore;
                    pts.push(Math.cos(angle) * rad, Math.sin(angle) * rad);
                }
            }
        }

        // (the foam's inner edge, wandering, and the rim, point for point outside it)
        for (const rim of [false, true])
        {
            first.push(pts.length / 2);

            for (let index3 = 0; index3 < FOAM_N; index3++)
            {
                const angle2 = index3 / FOAM_N * Math.PI * 2;
                const rad    = rim ? BROTH_R : shore + jit(FOAM_WOB);
                pts.push(Math.cos(angle2) * rad, Math.sin(angle2) * rad);
            }
        }
    }

    const tri: number[] = [];

    for (let index4 = 0; index4 < CUT_TOP_INDEX_LIMIT; index4++)
    {
        tri.push(0, 1 + (index4 + 1) % 6, 1 + index4);
    }

    // (between two rings of different counts: round both together, a triangle for each step along either)
    const join = ({ a0, model, b0, count }: { a0: number; model: number; b0: number; count: number }) =>
    {
        { let i = 0;

            for (let  j = 0; i < model || j < count;)
            {
                if (j < count && (i >= model || (j + 0.5) / count <= (i + 0.5) / model))
                {
                    tri.push(a0 + i % model, b0 + (j + 1) % count, b0 + j % count);
                    j++;
                }
                else
                {
                    tri.push(a0 + i % model, a0 + (i + 1) % model, b0 + j % count);
                    i++;
                }
            }
        }
    };

    for (let row3 = 1; row3 < CUT_RINGS; row3++)
    {
        join({ a0: first[row3], model: row3 * 6, b0: first[row3 + 1], count: row3 * 6 + 6 });
    }

    join({ a0: first[CUT_RINGS], model: CUT_RINGS * 6, b0: first[CUT_RINGS + 1], count: FOAM_N });
    const foamFrom = tri.length / 3;
    join({ a0: first[CUT_RINGS + 1], model: FOAM_N, b0: first[CUT_RINGS + 2], count: FOAM_N });
    const mid = new Float32Array(tri.length / 3 * 2);

    applyTri();

    function applyTri()
    {
        for (let time = 0; time < tri.length / 3; time++)
        {
            const [first2, second, color2] = [tri[time * 3], tri[time * 3 + 1], tri[time * 3 + 2]];
            mid[time * 2] = (pts[first2 * 2] + pts[second * 2] + pts[color2 * 2]) / 3;
            mid[time * 2 + 1] = (pts[first2 * 2 + 1] + pts[second * 2 + 1] + pts[color2 * 2 + 1]) / 3;
        }
    }

    return { pts: new Float32Array(pts), tri: new Uint16Array(tri), mid, foamFrom, h: new Float32Array(pts.length / 2) };
}

export function brothMesh()
{
    const cut   = topCut ??= cutTop();
    const count = cut.tri.length;
    const pos   = new Float32Array(count * 3);
    const up    = new Float32Array(count * 3);

    for (let index = 0; index < count; index++)
    {
        pos[index * 3] = cut.pts[cut.tri[index] * 2];
        pos[index * 3 + 2] = cut.pts[cut.tri[index] * 2 + 1];
        up[index * 3 + 1] = 1;
    }

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(up, 3));
    geo.setAttribute('color', new BufferAttribute(new Float32Array(count * 3), 3));
    const mesh2 = new Mesh(geo, new MeshLambertMaterial({ vertexColors: true }));
    mesh2.position.set(POT.x, STEW_Y, POT.z);
    mesh2.receiveShadow = true;
    // (its shape changes every frame: never merged with what stands still, batch.ts)
    mesh2.userData.noBatch = true;

    return mesh2;
}

export const drawn = { rings: [] as Mesh[], next: 0, streaks: null as Mesh | null };

function ringAt(x: number, z: number, first2: number)
{
    // (never out over the foam)
    const room = BROTH_R - FOAM_W - FOAM_WOB - Math.hypot(x - POT.x, z - POT.z);

    if (!drawn.rings.length || room < RING_AT_ROOM_THRESHOLD)
    {
        return;
    }

    const mesh2 = drawn.rings[drawn.next++ % RING_N];
    mesh2.visible = true;
    mesh2.position.set(x, STEW_Y, z);
    mesh2.rotation.y = drawn.next * 2.4;
    mesh2.scale.setScalar(0.03);
    mesh2.userData = { t: 0, a: first2, max: Math.min(room, 0.1 + first2 * 6), life: 0.5 + first2 * 8 };
}

export function updDrawn(dt: number)
{
    for (const ring2 of drawn.rings)
    {
        if (!ring2.visible)
        {
            continue;
        }

        const progress = ring2.userData as { t: number; a: number; max: number; life: number };
        progress.t += dt / progress.life;

        if (progress.t >= 1)
        {
            ring2.visible = false;
            continue;
        }

        ring2.position.y = STEW_Y + 0.008 + progress.a * Math.exp(-1.6 * progress.t * progress.life);
        ring2.scale.setScalar(0.03 + (1 - (1 - progress.t) ** 2) * progress.max);
        (ring2.material as MeshBasicMaterial).opacity = 0.7 * (1 - progress.t);
    }

    const streaks2 = drawn.streaks;

    if (!streaks2)
    {
        return;
    }

    streaks2.visible = end2.whirl > UPD_DRAWN_END2_WHIRL_THRESHOLD;
    streaks2.rotation.y = -end2.swirl * 2;
    streaks2.scale.y = end2.whirl;
    (streaks2.material as MeshBasicMaterial).opacity = Math.min(0.55, end2.whirl * 0.9);
}

export const ease    = (factor: number) => factor * factor * (3 - 2 * factor);
let set: Set | null  = null;
export const BOARD_L = -1.02;
export const BOARD_R = 1.62;

export const STARS = [
    (got: number[]) => Math.round(got.slice(0, LINES.length).reduce((total2, x) => total2 + Math.max(0, x), 0) / LINES.length * 3),
    (got: number[]) => (got.length ? Math.round(got.reduce((total2, x) => total2 + x, 0) / got.length * 3) : 0),
    (got: number[]) => Math.round(got.reduce((total2, x) => total2 + x, 0)),
    (got: number[]) =>
    {
        const item2 = (got[1] ?? 0) / STIR_S;

        {
            if (item2 >= STARS_ITEM_THRESHOLD)
            {
                return 3;
            }

            if (item2 >= STARS_ITEM_THRESHOLD_2)
            {
                return 2;
            }

            if (item2 >= STARS_ITEM_THRESHOLD_3)
            {
                return 1;
            }

            return 0;
        }
    },
];
