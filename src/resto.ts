import {
    AdditiveBlending, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, type Material, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, type Object3D, PlaneGeometry, RepeatWrapping, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { cellar, CY, lights, stallTape, WALL } from './cellar';
import {
    BASINS, CLUB_DOOR, MAMA, MAMA_COUNTER as kitShapes, RISE, STALL_DOOR, STALLS, STOOLS, TABLE_SEAT, TABLES, TILL,
} from './cellarPlan';
import { belowGround, crowdModel, type Person } from './characters';
import { stallDoor } from './doorway';
import { flatten, type Hood, mama, settle } from './family';
import { currentFight, on, restoLevel } from './fight';
import { apart, dice } from './kit';
import { lineShows, lineToMama, mamaLeg } from './bowlLine';
import { contactShadows, type Smudge } from './contact';
import { ARENA, CRAFT, DOORS, level, LOO, RESTO, stage, WING } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { updRestoSound } from './restoSound';
import { spotBusy, spotlight } from './spotlight';
import { staging } from './stageView';
import { canvasTex, FONT, G, MINCHO, mesh } from './render';
import { bubble } from './speech';
import { popText } from './ui';
import { crowdStyle } from './wardrobe';

const GINGHAM_STEP_COUNT                  = 4;
const PANELLING_STEP_COUNT                = 18;
const NOREN_OF_STEP_COUNT                 = 6;
const SHOP_NOREN_OF_STEP_COUNT            = 7;
const BUILD_ROTATION_COUNT                = 5;
const BUILD_STEP_COUNT                    = 6;
const BUILD_STEP_COUNT_2                  = 12;
const BUILD_RUIN_ROTATION_COUNT           = 5;
const BUILD_RUIN_STEP_COUNT               = 3;
const BUILD_RUIN_STEP_COUNT_2             = 5;
const WEB_ANGLE_LIMIT                     = 8;
const WEB_FIRST_LIMIT                     = 8;
const TILES_STEP_COUNT                    = 4;
const STAGE_OF_COUNT                      = 6;
const STAGE_OF_COUNT_2                    = 5;
const LOOK_OF_COUNT                       = 8;
const LOOK_OF_COUNT_2                     = 7;
const DRESS_ST_LIMIT                      = 3;
const DRESS_CLEARED_LIMIT                 = 3;
const UPD_RESTO_STAGE_N_VALUE             = 3;
const TAKER_THRESHOLD                     = 0.01;
const TAKER_THRESHOLD_2                   = 0.12;
const EATING_DINER_EAT_THRESHOLD          = 8.5;
const UPD_RESTO_THRESHOLD_LIMIT           = 3;
const UPD_RESTO_CHIPS_LIMIT               = 10;
const LIT_THRESHOLD                       = 0.6;
const UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD = 0.5;

export const resto = apart(() => new Group(), dice(0x4E570));
cellar.add(resto);

const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
const lam     = (color: number, emissive = 0) => new MeshLambertMaterial({ color, emissive });

const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

function box({ object, material: model, x, y, z, sx, sy, sz, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.box, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

function cyl({ object, material: model, x, y, z, radius, height, cast = true }: { object: Object3D; material: number | Material; x: number; y: number; z: number; radius: number; height: number; cast?: boolean })
{
    const mesh2 = add(object, mesh({ geo: G.cyl, material: model, x, y: CY + y, z, cast }));
    mesh2.scale.set(radius, height, radius);

    return mesh2;
}

function ball({ object, material: model, x, y, z, sx, sy = sx, sz = sx }: { object: Object3D; material: number | Material; x: number; y: number; z: number; sx: number; sy?: number; sz?: number })
{
    const mesh2 = add(object, mesh({ geo: G.sphere, material: model, x, y: CY + y, z }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
}

function sign({ object, x, y, z, width, height, ry, draw, px = 220 }: { object: Object3D; x: number; y: number; z: number; width: number; height: number; ry: number; draw: (context: CanvasRenderingContext2D, width2: number, height2: number) => void; px?: number })
{
    const material2 = new MeshLambertMaterial({ map: canvasTex(Math.round(width * px), Math.round(height * px), draw).tex, side: DoubleSide });
    const mesh2     = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

function plane({ object, material: material2, x, y, z, width, height, ry = 0 }: { object: Object3D; material: Material; x: number; y: number; z: number; width: number; height: number; ry?: number })
{
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material2));
    mesh2.position.set(x, CY + y, z);
    mesh2.rotation.y = ry;
    mesh2.receiveShadow = true;

    return mesh2;
}

function repeat(px: number, draw: (context: CanvasRenderingContext2D, width: number, height: number) => void)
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

function lantern({ object, material: material2, x, y, z, cord = 0.4 }: { object: Object3D; material: Material; x: number; y: number; z: number; cord?: number })
{
    ball({ object, material: material2, x, y, z, sx: 0.15, sy: 0.2, sz: 0.15 });

    for (const scale2 of [-1, 1])
    {
        cyl({ object, material: 0x1B1A1E, x, y: y + scale2 * 0.19, z, radius: 0.07, height: 0.035, cast: false });
    }

    cyl({ object, material: 0x1B1A1E, x, y: y + 0.2 + cord / 2, z, radius: 0.008, height: cord, cast: false });
}

const sag = ({ vector, second, drop, count }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count + 1 }, (_, i) =>
{
    const time     = i / count;
    const  vector2 = vector.clone().lerp(second, time);
    vector2.y -= drop * 4 * time * (1 - time);

    return vector2;
});
const wire = ({ object, pts, radius, color: color2 }: { object: Object3D; pts: Vector3[]; radius: number; color: number }) => add(object, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), material: color2 }));

// ---------- what it's made of ----------
const matrix = {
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

const slats = repeat(64, (context, width, height) =>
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

const gingham = repeat(64, (context, width, height) =>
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

const panelling = repeat(128, (context, width, height) =>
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

const tapeMat = () => new MeshLambertMaterial({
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

function nabe({ object, x, y, z, scale: scale2 = 1 }: { object: Object3D; x: number; y: number; z: number; scale?: number })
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

function bowlModel()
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

function stool({ object, x, z, height }: { object: Object3D; x: number; z: number; height: number })
{
    cyl({ object, material: matrix.woodDark, x, y: height, z, radius: 0.17, height: 0.05 });
    cyl({ object, material: matrix.iron, x, y: height / 2, z, radius: 0.03, height });
}

const TOP   = kitShapes.h + 0.065;
const  LX0  = kitShapes.x0 + 0.2;
const  LX1  = kitShapes.x1 - 0.2;
const  LZ0  = kitShapes.z0 + 0.2;
const  LZ1  = kitShapes.z1 - 0.2;
const MOUTH = compute(RISE.x, CY + TOP - 0.3, RISE.z);
const  FOOT = compute(RISE.x, CY + TOP, LZ0);
const LOOP  = [FOOT, compute(LX0, CY + TOP, LZ0), compute(LX0, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ1), compute(LX1, CY + TOP, LZ0), FOOT];
const CHUTE = MOUTH.distanceTo(FOOT);
const LAP   = LOOP.slice(1).reduce((total, vector, i) => total + vector.distanceTo(LOOP[i]), 0);

function along(distance: number, out: Vector3)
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

const BELT_V = 0.32;
const  GAP   = 0.34;
const  LAPS  = 2;

// ---------- the diners ----------
interface Seat { x: number; z: number; face: number; top: number; counter: boolean }
const SEATS: Seat[] = [
    ...STOOLS.map(point => ({ x: point.x, z: point.z, face: Math.PI, top: 0.65, counter: true })),
    ...TABLES.flatMap(point => [
        { x: point.x - TABLE_SEAT, z: point.z, face: Math.PI / 2, top: 0.48, counter: false },
        { x: point.x + TABLE_SEAT, z: point.z, face: -Math.PI / 2, top: 0.48, counter: false },
    ]),
];

const ORDER = [1, 3, 5, 6, 0, 2, 4, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];
interface Diner { p: Person; seat: Seat; eat: number; t: number }

interface Built {
    diners: Diner[]; mama: Hood; bowls: { o: Group; d: number }[]; looks: Group[];
    board: Mesh; boards: [Material, Material]; counter: Mesh; counters: [Material, Material];
    stallB: Group; tapeWhole: Group; tapeTorn: Group; bulb: Mesh; bulbOn: Material; bulbOff: Material; leak: Mesh;

    tables: { g: Group; set: Group }[]; stools: Group; noren: Mesh; norens: Material[]; shopNoren: Mesh; shopNorens: Material[]; ruin: Ruin;
    says: ReturnType<typeof bubble>; opened: boolean;

    middle: Object3D;
}

export const OPENING    = 'Open for business, dear.';
let built: Built | null = null;

function build(): Built
{
    const base   = add(resto, new Group());
    const  still = add(base, new Group());
    const looks  = [0, 1, 2].map(() =>
    {
        const group = add(resto, new Group());
        group.visible = false;

        return group;
    });
    const [, l2, l3] = looks;

    // ---- the front door, from the arena: a noren across it, a red lantern either side ----
    const DOOR = { x0: -1.9, x1: -0.7 };
    const  DX  = (DOOR.x0 + DOOR.x1) / 2;

    // (three of it: torn while it's a ruin, patched with a paper OPEN sign as it reopens, then whole)
    const norenOf = ({ torn, open }: { torn: boolean; open: boolean }) => (context: CanvasRenderingContext2D, width: number, height: number) =>
    {
        const count = 3;
        const  sw   = width / count;

        drawLineTo();

function drawLineTo()
{
for (let i = 0; i < count; i++)
        {
            context.fillStyle = '#23305A';

            if (!torn)
            {
                context.fillRect(i * sw + 3, 0, sw - 6, height);
                continue;
            }

            // a ragged hem, one strip half gone
            const end = i === 1 ? height * 0.45 : height * (0.78 + 0.08 * i);
            context.beginPath();
            context.moveTo(i * sw + 3, 0);
            context.lineTo(i * sw + sw - 3, 0);

            for (let index = 0; index <= NOREN_OF_STEP_COUNT; index++)
            {
                context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 6, end - ((index * 7 + i * 3) % 5) * height * 0.035);
            }

            context.closePath();
            context.fill();
        }
}

        context.fillStyle = '#1A2444';
        context.fillRect(0, 0, width, height * 0.14);
        context.fillStyle = torn ? '#9A9488' : '#F2EEE2';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height * 0.4)}px ${MINCHO}`;
        context.fillText('ちゃんこ', width / 2, height * 0.6);

        drawFillStyle2();

function drawFillStyle2()
{
if (open)
        {
            context.save();
            context.translate(width * 0.72, height * 0.72);
            context.rotate(-0.12);
            context.fillStyle = '#F4EEDC';
            context.fillRect(-width * 0.16, -height * 0.13, width * 0.32, height * 0.26);
            context.fillStyle = '#B0202E';
            context.font = `800 ${Math.round(height * 0.16)}px ${FONT}`;
            context.fillText('OPEN', 0, 2);
            context.restore();
        }
}
    };

    const NW     = DOOR.x1 - DOOR.x0 + 0.1;
    const noren  = sign({ object: base, x: DX, y: 1.68, z: RESTO.z0 - 0.02, width: NW, height: 0.62, ry: 0, draw: norenOf({ torn: false, open: false }) });
    const norens = [norenOf({ torn: true, open: false }), norenOf({ torn: true, open: true }), null].map(callback => callback ? new MeshLambertMaterial({ map: canvasTex(Math.round(NW * 220), Math.round(0.62 * 220), callback).tex, side: DoubleSide, alphaTest: 0.5 }) : noren.material as Material);

    return finishFinishKitShapes();

function finishFinishKitShapes()
{
for (const x of [DOOR.x0 - 0.35, DOOR.x1 + 0.35])
    {
        lantern({ object: base, material: matrix.red, x, y: 1.75, z: RESTO.z0 + 0.12, cord: 0.25 });
    }

    const SD  = DOORS.find(distance => distance.a === 'wing' && distance.b === 'craft')!;
    const  SW = SD.x1 - SD.x0 + 0.5;
    const  SH = 1.4;

    const shopNorenOf = (torn: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) =>
    {
        const count = 3;
        const  sw   = width / count;

        drawFillStyle();

function drawFillStyle()
{
for (let i = 0; i < count; i++)
        {
            context.fillStyle = torn ? '#3B4363' : '#23305A';

            if (!torn)
            {
                context.fillRect(i * sw + 3, 0, sw - 6, height);
                continue;
            }

            // a ragged hem, each strip torn off at its own length, the middle one shortest
            const end = height * [0.82, 0.5, 0.68][i];
            context.beginPath();
            context.moveTo(i * sw + 3, 0);
            context.lineTo(i * sw + sw - 3, 0);

            for (let index = 0; index <= SHOP_NOREN_OF_STEP_COUNT; index++)
            {
                context.lineTo(i * sw + sw - 3 - index * (sw - 6) / 7, end - ((index * 5 + i * 3) % 4) * height * 0.04);
            }

            context.closePath();
            context.fill();
        }

        context.fillStyle = torn ? '#2A3048' : '#1A2444';
        context.fillRect(0, 0, width, height * 0.08);

        if (torn)
        {
            // a hole worn through the first strip, and a stain down the last
            context.clearRect(sw * 0.35, height * 0.5, sw * 0.25, height * 0.08);
            context.fillStyle = 'rgba(40, 30, 20, 0.45)';
            context.fillRect(sw * 2.3, height * 0.15, sw * 0.35, height * 0.35);
        }
}

        context.fillStyle = torn ? '#8E8A80' : '#F4F1EA';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(sw * 0.62)}px ${FONT}`;
        context.fillText('道', sw / 2, height * 0.3);
        context.fillText('具', sw * 2.5, height * 0.3);
        context.lineWidth = sw * 0.07;
        context.strokeStyle = context.fillStyle;
        context.beginPath();
        context.arc(width / 2, height * 0.24, sw * 0.17, 0, Math.PI * 2);
        context.stroke();
    };

    const shopNorens = [true, false].map(enabled => new MeshLambertMaterial({ map: canvasTex(Math.round(SW * 160), Math.round(SH * 160), shopNorenOf(enabled)).tex, side: DoubleSide, alphaTest: 0.5 }));
    const shopNoren  = plane({ object: base, material: shopNorens[0], x: (SD.x0 + SD.x1) / 2, y: 1.93 - SH / 2, z: (SD.z0 + SD.z1) / 2 + 0.15, width: SW, height: SH });
    // ---- the back wall behind Mama: a panel over the arena's low wall, the name board on it ----
    const BACK = { x0: kitShapes.x0 - 0.1, x1: RISE.x - 0.32 };
    return finishKitShapes();

function finishKitShapes()
{
const  BZ  = ARENA.z1 + 0.1;
    box({ object: still, material: matrix.wood, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.4, z: BZ, sx: BACK.x1 - BACK.x0, sy: 0.8, sz: 0.1 });
    box({ object: still, material: matrix.woodDark, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.83, z: BZ, sx: BACK.x1 - BACK.x0 + 0.06, sy: 0.06, sz: 0.16 });

    const nameBoard = (lacquer: boolean) => (context: CanvasRenderingContext2D, width: number, height: number) =>
    {
        context.fillStyle = lacquer ? '#1A0E0A' : '#5A3422';
        context.fillRect(0, 0, width, height);
        context.strokeStyle = lacquer ? '#D2AA4A' : '#C9A23A';
        context.lineWidth = lacquer ? 5 : 9;
        context.strokeRect(8, 8, width - 16, height - 16);
        context.fillStyle = lacquer ? '#E8C46A' : '#F2E2B0';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height * 0.4)}px ${FONT}`;
        context.fillText('HONEST CHANKO', width / 2, height * 0.44);
        context.fillStyle = lacquer ? '#C9A23A' : '#E0B860';
        context.font = `700 ${Math.round(height * 0.15)}px ${FONT}`;
        context.fillText("MAMA MORAY'S · SINCE YESTERDAY", width / 2, height * 0.79);
    };

    const BW                           = 1.65;
    const  board                       = sign({ object: base, x: (kitShapes.x0 + RISE.x - 0.32) / 2, y: WALL + 0.42, z: BZ + 0.066, width: BW, height: 0.48, ry: 0, draw: nameBoard(false), px: 300 });
    const boards: [Material, Material] = [board.material, new MeshLambertMaterial({ map: canvasTex(Math.round(BW * 300), 144, nameBoard(true)).tex })];
    // the menu: a chalkboard on its stand in the corner by the door
    const menu = sign({ object: base, x:      RESTO.x0 + 0.42, y:      0.62, z:      RESTO.z0 + 0.35, width:  0.6, height: 0.78, ry:     0.55, draw:   (context, width, height) =>
    {
        context.fillStyle = '#1F2A24';
        context.fillRect(0, 0, width, height);
        context.strokeStyle = '#6A4630';
        context.lineWidth = 12;
        context.strokeRect(0, 0, width, height);
        context.fillStyle = '#E8E4D8';
        context.textAlign = 'center';
        context.font = `800 ${Math.round(height * 0.13)}px ${FONT}`;
        context.fillText('MENU', width / 2, height * 0.2);
        context.font = `600 ${Math.round(height * 0.085)}px ${FONT}`;
        ['Chanko', 'Chanko', 'Big chanko', 'Ask Mama'].forEach((text2, i) => context.fillText(text2, width / 2, height * (0.4 + i * 0.15)));
    } });
    menu.rotation.x = -0.12;

    for (const scale2 of [-1, 1])
    {
        const leg = box({ object: still, material: matrix.woodDark, x: RESTO.x0 + 0.42 + scale2 * 0.26 * Math.cos(0.55), y: 0.5, z: RESTO.z0 + 0.3 - scale2 * 0.26 * Math.sin(0.55), sx: 0.04, sy: 1.0, sz: 0.04 });
        leg.rotation.x = 0.12;
    }

    // ---- the counter, the belt round its top, and the slot the belt comes up through ----
    const counter                        = box({ object: base, material: matrix.wood, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h / 2, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0, sy: kitShapes.h, sz: kitShapes.z1 - kitShapes.z0 });
    const counters: [Material, Material] = [matrix.wood, matrix.lacquer];
    placeKitShapes();

function placeKitShapes()
{
box({ object: still, material: matrix.top, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h + 0.02, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0 + 0.12, sy: 0.04, sz: kitShapes.z1 - kitShapes.z0 + 0.12 });
    // (a foot rail along its front, for the stools)
    box({ object: still, material: matrix.brass, x: (kitShapes.x0 + kitShapes.x1) / 2, y: 0.22, z: kitShapes.z1 + 0.09, sx: kitShapes.x1 - kitShapes.x0 - 0.2, sy: 0.03, sz: 0.03, cast: false });
    const belt = new MeshLambertMaterial({ map: slats(12, 1) });

    const run = (vector: Vector3, second: Vector3) =>
    {
        const mid     = vector.clone().lerp(second, 0.5);
        const  len    = vector.distanceTo(second);
        const  alongX = Math.abs(second.x - vector.x) > Math.abs(second.z - vector.z);
        const mesh2   = box({ object: still, material: belt, x: mid.x, y: mid.y - CY - 0.02, z: mid.z, sx: alongX ? len + 0.26 : 0.26, sy: 0.03, sz: alongX ? 0.26 : len + 0.26, cast: false });

        for (const scale3 of [-1, 1])
        {
            box({ object: still, material: matrix.steelDark, x: mid.x + (alongX ? 0 : scale3 * 0.15), y: mid.y - CY, z: mid.z + (alongX ? scale3 * 0.15 : 0), sx: alongX ? len + 0.3 : 0.025, sy: 0.05, sz: alongX ? 0.025 : len + 0.3, cast: false });
        }

        return mesh2;
    };

    for (let i = 1; i < LOOP.length - 1; i++)
    {
        run(LOOP[i - 1], LOOP[i]);
    }

    // the slot in the counter's top the bowls come up through, a steel rim round it
    box({ object: still, material: 0x0B0C0D, x: RISE.x, y: kitShapes.h + 0.045, z: RISE.z, sx: 0.24, sy: 0.01, sz: 0.26, cast: false });

    for (const scale3 of [-1, 1])
    {
        box({ object: still, material: matrix.steel, x: RISE.x + scale3 * 0.14, y: kitShapes.h + 0.05, z: RISE.z, sx: 0.03, sy: 0.02, sz: 0.32, cast: false });
        box({ object: still, material: matrix.steel, x: RISE.x, y: kitShapes.h + 0.05, z: RISE.z + scale3 * 0.15, sx: 0.31, sy: 0.02, sz: 0.03, cast: false });
    }

    // on the counter's inside: her till, a stack of clean bowls, a pot of her own
    box({ object: still, material: matrix.brass, x: TILL.x, y: kitShapes.h + 0.16, z: TILL.z, sx: 0.34, sy: 0.24, sz: 0.26 });
    box({ object: still, material: matrix.brass, x: TILL.x, y: kitShapes.h + 0.31, z: TILL.z - 0.03, sx: 0.3, sy: 0.06, sz: 0.18 }).rotation.x = -0.4;
    const NOTES = lam(0x7AA65E);

    for (let i = 0; i < BUILD_ROTATION_COUNT; i++)
    {
        const mesh2 = box({ object: still, material: NOTES, x: TILL.x - 0.08 + i * 0.04, y: kitShapes.h + 0.3 + (i % 2) * 0.02, z: TILL.z + 0.1, sx: 0.06, sy: 0.012, sz: 0.12, cast: false });
        mesh2.rotation.set(0.5, 0, (i - 2) * 0.2);
    }

    for (let i = 0; i < BUILD_STEP_COUNT; i++)
    {
        cyl({ object: still, material: matrix.bowl, x: LX0 + 0.45, y: kitShapes.h + 0.07 + i * 0.045, z: TILL.z, radius: 0.08 - i * 0.002, height: 0.05 });
    }
}

    nabe({ object: base, x: LX1 - 0.55, y: kitShapes.h + 0.04, z: TILL.z, scale: 0.6 });
    // Mama Moray, behind her counter
    const mm = mama();
    return finishTables();

function finishTables()
{
mm.position.set(MAMA.x, CY, MAMA.z);
    settle({ hood: mm });
    base.add(mm);
    // stools along the front
    const stools = add(base, new Group());

    for (const point of STOOLS)
    {
        stool({ object: stools, x: point.x, z: point.z, height: 0.62 });
    }

    // ---- the tables: each its own, with what's set out on it (a nabe and two bowls) ----
    const tables = TABLES.map(point2 =>
    {
        const group = add(base, new Group());
        const  set  = add(group, new Group());
        cyl({ object: group, material: matrix.woodDark, x: point2.x, y: 0.36, z: point2.z, radius: 0.06, height: 0.72 });
        cyl({ object: group, material: matrix.woodDark, x: point2.x, y: 0.02, z: point2.z, radius: 0.24, height: 0.04 });
        cyl({ object: group, material: matrix.top, x: point2.x, y: 0.73, z: point2.z, radius: 0.42, height: 0.04 });
        nabe({ object: set, x: point2.x, y: 0.75, z: point2.z, scale: 0.72 });

        for (const scale4 of [-1, 1])
        {
            stool({ object: group, x: point2.x + scale4 * TABLE_SEAT, z: point2.z, height: 0.45 });
            const second = bowlModel();
            second.position.set(point2.x + scale4 * 0.27, CY + 0.75, point2.z + 0.06);
            set.add(second);
        }

        // (a paper lantern over each)
        lantern({ object: base, material: matrix.paper, x: point2.x, y: 2.25, z: point2.z, cord: 0.5 });

        return { g: group, set };
    });

    for (const x of [0.4, 2.4])
    {
        lantern({ object: base, material: matrix.paper, x, y: 2.35, z: (kitShapes.z0 + kitShapes.z1) / 2, cord: 0.5 });
    }

    // ---- the restroom ----
    buildLoo(base, still);
    const stallB = add(base, new Group());
    stallB.position.set(STALLS.x, CY, STALL_DOOR.z0);

    {
        const winner = STALL_DOOR.z1 - STALL_DOOR.z0;
        const mesh3  = add(stallB, mesh({ geo: G.box, material: matrix.teal, x: 0, y: 0.8, z: winner / 2, cast: true }));
        mesh3.scale.set(0.04, 1.25, winner - 0.02);
        // (the group's at the floor already: its pieces' heights are its own)
        const oo = sign({ object: stallB, x:      0.025, y:      1.12 - CY, z:      winner / 2, width:  0.7, height: 0.26, ry:     Math.PI / 2, draw:   (context, width, height) =>
        {
            context.fillStyle = '#F2EEE2';
            context.fillRect(0, 0, width, height);
            context.fillStyle = '#B0202E';
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.font = `800 ${Math.round(height * 0.5)}px ${FONT}`;
            context.fillText('OUT OF ORDER', width / 2, height / 2 + 2);
        } });
        (oo.material).emissive.setHex(0x404040);
        box({ object: stallB, material: matrix.steel, x: 0.04, y: 0.95 - CY, z: winner - 0.08, sx: 0.04, sy: 0.12, sz: 0.03, cast: false });
    }

    return finishFinishPanel();

function finishFinishPanel()
{
const material2  = tapeMat();
    const  tapeWhole = add(base, new Group());
    const  tapeTorn  = add(base, new Group());

    {
        const x    = STALLS.x + 0.06;
        const  z0  = STALLS.b.z0 + 0.05;
        const  z1  = STALLS.b.z1 - 0.05;
        const  len = Math.hypot(z1 - z0, 0.6);

        for (const scale4 of [-1, 1])
        {
            const strip = add(tapeWhole, new Mesh(new PlaneGeometry(len, 0.07), material2));
            strip.position.set(x + (scale4 + 1) * 0.004, CY + 0.95, (z0 + z1) / 2);
            strip.rotation.set(0, -Math.PI / 2, scale4 * Math.atan2(0.6, z1 - z0));
        }

        // torn away: a length hanging off the front's north end, and a scrap off its south end
        const hang = add(tapeTorn, new Mesh(new PlaneGeometry(0.9, 0.07), material2));
        hang.position.set(x, CY + 0.78, z0 + 0.08);
        hang.rotation.set(0, -Math.PI / 2, 1.35);
        const scrap = add(tapeTorn, new Mesh(new PlaneGeometry(0.3, 0.07), material2));
        scrap.position.set(x, CY + 1.12, z1 - 0.08);
        scrap.rotation.set(0, -Math.PI / 2, -1.1);
    }

    // the bare bulb over the out-of-order stall, on its wire
    return finishPanel();

function finishPanel()
{
const bulbOn   = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });
    const  bulbOff = lam(0x6A6450);
    const BX       = (LOO.x0 + STALLS.x) / 2;
    const  BZ2     = (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2;
    cyl({ object: still, material: 0x1B1A1E, x: BX, y: 2.75, z: BZ2, radius: 0.008, height: 0.7, cast: false });
    cyl({ object: still, material: 0x2A2A2E, x: BX, y: 2.38, z: BZ2, radius: 0.025, height: 0.05, cast: false });
    const bulb = ball({ object: base, material: bulbOn, x: BX, y: 2.29, z: BZ2, sx: 0.055, sy: 0.07, sz: 0.055 });
    // a pink light leaking out under the stall's back, once there's something behind it
    const leak = add(base, new Mesh(new PlaneGeometry(0.16, CLUB_DOOR.z1 - CLUB_DOOR.z0 - 0.1), new MeshBasicMaterial({ color: 0xFF5FA8, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })));
    leak.rotation.x = -Math.PI / 2;
    drawPhoto();

function drawPhoto()
{
leak.position.set(CLUB_DOOR.x + 0.14, CY + 0.014, BZ2);
    leak.visible = false;

    // ---- level 3, Mama's touch: photos, red lanterns strung along the walls, checked cloths ----
    const photo = ({ object, x, y, z, ry, width, height, kind }: { object: Object3D; x: number; y: number; z: number; ry: number; width: number; height: number; kind: number }) => sign({ object, x, y, z, width, height, ry, draw: (context, cw, ch) =>
    {
        context.fillStyle = '#2A1A10';
        context.fillRect(0, 0, cw, ch);
        context.fillStyle = kind === 2 ? '#C8B48C' : '#B8B0A0';
        context.fillRect(cw * 0.1, ch * 0.08, cw * 0.8, ch * 0.84);
        context.fillStyle = 'rgba(40,30,20,.75)';

        drawBeginPath();

function drawBeginPath()
{
if (kind === 2)
        {
            // the family's portrait: Mama in the middle, two of hers either side
            for (const [px, radius] of [[0.5, 0.17], [0.25, 0.12], [0.75, 0.12]])
            {
                context.beginPath();
                context.ellipse(cw * px, ch * 0.42, cw * radius * 0.6, ch * radius, 0, 0, Math.PI * 2);
                context.fill();
                context.fillRect(cw * (px - radius * 0.8), ch * 0.55, cw * radius * 1.6, ch * 0.32);
            }
        }
        else
        {
            // two wrestlers locked at the middle of a ring
            context.beginPath();
            context.arc(cw * 0.5, ch * 0.78, cw * 0.36, Math.PI, 0);
            context.fill();

            for (const scale5 of [-1, 1])
            {
                context.beginPath();
                context.ellipse(cw * (0.5 + scale5 * 0.13), ch * 0.5, cw * 0.14, ch * 0.2, scale5 * 0.4, 0, Math.PI * 2);
                context.fill();
                context.beginPath();
                context.arc(cw * (0.5 + scale5 * 0.2), ch * 0.27, cw * 0.06, 0, Math.PI * 2);
                context.fill();
            }
        }
}
    }, px: 160 });
    photo({ object: l2, x: kitShapes.x0 - 0.05, y: WALL + 0.4, z: BZ + 0.066, ry: 0, width: 0.26, height: 0.34, kind: 0 });
    photo({ object: l2, x: RISE.x - 0.47, y: WALL + 0.4, z: BZ + 0.066, ry: 0, width: 0.22, height: 0.3, kind: 1 });
    photo({ object: l2, x: RESTO.x0 - 0.02, y: 0.72, z: 9.9, ry: Math.PI / 2, width: 0.6, height: 0.42, kind: 2 });

    for (const [i, x] of [4.6, 7.6, 8.6, 9.8].entries())
    {
        photo({ object: l2, x, y: 0.72, z: WING.z0 - 0.222, ry: 0, width: 0.36, height: 0.3, kind: i % 2 });
    }

    const strings: [Vector3, Vector3][] = [[compute(CRAFT.x0 - 0.2, CY + 1.85, WING.z0 - 0.28), compute(WING.x1 - 0.1, CY + 1.85, WING.z0 - 0.28)], [compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z0 + 0.2), compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z1 - 0.1)]];

    for (const [vector, second] of strings)
    {
        for (const vector2 of [vector, second])
        {
            cyl({ object: l2, material: matrix.woodDark, x: vector2.x, y: (vector2.y - CY + WALL) / 2, z: vector2.z, radius: 0.025, height: vector2.y - CY - WALL + 0.1, cast: false });
        }

        const pts = sag({ vector, second, drop: 0.18, count: 12 });
        wire({ object: l2, pts, radius: 0.008, color: 0x1B1A1E });

        for (let i = 1; i < BUILD_STEP_COUNT_2; i += 1.5)
        {
            const vector3 = sag({ vector, second, drop: 0.18, count: 24 })[Math.round(i * 2)];
            lantern({ object: l2, material: matrix.red, x: vector3.x, y: vector3.y - CY - 0.24, z: vector3.z, cord: 0.05 });
        }
    }

    for (const point2 of TABLES)
    {
        const mesh4 = cyl({ object: l2, material: new MeshLambertMaterial({ map: gingham(3, 1) }), x: point2.x, y: 0.735, z: point2.z, radius: 0.47, height: 0.06 });
        mesh4.castShadow = false;
    }
}

    // ---- level 6, the Family's front: dark panelling, purple banners, the lacquered board and counter, the curtain ----
    const panel = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
    {
        const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
        const  len   = alongX ? x1 - x0 : z1 - z0;
        plane({ object: l3, material: new MeshLambertMaterial({ map: panelling(Math.max(1, Math.round(len / 1.2)), 1) }), x: (x0 + x1) / 2, y: (WALL - 0.16) / 2 + 0.16, z: (z0 + z1) / 2, width: len, height: WALL - 0.16, ry: alongX ? 0 : Math.PI / 2 });
    };

    panel({ x0: RESTO.x0, x1: DOOR.x0 - 0.1, z0: BZ + 0.075, z1: BZ + 0.075 });
    panel({ x0: DOOR.x1 + 0.1, x1: RISE.x - 0.32, z0: BZ + 0.075, z1: BZ + 0.075 });
    panel({ x0: RESTO.x0 - 0.032, x1: RESTO.x0 - 0.032, z0: RESTO.z0, z1: RESTO.z1 });
    // (either side of the doorway to the cookware shop)
    return finishBack();

function finishBack()
{
panel({ x0: CRAFT.x0 - 0.2, x1: 5.6, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
    panel({ x0: 7.0, x1: WING.x1, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
    plane({ object: l3, material: new MeshLambertMaterial({ map: panelling(3, 1) }), x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.4, z: BZ + 0.058, width: BACK.x1 - BACK.x0, height: 0.8 });
    const fishBanner = new MeshLambertMaterial({
        side: DoubleSide, map:  canvasTex(48, 192, (context, width, height) =>
        {
            context.fillStyle = '#5B2A86';
            context.fillRect(0, 0, width, height);
            context.fillStyle = '#D2AA4A';
            context.fillRect(0, 0, width, 10);
            context.fillRect(0, height - 8, width, 8);
            context.fillRect(4, 10, 2, height - 18);
            context.fillRect(width - 6, 10, 2, height - 18);
            context.beginPath();
            context.ellipse(width / 2, height * 0.5, width * 0.24, height * 0.13, 0, 0, Math.PI * 2);
            context.fill();
            context.beginPath();
            context.moveTo(width / 2, height * 0.62);
            context.lineTo(width * 0.3, height * 0.72);
            context.lineTo(width * 0.7, height * 0.72);
            context.fill();
        }).tex,
    });

    const banner = ({ x, z, ry, off }: { x: number; z: number; ry: number; off: [number, number] }) =>
    {
        cyl({ object: l3, material: matrix.woodDark, x, y: (WALL + 2.35) / 2, z, radius: 0.025, height: 2.35 - WALL, cast: false });
        box({ object: l3, material: matrix.gold, x: x + off[0] / 2, y: 2.3, z: z + off[1] / 2, sx: Math.abs(off[0]) + 0.03, sy: 0.03, sz: Math.abs(off[1]) + 0.03, cast: false });
        const mesh5 = add(l3, new Mesh(new PlaneGeometry(0.3, 0.95), fishBanner));
        mesh5.position.set(x + off[0], CY + 1.8, z + off[1]);
        mesh5.rotation.y = ry;
    };

    for (const x of [5.0, 7.2, 9.4])
    {
        banner({ x, z: WING.z0 - 0.3, ry: 0, off: [0, 0.16] });
    }

    for (const z of [8.7, 11.0])
    {
        banner({ x: RESTO.x0 - 0.1, z, ry: Math.PI / 2, off: [0.16, 0] });
    }

    box({ object: l3, material: matrix.gold, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h - 0.06, z: kitShapes.z1 + 0.005, sx: kitShapes.x1 - kitShapes.x0, sy: 0.02, sz: 0.01, cast: false });
    box({ object: l3, material: matrix.gold, x: (BACK.x0 + BACK.x1) / 2, y: WALL + 0.06, z: BZ + 0.06, sx: BACK.x1 - BACK.x0, sy: 0.015, sz: 0.01, cast: false });

    // ---- the diners: your fans, in from the arena, as many as there's been chanko lately ----
    const diners = ORDER.slice(0, 14).map((si, i): Diner =>
    {
        const person = belowGround(crowdModel(crowdStyle(300_000 + i), i % 2 ? 'hooligan' : 'yakuza'));
        person.restyle(0xFF6B4A, person.style);
        const seat = SEATS[si];
        person.position.set(seat.x, CY + seat.top - 0.3, seat.z);
        person.rotation.y = seat.face;

        for (const left of person.legs)
        {
            left.rotation.x = -1.45;
        }

        person.visible = false;
        base.add(person);

        return { p: person, seat, eat: seat.counter ? 0 : 1e9, t: i * 0.7 };
    });

    // the bowls riding the belt
    const bowls = Array.from({ length: 16 }, () =>
    {
        const group = bowlModel();
        group.visible = false;
        base.add(group);

        return { o: group, d: -1 };
    });
    flatten(still);
    const ruin = buildRuin(base);
    // what she says, over her
    const says = bubble(base, 2.2);
    says.sprite.position.set(MAMA.x, CY + 2.35, MAMA.z);
    const middle = add(base, new Group());
    middle.position.set(3.2, CY, 12.0);

    return { middle, says, opened: false, diners, mama: mm, bowls, looks, board, boards, counter, counters, stallB, tapeWhole, tapeTorn, bulb, bulbOn, bulbOff, leak, tables, stools, noren, norens, shopNoren, shopNorens, ruin };
}
}
}
}
}
}
}

interface Ruin { wreck: Group; clearing: Group; patched: Group; mended: Group; closed: Group; crates: number[] }
// The tables that are crates when it reopens.
const CRATES = [3, 5, 7];

function buildRuin(base: Object3D): Ruin
{
    const [wreck, clearing, patched, mended, closed] = [0, 0, 0, 0, 0].map(() =>
    {
        const group = add(base, new Group());
        group.visible = false;

        return group;
    });
    const PLANK    = lam(0xB89A72);
    const  PLASTER = lam(0x9C968A);
    const  PALE    = lam(0xD2B088);
    const  SHEET   = lam(0xD4CFC4);
    const  HOLE    = lam(0x140D08);
    const  CRATE   = lam(0xA27848);

    const floor = ({ object, material: material2, x, z, width, distance, ry = 0 }: { object: Object3D; material: Material; x: number; z: number; width: number; distance: number; ry?: number }) =>
    {
        const mesh2 = add(object, new Mesh(new PlaneGeometry(width, distance), material2));
        mesh2.rotation.set(-Math.PI / 2, 0, ry);
        mesh2.position.set(x, CY + 0.022, z);
        mesh2.receiveShadow = true;

        return mesh2;
    };

    const smudges: Record<'wreck' | 'clearing' | 'patched', Smudge[]> = { wreck: [], clearing: [], patched: [] };
    TABLES.forEach((point, i) =>
    {
    // (its top down on one edge, the other propped on its pedestal, fallen under it)
        const scale2 = i % 2 ? 1 : -1;
        const top    = cyl({ object: wreck, material: matrix.top, x: point.x + 0.1 * scale2, y: 0.2, z: point.z, radius: 0.42, height: 0.04 });
        top.rotation.z = 0.45 * scale2;
        const leg = cyl({ object: wreck, material: matrix.woodDark, x: point.x + 0.42 * scale2, y: 0.06, z: point.z + 0.05, radius: 0.06, height: 0.6 });
        leg.rotation.x = Math.PI / 2;
        smudges.wreck.push({ x: point.x + 0.12 * scale2, z: point.z, rx: 0.55, rz: 0.48 });

        for (const factor of [-1, 1])
        {

            const st   = add(wreck, new Group());
            const  yaw = i * 1.7 + factor * 0.9;
            const  TIP = 0.2;
            st.position.set(point.x + factor * TABLE_SEAT, CY + 0.15, point.z + (factor === scale2 ? 0.15 : -0.1));
            st.rotation.order = 'YXZ';
            st.rotation.set(Math.PI / 2 - TIP, yaw, 0);
            cyl({ object: st, material: matrix.woodDark, x: 0, y: 0.2 - CY, z: 0, radius: 0.19, height: 0.07 });
            cyl({ object: st, material: matrix.iron, x: 0, y: -CY, z: 0, radius: 0.03, height: 0.4 });
            cyl({ object: st, material: matrix.iron, x: 0, y: -0.2 - CY, z: 0, radius: 0.11, height: 0.02 });
            smudges.wreck.push({ x: st.position.x, z: st.position.z, rx: 0.18, rz: 0.32, ry: yaw });
        }
    });

    drawKitShapes();

function drawKitShapes()
{
for (const [i, point] of STOOLS.entries())
    {
        if (i % 2 === 0)
        {
            const st = cyl({ object: wreck, material: matrix.woodDark, x: point.x + 0.1, y: 0.17, z: point.z, radius: 0.17, height: 0.05 });
            st.rotation.x = 1.4;
            smudges.wreck.push({ x: point.x + 0.1, z: point.z, rx: 0.22, rz: 0.12 });
        }
    }

    // broken planks and rubble along the walls, at 0; stacked neat at 1
    const WALLS = [
        { x: RESTO.x0 + 0.3, z: 10.1, ry: Math.PI / 2 }, { x: RESTO.x0 + 0.3, z: 11.1, ry: Math.PI / 2 }, { x: -2.2, z: RESTO.z1 - 0.3, ry: 0 },
        { x: 2.2, z: WING.z1 - 0.3, ry: 0 }, { x: 4.8, z: WING.z1 - 0.3, ry: 0 }, { x: 7.6, z: WING.z1 - 0.3, ry: 0 }, { x: 9.9, z: WING.z1 - 0.3, ry: 0 },
        { x: WING.x1 - 0.3, z: 13.0, ry: Math.PI / 2 }, { x: WING.x1 - 0.3, z: 14.9, ry: Math.PI / 2 },
    ];
    // (twice what a real plank is, so it reads at the game's distance)
    WALLS.forEach((width, i) =>
    {
        const ax  = Math.cos(width.ry);
        const  az = -Math.sin(width.ry);

        for (let index = 0; index < BUILD_RUIN_ROTATION_COUNT; index++)
        {
            const mesh2 = box({ object: wreck, material: index % 2 ? PLANK : matrix.woodDark, x: width.x + ax * (index - 2) * 0.2, y: 0.05 + (index % 3) * 0.05, z: width.z + az * (index - 2) * 0.2, sx: 0.9 - index * 0.09, sy: 0.07, sz: 0.14 });
            mesh2.rotation.set((index % 2) * 0.15, width.ry + (index - 2) * 0.55 + i, 0);
        }

        for (let index2 = 0; index2 < BUILD_RUIN_STEP_COUNT; index2++)
        {
            box({ object: wreck, material: PLASTER, x: width.x + ax * (index2 - 1) * 0.3 + 0.1, y: 0.07, z: width.z + az * (index2 - 1) * 0.3 + 0.1, sx: 0.22 - index2 * 0.04, sy: 0.14 - index2 * 0.03, sz: 0.18 }).rotation.y = i + index2;
        }

        smudges.wreck.push({ x: width.x, z: width.z, rx: 0.65, rz: 0.4, ry: width.ry });
    });

    drawBroom();

function drawBroom()
{
for (const width of [WALLS[1], WALLS[4], WALLS[8]])
    {
        for (let index = 0; index < BUILD_RUIN_STEP_COUNT_2; index++)
        {
            box({ object: clearing, material: index % 2 ? PLANK : matrix.woodDark, x: width.x, y: 0.04 + index * 0.07, z: width.z, sx: 0.9, sy: 0.07, sz: 0.14 }).rotation.y = width.ry + Math.PI / 2 + (index % 2) * 0.06;
        }

        smudges.clearing.push({ x: width.x, z: width.z, rx: 0.2, rz: 0.55, ry: width.ry });
    }

    // a broom against the wing's east wall, a bucket by it
    const broom = add(clearing, new Group());
    broom.position.set(WING.x1 - 0.2, CY, 12.8);
    broom.rotation.z = 0.22;
    cyl({ object: broom, material: 0xB89A6A, x: 0, y: 0.6 - CY, z: 0, radius: 0.018, height: 1.2, cast: false });
    box({ object: broom, material: 0xC9A060, x: 0, y: 0.06 - CY, z: 0, sx: 0.08, sy: 0.12, sz: 0.26 });
    cyl({ object: clearing, material: matrix.steelDark, x: WING.x1 - 0.32, y: 0.13, z: 13.25, radius: 0.13, height: 0.26 });
    cyl({ object: clearing, material: 0x2A3A44, x: WING.x1 - 0.32, y: 0.25, z: 13.25, radius: 0.11, height: 0.01, cast: false });
    smudges.clearing.push({ x: WING.x1 - 0.32, z: 13.25, rx: 0.22 });
    // boards up out of the floor at 0 (dark gaps), new pale ones in their place from 1
    const GAPS = [{ x: -1.6, z: 10.95 }, { x: 5.6, z: 14.25 }, { x: 8.1, z: 13.95 }, { x: 3.7, z: 15.45 }];

    drawWing();

function drawWing()
{
for (const group of GAPS)
    {
        floor({ object: wreck, material: HOLE, x: group.x, z: group.z, width: 1.1, distance: 0.16 });
        floor({ object: mended, material: PALE, x: group.x, z: group.z, width: 1.1, distance: 0.16 });
        floor({ object: mended, material: PALE, x: group.x + 0.1, z: group.z + 0.17, width: 0.8, distance: 0.15 });
    }

    // and pale boards nailed over the walls' broken stretches
    for (const [x, z, ry] of [[RESTO.x0 + 0.04, 9.6, Math.PI / 2], [6.3, WING.z1 - 0.04, 0], [WING.x1 - 0.04, 14.0, Math.PI / 2]] as const)
    {
        for (const factor of [0, 1])
        {
            const second = box({ object: mended, material: PALE, x, y: 0.55 + factor * 0.28, z, sx: 0.75, sy: 0.1, sz: 0.03, cast: false });
            second.rotation.set(0, ry, (factor ? -1 : 1) * 0.18);
        }
    }

    // tape round the broken tables (1 and 2), and the crates in place of some (2)
    TABLES.forEach((point2, i) =>
    {
        if (i % 3 === 1)
        {
            for (const first of [0.7, -0.7])
            {
                const tp = box({ object: mended, material: matrix.tape, x: point2.x, y: 0.757, z: point2.z, sx: 0.78, sy: 0.006, sz: 0.06, cast: false });
                tp.rotation.y = first;
            }
        }

        if (CRATES.includes(i))
        {
            box({ object: patched, material: CRATE, x: point2.x, y: 0.3, z: point2.z, sx: 0.62, sy: 0.6, sz: 0.62 });

            for (const factor2 of [-1, 0, 1])
            {
                box({ object: patched, material: matrix.woodDark, x: point2.x, y: 0.15 + (factor2 + 1) * 0.2, z: point2.z + 0.315, sx: 0.64, sy: 0.025, sz: 0.01, cast: false });
            }

            for (const sd of [-1, 1])
            {
                stool({ object: patched, x: point2.x + sd * TABLE_SEAT, z: point2.z, height: 0.4 });
            }

            smudges.patched.push({ x: point2.x, z: point2.z, rx: 0.48 });
        }
    });

    for (const [factor2, group2] of [['wreck', wreck], ['clearing', clearing], ['patched', patched]] as const)
    {
        group2.add(contactShadows(smudges[factor2], CY + 0.03));
    }

    // cobwebs in the corners
    const web = new MeshLambertMaterial({
        side:        DoubleSide, transparent: true, depthWrite:  false, map:         canvasTex(128, 128, (context, width2) =>
        {
            // (fanned out from its top middle, where the corner is)
            context.strokeStyle = 'rgba(240,240,236,.85)';
            context.lineWidth = 3;
            const fan = (time: number, other: number): [number, number] => [width2 / 2 + Math.cos(time) * other, Math.sin(time) * other];

            for (let angle = 0; angle <= WEB_ANGLE_LIMIT; angle++)
            {
                const angle2 = angle / 8 * Math.PI;
                context.beginPath();
                context.moveTo(width2 / 2, 0);
                context.lineTo(...fan(angle2, width2));
                context.stroke();
            }

            for (let row = 14; row < width2 * 0.7; row += 14)
            {
                context.beginPath();

                for (let first = 0; first <= WEB_FIRST_LIMIT; first++)
                {
                    const angle3 = first / 8 * Math.PI;
                    const  other = row + ((first * 7) % 5);

                    if (first)
                    {
                        context.lineTo(...fan(angle3, other));
                    }
                    else
                    {
                        context.moveTo(...fan(angle3, other));
                    }
                }

                context.stroke();
            }
        }).tex,
    });

    for (const [x, z, ry] of [[RESTO.x0, RESTO.z1, Math.PI * 0.75], [WING.x1, WING.z1, -Math.PI * 0.75], [WING.x1, WING.z0, -Math.PI * 0.25], [WING.x0, WING.z1, Math.PI * 0.75]] as const)
    {
        const mesh2 = add(wreck, new Mesh(new PlaneGeometry(1.3, 0.9), web));
        mesh2.position.set(x + Math.sin(ry) * 0.45, CY + WALL - 0.4, z + Math.cos(ry) * 0.45);
        mesh2.rotation.y = ry;
    }

    // the restroom's floor cracked, a few tiles gone
    for (const [x, z, first] of [[-1.9, 13.3, 0.4], [-0.6, 14.6, -0.7], [-1.4, 15.6, 1.1]] as const)
    {
        box({ object: wreck, material: 0x2A2420, x, y: 0.02, z, sx: 0.7, sy: 0.005, sz: 0.02, cast: false }).rotation.y = first;
    }

    for (const [x, z] of [[-1.15, 13.9], [-0.25, 15.3]] as const)
    {
        floor({ object: wreck, material: HOLE, x, z, width: 0.24, distance: 0.24 });
    }
}

    // bare bulbs on wires as it reopens
    const BULB = new MeshLambertMaterial({ color: 0xFFF2C0, emissive: 0xFFD27A });

    for (const [x, z] of [[-1.0, 10.7], [1.8, 10.8], [3.6, 13.3], [6.3, 14.2], [8.8, 13.3], [5.0, 15.3]] as const)
    {
        cyl({ object: patched, material: 0x1B1A1E, x, y: 2.6, z, radius: 0.008, height: 0.7, cast: false });
        ball({ object: patched, material: BULB, x, y: 2.22, z, sx: 0.06, sy: 0.08, sz: 0.06 });
    }
}

    // dust sheets over her counter while it's shut
    box({ object: closed, material: SHEET, x: (kitShapes.x0 + kitShapes.x1) / 2, y: kitShapes.h + 0.06, z: (kitShapes.z0 + kitShapes.z1) / 2, sx: kitShapes.x1 - kitShapes.x0 + 0.16, sy: 0.1, sz: kitShapes.z1 - kitShapes.z0 + 0.16 });

    for (const [x, width2] of [[kitShapes.x0 + 0.9, 1.6], [kitShapes.x1 - 0.8, 1.4]] as const)
    {
        const mesh3 = box({ object: closed, material: SHEET, x, y: kitShapes.h - 0.28, z: kitShapes.z1 + 0.1, sx: width2, sy: 0.62, sz: 0.03 });
        mesh3.rotation.x = 0.06;
    }
}

    return { wreck, clearing, patched, mended, closed, crates: CRATES };
}

function buildLoo(base: Object3D, still: Object3D)
{
    const tiles = repeat(128, (context, width, height) =>
    {
        context.fillStyle = '#E8E6DE';
        context.fillRect(0, 0, width, height);
        context.fillStyle = 'rgba(70,80,70,.35)';

        for (let index = 0; index <= TILES_STEP_COUNT; index++)
        {
            context.fillRect(index * width / 4 - 1, 0, 2, height);
            context.fillRect(0, index * height / 4 - 1, width, 2);
        }

        context.strokeStyle = 'rgba(40,40,30,.5)';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(width * 0.6, height * 0.25);
        context.lineTo(width * 0.68, height * 0.42);
        context.lineTo(width * 0.62, height * 0.5);
        context.stroke();
        context.fillStyle = '#2E8A7E';
        context.fillRect(0, height - 10, width, 10);
    });
    const FACE    = LOO.z0 - 0.17;
    const  height = 1.75;
    const face    = add(still, new Mesh(new PlaneGeometry(LOO.x1 - LOO.x0, height), new MeshLambertMaterial({ map: tiles((LOO.x1 - LOO.x0) / 1.0, height / 1.0) })));
    face.position.set((LOO.x0 + LOO.x1) / 2, CY + height / 2, FACE);
    face.receiveShadow = true;
    box({ object: still, material: 0xE8E6DE, x: (LOO.x0 + LOO.x1) / 2, y: height / 2, z: FACE - 0.045, sx: LOO.x1 - LOO.x0, sy: height, sz: 0.08 });
    box({ object: still, material: 0x2E8A7E, x: (LOO.x0 + LOO.x1) / 2, y: height + 0.02, z: FACE - 0.03, sx: LOO.x1 - LOO.x0 + 0.04, sy: 0.04, sz: 0.14 });
    // the mirror, over the basins
    const mx = (BASINS[0].x + BASINS[1].x) / 2;
    box({ object: still, material: 0x8A8F94, x: mx, y: 1.38, z: FACE + 0.015, sx: 1.42, sy: 0.58, sz: 0.02, cast: false });
    add(base, mesh({ geo: new PlaneGeometry(1.34, 0.5), material: new MeshLambertMaterial({ color: 0xA8C8D0, emissive: 0x1A2A30 }), x: mx, y: CY + 1.38, z: FACE + 0.03 }));

    for (const point of BASINS)
    {
        box({ object: still, material: matrix.porcelain, x: point.x, y: 0.82, z: point.z, sx: 0.5, sy: 0.12, sz: 0.36 });
        cyl({ object: still, material: matrix.porcelain, x: point.x, y: 0.4, z: point.z - 0.04, radius: 0.07, height: 0.8 });
        box({ object: still, material: matrix.steel, x: point.x, y: 0.94, z: point.z - 0.12, sx: 0.03, sy: 0.12, sz: 0.03, cast: false });
    }

    // the WC sign, on the wing's side by the door
    drawStalls();

function drawStalls()
{
sign({ object: base, x:      WING.x0 - 0.222, y:      0.78, z:      LOO.z0 + 0.8, width:  0.36, height: 0.36, ry:     Math.PI / 2, draw:   (context, width, height2) =>
    {
        context.fillStyle = '#2E7A78';
        context.fillRect(0, 0, width, height2);
        context.fillStyle = '#F2EEE2';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height2 * 0.42)}px ${FONT}`;
        context.fillText('WC', width / 2, height2 / 2 + 3);
    } });
    // the stalls: their partitions, out from the west wall to their fronts, a gap under each
    const SX    = STALLS.x;
    const  PH   = 1.3;
    const  PY   = 0.15 + PH / 2;
    const  mid  = (LOO.x0 + SX) / 2;
    const  deep = SX - LOO.x0;

    for (const z of [STALLS.a.z1 + 0.015, STALLS.b.z1])
    {
        box({ object: still, material: matrix.teal, x: mid, y: PY, z, sx: deep, sy: PH, sz: 0.04 });
    }

    // the first's front, its door shut; a pair of shoes under it
    box({ object: still, material: matrix.teal, x: SX, y: PY, z: (STALLS.a.z0 + STALLS.a.z1) / 2, sx: 0.04, sy: PH, sz: STALLS.a.z1 - STALLS.a.z0 });
    box({ object: still, material: matrix.steel, x: SX + 0.03, y: 0.95, z: (STALLS.a.z0 + STALLS.a.z1) / 2 + 0.3, sx: 0.03, sy: 0.1, sz: 0.03, cast: false });

    for (const dz of [-0.09, 0.09])
    {
        box({ object: still, material: 0x1A1A1E, x: SX - 0.22, y: 0.04, z: (STALLS.a.z0 + STALLS.a.z1) / 2 + dz, sx: 0.24, sy: 0.07, sz: 0.11 });
    }

    // the second's front, either side of its door
    for (const [z0, z1] of [[STALLS.b.z0, STALL_DOOR.z0], [STALL_DOOR.z1, STALLS.b.z1]])
    {
        box({ object: still, material: matrix.teal, x: SX, y: PY, z: (z0 + z1) / 2, sx: 0.04, sy: PH, sz: z1 - z0 });
    }

    // (a cardboard sign stuck on crooked, on the second's front)
    const card = sign({ object: base, x:      SX + 0.03, y:      1.15, z:      (STALL_DOOR.z1 + STALLS.b.z1) / 2, width:  0.42, height: 0.3, ry:     Math.PI / 2, draw:   (context, width, height2) =>
    {
        context.fillStyle = '#C8A472';
        context.fillRect(0, 0, width, height2);
        context.fillStyle = '#2A1A10';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = `800 ${Math.round(height2 * 0.26)}px ${FONT}`;
        context.fillText('OUT OF', width / 2, height2 * 0.34);
        context.fillText('ORDER!!', width / 2, height2 * 0.68);
    } });
    card.rotation.z = 0.18;
    (card.material).emissive.setHex(0x302418);
}

    // the toilets: the first's against the wall, the second's against its south side, taped across
    const toilet = ({ x, z, ry, taped }: { x: number; z: number; ry: number; taped: boolean }) =>
    {
        const group = add(base, new Group());
        group.position.set(x, CY, z);
        group.rotation.y = ry;
        const bowl = add(group, mesh({ geo: G.cyl, material: matrix.porcelain, x: 0, y: 0.21, z: 0.05, cast: true }));
        bowl.scale.set(0.18, 0.42, 0.22);
        add(group, mesh({ geo: G.cyl, material: 0xE8E4DA, x: 0, y: 0.43, z: 0.05 })).scale.set(0.19, 0.03, 0.23);
        const tank = add(group, mesh({ geo: G.box, material: matrix.porcelain, x: 0, y: 0.62, z: -0.17, cast: true }));
        tank.scale.set(0.4, 0.4, 0.16);

        if (taped)
        {
            for (const scale2 of [-1, 1])
            {
                const mesh2 = add(group, mesh({ geo: G.box, material: matrix.tape, x: 0, y: 0.455, z: 0.05 }));
                mesh2.scale.set(0.5, 0.012, 0.06);
                mesh2.rotation.y = scale2 * 0.7;
            }
        }
    };

    toilet({ x: LOO.x0 + 0.32, z: (STALLS.a.z0 + STALLS.a.z1) / 2, ry: Math.PI / 2, taped: false });
    toilet({ x: LOO.x0 + 0.62, z: STALLS.b.z1 - 0.25, ry: Math.PI, taped: true });
}

// ---------- keeping it in step ----------
let made  = false;
let  time = 0;

let due      = 0;
let  sending = 0;
let  sendT   = 0;
let  chips   = 0;
let  chipsT  = 0;
let  busy    = 0;
let  dressed = -1;

on.resto = (bowls, got) =>
{
    // (a bowl down the belt for every few sold: ladled across from the pot onto it, under the floor to her counter)
    sending = Math.min(sending + bowls / 4, 12);
    chips += got;
    busy += bowls;
};

const stageOf = (count: number) =>
{
    const chooseStageOf = () =>
    {
        if (count >= STAGE_OF_COUNT)
        {
            return 3;
        }

        if (count >= STAGE_OF_COUNT_2)
        {
            return 2;
        }

        if (count >= 2)
        {
            return 1;
        }

        return 0;
    };

    return (chooseStageOf());
};

const lookOf = (count: number) =>
{
    const chooseLookOf = () =>
    {
        if (count >= LOOK_OF_COUNT)
        {
            return 2;
        }

        if (count >= LOOK_OF_COUNT_2)
        {
            return 1;
        }

        return 0;
    };

    return (chooseLookOf());
};

// Her light's brightness, as made (none while it's a wreck, a little as it's cleared).
let LIGHT = -1;
const tmp = compute(0, 0, 0);

export const restoShows = () => built && ({
    stage:  stageOf(dressed), mama:   built.mama.visible, says:   built.says.text, diners: built.diners.filter(diner => diner.p.visible).length,
    wreck:  built.ruin.wreck.visible, belt:   mamaLeg(), under:  lineShows(true),
});

function dress({ second, count, up }: { second: Built; count: number; up: boolean })
{
    const st              = stageOf(count);
    const  look           = lookOf(count);
    const  ruin2          = second.ruin;
    const lit: Object3D[] = [];

    const show = ({ object, on }: { object: Object3D; on: boolean }) =>
    {
        if (on && !object.visible && up)
        {
            lit.push(object);
        }

        object.visible = on;
    };

    // (being cleared, a step a level: the rubble stacked; then the floor patched and the tables up; then the stools)
    const chooseCleared = () =>
    {
        if (st === 1)
        {
            return count - 1;
        }

        if (st > 1)
        {
            return 3;
        }

        return 0;
    };

    const cleared = chooseCleared();
    show({ object: ruin2.wreck, on: st === 0 });
    show({ object: ruin2.clearing, on: st === 1 });
    show({ object: ruin2.patched, on: st === 2 });
    show({ object: ruin2.mended, on: cleared >= 2 && st <= 2 });
    ruin2.closed.visible = st < 2;
    second.tables.forEach((table, i) =>
    {
        show({ object: table.g, on: cleared >= 2 && !(st === 2 && ruin2.crates.includes(i)) });
        table.set.visible = st >= DRESS_ST_LIMIT;
    });
    placeMatrix();

function placeMatrix()
{
show({ object: second.stools, on: cleared >= DRESS_CLEARED_LIMIT });
    second.mama.visible = st >= 2;

    const chooseMaterial = () =>
    {
        if (st < 2)
        {
            return 0;
        }

        if (st === 2)
        {
            return 1;
        }

        return 2;
    };

    second.noren.material = second.norens[chooseMaterial()];
    second.shopNoren.material = second.shopNorens[st < 2 ? 0 : 1];
    second.board.rotation.z = st < 2 ? 0.1 : 0;
    // (the lanterns dark till it opens; her light out while it's a wreck, a little more light in each step it's cleared)
    matrix.paper.emissiveIntensity = st < 2 ? 0 : 0.9;
    matrix.red.emissiveIntensity = st < 2 ? 0 : 1;
    matrix.paper.color.setHex(st < 2 ? 0x6E675A : 0xFFF1D6);
    matrix.red.color.setHex(st < 2 ? 0x5A2620 : 0xE0392B);

    if (LIGHT < 0)
    {
        LIGHT = lights[13].intensity;
    }

    const chooseIntensity = (): number =>
    {
        if (st === 0)
        {
            return 0;
        }

        if (st === 1)
        {
            return LIGHT * (0.15 + 0.15 * cleared);
        }

        return LIGHT;
    };

    lights[13].intensity = chooseIntensity();
    second.looks.forEach((group, i) =>
    {
        show({ object: group, on: st >= DRESS_ST_LIMIT && i <= look });
    });
    second.board.material = second.boards[st >= DRESS_ST_LIMIT && look >= 2 ? 1 : 0];
    second.counter.material = second.counters[st >= DRESS_ST_LIMIT && look >= 2 ? 1 : 0];

    // (and the moment she opens, with the bowl line in to bring her bowls: a word from her)
    if (st >= 2 && !up)
    {
        second.opened = true;
    }
}

    if (up && st === 2 && !second.opened)
    {
        second.opened = true;
        second.says.say(OPENING);
    }

    // its own close-up, once the arena's is over (two goes, the arena first: cellarLooks.ts)
    if (lit.length)
    {
        spotNext = { on: [second.middle], t: 0, seen: false };
    }
}

let spotNext: { on: Object3D[]; t: number; seen: boolean } | null = null;
// Not with a boss in, nor while a scene has the player (as for the arena's).
const free = () => !currentFight().rush && !player.held && !staging();

export function updResto(dt: number)
{
    if (stage.n !== UPD_RESTO_STAGE_N_VALUE)
    {
        return;
    }

    if (!made)
    {
        made = true;
        built = apart(build, dice(0x4E571));
    }

    const second = built!;
    time += dt;
    // how far it's come, as the arena's been fixed up
    const lv = restoLevel();

    addLast();

function addLast()
{
if (lv !== dressed)
    {
        dress({ second, count: lv, up: dressed >= 0 && lv > dressed });
        dressed = lv;
    }

    // the bowls onto the bowl line, a few a second (her word, too, once it's in for her)
    if (stageOf(dressed) >= 2 && !second.opened && currentFight().slide)
    {
        second.opened = true;
        second.says.say(OPENING);
    }

    sendT -= dt;

    if (sending >= 1 && sendT <= 0)
    {
        sending -= 1;
        sendT = 0.35;
        lineToMama(() =>
        {
            due += 1;
        });
    }

    // the bowls up out of the slot and round the counter: one in as there's room behind the last
    busy *= Math.exp(-dt / 90);

    const collectMap = () =>
    {
        const result = [];

        for (const width of second.bowls.filter(bowl2 => bowl2.d >= 0))
        {
            result.push(width.d);
        }

        return result;
    };

    const last = Math.min(...collectMap(), Infinity);

    if (due >= 1 && last > GAP)
    {
        const free = second.bowls.find(bowl2 => bowl2.d < 0);

        if (free)
        {
            free.d = 0;
            free.o.visible = true;
        }

        due -= 1;
    }
}

    due = Math.min(due, 8);

    placeBowl2();

function placeBowl2()
{
for (const bowl2 of second.bowls)
    {
        if (bowl2.d < 0)
        {
            continue;
        }

        const was = bowl2.d;
        bowl2.d += BELT_V * dt;
        bowl2.o.position.copy(along(bowl2.d, tmp));

        // someone at the counter takes it as it passes (along its front), if they've finished their last
        if (bowl2.d > CHUTE)
        {
            const at    = (distance: number) => along(distance, compute(0, 0, 0));
            const p0    = at(was);
            const  p1   = at(bowl2.d);
            const taker = Math.abs(p1.z - LZ1) < TAKER_THRESHOLD && second.diners.find(diner => diner.p.visible && diner.seat.counter && diner.eat <= 0 && Math.abs(diner.seat.x - p1.x) < TAKER_THRESHOLD_2 && Math.sign(diner.seat.x - p0.x) !== Math.sign(diner.seat.x - p1.x));

            if (taker)
            {
                taker.eat = 9;
                bowl2.d = -1;
                bowl2.o.visible = false;
                continue;
            }
        }

        if (bowl2.d > CHUTE + LAP * LAPS)
        {
            bowl2.d = -1;
            bowl2.o.visible = false;
        }
    }
}

    // the diners, once it's open: as many in as it's been busy (a couple of regulars always), eating
    placePlaceSpotNext();

function placePlaceSpotNext()
{
const count = stageOf(restoLevel()) < 2 ? 0 : Math.min(second.diners.length, 2 + Math.round(busy / 8));
    placeSpotNext();

function placeSpotNext()
{
second.diners.forEach((diner, i) =>
    {
        const want = i < count;

        if (want !== diner.p.visible)
        {
            diner.p.visible = want;

            if (want)
            {
                popIn(diner.p);
            }
        }

        if (!want)
        {
            return;
        }

        if (!diner.p.upToDate)
        {
            diner.p.redress();

            for (const left of diner.p.legs)
            {
                left.rotation.x = -1.45;
            }
        }

        diner.t += dt;
        diner.eat -= dt;
        const eating = diner.eat > 0 && (!diner.seat.counter || diner.eat < EATING_DINER_EAT_THRESHOLD);
        diner.p.arms[0].rotation.x = eating ? -1.9 + Math.sin(diner.t * 9) * 0.3 : -0.7;
        diner.p.arms[1].rotation.x = -0.7;
        diner.p.body.scale.y = 1 + Math.sin(diner.t * 2.4) * 0.012;
    });
    // Mama: breathing, an eye on whoever's at her counter
    const pp = player.g.position;
    second.mama.watch = level.down && Math.abs(pp.x - MAMA.x) < UPD_RESTO_THRESHOLD_LIMIT && pp.z > RESTO.z0 && pp.z < RESTO.z1 + 0.5 ? pp : null;
    second.mama.update(dt);
    second.says.upd(dt);
    updRestoSound({ dt, open: stageOf(restoLevel()) >= 2, busy: Math.min(1, busy / 60) });

    if (spotNext)
    {
        spotNext.t += dt;

        if (spotBusy())
        {
            spotNext.seen = true;
        }
        else if (spotNext.seen || spotNext.t > 1)
        {
            if (free())
            {
                spotlight(spotNext.on, { close: 0.72, when: free });
            }

            spotNext = null;
        }
    }

    // chips over the till, a second's worth at a time
    chipsT -= dt;

    if (chipsT <= 0)
    {
        chipsT = 1;

        if (chips > 0 && level.down)
        {
            popText(`+🐡 ${chips < UPD_RESTO_CHIPS_LIMIT ? chips.toFixed(1).replace(/\.0$/, '') : Math.round(chips)}`, { x: TILL.x, y: CY + kitShapes.h + 0.6, z: TILL.z });
        }

        chips = 0;
    }
}

    const torn = currentFight().den.way || stallDoor.torn;
    second.tapeWhole.visible = !torn;
    second.tapeTorn.visible = torn;
    stallTape.up = !torn;
    const swing = torn ? 1.25 : 0.55;
    second.stallB.rotation.y += (swing - second.stallB.rotation.y) * Math.min(1, dt * 5);
    const lit = stallDoor.flicker <= 0 || Math.floor(time * 14) % 3 === 0 || Math.sin(time * 61) > LIT_THRESHOLD;
    second.bulb.material = lit ? second.bulbOn : second.bulbOff;
    second.leak.visible = currentFight().beaten >= 2 && stallDoor.open < UPD_RESTO_STALL_DOOR_OPEN_THRESHOLD;
    (second.leak.material as MeshBasicMaterial).opacity = 0.3 + 0.12 * Math.sin(time * 2.1);
}
}
