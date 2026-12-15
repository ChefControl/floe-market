import { CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { cellar, CY } from './cellar';
import { MAMA_COUNTER as kitShapes, RISE, STOOLS, TABLE_SEAT, TABLES } from './cellarPlan';
import type { Person } from './characters';
import type { Hood } from './family';
import { apart, dice } from './kit';
import { canvasTex, FONT, G, mesh } from './render';
import { bubble } from './speech';
import type { Ruin } from './resto';

const GINGHAM_STEP_COUNT                         = 4;
const PANELLING_STEP_COUNT                       = 18;
export const NOREN_OF_STEP_COUNT                 = 6;
export const SHOP_NOREN_OF_STEP_COUNT            = 7;
export const BUILD_ROTATION_COUNT                = 5;
export const BUILD_STEP_COUNT                    = 6;
export const BUILD_STEP_COUNT_2                  = 12;
export const BUILD_RUIN_ROTATION_COUNT           = 5;
export const BUILD_RUIN_STEP_COUNT               = 3;
export const BUILD_RUIN_STEP_COUNT_2             = 5;
export const WEB_ANGLE_LIMIT                     = 8;
export const WEB_FIRST_LIMIT                     = 8;
export const TILES_STEP_COUNT                    = 4;
export const STAGE_OF_COUNT                      = 6;
export const STAGE_OF_COUNT_2                    = 5;
export const LOOK_OF_COUNT                       = 8;
export const LOOK_OF_COUNT_2                     = 7;
export const DRESS_ST_LIMIT                      = 3;
export const DRESS_CLEARED_LIMIT                 = 3;
export const UPD_RESTO_STAGE_N_VALUE             = 3;
export const TAKER_THRESHOLD                     = 0.01;
export const TAKER_THRESHOLD_2                   = 0.12;
export const EATING_DINER_EAT_THRESHOLD          = 8.5;
export const UPD_RESTO_THRESHOLD_LIMIT           = 3;
export const UPD_RESTO_CHIPS_LIMIT               = 10;
export const LIT_THRESHOLD                       = 0.6;
export const UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD = 0.5;
export const resto                               = apart(() => new Group(), dice(0x4E570));
cellar.add(resto);
export const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const lam     = (color: number, emissive = 0) => new MeshLambertMaterial({ color, emissive });

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

export function box({ object, material: model, x, y, z, sx, sy, sz, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.box, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

export function cyl({ object, material: model, x, y, z, radius, height, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; radius: number; height: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.cyl, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(radius, height, radius);

    return mesh2;
}

export function ball({ object, material: model, x, y, z, sx, sy = sx, sz = sx }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy?: number; sz?: number })
{
    const mesh2 = add(object, mesh({ geo: G.sphere, material: model, x, y: CY + y, z }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

export function sign({ object, x, y, z, width, height, ry, draw, px = 220 }: { object: Object3D; x: number; y: number; z: number; width: number; height: number; ry: number; draw: (context: CanvasRenderingContext2D, width2: number, height2: number) => void; px?: number })
{
    const material2 = new MeshLambertMaterial({ map: canvasTex(Math.round(width * px), Math.round(height * px), draw).tex, side: DoubleSide });
    const mesh2     = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

export function plane({ object, material: material2, x, y, z, width, height, ry = 0 }: { object: Object3D; material: Material; x: number; y: number; z: number; width: number; height: number; ry?: number })
{
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

export function repeat(px: number, draw: (context: CanvasRenderingContext2D, width: number, height: number) => void)
{
    const tex2 = canvasTex(px, px, draw).tex;

    return (rx: number, ry: number) =>
    {
        const canvasTexture = tex2.clone();
        canvasTexture.wrapS = canvasTexture.wrapT = RepeatWrapping;
        canvasTexture.repeat.set(rx, ry);
        canvasTexture.needsUpdate = true;

        return canvasTexture;
    };
}

export function lantern({ object, material: material2, x, y, z, cord = 0.4 }: { object: Object3D; material: Material; x: number; y: number; z: number; cord?: number })
{
    ball({ object, material: material2, x, y, z, sx: 0.15, sy: 0.2, sz: 0.15 });

    for (const scale2 of [-1, 1])
    {
        cyl({ object, material: 0x1B1A1E, x, y: y + scale2 * 0.19, z, radius: 0.07, height: 0.035, cast: false });
    }

    cyl({ object, material: 0x1B1A1E, x, y: y + 0.2 + cord / 2, z, radius: 0.008, height: cord, cast: false });
}

export const sag = ({ vector, second, drop, count }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count + 1 }, (_, i) =>
{
    const time    = i / count;
    const vector2 = vector.clone().lerp(second, time);
    vector2.y -= drop * 4 * time * (1 - time);

    return vector2;
});
export const wire = ({ object, pts, radius, color: color2 }: { object: Object3D; pts: Vector3[]; radius: number; color: number }) => add(object, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), material: color2 }));

// ---------- what it's made of ----------
export const matrix = {
    wood:      lam(0x7A4E32), woodDark:  lam(0x4A2C1E), top:       lam(0x9A6A44), steel:     lam(0x8A9096), steelDark: lam(0x4A5056),
    clay:      lam(0x3B2A20), claySoft:  lam(0x6A4A34), stew:      lam(0xC9803A), tofu:      lam(0xF4F0E6), cabbage:   lam(0x7FB850),
    carrot:    lam(0xE07A2A), tuna:      lam(0x8A4A2A), mush:      lam(0xD8C4A0), bowl:      lam(0xEDE6D8), iron:      lam(0x2E2E33),
    porcelain: lam(0xF2F0EA), teal:      lam(0x2A7068), tape:      lam(0xE8C43A, 0x3A2A00), brass:     lam(0xC9A23A, 0x2A1A00),
    flame:     new MeshLambertMaterial({ color: 0x8AC0FF, emissive: 0x3A7AFF }),
    paper:     new MeshLambertMaterial({ color: 0xFFF1D6, emissive: 0xFFC46A, emissiveIntensity: 0.9 }),
    red:       new MeshLambertMaterial({ color: 0xE0392B, emissive: 0xB0250F }),
    steam:     new MeshLambertMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.2, depthWrite: false }),
    lacquer:   lam(0x22140F), purple:    lam(0x5B2A86), gold:      lam(0xD2AA4A, 0x3A2A00),
};

export const slats = repeat(64, (context, width, height) =>
{
    context.fillStyle = '#9AA0A6';
    context.fillRect(0, 0, width, height);

    for (let x = 0; x < width; x += 16)
    {
        context.fillStyle = '#5A6066';
        context.fillRect(x, 0, 3, height);
        context.fillStyle = 'rgba(255,255,255,.25)';
        context.fillRect(x + 4, 0, 2, height);
    }
});

export const gingham = repeat(64, (context, width, height) =>
{
    context.fillStyle = '#F4EFE6';
    context.fillRect(0, 0, width, height);
    context.fillStyle = 'rgba(190,40,40,.55)';

    for (let i = 0; i < GINGHAM_STEP_COUNT; i++)
    {
        context.fillRect(i * 16, 0, 8, height);
        context.fillRect(0, i * 16, width, 8);
    }
});

export const panelling = repeat(128, (context, width, height) =>
{
    context.fillStyle = '#3E2016';
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < PANELLING_STEP_COUNT; i++)
    {
        context.fillStyle = i % 2 ? 'rgba(20,8,4,.2)' : 'rgba(120,60,30,.1)';
        context.fillRect((i * 37) % width, 0, 2, height);
    }

    context.strokeStyle = '#D2AA4A';
    context.lineWidth = 3;
    context.strokeRect(12, 14, width - 24, height - 28);
});

export const tapeMat = () => new MeshLambertMaterial({
    side:     DoubleSide, emissive: 0x2A2000,
    map:      canvasTex(256, 24, (context, width, height) =>
    {
        context.fillStyle = '#F2C81E';
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#1A1A1A';
        context.font = `800 16px ${FONT}`;
        context.textBaseline = 'middle';

        for (let x = 6; x < width; x += 92)
        {
            context.fillText('CAUTION', x, height / 2 + 1);
        }
    }).tex,
});

export function nabe({ object, x, y, z, scale: scale2 = 1 }: { object: Object3D; x: number; y: number; z: number; scale?: number })
{
    const group = add(object, new Group());
    group.position.set(x, CY + y, z);
    group.scale.setScalar(scale2);

    const second = ({ material: material2, bx, by, bz, sx, sy, sz }: { material: Material; bx: number; by: number; bz: number; sx: number; sy: number; sz: number }) =>
    {
        const mesh2 = add(group, mesh({ geo: G.box, material: material2, x: bx, y: by, z: bz }));
        mesh2.scale.set(sx, sy, sz);

        return mesh2;
    };

    const makeColor = ({ material: material2, cx, cy, cz, radius, height }: { material: Material; cx: number; cy: number; cz: number; radius: number; height: number }) =>
    {
        const mesh2 = add(group, mesh({ geo: G.cyl, material: material2, x: cx, y: cy, z: cz, cast: true }));
        mesh2.scale.set(radius, height, radius);

        return mesh2;
    };

    second({ material: matrix.iron, bx: 0, by: 0.045, bz: 0, sx: 0.42, sy: 0.09, sz: 0.42 });
    const flame = add(group, mesh({ geo: new TorusGeometry(0.13, 0.018, 6, 20), material: matrix.flame, x: 0, y: 0.1, z: 0 }));
    flame.rotation.x = Math.PI / 2;
    makeColor({ material: matrix.clay, cx: 0, cy: 0.2, cz: 0, radius: 0.25, height: 0.18 });
    const rim = add(group, mesh({ geo: new TorusGeometry(0.25, 0.025, 6, 24), material: matrix.claySoft, x: 0, y: 0.29, z: 0 }));
    rim.rotation.x = Math.PI / 2;
    makeColor({ material: matrix.stew, cx: 0, cy: 0.28, cz: 0, radius: 0.23, height: 0.01 });

    for (const [material2, bx, bz, radius] of [[matrix.tofu, 0.1, 0.05, 0.07], [matrix.tofu, -0.08, 0.1, 0.07], [matrix.cabbage, -0.12, -0.06, 0.09], [matrix.cabbage, 0.04, -0.13, 0.08],
        [matrix.carrot, 0.13, -0.08, 0.05], [matrix.tuna, -0.02, 0.02, 0.09], [matrix.mush, 0.08, 0.14, 0.06], [matrix.mush, -0.15, 0.06, 0.05]] as const)
    {
        second({ material: material2, bx, by: 0.295, bz, sx: radius, sy: 0.035, sz: radius * 0.8 }).rotation.y = bx * 9;
    }

    return group;
}

export function bowlModel()
{
    const group = new Group();
    const plate = add(group, mesh({ geo: G.cyl, material: matrix.bowl, x: 0, y: 0.008, z: 0 }));
    plate.scale.set(0.1, 0.016, 0.1);
    const second = add(group, mesh({ geo: new CylinderGeometry(0.08, 0.05, 0.07, 12), material: matrix.bowl, x: 0, y: 0.05, z: 0, cast: true }));
    second.castShadow = true;
    const mesh2 = add(group, mesh({ geo: G.cyl, material: matrix.stew, x: 0, y: 0.083, z: 0 }));
    mesh2.scale.set(0.07, 0.005, 0.07);
    const tofu = add(group, mesh({ geo: G.box, material: matrix.tofu, x: 0.02, y: 0.088, z: 0.01 }));
    tofu.scale.set(0.035, 0.02, 0.035);
    const leaf = add(group, mesh({ geo: G.box, material: matrix.cabbage, x: -0.025, y: 0.088, z: -0.01 }));
    leaf.scale.set(0.04, 0.012, 0.03);

    return group;
}

export function stool({ object, x, z, height }: { object: Object3D; x: number; z: number; height: number })
{
    cyl({ object, material: matrix.woodDark, x, y: height, z, radius: 0.17, height: 0.05 });
    cyl({ object, material: matrix.iron, x, y: height / 2, z, radius: 0.03, height });
}

const TOP          = kitShapes.h + 0.065;
export const LX0   = kitShapes.x0 + 0.2;
export const LX1   = kitShapes.x1 - 0.2;
const LZ0          = kitShapes.z0 + 0.2;
export const LZ1   = kitShapes.z1 - 0.2;
const MOUTH        = compute(RISE.x, CY + TOP - 0.3, RISE.z);
const FOOT         = compute(RISE.x, CY + TOP, LZ0);
export const LOOP  = [FOOT, compute(LX0, CY + TOP, LZ0), compute(LX0, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ0), FOOT];
export const CHUTE = MOUTH.distanceTo(FOOT);
export const LAP   = LOOP.slice(1).reduce((total, vector, i) => total + vector.distanceTo(LOOP[i]), 0);

export function along(distance: number, out: Vector3)
{
    if (distance < CHUTE)
    {
        return out.copy(MOUTH).lerp(FOOT, distance / CHUTE);
    }

    let radius = (distance - CHUTE) % LAP;

    for (let i = 1; i < LOOP.length; i++)
    {
        const left = LOOP[i].distanceTo(LOOP[i - 1]);

        if (radius <= left)
        {
            return out.copy(LOOP[i - 1]).lerp(LOOP[i], radius / left);
        }

        radius -= left;
    }

    return out.copy(FOOT);
}

export const BELT_V = 0.32;
export const GAP    = 0.34;
export const LAPS   = 2;
// ---------- the diners ----------
interface Seat { x: number; z: number; face: number; top: number; counter: boolean }

export const SEATS: Seat[] = [
    ...STOOLS.map(point => ({ x: point.x, z: point.z, face: Math.PI, top: 0.65, counter: true })),
    ...TABLES.flatMap(point => [
        { x: point.x - TABLE_SEAT, z: point.z, face: Math.PI / 2, top: 0.48, counter: false },
        { x: point.x + TABLE_SEAT, z: point.z, face: -Math.PI / 2, top: 0.48, counter: false },
    ]),
];
export const ORDER = [1, 3, 5, 6, 0, 2, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
export interface Diner { p: Person; seat: Seat; eat: number; t: number }

export interface Built {
    diners: Diner[]; mama: Hood; bowls: { o: Group; d: number }[]; looks: Group[];
    board: Mesh; boards: [Material, Material]; counter: Mesh; counters: [Material, Material];
    stallB: Group; tapeWhole: Group; tapeTorn: Group; bulb: Mesh; bulbOn: Material; bulbOff: Material; leak: Mesh;

    tables: { g: Group; set: Group }[]; stools: Group; noren: Mesh; norens: Material[]; shopNoren: Mesh; shopNorens: Material[]; ruin: Ruin;
    says: ReturnType<typeof bubble>; opened: boolean;

    middle: Object3D;
}
export const OPENING = 'Open for business, dear.';
// The tables that are crates when it reopens.
export const CRATES = [3, 5, 7];
