import {
    Box3, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, type Material, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, type Object3D, Plane, Ray, Raycaster, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { cellar, CY, lights, POT_TOP, potMesh } from './cellar';
import { POT, POT_PAD } from './cellarPlan';
import { batchBowls, BONUS_S, BONUS_TIERS, canShow, currentFight, growOpen, showResult, type ShowRun } from './fight';
import { chipsFx, pourFx, splashFx, steamFx, updFx } from './fx';
import { isHigh } from './graphics';
import { keyHeld } from './input';
import { newMushroom } from './items';
import { apart, dice, rbox } from './kit';
import { level, stage } from './layout';
import { player } from './player';
import { potMusic } from './potMusic';
import { camera, canvasTex, G, mesh } from './render';
import { V } from './util';
import { viewSize } from './viewSize';

const BACK_ASP_THRESHOLD             = 1.25;
const WAVE_WAVES_LENGTH              = 24;
const CUT_TOP_INDEX_LIMIT            = 6;
const RING_AT_ROOM_THRESHOLD         = 0.06;
const UPD_DRAWN_END2_WHIRL_THRESHOLD = 0.03;
const UPD_STEW_THRESHOLD_LIMIT       = 3;
const UPD_STEW_END2_RISE_THRESHOLD   = 0.05;
const UPD_STEW_AGE_THRESHOLD         = 0.55;
const UPD_STEW_LV_THRESHOLD          = 0.85;
const BUILD_STEP_COUNT               = 6;
const BUILD_PATCH_COUNT              = 6;
const STARS_ITEM_THRESHOLD           = 0.75;
const STARS_ITEM_THRESHOLD_2         = 0.5;
const STARS_ITEM_THRESHOLD_3         = 0.25;
const TAP_CHOP_THRESHOLD             = 0.4;
const TAP_COLOR2_SCORE_THRESHOLD     = 0.5;
const UPDATE_THRESHOLD               = 0.6;
const SC_DISTANCE_THRESHOLD          = 0.35;
const SEASON_STEP_LINES_COUNT        = 3;
const STOP_DISTANCE_THRESHOLD        = 0.025;
const STOP_DISTANCE_THRESHOLD_2      = 0.07;
const STOP_DISTANCE_THRESHOLD_3      = 0.13;
const STOP_SEASON2_SCORE_THRESHOLD   = 0.5;
const UPDATE_LV_THRESHOLD            = 0.05;
const UPDATE_THIS__STARS_VALUE       = 3;
const DOWN_THRESHOLD_LIMIT           = 4;
const MOVE_THRESHOLD_LIMIT           = 24;
const START_SHOW_RUN_STEP_LIMIT      = 3;
const FINISH_TIER_PCT_LIMIT          = 50;
const FINISH_TIER_PCT_LIMIT_2        = 35;
const UPD_SHOW_STATE_T_THRESHOLD     = 0.5;
const UPD_SHOW_STATE_T_THRESHOLD_2   = 0.85;
const UPD_SHOW_STATE_T_THRESHOLD_3   = 0.9;
const AT_POT_STAGE_N_VALUE           = 3;
const ON_STAGE_N_VALUE               = 3;

const STIR_S      = 5;
const  STIR_GRACE = 0.6;

const CUT_V = 0.72 / 4.2;

const STIR_BAND = 0.15;

const STEW_Y  = CY + POT_TOP - 0.06;
const  STEW_R = 0.78;

const effectOrigin = V(0, 0, 0);
const BOARD        = V(POT.x, CY + 0.92, POT.z + 1.3);
// How far apart a cut's ends must be from the knife (metres along the board) for a clean cut, a good one, a ragged one.
const CLEAN   = 0.024;
const  GOOD   = 0.05;
const  RAGGED = 0.075;

const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

const lerp  = (first2: number, second: number, factor: number) => first2 + (second - first2) * factor;
const clamp = (value: number, first2: number, second: number) => Math.max(first2, Math.min(second, value));
const rnd   = (first2: number, second: number) => first2 + Math.random() * (second - first2);

export const showCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
type Shot = { eye: [number, number, number]; at: [number, number, number] };

const SHOTS: Record<'wide' | 'cut' | 'throw' | 'season' | 'stir', Shot> = {
    wide:   { eye: [0.3, 2.9, 3.7], at: [0, 1.0, 0.75] },
    cut:    { eye: [0.32, 2.05, 2.45], at: [0, 0.86, 1.3] },
    throw:  { eye: [0.15, 2.7, 3.5], at: [0, 1.1, 0.6] },
    season: { eye: [0.35, 2.95, 2.2], at: [0, 1.35, 0.15] },
    stir:   { eye: [0.2, 3.4, 1.55], at: [0, 1.32, 0.02] },
};

function aim(shot: Shot)
{
    const asp   = viewSize.w / Math.max(1, viewSize.h);
    const  back = asp < BACK_ASP_THRESHOLD ? 1 + (1.25 - asp) * 0.95 : 1;
    showCam.look.set(POT.x + shot.at[0], CY + shot.at[1], POT.z + shot.at[2]);
    showCam.pos.set(POT.x + shot.eye[0], CY + shot.eye[1], POT.z + shot.eye[2]).sub(showCam.look).multiplyScalar(back).add(showCam.look);

    if (state)
    {
        clearShot();
    }
}

const cleared: Object3D[] = [];
// The biggest thing (metres, any way) that's put away: people and props, never the room.
const CLEAR_MAX = 2.6;
const bb        = new Box3();
const  sight    = new Ray();
const  hit      = V(0, 0, 0);
const  size     = V(0, 0, 0);

const subject = () => [
    ...[-0.8, -0.5, 0, 0.5].flatMap(x => [-0.18, 0.18].map(z => V(BOARD.x + x, BOARD.y + 0.05, BOARD.z + z))),
    ...[[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([x, z]) => V(POT.x + x, STEW_Y + 0.05, POT.z + z)),
    V(POT.x + 0.12, CY + 1.95, POT.z + 0.2),
];

const boardBox = () => new Box3(V(BOARD.x + BOARD_L - 0.02, BOARD.y - 0.9, BOARD.z - 0.25), V(BOARD.x + BOARD_R + 0.02, BOARD.y + 0.3, BOARD.z + 0.25));

function clearShot()
{
    const eye    = showCam.pos;
    const  marks = subject();
    const  board = boardBox();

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

function sakuFace(context: CanvasRenderingContext2D, width: number, height: number)
{
    const canvasGradient = context.createLinearGradient(0, 0, 0, height);
    canvasGradient.addColorStop(0, '#8A4E2C');
    canvasGradient.addColorStop(0.55, '#AE6A3E');
    canvasGradient.addColorStop(1, '#91532F');
    context.fillStyle = canvasGradient;
    context.fillRect(0, 0, width, height);
    context.strokeStyle = 'rgba(242,214,178,.7)';
    context.lineWidth = 2.5;
    context.lineCap = 'round';

    drawQuadraticCurveTo();

function drawQuadraticCurveTo()
{
for (let x = -20; x < width + 20; x += 16)
    {
        context.beginPath();
        context.moveTo(x, height * 0.24);
        context.quadraticCurveTo(x + 8, height * 0.5, x + 13, height * 0.62);
        context.quadraticCurveTo(x + 6, height * 0.8, x - 2, height);
        context.stroke();
    }
}

    context.fillStyle = 'rgba(242,214,178,.8)';
    context.fillRect(0, height * 0.15, width, height * 0.06);
    context.fillStyle = '#8A7A6A';
    context.fillRect(0, height * 0.12, width, height * 0.035);
    context.fillStyle = '#2B2622';
    context.fillRect(0, 0, width, height * 0.125);
}

const unlit = (color2: number) => new MeshBasicMaterial({ color: color2 });
const STEEL = new MeshLambertMaterial({ color: 0xD6DCE1 });

function fit({ object, width, height, depth: distance }: { object: Object3D; width: number; height: number; depth: number })
{
    const vector = new Box3().setFromObject(object).getSize(V(0, 0, 0));

    if (vector.z > vector.x)
    {
        object.rotation.y = Math.PI / 2;
        [vector.x, vector.z] = [vector.z, vector.x];
    }

    object.scale.set(width / vector.x, height / vector.y, distance / vector.z);

    return object;
}

const heap   = new SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2);
const  grain = new SphereGeometry(1, 6, 4);

function driedRice()
{
    const group = new Group();
    add(group, mesh({ geo: heap, material: 0xEFE5CC, x: 0, y: 0, z: 0, cast: true })).scale.set(0.09, 0.05, 0.08);
    const count = 34;

    for (let i = 0; i < count; i++)
    {
        const root2  = Math.sqrt((i + 0.5) / count) * 0.92;
        const  angle = i * 2.39996;
        const x      = Math.cos(angle) * root2 * 0.09;
        const  z     = Math.sin(angle) * root2 * 0.08;
        const  y     = 0.05 * Math.sqrt(1 - root2 * root2);
        const mesh2  = add(group, mesh({ geo: grain, material: i % 3 ? 0xFFFBEF : 0xF3EAD6, x, y, z }));
        mesh2.scale.set(0.014, 0.0055, 0.0065);
        mesh2.rotation.set(0, angle * 1.7, -x / 0.09 * 0.6);
    }

    return group;
}

// ---------- what's cut ----------
type Cut = 'cabbage' | 'carrot' | 'tofu' | 'fish';

const ROW: { k: Cut; lens: number[]; d: number }[] = [
    { k: 'cabbage', lens: [0.1, 0.1], d: 0.16 }, { k: 'carrot', lens: [0.1, 0.1], d: 0.08 }, { k: 'tofu', lens: [0.1, 0.1], d: 0.13 },
    { k: 'fish', lens: [0.15, 0.15, 0.15], d: 0.17 },
];

const ROW_GAP = 0.03;

const PIECES = (() =>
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

const LINES = PIECES.flatMap((point, i) => (PIECES[i + 1]?.item === point.item ? [{ i, x: point.x + point.len / 2 }] : []));

const ROW_FROM = 0.22 - LINES[0].x;
const CUT_S    = (ROW_FROM + LINES[LINES.length - 1].x + RAGGED) / CUT_V;

export const cutTimes = () => LINES.map(left2 => (ROW_FROM + left2.x) / CUT_V);

const pieceX = (got: number[], i: number) =>
    PIECES[i].x - 0.03 * LINES.filter((left2, j) => got[j] > 0 && left2.i >= i && PIECES[left2.i].item === PIECES[i].item).length;

const BROTH_R = 0.8;

const CUT_RINGS = 5;
const  FOAM_N   = 36;
const  FOAM_W   = 0.05;
const  FOAM_WOB = 0.018;

const CREAM   = 0xFBF3E2;
const  FOAM_K = 0.45;

const RING_MIN = 0.0115;
const  RING_N  = 8;

const DASHI                     = 0xE3BC72;
const TINTS: [number, number][] = [[0xFBF3E2, 0.3], [0x5A2610, 0.72], [0xB8692A, 0.78]];

const DYE_V = 0.45;

const WHIRL_DIP = 0.05;
const end2      = {
    t: 0, whirl: 0, swirl: 0, boil: 0.15, rise: 0, puff: 0,

    was: new Color(DASHI), now: new Color(DASHI), dye: null as { x: number; z: number; t: number } | null,
};
const waves: { x: number; z: number; t: number; a: number }[] = [];

const bits: { o: Object3D; a: number; r: number; t: number; tip: number; up: boolean; gloop: boolean; placed?: boolean }[] = [];
const tint                                                                                                                 = new Color();
const  shadeC                                                                                                              = new Color();
const  cream                                                                                                               = new Color(CREAM);

function seasoned(levels: number[], out = new Color())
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

const wave = ({ x, z, first2, ring = true }: { x: number; z: number; first2: number; ring?: boolean }) =>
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

function stewH(x: number, z: number)
{
    const dx        = x - POT.x;
    const  dz       = z - POT.z;
    const  distance = Math.hypot(dx, dz) / BROTH_R;

    if (distance >= 1)
    {
        return 0;
    }

    let height = 0;

    for (const wave2 of waves)
    {
        const age     = end2.t - wave2.t;
        const  behind = age * 0.8 - Math.hypot(x - wave2.x, z - wave2.z);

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

interface TopCut { pts: Float32Array; tri: Uint16Array; mid: Float32Array; foamFrom: number; h: Float32Array }
let topCut: TopCut | null = null;

function cutTop(): TopCut
{
    const callback       = dice(0x50B9);
    const  jit           = (first2: number) => (callback() * 2 - 1) * first2;
    const shore          = BROTH_R - FOAM_W;
    const  pts: number[] = [0, 0];
    const  first         = [0];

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
                const  rad  = (row2 + jit(0.3)) / (CUT_RINGS + 1) * shore;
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
            const  rad   = rim ? BROTH_R : shore + jit(FOAM_WOB);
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

function brothMesh()
{
    const cut   = topCut ??= cutTop();
    const count = cut.tri.length;
    const  pos  = new Float32Array(count * 3);
    const  up   = new Float32Array(count * 3);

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

const drawn = { rings: [] as Mesh[], next: 0, streaks: null as Mesh | null };

function band({ callback, r0, r1, wob, count, a0 = 0, a1 = Math.PI * 2, taper = false, dip = (_r: number) => 0 }: { callback: () => number; r0: number; r1: number; wob: number; count: number; a0?: number; a1?: number; taper?: boolean; dip?: (_r: number) => number })
{
    const pos: number[]  = [];
    const  idx: number[] = [];
    const  whole         = a1 - a0 >= Math.PI * 2 - 1e-6;
    const  model         = whole ? count : count + 1;

    for (let index = 0; index < model; index++)
    {
        const angle   = a0 + (a1 - a0) * index / count;
        const  entry  = taper ? Math.sin(Math.PI * index / count) : 1;
        const  width  = (callback() * 2 - 1) * wob;
        const color2  = (r0 + r1) / 2;
        const  half   = (r1 - r0) / 2 * entry;
        const  i      = color2 - half + width * entry;
        const  object = whole ? r1 : color2 + half + width * entry;
        pos.push(Math.cos(angle) * i, dip(i), Math.sin(angle) * i, Math.cos(angle) * object, dip(object), Math.sin(angle) * object);
    }

    for (let index2 = 0; index2 < count; index2++)
    {
        const first2  = index2 * 2;
        const  second = ((index2 + 1) % model) * 2;
        idx.push(first2, second, first2 + 1, second, second + 1, first2 + 1);
    }

    return { pos, idx };
}

const shape = (pos: number[], idx: number[]) =>
{
    const geometry2 = new BufferGeometry();
    geometry2.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geometry2.setIndex(idx);
    geometry2.computeVertexNormals();

    return geometry2;
};

function drawnParts(group: Group)
{
    apart(() =>
    {
        const callback = dice(0xF0A3);
        const  pale    = () => new MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0, depthWrite: false });
        const radius   = band({ callback, r0: 0.86, r1: 1, wob: 0.03, count: 11 });
        const  ring    = shape(radius.pos, radius.idx);
        drawn.rings = Array.from({ length: RING_N }, () =>
        {
            const mesh2 = add(group, new Mesh(ring, pale()));
            mesh2.visible = false;
            mesh2.renderOrder = 1;

            return mesh2;
        });
        // (the streaks lie in the dip the whirl makes: sunk by how near the middle they are, the more the harder it whirls)
        const pos: number[]  = [];
        const  idx: number[] = [];

        for (const [rad, first2, len] of [[0.24, 0.3, 2.0], [0.42, 2.5, 1.7], [0.6, 4.6, 1.5]])
        {
            const scale2 = band({ callback, r0: rad - 0.016, r1: rad + 0.016, wob: 0.006, count: 9, a0: first2, a1: first2 + len, taper: true, dip: x => -WHIRL_DIP * (1 - (x / BROTH_R) ** 2) });
            idx.push(...scale2.idx.map(i => i + pos.length / 3));
            pos.push(...scale2.pos);
        }

        drawn.streaks = add(group, new Mesh(shape(pos, idx), pale()));
        drawn.streaks.position.set(POT.x, STEW_Y + 0.006, POT.z);
        drawn.streaks.renderOrder = 1;
        drawn.streaks.visible = false;
    }, dice(0xF0A3));
}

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

function updDrawn(dt: number)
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

function drown({ object, x, z, up = true, under = false }: { object: Object3D; x: number; z: number; up?: boolean; under?: boolean })
{
    const dx  = x - POT.x;
    const  dz = z - POT.z;
    set!.g.add(object);
    object.visible = true;
    bits.push({ o: object, a: Math.atan2(dz, dx), r: Math.min(0.6, Math.hypot(dx, dz)), t: under ? -99 : end2.t, tip: rnd(-1, 1), up, gloop: under });
}

const ease = (factor: number) => factor * factor * (3 - 2 * factor);

function updStew(dt: number)
{
    const values = set!;
    end2.t += dt;

    while (waves.length && end2.t - waves[0].t > UPD_STEW_THRESHOLD_LIMIT)
    {
        waves.shift();
    }

    if (end2.dye && (end2.t - end2.dye.t) * DYE_V > 2 * BROTH_R + 0.4)
    {
        end2.was.copy(end2.now);
        end2.dye = null;
    }

    const geo                            = values.broth.geometry;
    const  pos                           = geo.attributes.position.array as Float32Array;
    const  col                           = geo.attributes.color.array as Float32Array;
    const { pts, tri, mid, foamFrom, h } = topCut!;

    for (let index = 0; index < h.length; index++)
    {
        h[index] = stewH(POT.x + pts[index * 2], POT.z + pts[index * 2 + 1]);
    }

    placeEnd22();

function placeEnd22()
{
for (let time = 0; time < tri.length / 3; time++)
    {
        let factor = 1;

        if (end2.dye)
        {
            const x        = POT.x + mid[time * 2];
            const  z       = POT.z + mid[time * 2 + 1];
            const distance = Math.hypot(x - end2.dye.x, z - end2.dye.z);
            const  th      = Math.atan2(z - end2.dye.z, x - end2.dye.x);
            factor = clamp(((end2.t - end2.dye.t) * DYE_V * (1 + 0.3 * Math.sin(3 * th + end2.dye.t * 7 + end2.swirl)) - distance) / 0.25, 0, 1);
        }

        shadeC.copy(end2.was).lerp(end2.now, factor);

        if (time >= foamFrom)
        {
            shadeC.lerp(cream, FOAM_K);
        }

        for (let index2 = time * 3; index2 < time * 3 + 3; index2++)
        {
            pos[index2 * 3 + 1] = h[tri[index2]];
            col[index2 * 3] = shadeC.r;
            col[index2 * 3 + 1] = shadeC.g;
            col[index2 * 3 + 2] = shadeC.b;
        }
    }

    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
    updDrawn(dt);

    bits.forEach((bit, j) =>
    {
        const age      = end2.t - bit.t;
        const  factor2 = ease(clamp(age / 1.3, 0, 1));

        // (out of sight at the bottom, it's moved round to a place of its own, so what comes back up is spread over the pot)
        if (factor2 >= 1 && !bit.placed && end2.rise < UPD_STEW_END2_RISE_THRESHOLD)
        {
            bit.placed = true;
            bit.a = j * 2.4 + 0.5;
            bit.r = 0.14 + ((j * 0.37) % 0.46);
        }

        if (!bit.gloop && age > UPD_STEW_AGE_THRESHOLD)
        {
            bit.gloop = true;
            wave({ x: POT.x + Math.cos(bit.a) * bit.r, z: POT.z + Math.sin(bit.a) * bit.r, first2: 0.012 });
        }

        bit.a += end2.whirl * dt * 1.7 * (1.3 - bit.r / BROTH_R);
        const x  = POT.x + Math.cos(bit.a) * bit.r;
        const  z = POT.z + Math.sin(bit.a) * bit.r;
        const y  = lerp(lerp(0.015, -0.13, factor2), -0.012, bit.up ? end2.rise : 0);
        bit.o.position.set(x, STEW_Y + stewH(x, z) + y, z);
        bit.o.rotation.set(bit.tip * 0.5 * factor2 * (1 - end2.rise), bit.a * 0.6, bit.tip * 0.3 * factor2 * (1 - end2.rise));
    });
}

    // patches of fat on top, drifting, and going round with the stew
    placeProgress();

function placeProgress()
{
for (const mesh2 of values.fat)
    {
        const progress = mesh2.userData as { a: number; r: number; v: number };
        progress.a += (end2.whirl * 1.7 * (1.3 - progress.r / BROTH_R) + progress.v) * dt;
        const x  = POT.x + Math.cos(progress.a) * progress.r;
        const  z = POT.z + Math.sin(progress.a) * progress.r;
        mesh2.position.set(x, STEW_Y + stewH(x, z) + 0.004, z);
    }

    // bubbles, more and quicker the harder it boils, and steam
    const lv = end2.boil;
    values.bubbles.forEach((second, j) =>
    {
        second.userData.t += dt * (0.6 + lv * 2.5);
        const factor2 = second.userData.t % 1;
        const  angle  = j * 2.4 + Math.floor(Number(second.userData.t)) * 1.7;
        const  radius = 0.15 + ((j * 0.37 + Math.floor(Number(second.userData.t)) * 0.23) % 0.55);
        const x       = POT.x + Math.cos(angle) * radius;
        const  z      = POT.z + Math.sin(angle) * radius;
        second.visible = j < 2 + lv * 10;
        second.position.set(x, STEW_Y + stewH(x, z) + 0.01, z);
        // (each its own size, squat)
        const width = (0.028 + (j * 0.61 % 1) * 0.026) * Math.sin(factor2 * Math.PI);
        second.scale.set(width, width * 0.7, width);

        // (and each one that bursts sends out a little ring)
        if (second.visible && factor2 < (second.userData.k ?? 1))
        {
            wave({ x, z, first2: 0.003 + lv * 0.004 });
        }

        second.userData.k = factor2;
    });

    if ((end2.puff -= dt) <= 0)
    {
        end2.puff = 0.45 - lv * 0.3;
        steamFx(effectOrigin.set(POT.x, STEW_Y + 0.1, POT.z), lv > UPD_STEW_LV_THRESHOLD ? 3 : 1);
    }
}

    if (!stirring)
    {
        end2.whirl *= Math.exp(-dt * 1.5);
        end2.boil += (0.15 - end2.boil) * Math.min(1, dt * 2);
    }
}

let stirring = false;

// ---------- the set ----------
interface Set {
    g: Group; knife: Group; row: Group; pieces: Object3D[]; guides: Group[];
    target: Group; shakers: Group[]; ladle: Group; bubbles: Mesh[]; mush: Object3D; rice: Object3D; broth: Mesh; fat: Mesh[];
    // What's being thrown, held together; and the dotted arc it'll fly along, while it's aimed.
    hand: Group; dots: Mesh[];
}
let set: Set | null = null;

const BOARD_L  = -1.02;
const  BOARD_R = 1.62;
const ZARU     = V(BOARD.x - 0.8, BOARD.y + 0.031, BOARD.z);

const slot = (i: number) =>
{
    const angle   = i * 2.4;
    const  radius = 0.17 * Math.sqrt((i + 0.5) / PIECES.length);
    const  object = set!.pieces[i];

    return V(ZARU.x + Math.cos(angle) * radius, ZARU.y + 0.012 + (object.userData.y - 0.031) + (i % 3) * 0.025, ZARU.z + Math.sin(angle) * radius * 0.8);
};

const MUSH_AT  = V(BOARD.x + 0.8, BOARD.y + 0.07, BOARD.z - 0.05);
const  RICE_AT = V(BOARD.x + 1.05, BOARD.y + 0.07, BOARD.z + 0.03);

const AIM_DOTS = 22;
const  ARC     = 0.55;

const arcAt = ({ vector, second, factor, out = V(0, 0, 0) }: { vector: Vector3; second: Vector3; factor: number; out?: Vector3 }) =>
{
    out.lerpVectors(vector, second, factor);
    out.y += Math.sin(factor * Math.PI) * ARC;

    return out;
};

function aimArc({ vector, second, time = 0, inPot = true }: { vector: Vector3 | null; second: Vector3 | null; time?: number; inPot?: boolean })
{
    set!.dots.forEach((mesh2, j) =>
    {
        mesh2.visible = !!vector && !!second;

        if (!vector || !second)
        {
            return;
        }

        const factor = (j + (time * 1.6) % 1) / AIM_DOTS;
        arcAt({ vector, second, factor, out: mesh2.position });
        mesh2.material = (inPot ? mesh2.userData.in : mesh2.userData.out) as MeshBasicMaterial;
        // (smaller at the hand, bigger coming down onto the stew)
        mesh2.scale.setScalar(0.015 + 0.01 * factor);
    });
}

const hops: { o: Object3D; a: Vector3; b: Vector3; t: number; up: number; dur: number; then?: () => void }[] = [];

function hop({ object, to, up = 0.16, options: { dur = 0.34, wait = 0, then } = {} }: { object: Object3D; to: Vector3; up?: number; options?: { dur?: number; wait?: number; then?: () => void } })
{
    const vector = object.getWorldPosition(V(0, 0, 0));
    set!.g.add(object);
    object.position.copy(vector);
    object.visible = true;
    hops.push({ o: object, a: vector, b: to.clone(), t: -wait / dur, up, dur, then });
}

function updHops(dt: number)
{
    for (let j = hops.length - 1; j >= 0; j--)
    {
        const height = hops[j];
        height.t = Math.min(1, height.t + dt / height.dur);

        if (height.t < 0)
        {
            continue;
        }

        height.o.position.lerpVectors(height.a, height.b, height.t);
        height.o.position.y += Math.sin(height.t * Math.PI) * height.up;

        if (height.t >= 1)
        {
            hops.splice(j, 1);
            height.then?.();
        }
    }
}

const cabbageRib   = new MeshLambertMaterial({ color: 0xE8EFCB });
const  cabbageLeaf = new MeshLambertMaterial({ color: 0x8FC46A });
const CARROT       = new MeshLambertMaterial({ color: 0xE8833A });
const  TOFU        = new MeshLambertMaterial({ color: 0xF6F0DC });

function piece({ cut2, index: i, len, distance, fish, at }: { cut2: Cut; index: number; len: number; distance: number; fish: (at: number, len: number) => Material[]; at: number })
{
    const group = new Group();
    let y       = 0.066;
    let  top    = 0.104;

    addCabbage();

function addCabbage()
{
if (cut2 === 'cabbage')
    {
        add(group, mesh({ geo: rbox({ width: len - 0.004, height: 0.06, depth: distance, radius: 0.02 }), material: cabbageRib, x: 0, y: -0.019, z: 0, cast: true }));
        add(group, mesh({ geo: rbox({ width: len - 0.002, height: 0.034, depth: distance * 0.94, radius: 0.015 }), material: cabbageLeaf, x: 0, y: 0.026, z: -0.004, cast: true }));
        y = 0.08;
        top = 0.126;
    }
    else if (cut2 === 'carrot')
    {
        const [first2, second] = i ? [0.034, 0.043] : [0.022, 0.034];
        const mesh2            = add(group, mesh({ geo: new CylinderGeometry(first2, second, len - 0.004, 12), material: CARROT, x: 0, y: 0, z: 0, cast: true }));
        mesh2.rotation.z = Math.PI / 2;

        if (i)
        {
            add(group, mesh({ geo: new CylinderGeometry(0.012, 0.02, 0.05, 6), material: 0x5E9E3E, x: len / 2 + 0.02, y: 0.004, z: 0 })).rotation.z = Math.PI / 2;
        }

        y = 0.031 + 0.04;
        top = 0.031 + 0.083;
    }
    else if (cut2 === 'tofu')
    {
        add(group, mesh({ geo: rbox({ width: len - 0.006, height: 0.08, depth: distance, radius: 0.012 }), material: TOFU, x: 0, y: 0, z: 0, cast: true }));
        y = 0.071;
        top = 0.111;
    }
    else
    {
        add(group, mesh({ geo: rbox({ width: len, height: 0.07, depth: distance, radius: 0.012 }), material: fish(at, len), x: 0, y: 0, z: 0, cast: true }));
    }
}

    group.userData = { k: cut2, y, top };

    return group;
}

function build(): Set
{
    const group = add(cellar, new Group());
    // the prep stand and its long hinoki board, in front of the ledge
    const mid  = BOARD.x + (BOARD_L + BOARD_R) / 2;
    const  len = BOARD_R - BOARD_L;
    add(group, mesh({ geo: rbox({ width: len - 0.3, height: 0.86, depth: 0.38, radius: 0.04 }), material: 0x5E3B2C, x: mid, y: BOARD.y - 0.46, z: BOARD.z, cast: true }));
    add(group, mesh({ geo: rbox({ width: len, height: 0.06, depth: 0.46, radius: 0.025 }), material: 0xBF9A64, x: mid, y: BOARD.y - 0.0, z: BOARD.z, cast: true }));
    add(group, mesh({ geo: rbox({ width: len - 0.16, height: 0.012, depth: 0.03, radius: 0.005 }), material: 0xC9AE7A, x: mid, y: BOARD.y + 0.031, z: BOARD.z + 0.19 }));
    // a red line across the board under the knife: where a gold line wants to be when you tap
    const mark = add(group, mesh({ geo: G.box, material: unlit(0xD9342B), x: BOARD.x, y: BOARD.y + 0.032, z: BOARD.z }));
    mark.scale.set(0.01, 0.002, 0.44);
    // the knife: a long steel blade along the board's depth, its wooden handle towards the camera
    const knife = add(group, new Group());
    add(knife, mesh({ geo: rbox({ width: 0.022, height: 0.13, depth: 0.34, radius: 0.008 }), material: STEEL, x: 0, y: 0.065, z: -0.04, cast: true }));
    add(knife, mesh({ geo: rbox({ width: 0.024, height: 0.014, depth: 0.34, radius: 0.004 }), material: 0x9AA4AC, x: 0, y: 0.13, z: -0.04 }));
    add(knife, mesh({ geo: rbox({ width: 0.03, height: 0.04, depth: 0.03, radius: 0.008 }), material: 0x3E3E44, x: 0, y: 0.075, z: 0.145 }));
    add(knife, mesh({ geo: rbox({ width: 0.034, height: 0.046, depth: 0.17, radius: 0.016 }), material: 0x5B3424, x: 0, y: 0.075, z: 0.245, cast: true }));
    // the row: the cabbage, the carrot and the tofu, then the block of tuna, end to end, a gold line over each cut
    const row = add(group, new Group());

    return finishFinishPieces();

function finishFinishPieces()
{
const { tex } = canvasTex(256, 64, sakuFace);
    const  side   = new MeshLambertMaterial({ color: 0x7A4626 });
    const  front  = new MeshLambertMaterial({ color: 0x8A4E2C });
    const block   = ROW[3].lens.reduce((total2, left2) => total2 + left2, 0);

    const fish = (at: number, len: number) =>
    {
        const canvasTexture = tex.clone();
        canvasTexture.repeat.set(len / block, 1);
        canvasTexture.offset.set(at / block, 0);
        canvasTexture.needsUpdate = true;

        return [side, side, new MeshLambertMaterial({ map: canvasTexture }), side, front, side];
    };

    return finishPieces();

function finishPieces()
{
const pieces = PIECES.map(point =>
    {
        const radius  = ROW[point.item];
        const  group2 = add(row, piece({ cut2: radius.k, index: point.n, len: point.len, distance: radius.d, fish, at: radius.lens.slice(0, point.n).reduce((total2, left2) => total2 + left2, 0) }));
        group2.position.set(point.x, Number(group2.userData.y), 0);

        return group2;
    });
    const guides = LINES.map(left2 =>
    {
        const radius = ROW[PIECES[left2.i].item];
        const  gl    = add(row, new Group());
        gl.position.set(left2.x, Number(pieces[left2.i].userData.top) + 0.003, 0);
        // (each line its own paint: it lights up while it's under the knife)
        const paint = unlit(0xE8B84A);

        for (const z of [-radius.d / 3, 0, radius.d / 3])
        {
            add(gl, mesh({ geo: G.box, material: paint, x: 0, y: 0, z })).scale.set(0.012, 0.004, radius.d / 4);
        }

        gl.userData.paint = paint;

        return gl;
    });
    // the bamboo basket at the board's left end
    const zaru = add(group, new Group());
    zaru.position.copy(ZARU);
    add(zaru, mesh({ geo: new CylinderGeometry(0.26, 0.2, 0.07, 24, 1, true), material: new MeshLambertMaterial({ color: 0xC9A86A, side: DoubleSide }), x: 0, y: 0.035, z: 0, cast: true }));
    add(zaru, mesh({ geo: new CylinderGeometry(0.2, 0.2, 0.008, 24), material: 0xB8955A, x: 0, y: 0.004, z: 0 }));
    add(zaru, mesh({ geo: new TorusGeometry(0.26, 0.013, 5, 28), material: 0xA27B45, x: 0, y: 0.07, z: 0 })).rotation.x = Math.PI / 2;

    for (let index = 0; index < BUILD_STEP_COUNT; index++)
    {
        add(zaru, mesh({ geo: new TorusGeometry(0.205 + index * 0.009, 0.003, 3, 28), material: 0xA9874F, x: 0, y: 0.012 + index * 0.01, z: 0 })).rotation.x = Math.PI / 2;
    }

    // where a throw's going to land, while it's aimed: a shadow on the stew
    const target = add(group, new Group());
    add(target, mesh({ geo: new CylinderGeometry(0.11, 0.11, 0.004, 20), material: new MeshBasicMaterial({ color: 0x2A1810, transparent: true, opacity: 0.45, depthWrite: false }) }));
    // the seasonings: a salt shaker, a bottle of soy, a tub of miso with its paddle
    const salt = new Group();
    add(salt, mesh({ geo: new CylinderGeometry(0.055, 0.06, 0.17, 12), material: 0xF4F1EA, x: 0, y: 0, z: 0, cast: true }));
    add(salt, mesh({ geo: new CylinderGeometry(0.058, 0.058, 0.04, 12), material: 0x8A99A6, x: 0, y: 0.1, z: 0 }));
    const soy = new Group();
    add(soy, mesh({ geo: new CylinderGeometry(0.055, 0.06, 0.2, 12), material: 0x3A1E14, x: 0, y: 0, z: 0, cast: true }));
    add(soy, mesh({ geo: new CylinderGeometry(0.025, 0.045, 0.06, 10), material: 0x3A1E14, x: 0, y: 0.13, z: 0 }));
    add(soy, mesh({ geo: new CylinderGeometry(0.03, 0.03, 0.04, 10), material: 0xC0392B, x: 0, y: 0.18, z: 0 }));
    return finishHandle();

function finishHandle()
{
add(soy, mesh({ geo: new CylinderGeometry(0.0565, 0.0605, 0.08, 12), material: 0xF4EEDF, x: 0, y: 0.0, z: 0 }));
    const miso = new Group();
    add(miso, mesh({ geo: new CylinderGeometry(0.1, 0.09, 0.09, 14), material: 0xB5844A, x: 0, y: 0, z: 0, cast: true }));
    add(miso, mesh({ geo: new CylinderGeometry(0.092, 0.092, 0.01, 14), material: 0xC98A3C, x: 0, y: 0.04, z: 0 }));
    add(miso, mesh({ geo: rbox({ width: 0.03, height: 0.2, depth: 0.012, radius: 0.005 }), material: 0x8A5A3B, x: 0.03, y: 0.1, z: 0 })).rotation.z = -0.3;
    const shakers = [salt, soy, miso].map(group2 => add(group, group2));
    // a ladle of its own, to stir with (the pot's own one is put away while the show's on)
    const ladle = add(group, new Group());
    add(ladle, mesh({ geo: G.sphere, material: 0x9AA4AC, x: 0, y: 0, z: 0 })).scale.set(0.13, 0.06, 0.13);
    const handle = add(ladle, mesh({ geo: G.rope, material: 0x8A5A3B, x: 0, y: 0.45, z: 0 }));
    handle.scale.set(1.3, 0.95, 1.3);
    // the stew's top and what's drawn on it, and bubbles: chunky ones, of twenty flat faces
    const broth = add(group, brothMesh());
    drawnParts(group);
    const bubble  = apart(() => new IcosahedronGeometry(1, 0), dice(0xB0B));
    const bubbles = Array.from({ length: 12 }, (_, j) =>
    {
        const second = add(group, mesh({ geo: bubble, material: 0xF6E2BE, x: 0, y: 0, z: 0 }));
        second.visible = false;
        second.rotation.y = j * 1.3;
        second.userData.t = Math.random();

        return second;
    });

    const fatMat           = new MeshLambertMaterial({ color: 0xF5C858 });
    const edge             = dice(0xFA7);
    const  patch: number[] = [0, 0, 0];
    const  fan: number[]   = [];

    return finishDisc();

function finishDisc()
{
for (let index2 = 0; index2 < BUILD_PATCH_COUNT; index2++)
    {
        const angle   = (index2 + (edge() - 0.5) * 0.5) / 6 * Math.PI * 2;
        const  radius = 0.7 + edge() * 0.5;
        patch.push(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
        fan.push(0, 1 + (index2 + 1) % 6, 1 + index2);
    }

    const disc = shape(patch, fan);
    const fat  = Array.from({ length: 16 }, (_, j) =>
    {
        const mesh2  = add(group, mesh({ geo: disc, material: fatMat, x: 0, y: 0, z: 0 }));
        const  width = 0.016 + ((j * 0.37) % 1) * 0.03;
        mesh2.scale.set(width, 1, width * 0.85);
        mesh2.rotation.y = j * 1.9;
        mesh2.receiveShadow = false;
        mesh2.userData = { a: j * 2.4, r: 0.1 + ((j * 0.61) % 1) * 0.6, v: (j % 2 ? 1 : -1) * (0.02 + (j % 5) * 0.01) };

        return mesh2;
    });
    // the mushroom and the handful of dried rice that are thrown in after the rest
    const mush  = add(group, fit({ object: newMushroom(), width: 0.2, height: 0.17, depth: 0.2 }));
    const  rice = add(group, driedRice());

    for (const object of [mush, rice])
    {
        object.visible = false;
        object.userData.sc = object.scale.clone();
        object.userData.ry = object.rotation.y;
    }

    const hand = add(group, new Group());
    // (the arc's dots: cream while it'd land in the pot, red while it'd miss)
    const dotIn = new MeshBasicMaterial({ color: 0xFFF8E6, transparent: true, opacity: 0.95, depthWrite: false });
    const dots  = Array.from({ length: AIM_DOTS }, () =>
    {
        const mesh2 = add(group, new Mesh(G.sphere, dotIn));
        mesh2.visible = false;
        mesh2.renderOrder = 3;
        mesh2.userData.out = new MeshBasicMaterial({ color: 0xE0533F, transparent: true, opacity: 0.95, depthWrite: false });
        mesh2.userData.in = dotIn;

        return mesh2;
    });
    group.visible = false;

    return { g: group, knife, row, pieces, guides, target, shakers, ladle, bubbles, mush, rice, broth, fat, hand, dots };
}
}
}
}
}

// ---------- the steps ----------
interface Step {
    name: string; kanji: string; cap: string; shot: keyof typeof SHOTS;
    stars: number; done: boolean;
    // Holds started while the step's name is up carry on into it.
    hold?: boolean;
    start(): void; update(dt: number): void;
    down?(x: number, y: number): void; move?(x: number, y: number): void; up?(x: number, y: number): void;
    // Space or E (instead of the pointer).
    key?(): void;

    leave?(): void;

    settle?(): void;
}

const STARS = [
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

function callout({ text, at, score, big = false }: { text: string; at: Vector3; score: number; big?: boolean })
{
    const el = document.createElement('div');

    const chooseClassName = () =>
    {
        if (score >= 1)
        {
            return ' top';
        }

        if (score > 0)
        {
            return '';
        }

        return ' miss';
    };

    el.className = `shPop${chooseClassName()}${big ? ' big' : ''}`;
    el.textContent = text;
    const vector = at.clone().project(camera);
    el.style.left = `${(vector.x + 1) / 2 * 100}%`;
    el.style.top = `${(1 - vector.y) / 2 * 100}%`;
    ui.pops.append(el);
    setTimeout(() => el.remove(), 1000);
}

const shake = { t: 0 };

function cutStep(values: Set, got: number[]): Step
{
    for (let j = got.length; j < LINES.length; j++)
    {
        got.push(-1);
    }

    const cuts = LINES.map((_, j) => ({ done: got[j] >= 0, cut: got[j] > 0, score: Math.max(0, got[j]) }));

    const mark = (j: number, score: number) =>
    {
        const color2 = cuts[j];
        color2.done = true;
        color2.cut = score > 0;
        color2.score = score;
        got[j] = score;
    };

    const off    = PIECES.map(() => false);
    let time     = 0;
    let  chop    = 0;
    let  end     = 0;
    let  swept   = false;
    const knifeX = BOARD.x;
    const rowX   = () => BOARD.x + ROW_FROM - CUT_V * time;
    const lineX  = (j: number) => rowX() + LINES[j].x;

    const toBasket = (i: number) =>
    {
        if (!off[i])
        {
            off[i] = true;
            hop({ object: values.pieces[i], to: slot(i) });
        }
    };

    const SAY = V(knifeX - 0.24, BOARD.y + 0.2, BOARD.z - 0.04);

    function tap()
    {
        if (chop > TAP_CHOP_THRESHOLD)
        {
            return;
        }

        chop = 1;

        const collectFilter = () =>
        {
            const result = [];

            for (const x of cuts.map((cut2, j) => ({ c: cut2, j })))
            {
                if (!x.c.done)
                {
                    result.push(x);
                }
            }

            return result;
        };

        const open = collectFilter();

        if (!open.length)
        {
            return;
        }

        let best = open[0];
        let  err = Infinity;

        for (const object of open)
        {
            const entry = Math.abs(lineX(object.j) - knifeX);

            if (entry < err)
            {
                err = entry;
                best = object;
            }
        }

        const at = V(knifeX, BOARD.y + 0.12, BOARD.z);

        return finishBest();

function finishBest()
{
if (err >= RAGGED)
        {
            callout({ text: 'Miss', at: SAY, score: 0 });

            return;
        }

        const color2 = best.c;

        const chooseMark = (): number =>
        {
            if (err < CLEAN)
            {
                return 1;
            }

            if (err < GOOD)
            {
                return 0.6;
            }

            return 0.2;
        };

        mark(best.j, chooseMark());

        const chooseText = (): string =>
        {
            if (color2.score === 1)
            {
                return 'Clean!';
            }

            if (color2.score > TAP_COLOR2_SCORE_THRESHOLD)
            {
                return 'Good';
            }

            return 'Ragged';
        };

        callout({ text: chooseText(), at: SAY, score: color2.score, big: color2.score === 1 });
        chipsFx(at);
        shake.t = 0.12;
        values.guides[best.j].visible = false;
}
    }

    return {
        name: 'Cut', kanji: '切', cap: 'Tap when a gold line lights up', shot: 'cut', stars: 0, done: false,
        start()
        {
            values.row.visible = values.knife.visible = true;
            values.pieces.forEach((object, i) =>
            {
                values.row.add(object);
                object.visible = true;
                object.position.set(pieceX(got, i), Number(object.userData.y), 0);
                object.rotation.set(0, 0, 0);
            });
            values.guides.forEach((group, j) =>
            {
                group.visible = !cuts[j].done;
            });
            values.row.position.set(rowX(), BOARD.y, BOARD.z);
            values.knife.position.set(knifeX, BOARD.y + 0.2, BOARD.z);
        },
        update(dt)
        {
            time += dt;
            chop = Math.max(0, chop - dt * 5.5);
            values.row.position.x = rowX();

            values.pieces.forEach((object, i) =>
            {
                if (off[i])
                {
                    return;
                }

                object.position.x = pieceX(got, i);

                if (rowX() + object.position.x < knifeX - 0.42)
                {
                    toBasket(i);
                }
            });
            // the knife comes down and goes back up
            values.knife.position.y = BOARD.y + 0.035 + 0.17 * (1 - Math.sin((1 - chop) * Math.PI) * (chop > 0 ? 1 : 0));
            cuts.forEach((cut2, j) =>
            {
                if (!cut2.done && lineX(j) < knifeX - RAGGED)
                {
                    mark(j, 0);
                    callout({ text: 'Missed', at: SAY, score: 0 });
                }
            });
            // a line under the knife, near enough for a good cut, lights up and stands out: tap now
            values.guides.forEach((group, j) =>
            {
                const lit = !cuts[j].done && Math.abs(lineX(j) - knifeX) < GOOD;
                (group.userData.paint as MeshBasicMaterial).color.setHex(lit ? 0xFFF8DC : 0xE8B84A);
                group.scale.set(lit ? 1.8 : 1, lit ? 2.5 : 1, 1);
            });

            if (time > CUT_S + 0.3)
            {
                cuts.forEach((cut2, j) =>
                {
                    if (!cut2.done)
                    {
                        mark(j, 0);
                    }
                });
            }

            // the last line done, what's left on the board is swept into the basket too
            if (cuts.every(cut2 => cut2.done))
            {
                if (!swept)
                {
                    swept = true;
                    PIECES.forEach((_, i) => toBasket(i));
                }

                if ((end += dt) > UPDATE_THRESHOLD)
                {
                    this.done = true;
                }
            }

            if (this.done)
            {
                this.stars = STARS[0](got);
            }
        },
        down: tap,
    };
}

function throwStep(values: Set, cut: number[], got: number[]): Step
{
    type Hand = { parts: Object3D[]; offs: Vector3[]; up: boolean };
    let hands: Hand[]                                = [];
    let i                                            = got.length;
    let  time                                        = 0;
    let  wait                                        = 0;
    let st: 'hop' | 'ready' | 'fly' | 'wait' | 'tip' = 'ready';

    let rest: Object3D[]                                   = [];
    let drag: { x: number; y: number } | null              = null;
    let  fly: { a: Vector3; b: Vector3; t: number } | null = null;
    // Where it'll land, while it's aimed (anywhere on the stew's level, in the pot or not).
    let aimAt: Vector3 | null = null;

    return finishRest();

function finishRest()
{
const REST = V(BOARD.x + 0.32, BOARD.y + 0.031, BOARD.z + 0.04);

    function cutPieces(): Hand[]
    {
        return ROW.map((_, item) =>
        {
            const all    = PIECES.flatMap((point, index) => (point.item === item ? [index] : []));
            const first  = LINES.findIndex((left2, j) => PIECES[left2.i].item === item && cut[j] > 0);
            const ids    = first < 0 ? all : all.filter(factor => factor <= LINES[first].i);
            const  whole = ids.reduce((total2, id) => total2 + PIECES[id].len, 0);
            let x        = -whole / 2;
            const offs   = ids.map(id =>
            {
                const vector = V(x + PIECES[id].len / 2, values.pieces[id].userData.y - 0.031, 0);
                x += PIECES[id].len;

                return vector;
            });

            return { parts: ids.map(id => values.pieces[id]), offs, up: true };
        });
    }

    function lay(count: number)
    {
        values.row.visible = values.knife.visible = false;
        hands = [...cutPieces(),
            ...(growOpen() ? [{ parts: [values.mush], offs: [V(0, 0.039, 0)], up: true }] : []), { parts: [values.rice], offs: [V(0, 0.039, 0)], up: false }];
        values.mush.visible = growOpen();
        values.rice.visible = true;
        values.g.add(values.mush);
        values.mush.position.copy(MUSH_AT);
        values.g.add(values.rice);
        values.rice.position.copy(RICE_AT);
        values.pieces.forEach((object, index) =>
        {
            values.g.add(object);
            object.visible = true;
            object.position.copy(slot(index));
            object.rotation.set(0, index * 1.3, 0);
        });
        hands.slice(0, count).forEach((hand2, j) =>
        {
            if (!(got[j] > 0))
            {
                hand2.parts.forEach(object =>
                {
                    object.visible = false;
                });

                return;
            }

            const angle   = rnd(0, 6);
            const  radius = rnd(0, 0.4);
            hand2.parts.forEach(object => drown({ object, x: POT.x + Math.cos(angle) * radius + rnd(-0.1, 0.1), z: POT.z + Math.sin(angle) * radius + rnd(-0.1, 0.1), up: hand2.up, under: true }));
        });
        const thrown = hands.flatMap(hand2 => hand2.parts);
        rest = values.pieces.filter(object => !thrown.includes(object));

        // (every throw made: what was left in the basket went in after them)
        if (count >= hands.length)
        {
            rest.forEach((object, index) =>
            {
                const [x, z] = tipAt(index);
                drown({ object, x, z, up: true, under: true });
            });
        }
    }

    const tipAt = (factor: number) =>
    {
        const angle   = factor * 2.1 + 0.4;
        const  radius = 0.22 + (factor % 3) * 0.13;

        return [POT.x + Math.cos(angle) * radius, POT.z + Math.sin(angle) * radius];
    };

    function tip()
    {
        st = 'tip';
        rest.forEach((object, index) =>
        {
            const [x, z] = tipAt(index);
            hop({ object, to:      V(x, STEW_Y + 0.02, z), up:      0.55, options: {
                dur:  0.5, wait: index * 0.14,
                then: () =>
                {
                    wave({ x, z, first2: 0.03, ring: !isHigh() });
                    splashFx({ x, z }, STEW_Y);
                    drown({ object, x, z });
                },
            } });
        });
    }

    const finish = () =>
    {
        this_.stars = STARS[1](got);
        this_.done = true;
    };

    function next()
    {
        if (i >= hands.length)
        {
            if (rest.length)
            {
                tip();
            }
            else
            {
                finish();
            }

            return;
        }

        const hand2 = hands[i];
        hand2.parts.forEach((object, index) =>
        {
            object.rotation.set(0, 0, 0);
            hop({ object, to: REST.clone().add(hand2.offs[index]), up: 0.22 });
        });
        st = 'hop';
    }

    function grab()
    {
        const hand2 = hands[i];
        values.hand.position.copy(REST);
        values.hand.rotation.set(0, 0, 0);
        hand2.parts.forEach((object, index) =>
        {
            values.hand.add(object);
            object.position.copy(hand2.offs[index]);
        });
        st = 'ready';
    }

    function land()
    {
        if (!fly)
        {
            return;
        }

        const hand2     = hands[i];
        const  distance = Math.hypot(fly.b.x - POT.x, fly.b.z - POT.z) / STEW_R;
        const  inPot    = distance < 1;

        const chooseSc = () =>
        {
            if (!inPot)
            {
                return 0;
            }

            if (distance < SC_DISTANCE_THRESHOLD)
            {
                return 1;
            }

            return 0.6;
        };

        const sc = chooseSc();
        got.push(sc);

        const chooseText2 = (): string =>
        {
            if (sc === 1)
            {
                return 'Bullseye!';
            }

            if (sc)
            {
                return 'In!';
            }

            return 'Splash!';
        };

        callout({ text: chooseText2(), at: fly.b.clone().setY(STEW_Y + 0.25), score: sc, big: sc === 1 });

        if (inPot)
        {
            // (on High the splash draws its own ring: fx.ts)
            splashFx({ x: fly.b.x, z: fly.b.z }, STEW_Y);
            wave({ x: fly.b.x, z: fly.b.z, first2: 0.045, ring: !isHigh() });
            // (a joined run lands a little apart)
            hand2.parts.forEach((object, index) => drown({ object, x: fly!.b.x + hand2.offs[index].x * 0.7 + rnd(-0.05, 0.05), z: fly!.b.z + rnd(-0.08, 0.08), up: hand2.up }));
        }
        else
        {
            hand2.parts.forEach(object =>
            {
                values.g.add(object);
                object.visible = false;
            });
        }

        fly = null;
        st = 'wait';
        wait = 0.3;
    }

    const this_: Step = {
        name: 'Throw', kanji: '投', cap: 'Drag up to aim, let go', shot: 'throw', stars: 0, done: false,
        start()
        {
            values.target.visible = false;
            aimArc({ vector: null, second: null });
            lay(i);
            next();
        },
        settle()
        {
            lay(Infinity);
        },
        update(dt)
        {
            time += dt;

            placeFly();

function placeFly()
{
if (st === 'hop' && !hops.some(x => hands[i].parts.includes(x.o)))
            {
                grab();
            }
            else if (st === 'tip')
            {
                if (!hops.some(x => rest.includes(x.o)))
                {
                    finish();
                }
            }
            else if (st === 'fly' && fly)
            {
                fly.t = Math.min(1, fly.t + dt / 0.55);
                const factor = fly.t;
                arcAt({ vector: fly.a, second: fly.b, factor, out: values.hand.position });
                values.hand.rotation.x += dt * 9;
                values.hand.rotation.z += dt * 5;

                if (factor >= 1)
                {
                    land();
                }
            }
            else if (st === 'wait' && (wait -= dt) <= 0)
            {
                i++;
                next();
            }
            else if (st === 'ready' && !drag)
            {
                values.hand.position.y = REST.y + Math.abs(Math.sin(time * 5)) * 0.03;
            }
}

            // while it's aimed, the dotted arc it'll fly along, from where it's held to where it'll land
            aimArc({ vector: drag && aimAt ? values.hand.position : null, second: drag ? aimAt : null, time, inPot: !!aimAt && Math.hypot(aimAt.x - POT.x, aimAt.z - POT.z) < STEW_R });
        },
        down(x, y)
        {
            if (st === 'ready')
            {
                drag = { x, y };
            }
        },
        move(x, y)
        {
            if (!drag || st !== 'ready')
            {
                return;
            }

            // (it follows the finger a little, up off the board, and its shadow shows where it'd land)
            const dy = clamp((drag.y - y) / viewSize.h, 0, 0.2);
            values.hand.position.set(REST.x + clamp((x - drag.x) / viewSize.w, -0.15, 0.15) * 0.8, REST.y + dy * 0.6, REST.z - dy * 0.4);
            const vector = y < drag.y - 14 ? onStew(drag.x + (x - drag.x) * 2.7, drag.y + (y - drag.y) * 2.7) : null;
            values.target.visible = !!vector && Math.hypot(vector.x - POT.x, vector.z - POT.z) < STEW_R;

            if (vector)
            {
                values.target.position.set(vector.x, STEW_Y + stewH(vector.x, vector.z) + 0.012, vector.z);
            }

            aimAt = vector;
        },
        up(x, y)
        {
            if (!drag || st !== 'ready')
            {
                drag = null;

                return;
            }

            const dx    = x - drag.x;
            const  dy   = y - drag.y;
            const  from = drag;
            drag = null;
            values.target.visible = false;
            aimAt = null;
            aimArc({ vector: null, second: null });

            // where the drag points, carried on 2.7 times as far
            if (dy > -14)
            {
                values.hand.position.copy(REST);
                callout({ text: 'Drag it up', at: REST.clone().setY(REST.y + 0.25), score: 0.5 });

                return;
            }

            const vector = onStew(from.x + dx * 2.7, from.y + dy * 2.7);

            if (!vector)
            {
                return;
            }

            fly = { a: values.hand.position.clone(), b: vector, t: 0 };
            st = 'fly';
        },
        leave()
        {
            land();

            if (got.length >= hands.length)
            {
                finish();
            }
        },
    };

    return this_;
}
}

interface Season { name: string; color: number; size: number; c: number; level: number; score: number | null }

function seasonStep(values: Set, got: number[], lines: number[]): Step
{
    for (let j = lines.length; j < SEASON_STEP_LINES_COUNT; j++)
    {
        lines.push(rnd(0.42, 0.78));
    }

    // (one poured before, the show left since: it went in about to its line)
    const kinds: Season[] = [['Salt', 0xFFFFFF, 0.014], ['Soy', 0x3A1E14, 0.02], ['Miso', 0xB8772F, 0.03]].map(([name, color, size], j) =>
        ({ name: name as string, color: color as number, size: size as number, c: lines[j], level: j < got.length ? lines[j] : 0, score: got[j] ?? null }));
    let i                             = got.length;
    let  held                         = 0;
    let  wait                         = 0;
    let  tilt                         = 0;
    let  drip                         = 0;
    let st: 'ready' | 'pour' | 'wait' = 'ready';
    const HANG                        = V(POT.x + 0.12, CY + 1.95, POT.z + 0.2);

    const show = () =>
    {
        values.shakers.forEach((group, j) =>
        {
            group.visible = j === i;
            group.position.copy(HANG);
            group.rotation.set(0, 0, 0);
        });
        meter(kinds[i]);
    };

    function stop()
    {
        if (st !== 'pour')
        {
            return;
        }

        const season2   = kinds[i];
        const  distance = Math.abs(season2.level - season2.c);

        const chooseScore = (): number =>
        {
            if (distance < STOP_DISTANCE_THRESHOLD)
            {
                return 1;
            }

            if (distance < STOP_DISTANCE_THRESHOLD_2)
            {
                return 0.6;
            }

            if (distance < STOP_DISTANCE_THRESHOLD_3)
            {
                return 0.2;
            }

            return 0;
        };

        const scoreNow = chooseScore();
        season2.score = scoreNow;
        got.push(scoreNow);

        const chooseText3 = (): string =>
        {
            if (scoreNow === 1)
            {
                return 'Perfect!';
            }

            if (scoreNow > STOP_SEASON2_SCORE_THRESHOLD)
            {
                return 'Good';
            }

            if (scoreNow > 0)
            {
                return 'A bit off';
            }

            if (season2.level > season2.c)
            {
                return 'Too much!';
            }

            return 'Too little';
        };

        callout({ text:  chooseText3(),
            at:    V(POT.x, STEW_Y + 0.35, POT.z), score: scoreNow, big:   scoreNow === 1 });
        st = 'wait';
        wait = 0.6;
    }

    return {
        name: 'Season', kanji: '味', cap: 'Hold to pour, let go in the band', shot: 'season', stars: 0, done: false, hold: true,
        start()
        {
            values.target.visible = false;
            show();
        },
        update(dt)
        {
            const season2 = kinds[i];
            const  group  = values.shakers[i];
            tilt = lerp(tilt, st === 'pour' ? 1 : 0, Math.min(1, dt * 12));
            group.rotation.z = tilt * 2.3;
            group.position.y = HANG.y + tilt * 0.08;

            const addPour = () =>
{
if (st === 'pour')
            {
                const addMouth = () =>
{
held += dt;
                season2.level = Math.min(1, season2.level + (0.16 + 0.6 * held) * dt);
                const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(group.rotation).add(group.position);
                pourFx({ at: mouth, color: season2.color, count: season2.name === 'Salt' ? 3 : 2, size: season2.size });
                // (where it goes in, the stew rings and takes its colour, the more the more's poured)
                seasoned(kinds.map(season3 => season3.level), end2.now);

                if ((drip -= dt) <= 0)
                {
                    drip = 0.08;
                    wave({ x: mouth.x - 0.05, z: mouth.z, first2: 0.007 });
                }

                if (season2.level >= 1)
                {
                    stop();
                }
};
addMouth();
            }
            else if (st === 'wait' && (wait -= dt) <= 0)
            {
                i++;
                held = 0;
                tilt = 0;

                if (i >= kinds.length)
                {
                    this.stars = STARS[2](got);
                    this.done = true;
                    meter(null);
                    values.shakers.forEach(x =>
                    {
                        x.visible = false;
                    });
                }
                else
                {
                    st = 'ready';
                    show();
                }
            }
};
addPour();

            if (!this.done)
            {
                meter(kinds[i]);
            }
        },
        down()
        {
            if (st !== 'ready')
            {
                return;
            }

            st = 'pour';
            held = 0;
            // (the colour spreads out from under the pour: what it was so far is what it is now)
            const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(values.shakers[i].rotation).add(values.shakers[i].position);

            if (end2.dye)
            {
                end2.was.copy(end2.now);
            }

            end2.dye = { x: mouth.x - 0.05, z: mouth.z, t: end2.t };
        },
        up: stop,
        leave()
        {
            stop();

            if (got.length >= kinds.length)
            {
                this.stars = STARS[2](got);
                this.done = true;
            }
        },
    };
}

function stirStep(values: Set, got: number[]): Step
{
    if (got.length < 2)
    {
        got.splice(0, got.length, 0, 0);
    }

    let acc                  = 0;
    let  speed               = 0;
    let  last: number | null = null;
    let  ang                 = -Math.PI / 2;
    let  on                  = false;
    let  idle                = 0;
    let  spin                = 0;
    let  wake                = 0;

    const toScreen = (x: number, z: number) =>
    {
        const point = V(x, STEW_Y, z).project(camera);

        return { x: (point.x + 1) / 2 * viewSize.w, y: (1 - point.y) / 2 * viewSize.h };
    };

    const centre = () => toScreen(POT.x, POT.z);
    // (the band drifts a little and slowly, and it's wide: a finger's circles are never even)
    const band        = () => 0.5 + Math.sin(got[0] * 0.8) * 0.08;
    const this_: Step = {
        name: 'Stir', kanji: '混', cap: 'Press the soup, then circle round', shot: 'stir', stars: 0, done: false,
        start()
        {
            values.ladle.visible = true;
            stirring = true;
            boil(0, band(), '');
        },
        update(dt)
        {
            idle += dt;

            // (nothing counts till the ladle's been taken up, on the soup)
            if (on)
            {
                got[0] += dt;
            }

            const time = got[0];
            const inst = acc / Math.max(dt, 1e-3);
            acc = 0;
            // (smoothed over about half a second, so an uneven circle or a frame without a move doesn't jolt the boil)
            speed += (inst - speed) * Math.min(1, dt * 2);
            speed *= Math.exp(-dt * 0.3);
            // (full boil at 1.6 turns a second: the band's middle, under one, is a pace a mouse keeps up too)
            const lv      = clamp(speed / (Math.PI * 2 * 1.6), 0, 1.15);
            const  color2 = band();
            const  ok     = Math.abs(lv - color2) < STIR_BAND;

            placeEnd2();

function placeEnd2()
{
if (on && time > STIR_GRACE && time <= STIR_GRACE + STIR_S && ok)
            {
                got[1] += dt;
            }

            const chooseBoil = (): string | undefined =>
            {
                if (ok)
                {
                    return 'Nice simmer';
                }

                if (lv < color2)
                {
                    return 'Faster!';
                }

                return 'Boiling over!';
            };

            boil(lv, color2, on && time > STIR_GRACE ? chooseBoil() : '');

            end2.whirl = lv;
            end2.boil = 0.15 + lv * 0.85;
            end2.swirl += speed * dt * 0.35;
            end2.rise = Math.max(end2.rise, clamp(time / (STIR_GRACE + STIR_S) * 1.4, 0, 1));

            // the ladle goes round with the finger (and till it's taken up, it bobs where it lies, asking to be), leaving a wake
            if (last == null)
            {
                ang += speed * dt;
            }

            const lx  = POT.x + Math.cos(ang) * 0.42;
            const  lz = POT.z + Math.sin(ang) * 0.42;
            values.ladle.position.set(lx, STEW_Y + stewH(lx, lz) + 0.02 + (on ? 0 : Math.abs(Math.sin(idle * 4)) * 0.05), lz);
            values.ladle.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);

            if (lv > UPDATE_LV_THRESHOLD && (wake -= dt) <= 0)
            {
                wake = 0.12;
                wave({ x: lx, z: lz, first2: 0.004 + lv * 0.008 });
            }
}

            if (time >= STIR_GRACE + STIR_S)
            {
                this_.stars = STARS[3](got);
                callout({ text: `${Math.round(got[1] / STIR_S * 100)}% in the band`, at: effectOrigin.set(POT.x, STEW_Y + 0.4, POT.z), score: this_.stars / 3, big: this_.stars === UPDATE_THIS__STARS_VALUE });
                this_.done = true;
                boil(null);
                stirring = false;
                end2.rise = 1;
            }
        },
        down(x, y)
        {
            // (the first press has to be on the soup: that's where the ladle is)
            if (!on)
            {
                const vector = onStew(x, y);

                if (!vector || Math.hypot(vector.x - POT.x, vector.z - POT.z) > STEW_R)
                {
                    callout({ text: 'On the soup!', at: V(POT.x, STEW_Y + 0.3, POT.z), score: 0.5 });

                    return;
                }

                on = true;
                wave({ x: vector.x, z: vector.z, first2: 0.02 });
            }

            const color2 = centre();
            last = Math.hypot(x - color2.x, y - color2.y) > DOWN_THRESHOLD_LIMIT ? Math.atan2(y - color2.y, x - color2.x) : null;
        },
        move(x, y)
        {
            if (!on)
            {
                return;
            }

            const color2 = centre();
            const  angle = Math.atan2(y - color2.y, x - color2.x);

            // (right over the middle the angle swings wildly for a tiny move: it doesn't count there)
            if (Math.hypot(x - color2.x, y - color2.y) < MOVE_THRESHOLD_LIMIT)
            {
                last = null;

                return;
            }

            if (last == null)
            {
                last = angle;

                return;
            }

            let distance = angle - last;

            while (distance > Math.PI)
            {
                distance -= Math.PI * 2;
            }

            while (distance < -Math.PI)
            {
                distance += Math.PI * 2;
            }

            acc += Math.min(Math.abs(distance), 1);
            last = angle;
            // (the screen's y runs down, the world's z towards the camera: the same way round)
            ang = angle;
        },
        // (letting go doesn't stop it: the ladle goes on following the mouse; a finger lifted just leaves it there)
        up()
        {
            // the next press picks the ladle up where it's pointed
        },
        // (each press of the key takes the ladle a step round, on the soup half way out)
        key()
        {
            const color2  = centre();
            const  entry  = toScreen(POT.x + STEW_R / 2, POT.z);
            const  radius = Math.max(30, Math.hypot(entry.x - color2.x, entry.y - color2.y));
            this_.down!(color2.x + Math.cos(spin) * radius, color2.y + Math.sin(spin) * radius);
            spin += 1.4;
            this_.move!(color2.x + Math.cos(spin) * radius, color2.y + Math.sin(spin) * radius);
        },
        leave()
        {
            stirring = false;
        },
    };

    return this_;
}

// ---------- the broadcast's frame ----------
const elementById = (id: string) => document.getElementById(id)!;
const ui          = {
    root:   elementById('show'), steps:  elementById('showSteps'), banner: elementById('showBanner'), pops:   elementById('showPops'), cap:    elementById('showCap'),
    meter:  elementById('showMeter'), boil:   elementById('showBoil'), card:   elementById('showCard'), intro:  elementById('showIntro'), btn:    elementById('cook') as HTMLButtonElement,
    bonus:  elementById('potBonus'),
};
const SEAS = ['Salt', 'Soy', 'Miso'];

function meter(season2: Season | null)
{
    ui.meter.hidden = !season2;

    if (!season2)
    {
        return;
    }

    ui.meter.style.setProperty('--c', String(season2.c));
    ui.meter.style.setProperty('--lv', String(season2.level));
    ui.meter.dataset.k = season2.name;
    ui.meter.querySelector('b')!.textContent = season2.name;
    ui.meter.querySelectorAll('i.dot').forEach((element, j) =>
    {
        (element as HTMLElement).dataset.on = String(SEAS[j] === season2.name);
    });
}

function boil(lv: number | null, color2 = 0.5, msg = '')
{
    ui.boil.hidden = lv == null;

    if (lv == null)
    {
        return;
    }

    ui.boil.style.setProperty('--lv', String(Math.min(1.1, lv) / 1.1));
    ui.boil.style.setProperty('--c', String(color2 / 1.1));
    ui.boil.dataset.ok = String(Math.abs(lv - color2) < STIR_BAND);
    ui.boil.querySelector('b')!.textContent = msg;
}

function scoreboard()
{
    if (!state)
    {
        return;
    }

    ui.steps.innerHTML = state.steps.map((st, j) =>
    {
        const on    = j === state!.i && (state!.phase === 'banner' || state!.phase === 'play');
        const  done = st.done;

        return `<li class="${on ? 'on' : ''}${done ? ' done' : ''}"><span class="k">${st.kanji}</span><span class="n">${st.name}</span><span class="st">${'★'.repeat(done ? st.stars : 0)}${'☆'.repeat(done ? 3 - st.stars : 3)}</span></li>`;
    }).join('');
}

function bannerFor(st: Step)
{
    ui.banner.querySelector('.k')!.textContent = st.kanji;
    ui.banner.querySelector('.w')!.textContent = `${st.name}!`;
    ui.banner.classList.remove('show');
    void ui.banner.offsetWidth;
    ui.banner.classList.add('show');
}

// ---------- the run ----------
const keyWas = V(0, 0, 0);
type Phase = 'in' | 'intro' | 'banner' | 'play' | 'after' | 'result' | 'out';
// The show on screen: where it is, its steps, and the run they keep their scores in (F.show once it's begun).
let state: { phase: Phase; t: number; i: number; steps: Step[]; downSent: boolean; run: ShowRun } | null = null;

export const showing = () => !!state;

const freshRun = (): ShowRun => ({ step: 0, got: [LINES.map(() => -1), [], [], []], lines: [] });

export function startShow()
{
    if (state || !canShow())
    {
        return false;
    }

    set ??= build();
    const values = set;
    values.g.visible = true;
    [values.knife, values.target, values.ladle, ...values.shakers, ...values.dots].forEach(group =>
    {
        group.visible = false;
    });
    // the row back on the board, whole, and the stew plain dashi with nothing in it (or as it was left)
    values.row.visible = true;
    values.pieces.forEach((object, i) =>
    {
        values.row.add(object);
        object.visible = true;
        object.position.set(PIECES[i].x, Number(object.userData.y), 0);
        object.rotation.set(0, 0, 0);
    });

    addRun();

function addRun()
{
for (const object of [values.mush, values.rice])
    {
        object.visible = false;
        object.rotation.set(0, Number(object.userData.ry), 0);
        object.scale.copy(object.userData.sc as Vector3);
    }

    bits.length = 0;
    waves.length = 0;
    hops.length = 0;
    drawn.rings.forEach(mesh2 =>
    {
        mesh2.visible = false;
    });
    const was   = currentFight().show;
    const  run  = was ?? freshRun();
    const  got2 = run.got;
    Object.assign(end2, { whirl: 0, swirl: 0, boil: 0.15, dye: null, rise: run.step > START_SHOW_RUN_STEP_LIMIT ? 1 : clamp((got2[3]?.[0] ?? 0) / (STIR_GRACE + STIR_S) * 1.4, 0, 1) });
    addSteps();

function addSteps()
{
seasoned([0, 1, 2].map(j => (j < got2[2].length ? run.lines[j] : 0)), end2.was);
    end2.now.copy(end2.was);
    stirring = false;
    const steps = [cutStep(values, got2[0]), throwStep(values, got2[0], got2[1]), seasonStep(values, got2[2], run.lines), stirStep(values, got2[3])];
    // (carrying on: the steps already played are done, their stars as they were, the set as they left it)
    steps.forEach((st, j) =>
    {
        if (j < run.step)
        {
            st.done = true;
            st.stars = STARS[j](got2[j]);
            st.settle?.();
        }
    });
    state = { phase: 'in', t: 0, i: run.step, steps, downSent: false, run };
    aim(SHOTS.wide);

    potMesh.getObjectByName('potFill')!.visible = false;
    updStew(0);

    for (const label of ['potLadle', 'potTally', 'potCord'])
    {
        const object2 = potMesh.getObjectByName(label);

        if (object2)
        {
            object2.visible = false;
        }
    }

    const pad = cellar.getObjectByName('potPad');

    if (pad)
    {
        pad.visible = false;
    }

    // (and what would hang frozen in the air while the game holds still: bowls on their way to the counter, the steam)
    cellar.children.forEach(object3 =>
    {
        if (object3.name === 'potFlight' || object3.name === 'potSteam')
        {
            object3.visible = false;
        }
    });
    player.g.visible = false;

    // (what's in their arms too: it stands in the scene, not on them, right in front of the board)
    addSofar();

function addSofar()
{
for (const mesh2 of player.back.all())
    {
        if (mesh2.visible)
        {
            mesh2.visible = false;
            cleared.push(mesh2);
        }
    }

    // (the hearth's fire light hangs right over the prep board: up and back it goes, as the show's key light)
    keyWas.copy(lights[3].position);
    lights[3].position.set(POT.x + 0.7, CY + 2.7, POT.z + 2.9);
    document.body.classList.add('show');
    ui.root.hidden = false;
    ui.card.hidden = true;
    ui.intro.hidden = false;
    ui.cap.textContent = 'The game waits while you cook';
    const sofar = steps.reduce((total2, st) => total2 + (st.done ? st.stars : 0), 0);
    ui.intro.querySelector('.sub')!.textContent = was
        ? `★ ${sofar} so far · ${steps[Math.min(run.step, steps.length - 1)].name} next`
        : '🔪 Cut · 🐟 Throw · 🧂 Season · 🥄 Stir';
    ui.intro.querySelector('.bonus')!.textContent = `Up to +${BONUS_TIERS[0].pct}% bowls for ${BONUS_S} s`;
    elementById('showGo').textContent = was ? 'Carry on' : 'Start';
    meter(null);
    boil(null);
    scoreboard();
    potMusic({ play: true });
}
}
}

    return true;
}

function begin()
{
    if (!state)
    {
        return;
    }

    // (it's kept from here on: leaving now carries on later from where it was left)
    currentFight().show = state.run;

    if (state.i >= state.steps.length)
    {
        state.i = state.steps.length - 1;
        finish();

        return;
    }

    const st = state.steps[state.i];
    state.phase = 'banner';
    state.t = 0;
    state.downSent = false;
    aim(SHOTS[st.shot]);
    ui.cap.textContent = st.cap;
    st.start();
    scoreboard();
    bannerFor(st);
}

function finish()
{
    if (!state)
    {
        return;
    }

    state.phase = 'result';
    state.t = 0;
    const total = state.steps.reduce((total2, st) => total2 + st.stars, 0);
    const  tier = showResult(total);
    aim(SHOTS.wide);
    ui.cap.textContent = `${total} of 12 stars`;
    ui.card.hidden = false;
    ui.card.querySelector('.stars')!.textContent = `★ ${total} / 12`;
    ui.card.querySelector('.tier')!.textContent = tier.name;
    ui.card.querySelector('.bonus')!.textContent = tier.pct ? `+${tier.pct}% bowls · ${BONUS_S} s` : 'No bonus this time';
    ui.card.querySelector('.sub')!.textContent = tier.pct ? `🍲 ${batchBowls()} a batch` : 'Cook again any time';
    const hanko = ui.card.querySelector('.hanko')!;

    const chooseTextContent = (): string | null =>
    {
        if (tier.pct >= FINISH_TIER_PCT_LIMIT)
        {
            return '極';
        }

        if (tier.pct >= FINISH_TIER_PCT_LIMIT_2)
        {
            return '旨';
        }

        if (tier.pct)
        {
            return '良';
        }

        return '薄';
    };

    hanko.textContent = chooseTextContent();
    hanko.classList.remove('show');
    void (hanko as HTMLElement).offsetWidth;
    hanko.classList.add('show');
    scoreboard();
}

export function stopShow()
{
    if (!state || state.phase === 'out')
    {
        return;
    }

    if (state.phase === 'play')
    {
        const st = state.steps[state.i];
        st.leave?.();

        if (st.done)
        {
            state.run.step = state.i + 1;
        }
    }

    state.phase = 'out';
    state.t = 0;
    ui.root.hidden = true;
    document.body.classList.remove('show');
    meter(null);
    boil(null);
    potMusic({ play: false });
}

function gone()
{
    const values = set!;
    values.g.visible = false;

    for (const label of ['potLadle', 'potTally', 'potCord'])
    {
        const object = potMesh.getObjectByName(label);

        if (object)
        {
            object.visible = true;
        }
    }

    const pad = cellar.getObjectByName('potPad');

    if (pad)
    {
        pad.visible = true;
    }

    cellar.children.forEach(object2 =>
    {
        if (object2.name === 'potFlight')
        {
            object2.visible = true;
        }
    });
    potMesh.getObjectByName('potFill')!.visible = true;
    stirring = false;
    player.g.visible = true;
    // (and what was put away for the camera)
    cleared.splice(0).forEach(object2 =>
    {
        object2.visible = true;
    });
    lights[3].position.copy(keyWas);
    showCam.k = 0;
    state = null;
}

// Moves the show on by `dt` (instead of the game, while it's on: game.ts).
export function updShow(dt: number)
{
    if (!state)
    {
        return;
    }

    state.t += dt;
    updFx(dt);
    updStew(dt);
    updHops(dt);
    shake.t = Math.max(0, shake.t - dt);

    if (state.phase === 'in')
    {
        const showState = state;
const advanceState2 = () =>
{
showCam.k = Math.min(1, showState.t / 0.5);

        if (showState.t >= UPD_SHOW_STATE_T_THRESHOLD)
        {
            showState.phase = 'intro';
            showState.t = 0;
        }
};
advanceState2();

        return;
    }

    if (state.phase === 'out')
    {
        showCam.k = Math.max(0, 1 - state.t / 0.5);

        if (state.t >= UPD_SHOW_STATE_T_THRESHOLD)
        {
            gone();
        }

        return;
    }

    showCam.k = 1;
    const st = state.steps[state.i];

    const showState = state;
advanceState();

function advanceState()
{
if (showState.phase === 'banner' && showState.t > UPD_SHOW_STATE_T_THRESHOLD_2)
    {
        showState.phase = 'play';
        showState.t = 0;

        if (pressed && st.hold)
        {
            showState.downSent = true;
            st.down?.(viewSize.w / 2, viewSize.h / 2);
        }
    }
    else if (showState.phase === 'play')
    {
        st.update(dt);

        if (st.done)
        {
            showState.phase = 'after';
            showState.t = 0;
            showState.run.step = showState.i + 1;
            scoreboard();
        }
    }
    else if (showState.phase === 'after' && showState.t > UPD_SHOW_STATE_T_THRESHOLD_3)
    {
        showState.i++;

        if (showState.i >= showState.steps.length)
        {
            showState.i = showState.steps.length - 1;
            finish();
        }
        else
        {
            begin();
        }
    }
}
}

export const showShake = () => (shake.t > 0 ? shake.t * 0.08 : 0);

// ---------- the Cook button, and the bonus on the HUD ----------
let eWas    = false;
const atPot = () => stage.n === AT_POT_STAGE_N_VALUE && level.down && Math.hypot(player.g.position.x - POT_PAD.x, player.g.position.z - POT_PAD.z) < POT_PAD.r;
const mmss  = (scale2: number) => `${Math.floor(scale2 / 60)}:${String(Math.ceil(scale2) % 60).padStart(2, '0')}`;

// Shows the Cook button while the player's at the pot (pressing E there works too), and the bonus while it lasts.
export function updCookButton()
{
    const here   = atPot() && !state;
    const  ready = canShow();
    ui.btn.hidden = !here;

    if (here)
    {
        ui.btn.disabled = !ready;
        // (waiting out the bonus)
        ui.btn.querySelector('b')!.textContent = ready ? 'Cook' : mmss(currentFight().bonus.t);
    }

    const enabled = keyHeld('e');

    if (here && ready && enabled && !eWas)
    {
        startShow();
    }

    eWas = enabled;
    const on = stage.n === ON_STAGE_N_VALUE && currentFight().bonus.t > 0;
    ui.bonus.hidden = !on;

    if (on)
    {
        ui.bonus.querySelector('.v')!.textContent = `+${currentFight().bonus.pct}% · ${mmss(currentFight().bonus.t)}`;
    }
}

ui.btn.addEventListener('click', () =>
{
    if (atPot())
    {
        startShow();
    }
});

// ---------- input ----------
const ray      = new Raycaster();
const  ndc     = new Vector2();
const  stewTop = new Plane(V(0, 1, 0), -STEW_Y);

function onStew(x: number, y: number)
{
    ndc.set(x / viewSize.w * 2 - 1, -(y / viewSize.h) * 2 + 1);
    ray.setFromCamera(ndc, camera);

    return ray.ray.intersectPlane(stewTop, V(0, 0, 0));
}

let pressed = false;
const play  = elementById('showPlay');
play.addEventListener('pointerdown', event =>
{
    // (the cards' buttons are pressed as buttons)
    if (!state || (event.target as Element).closest('.shCard'))
    {
        return;
    }

    pressed = true;

    try
    {
        play.setPointerCapture(event.pointerId);
    }
    catch
    {
        // a pointer that's already gone
    }

    event.preventDefault();

    if (state.phase === 'play')
    {
        state.downSent = true;
        state.steps[state.i].down?.(event.clientX, event.clientY);
    }
});

addEventListener('pointermove', event =>
{
    if (state?.phase !== 'play')
    {
        return;
    }

    const st = state.steps[state.i];

    if (pressed && !state.downSent && st.hold)
    {
        state.downSent = true;
        st.down?.(event.clientX, event.clientY);
    }

    st.move?.(event.clientX, event.clientY);
});

const lift = (event: PointerEvent) =>
{
    if (!pressed)
    {
        return;
    }

    pressed = false;

    if (state?.phase === 'play' && state.downSent)
    {
        state.steps[state.i].up?.(event.clientX, event.clientY);
    }
};

addEventListener('pointerup', lift);
addEventListener('pointercancel', lift);
// the keyboard: Space (or E) taps, holds and stirs; it starts the show from its ready card too
addEventListener('keydown', event =>
{
    if (!state || (event.code !== 'Space' && event.code !== 'KeyE'))
    {
        return;
    }

    event.preventDefault();

    if (event.repeat)
    {
        return;
    }

    if (state.phase === 'intro')
    {
        elementById('showGo').click();

        return;
    }

    if (state.phase !== 'play')
    {
        return;
    }

    const st = state.steps[state.i];

    if (st.key)
    {
        st.key();
    }
    else
    {
        st.down?.(viewSize.w / 2, viewSize.h / 2);
    }
});
addEventListener('keyup', event =>
{
    if (state?.phase !== 'play' || (event.code !== 'Space' && event.code !== 'KeyE'))
    {
        return;
    }

    const st = state.steps[state.i];

    if (st.name === 'Season')
    {
        st.up?.(0, 0);
    }
});
elementById('showGo').addEventListener('click', () =>
{
    if (state?.phase === 'intro')
    {
        ui.intro.hidden = true;
        begin();
    }
});
elementById('showShut').addEventListener('click', stopShow);
elementById('showBack').addEventListener('click', stopShow);

export const showState = () => (state ? {
    phase: state.phase, step: state.steps[state.i]?.name, stars: state.steps.map(step2 => step2.stars), run: structuredClone(state.run), hidden: cleared.length,

    aim: { dots: set!.dots.filter(mesh2 => mesh2.visible).length, red: set!.dots.filter(mesh2 => mesh2.visible && mesh2.material !== mesh2.userData.in).length },

    stew: { colour: end2.now.getHex(), was: end2.was.getHex(), in: bits.map(bit => bit.o.position.y - STEW_Y), rise: end2.rise },
} : null);

export const stewParts = () => (set ? { top: set.broth, foamFrom: topCut!.foamFrom, bubbles: set.bubbles, fat: set.fat, rings: drawn.rings, streaks: drawn.streaks! } : null);
export { BONUS_TIERS };
