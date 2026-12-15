import { AdditiveBlending, type BufferGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, DoubleSide, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PlaneGeometry, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { barFrame, cellar, CY, parts, PIT_STEPS, type Place, places, RING, RING_HALF, RING_R, RING_TOP, WALL } from './cellar';
import { BAR, FLAP, TUNNEL_W, TUNNELS } from './cellarPlan';
import { belowGround, Person } from './characters';
import { mods } from './economy';
import { currentFight, type Role } from './fight';
import { apart, Build, detail, dice, K, quietly, rbox, tube } from './kit';
import { ARENA, CRAFT, DOORS, KITCHEN, PREP, stage } from './layout';
import { player } from './player';
import { popIn } from './pop';
import { canvasTex, type CanvasTex, type Draw, FONT, G, MINCHO, mesh } from './render';
import { dressCrew } from './ringKitchen';
import { spotlight } from './spotlight';
import { staging } from './stageView';

const TIN_STEP_COUNT                 = 26;
const PLANKS_STEP_COUNT              = 4;
const PANELS_STEP_COUNT              = 40;
const SAWDUST_STEP_COUNT             = 700;
const BACK_THRESHOLD                 = 0.4;
const PALLET_BUILD_COUNT             = 5;
const BUILD_STREET_SIDE_LIMIT        = 4;
const TOP_STEP_COUNT                 = 0.6;
const BUILD_STREET_BUILD4_COUNT      = 4;
const BUILD_BOWLS_BUILD_COUNT        = 3;
const STRINGS_STEP_COUNT             = 10;
const BUILD_BOWLS_SECOND_COUNT       = 4;
const ALONG_X_THRESHOLD              = 0.1;
const BUILD_BOWLS_LIT_COUNT          = 3;
const BUILD_BOWLS_FINS_COUNT         = 14;
const UNIFORM_COUNT                  = 6;
const BANDCOLLAR_COUNT               = 8;
const UNIFORM_COUNT_2                = 8;
const DRESSED_AT_COUNT               = 6;
const DRESSED_AT_COUNT_2             = 8;
const UPD_CELLAR_LOOKS_STAGE_N_VALUE = 3;

const COUNTERCLOCKWISE = true;

export const cellarLooks = apart(() => new Group(), dice(0x100C4));
cellar.add(cellarLooks);

const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
const glow    = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });

function tiles(px: number, draw: Draw)
{
    let canvasTex2: CanvasTex | null = null;

    return (width: number, height: number) =>
    {
        canvasTex2 ??= canvasTex(px, px, draw);
        const tex = canvasTex2.tex.clone();
        tex.wrapS = tex.wrapT = 1000;
        tex.repeat.set(width, height);
        tex.needsUpdate = true; // RepeatWrapping

        return tex;
    };
}

// The same number for the same i, between 0 and 1 (never the game's luck).
const hash = (i: number) =>
{
    const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453;

    return x - Math.floor(x);
};

interface Look { o: Group; from: number; to: number }
interface Track {
    id:    'street' | 'bowls' | 'cellarcrew';
    looks: Look[];

    at: number;

    close: (count: number) => number;
}
const tracks: Record<Track['id'], Track> = {
    street:     { id: 'street', looks: [], at: -1, close: count => [0.6, 0.8, 0.7, 0.85, 0.8, 0.9, 0.85, 0.75, 0.6][count] ?? 0.8 },
    bowls:      { id: 'bowls', looks: [], at: -1, close: () => 0.45 },
    cellarcrew: { id: 'cellarcrew', looks: [], at: -1, close: count => [0.6, 0.55, 0.55, 0.65, 0.55, 0.65, 0.55, 0.7, 0.65][count] ?? 0.6 },
};

export const looksOf = (id: Track['id']): readonly Readonly<Look>[] => tracks[id].looks;

function look({ track, from, to, x, y, z }: { track: Track; from: number; to: number; x: number; y: number; z: number })
{
    const group = new Group();
    group.position.set(x, y, z);
    group.visible = false;
    const inner = new Group();
    inner.position.set(-x, -y, -z);
    group.add(inner);
    cellarLooks.add(group);
    track.looks.push({ o: group, from, to });

    return inner;
}

const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

function sheet({ object, material, x, y, z, width, height, ry = 0, rz = 0 }: { object: Object3D; material: Material; x: number; y: number; z: number; width: number; height: number; ry?: number; rz?: number })
{
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material));
    mesh2.position.set(x, y, z);
    mesh2.rotation.set(0, ry, rz);
    mesh2.receiveShadow = true;

    return mesh2;
}

function sheets(object: Object3D, material: Material, list: [number, number, number, number, number, number?, number?][])
{
    const m4    = new Matrix4();
    const  geos = list.map(([x, y, z, width, height, ry = 0, rz = 0]) =>
    {
        const geometry = new PlaneGeometry(width, height);
        geometry.applyMatrix4(m4.makeRotationZ(rz));
        geometry.applyMatrix4(m4.makeRotationY(ry));
        geometry.translate(x, y, z);

        return geometry;
    });
    const mesh2 = add(object, new Mesh(mergeGeometries(geos), material));
    mesh2.receiveShadow = true;
    geos.forEach(planeGeometry => planeGeometry.dispose());

    return mesh2;
}

function flat({ object, material, list, y }: { object: Object3D; material: Material; list: [number, number, number, number][]; y: number })
{
    const geos = list.map(([x, z, width, distance]) =>
    {
        const geometry = new PlaneGeometry(width, distance);
        geometry.rotateX(-Math.PI / 2);
        geometry.translate(x, y, z);

        return geometry;
    });
    const mesh2 = add(object, new Mesh(mergeGeometries(geos), material));
    mesh2.receiveShadow = true;
    geos.forEach(planeGeometry => planeGeometry.dispose());

    return mesh2;
}

function balls({ object, material, at, radius, ry = radius }: { object: Object3D; material: Material; at: Vector3[]; radius: number; ry?: number })
{
    const geos = at.map(vector =>
    {
        const sphereGeometry = K.ball.clone();
        sphereGeometry.scale(radius, ry, radius);
        sphereGeometry.translate(vector.x, vector.y, vector.z);

        return sphereGeometry;
    });
    const mesh2 = add(object, new Mesh(mergeGeometries(geos), material));
    geos.forEach(sphereGeometry => sphereGeometry.dispose());

    return mesh2;
}

const sag = ({ vector, second, drop, count }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count + 1 }, (_, i) =>
{
    const time     = i / count;
    const  vector2 = vector.clone().lerp(second, time);
    vector2.y -= drop * 4 * time * (1 - time);

    return vector2;
});
const wire = ({ object, pts, radius, color: color2 }: { object: Object3D; pts: Vector3[]; radius: number; color: number }) => add(object, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), material: color2 }));

const tin = (base: string, rust: string) => tiles(128, (context, width, height) =>
{
    context.fillStyle = base;
    context.fillRect(0, 0, width, height);

    for (let x = 0; x < width; x += 8)
    {
        context.fillStyle = 'rgba(255,255,255,.14)';
        context.fillRect(x, 0, 3, height);
        context.fillStyle = 'rgba(0,0,0,.18)';
        context.fillRect(x + 5, 0, 2, height);
    }

    for (let i = 0; i < TIN_STEP_COUNT; i++)
    {
        context.fillStyle = rust;
        context.globalAlpha = 0.25 + hash(i) * 0.45;
        context.beginPath();
        context.ellipse(hash(i + 50) * width, hash(i + 90) * height, 3 + hash(i + 7) * 10, 6 + hash(i + 3) * 22, 0, 0, Math.PI * 2);
        context.fill();
    }

    context.globalAlpha = 1;
    context.fillStyle = '#2E2A26';

    for (let x = 6; x < width; x += 20)
    {
        context.fillRect(x, 4, 3, 3);
        context.fillRect(x, height - 7, 3, 3);
    }
});
const TIN = [tin('#8A9096', '#8E4A22'), tin('#9A7A5E', '#6E3416')];

const planks = tiles(256, (context, width, height) =>
{
    const count  = 8;
    const  tones = ['#C9A06A', '#BF955F', '#D1A872', '#C49A64'];

    for (let i = 0; i < count; i++)
    {
        context.fillStyle = tones[i % 4];
        context.fillRect(i * width / count, 0, width / count, height);
        context.fillStyle = 'rgba(120,80,40,.12)';

        for (let index = 0; index < PLANKS_STEP_COUNT; index++)
        {
            context.fillRect(i * width / count + 4 + hash(i * 9 + index) * (width / count - 8), 0, 1.5, height);
        }

        context.fillStyle = 'rgba(70,40,20,.55)';
        context.fillRect(i * width / count, 0, 2, height);
    }

    context.fillStyle = '#A57A48';
    context.fillRect(0, height * 0.46, width, height * 0.06);
    context.fillStyle = 'rgba(70,40,20,.4)';
    context.fillRect(0, height * 0.52, width, 2);
    context.fillStyle = '#5B3424';

    for (let i = 0; i < count; i++)
    {
        context.fillRect(i * width / count + 8, height * 0.48, 3, 3);
        context.fillRect((i + 1) * width / count - 11, height * 0.48, 3, 3);
    }
});

const panels = tiles(256, (context, width, height) =>
{
    context.fillStyle = '#4A2618';
    context.fillRect(0, 0, width, height);

    for (let i = 0; i < PANELS_STEP_COUNT; i++)
    {
        context.fillStyle = i % 2 ? 'rgba(20,8,4,.18)' : 'rgba(120,60,30,.10)';
        context.fillRect(hash(i) * width, 0, 1.5 + hash(i + 3) * 2, height);
    }

    context.fillStyle = '#3A1C12';
    context.fillRect(0, 0, width, 10);
    context.fillRect(0, height - 10, width, 10);
    context.fillRect(0, 0, 8, height);
    context.fillRect(width / 2 - 6, 0, 12, height);
    context.strokeStyle = '#D2AA4A';
    context.lineWidth = 3;

    for (const x of [0, width / 2])
    {
        context.strokeRect(x + 22, 26, width / 2 - 44, height - 52);
    }
});

const stoneTiles = tiles(256, (context, width, height) =>
{
    context.fillStyle = '#3A3836';
    context.fillRect(0, 0, width, height);
    const count   = 4;
    const  scale2 = width / count;

    for (let i = 0; i < count; i++)
    {
        for (let j = 0; j < count; j++)
        {
            const group = 118 + Math.floor(hash(i * 7 + j * 13) * 26);
            context.fillStyle = `rgb(${group},${group - 2},${group - 6})`;
            context.fillRect(i * scale2 + 2, j * scale2 + 2, scale2 - 4, scale2 - 4);
            context.fillStyle = 'rgba(255,255,255,.06)';
            context.fillRect(i * scale2 + 4, j * scale2 + 4, scale2 - 8, 4);
        }
    }
});

let sawdustTex: CanvasTex | null = null;
const sawdust                    = () => (sawdustTex ??= canvasTex(128, 128, (context, width, height) =>
{
    for (let i = 0; i < SAWDUST_STEP_COUNT; i++)
    {
        const angle = hash(i) * Math.PI * 2;
        const  root = Math.sqrt(hash(i + 900)) * width * 0.48;
        context.fillStyle = i % 3 ? 'rgba(226,196,140,.85)' : 'rgba(190,150,96,.8)';
        context.fillRect(width / 2 + Math.cos(angle) * root, height / 2 + Math.sin(angle) * root, 2 + hash(i + 3) * 3, 1.5);
    }
}));

const banner = (field: string, band: string, ink: string) => canvasTex(64, 256, (context, width, height) =>
{
    context.fillStyle = field;
    context.fillRect(0, 0, width, height);
    context.fillStyle = band;
    context.fillRect(0, 0, width, 22);
    context.fillRect(0, height - 10, width, 10);
    context.fillStyle = ink;
    context.font = `800 46px ${MINCHO}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    ['相', '撲'].forEach((ch, i) => context.fillText(ch, width / 2, 70 + i * 66));
    context.font = `800 22px ${MINCHO}`;
    context.fillText('撲', width / 2, 206);
});

const board = (width: number, height: number, draw: Draw) => new MeshLambertMaterial({ map: canvasTex(width, height, draw).tex });

function crest({ context, x, y, radius, ink }: { context: CanvasRenderingContext2D; x: number; y: number; radius: number; ink: string })
{
    context.strokeStyle = ink;
    context.fillStyle = ink;
    context.lineWidth = radius * 0.12;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(x - radius * 0.08, y, radius * 0.5, radius * 0.4, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.moveTo(x + radius * 0.35, y);
    context.lineTo(x + radius * 0.72, y - radius * 0.3);
    context.lineTo(x + radius * 0.72, y + radius * 0.3);
    context.fill();
}

let indigoCloth: MeshLambertMaterial | null = null;

const crestCloth = () => (indigoCloth ??= new MeshLambertMaterial({
    side: DoubleSide,
    map:  canvasTex(128, 160, (context, width, height) =>
    {
        context.fillStyle = '#26345E';
        context.fillRect(0, 0, width, height);
        context.fillStyle = 'rgba(255,255,255,.06)';

        for (let y = 0; y < height; y += 6)
        {
            context.fillRect(0, y, width, 1);
        }

        crest({ context, x: width / 2, y: height * 0.5, radius: width * 0.3, ink: '#F4F1EA' });
    }).tex,
}));

// ---------- Fix up the arena ----------
const right = RING_TOP;

const BACK = (['n', 'w'] as const).flatMap(side =>
{
    const time     = TUNNELS.find(progress => progress.side === side)!;
    const  g0      = time.at - TUNNEL_W / 2 - 0.35;
    const  g1      = time.at + TUNNEL_W / 2 + 0.35;
    const [a0, a1] = side === 'n' ? [ARENA.x0 - 0.3, ARENA.x1 + 0.3] : [ARENA.z0 - 0.3, ARENA.z1 + 0.3];
    const face     = side === 'n' ? ARENA.z0 - 0.135 : ARENA.x0 - 0.135;

    return [{ side, a0, a1: g0, y0: 0.5, face }, { side, a0: g0, a1: g1, y0: 2.15, face: face + 0.045 }, { side, a0: g1, a1, y0: 0.5, face }].filter(scale2 => scale2.a1 - scale2.a0 > BACK_THRESHOLD);
});

const onBack = ({ side, first2, y, out }: { side: 'n' | 'w'; first2: number; y: number; out: number }): [number, number, number, number] =>
    side === 'n' ? [first2, CY + y, ARENA.z0 - 0.135 + out, 0] : [ARENA.x0 - 0.135 + out, CY + y, first2, Math.PI / 2];

function clad(object: Object3D, tex: (width: number, height: number) => MeshLambertMaterial['map'])
{
    for (const scale2 of BACK)
    {
        const width         = scale2.a1 - scale2.a0;
        const  height       = 6.1 - scale2.y0;
        const  material     = new MeshLambertMaterial({ map: tex(width / 2, height / 2) });
        const [x, y, z, ry] = scale2.side === 'n' ? [(scale2.a0 + scale2.a1) / 2, CY + (scale2.y0 + 6.1) / 2, scale2.face, 0] : [scale2.face, CY + (scale2.y0 + 6.1) / 2, (scale2.a0 + scale2.a1) / 2, Math.PI / 2];
        sheet({ object, material, x, y, z, width, height, ry });
    }
}

const LANTERNS = {
    n: Array.from({ length: Math.floor((ARENA.x1 - 1 - ARENA.x0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.x0 + 1.5 + i * 2.4),
    w: Array.from({ length: Math.floor((ARENA.z1 - 1 - ARENA.z0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.z0 + 1.5 + i * 2.4),
};

const BANNERS: { side: 'n' | 'w'; a: number }[] = [
    ...[-10.75, -8.4, -3.45, -1.2, 1.2, 3.1].map(first2 => ({ side: 'n' as const, a: first2 })),
    ...[-6.8, -4.4, -2.0, 0.4, 2.8].map(first2 => ({ side: 'w' as const, a: first2 })),
];

const seatGroups: { g: Object3D; part: Place['part'] }[] = [];

function buildStreet()
{
    const street2 = tracks.street;
    const  NX     = (ARENA.x0 + ARENA.x1) / 2;
    const  NZ     = ARENA.z0 - 0.1;

    // 1–2: scrap tin patched over the piles, the ARENA board, and bare bulbs on a wire (the bulbs stay)
    drawArena();

function drawArena()
{
{
        const group                                                    = look({ track: street2, from: 1, to: 3, x: NX, y: CY, z: NZ });
        const patches: [('n' | 'w'), number, number, number, number][] = [
            ['n', -9.9, 1.6, 1.5, 1.9], ['n', -8.0, 2.9, 1.2, 1.5], ['n', -6.6, 1.3, 1.6, 1.4], ['n', -2.8, 1.7, 1.4, 2.0], ['n', -1.0, 3.4, 1.1, 1.3],
            ['n', 0.9, 1.5, 1.5, 1.7], ['n', 2.7, 2.6, 1.2, 1.8], ['n', -13.3, 2.2, 0.8, 1.6], ['n', -4.6, 4.9, 1.3, 1.0],
            ['w', -8.5, 1.8, 1.4, 1.9], ['w', -6.4, 3.2, 1.2, 1.4], ['w', -4.0, 1.5, 1.6, 1.6], ['w', -1.4, 2.6, 1.3, 2.1], ['w', 1.3, 1.6, 1.5, 1.5],
            ['w', 3.6, 2.9, 1.2, 1.6],
        ];
        TIN.forEach((tex, index) =>
        {
            const collectMap = (): [number, number, number, number, number, (number | undefined)?, (number | undefined)?][] =>
            {
                const selected = patches.filter((_, i) => i % 2 === index);

                return selected.map(([side, first2, y, width, height], i) =>
                {
                    const [x, yy, z, ry] = onBack({ side, first2, y, out: 0.01 + (i % 2) * 0.004 });

                    return [x, yy, z, width, height, ry, (hash(i + index * 20) - 0.5) * 0.08];
                });
            };

            return sheets(group, new MeshLambertMaterial({ map: tex(0.7, 0.7) }), collectMap());
        });
        // the board, hand-painted, nailed up over the RING sign, above the lanterns
        const sign = board(256, 80, (context, width, height) =>
        {
            context.fillStyle = '#7A5A3C';
            context.fillRect(0, 0, width, height);

            for (let y = 0; y < height; y += 20)
            {
                context.fillStyle = 'rgba(30,18,10,.35)';
                context.fillRect(0, y, width, 2);
            }

            context.fillStyle = '#F2EBDD';
            context.font = `800 52px ${FONT}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.save();
            context.translate(width / 2, height / 2 + 4);
            context.rotate(-0.03);
            context.fillText('ARENA', 0, 0);
            context.restore();
            context.fillStyle = 'rgba(242,235,221,.5)';
            context.fillRect(width * 0.62, height * 0.72, 3, 12);
        });
        sheet({ object: group, material: sign, x: NX, y: CY + 4.75, z: ARENA.z0 - 0.085, width: 2.0, height: 0.62, ry: 0, rz: 0.03 });
        const nails = new Build();

        for (const scale2 of [-1, 1])
        {
            nails.add({ geo: K.dot, color: 0x2E2E33, x: NX + scale2 * 0.9, y: CY + 4.75 + scale2 * 0.03, z: ARENA.z0 - 0.07, rot: null, scale: 0.03 });
        }

        add(group, nails.mesh({ cast: false }));
    }

    {
        const group2            = look({ track: street2, from: 1, to: 99, x: NX, y: CY + 4.4, z: NZ });
        const  offsetY          = CY + 4.45;
        const  bulbs: Vector3[] = [];

        const run = (side: 'n' | 'w', hooks: number[]) =>
        {
            const pt             = (first2: number, y: number) => side === 'n' ? compute(first2, y, ARENA.z0 + 0.06) : compute(ARENA.x0 + 0.06, y, first2);
            const pts: Vector3[] = [];

            for (let i = 0; i + 1 < hooks.length; i++)
            {
                const span = sag({ vector: pt(hooks[i], offsetY), second: pt(hooks[i + 1], offsetY), drop: 0.28, count: 8 });
                pts.push(...(i ? span.slice(1) : span));

                for (const factor of [2, 4, 6])
                {
                    bulbs.push(span[factor].clone().setY(span[factor].y - 0.1));
                }
            }

            wire({ object: group2, pts, radius: 0.01, color: 0x1A1614 });
        };

        run('n', [ARENA.x0 + 0.2, ...LANTERNS.n, ARENA.x1 - 0.2]);
        run('w', [ARENA.z0 + 0.2, ...LANTERNS.w, ARENA.z1 - 0.2]);
        balls({ object: group2, material: glow(0xFFF1C8, 0xFFC872), at: bulbs, radius: 0.055, ry: 0.07 });
        const caps = new Build();

        for (const bulb of bulbs)
        {
            caps.add({ geo: tube({ top: 0.025, bottom: 0.025, height: 0.06, sides: 6 }), color: 0x2A2420, x: bulb.x, y: bulb.y + 0.08, z: bulb.z });
        }

        add(group2, caps.mesh({ cast: false }));
    }
}

    addRing();

function addRing()
{
{
        const group3 = look({ track: street2, from: 2, to: 3, x: RING.x - 4.5, y: CY, z: RING.z + 3.5 });
        const dust   = new MeshLambertMaterial({ map: sawdust().tex, transparent: true, depthWrite: false });
        flat({ object: group3, material: dust, list: [[-9.6, -3.2, 2.0, 1.6], [-9.2, 2.6, 2.4, 1.8], [-6.2, 3.6, 2.2, 1.4], [-2.6, 3.4, 1.8, 1.4], [-0.2, -2.0, 1.8, 1.6], [-6.6, -6.2, 2.0, 1.4]], y: CY + 0.006 });
        const build = new Build();
        const  PAL  = [0xA88760, 0x9A7A52, 0xB0906A];

        const pallet = (x: number, z: number, factor: number) =>
        {
            for (const dx of [-0.5, 0, 0.5])
            {
                build.add({ geo: G.box, color: 0x6A4E32, x: x + dx, y: CY + 0.04, z, rot: null, scale: [0.1, 0.08, 1.1] });
            }

            for (let j = 0; j < PALLET_BUILD_COUNT; j++)
            {
                build.add({ geo: G.box, color: PAL[(j + factor) % 3], x, y: CY + 0.09, z: z - 0.48 + j * 0.24, rot: null, scale: [1.2, 0.025, 0.16] });
            }
        };

        pallet(-9.6, 4.6, 0);
        pallet(-9.6, 3.2, 1);
        pallet(-9.4, 1.9, 2);

        for (const [x, z, radius] of [[-8.0, 4.2, 0.3], [-7.0, 5.0, -0.2], [-8.6, 5.6, 0.5]])
        {
            build.add({ geo: G.box, color: 0xB8936A, x, y: CY + 0.01, z, rot: [0, radius, 0], scale: [1.0, 0.012, 0.8] });
        }

        // plank scraps leaning on the ring's south and west sides
        for (const [x, rz] of [[-6.6, 0.12], [-5.4, -0.08], [-1.8, 0.15]])
        {
            build.add({ geo: G.box, color: x < -6 ? 0x7A6248 : 0x8E7050, x: RING.x + x + 4.4, y: CY + 0.36, z: RING.z + RING_HALF + 0.14, rot: [-0.28, 0, rz], scale: [0.24, 0.8, 0.035] });
        }

        for (const [z, rx] of [[-3.7, 0.1], [0.7, -0.12]])
        {
            build.add({ geo: G.box, color: 0x84684C, x: RING.x - RING_HALF - 0.14, y: CY + 0.36, z: RING.z + z + 1.4, rot: [rx, 0, 0.28], scale: [0.035, 0.8, 0.24] });
        }

        // the sack
        build.add({ geo: K.ball, color: 0xC9B98E, x: -8.1, y: CY + 0.24, z: -3.5, rot: null, scale: [0.24, 0.26, 0.2] });
        build.add({ geo: K.ball, color: 0xF4F1EA, x: -8.1, y: CY + 0.47, z: -3.5, rot: null, scale: [0.13, 0.05, 0.11] });
        build.add({ geo: tube({ top: 0.05, bottom: 0.07, height: 0.1, sides: 6 }), color: 0x8A7A52, x: -8.1, y: CY + 0.5, z: -3.5 });
        add(group3, build.mesh({ cast: true }));
    }
}

    // 2–7: the ring's bales mended, a rope tied round them here and there (High: its loose ends)
    addAddRing2();

function addAddRing2()
{
addRing2();

function addRing2()
{
{
        const group4  = look({ track: street2, from: 2, to: 8, x: RING.x, y: CY, z: RING.z });
        const  second = new Build();
        const  ends   = new Build();
        const  out    = RING_HALF - 0.08;

        for (let side = 0; side < BUILD_STREET_SIDE_LIMIT; side++)
        {
            const angle   = (side * Math.PI) / 2;
            const  nx     = Math.cos(angle);
            const  nz     = Math.sin(angle);
            const  alongZ = side % 2 === 0;

            for (const scale3 of [-1.6, 0.5, 2.3])
            {
                const x  = RING.x + nx * out - nz * scale3;
                const  z = RING.z + nz * out + nx * scale3;

                for (const y of [0.15, 0.44])
                {
                    second.add({ geo: new TorusGeometry(0.17, 0.028, 4, 12), color: 0x5A4428, x, y: CY + y, z, rot: alongZ ? [0, 0, 0] : [0, Math.PI / 2, 0] });
                }

                for (const factor of [-1, 1])
                {
                    ends.add({ geo: G.cone, color: 0x6E5530, x: x + nx * 0.2, y: CY + 0.5, z: z + nz * 0.2 + factor * 0.04 * (alongZ ? 1 : 0), rot: [nz * 0.6, 0, -nx * 0.6], scale: [0.025, 0.14, 0.025] });
                }
            }
        }

        add(group4, second.mesh({ cast: false }));
        const hi = add(group4, ends.mesh({ cast: false }));
        detail(null, hi);
    }
}

    // 3–7: a wooden salt box over the tin bucket on the ring's north-east corner
    {
        const color2  = RING_HALF - 0.55;
        const  x      = RING.x + color2;
        const  z      = RING.z - color2;
        const  group5 = look({ track: street2, from: 3, to: 8, x, y: CY + right, z });
        const  build2 = new Build();
        build2.add({ geo: rbox({ width: 0.52, height: 0.42, depth: 0.52, radius: 0.02 }), color: 0xB8925E, x, y: CY + right + 0.21, z });
        build2.add({ geo: rbox({ width: 0.56, height: 0.05, depth: 0.56, radius: 0.01 }), color: 0x6E4C30, x, y: CY + right + 0.41, z });
        build2.add({ geo: G.box, color: 0xF4F1EA, x, y: CY + right + 0.425, z, rot: null, scale: [0.44, 0.01, 0.44] });
        add(group5, build2.mesh({ cast: true }));
    }

    // 3: the tin's down for fresh plank walls, and a walkway of planks to the ring's west steps (3–4: then polished, 5–)
    clad(look({ track: street2, from: 3, to: 6, x: NX, y: CY, z: NZ }), planks);
}

    const walkway = (from: number, to: number, color3: number[]) =>
    {
        const group6  = look({ track: street2, from, to, x: -9.6, y: CY, z: 2.4 });
        const  build3 = new Build();
        const  steps  = RING.x - RING_HALF - PIT_STEPS[1].out - 0.2;

        { let i = 0;

            for (let  z = 6.3; z > RING.z + 0.45; z -= 0.22, i++)
            {
                build3.add({ geo: G.box, color: color3[i % color3.length], x: -9.6, y: CY + 0.012, z, rot: null, scale: [0.95, 0.024, 0.2] });
            }
        }

        { let i = 0;

            for (let  x = -9.1; x < steps; x += 0.22, i++)
            {
                build3.add({ geo: G.box, color: color3[(i + 1) % color3.length], x: x + 0.11, y: CY + 0.012, z: RING.z, rot: null, scale: [0.2, 0.024, 0.95] });
            }
        }

        for (const scale4 of [-1, 1])
        {
            build3.add({ geo: G.box, color: color3[2], x: -9.6 + scale4 * 0.5, y: CY + 0.014, z: (6.4 + RING.z + 0.45) / 2, rot: null, scale: [0.06, 0.028, 6.4 - RING.z - 0.45] });
        }

        add(group6, build3.mesh({ cast: false }));
    };

    walkway(3, 5, [0xD1A872, 0xC49A64, 0xA57A48]);

    // the cushions: navy (3–6), then purple (7–)
    const cushions = ({ from, to, color: color3, piping }: { from: number; to: number; color: number; piping: number }) =>
    {
        const group6 = look({ track: street2, from, to, x: ARENA.x0 + 2, y: CY + 1, z: ARENA.z0 + 2 });
        const  geo   = rbox({ width: 0.42, height: 0.07, depth: 0.38, radius: 0.025 });
        const byPart = new Map<Place['part'], Build>();

        for (const place of places)
        {
            const build3 = byPart.get(place.part) ?? byPart.set(place.part, new Build()).get(place.part)!;
            // (the VIP boxes' seats are a cushion on each box's mat, under where the fan kneels)
            const y  = place.part === 'vip' ? CY + 0.455 : place.pos.y + 0.06;
            const  z = place.part === 'vip' ? place.pos.z + 0.1 : place.pos.z;
            build3.add({ geo, color: color3, x: place.pos.x, y, z });
            build3.add({ geo: G.box, color: piping, x: place.pos.x, y: y + 0.036, z, rot: null, scale: [0.3, 0.004, 0.02] });
        }

        for (const [part, build4] of byPart)
        {
            const mesh2 = add(group6, build4.mesh({ cast: false }));
            seatGroups.push({ g: mesh2, part });
        }
    };

    cushions({ from: 3, to: 7, color: 0x2B3A67, piping: 0x3E5088 });

    const banners = (from: number, to: number, mats: MeshLambertMaterial[]) =>
    {
        const group6  = look({ track: street2, from, to, x: NX, y: CY + 3, z: NZ });
        const  build3 = new Build();
        mats.forEach((material, index) =>
        {
            const collectMap2 = (): [number, number, number, number, number, (number | undefined)?, (number | undefined)?][] =>
            {
                const selected = BANNERS.filter((_, i) => i % 2 === index);

                return selected.map(({ side, a }) =>
                {
                    const [x, y, z, ry] = onBack({ side, first2: a, y: 3.05, out: 0.05 });

                    return [x, y, z, 0.55, 2.3, ry];
                });
            };

            return sheets(group6, material, collectMap2());
        });

        for (const { side, a } of BANNERS)
        {
            for (const y of [4.22, 1.88])
            {
                const [x, yy, z] = onBack({ side, first2: a, y, out: 0.07 });
                build3.add({ geo: G.cyl, color: 0x2A1810, x, y: yy, z, rot: side === 'n' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], scale: [0.025, 0.66, 0.025] });
            }
        }

        add(group6, build3.mesh({ cast: false }));
    };

    const tex = (field: string, band: string, ink: string) => new MeshLambertMaterial({ map: banner(field, band, ink).tex, side: DoubleSide });
    drawAddArena();

function drawAddArena()
{
banners(4, 6, [tex('#F2EEE4', '#26345E', '#1E1A18'), tex('#26345E', '#F2EEE4', '#F4F1EA')]);
    banners(6, 99, [tex('#4A2266', '#C9A23A', '#F2D06B'), tex('#5B2A86', '#C9A23A', '#F4F1EA')]);

    {
        const tx      = TUNNELS.find(progress => progress.side === 'n')!.at;
        const  group6 = look({ track: street2, from: 4, to: 99, x: tx, y: CY + 5.2, z: NZ });
        const scroll  = board(128, 192, (context, width, height) =>
        {
            context.fillStyle = '#EFE6CF';
            context.fillRect(0, 0, width, height);
            context.strokeStyle = '#8A6A3A';
            context.lineWidth = 4;
            context.strokeRect(8, 8, width - 16, height - 16);
            context.fillStyle = '#1E1A18';
            context.font = `800 62px ${MINCHO}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.fillText('相', width / 2, height * 0.32);
            context.fillText('撲', width / 2, height * 0.68);
        });
        sheet({ object: group6, material: scroll, x: tx, y: CY + 5.2, z: ARENA.z0 - 0.06, width: 0.8, height: 1.2 });
        const rods = new Build();

        for (const y of [5.82, 4.58])
        {
            rods.add({ geo: G.cyl, color: 0x2A1810, x: tx, y: CY + y, z: ARENA.z0 - 0.05, rot: [0, 0, Math.PI / 2], scale: [0.03, 0.92, 0.03] });
        }

        add(group6, rods.mesh({ cast: false }));
    }

    // 5: a stone floor, the walkway polished dark, and a deck of it round the ring's foot
    addArena();

function addArena()
{
{
        const group7    = look({ track: street2, from: 5, to: 99, x: RING.x, y: CY, z: RING.z });
        const  width    = ARENA.x1 - ARENA.x0 + 0.2;
        const  distance = ARENA.z1 - ARENA.z0 + 0.2;
        const mesh2     = add(group7, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
        mesh2.rotation.x = -Math.PI / 2;
        mesh2.position.set((ARENA.x0 + ARENA.x1) / 2, CY + 0.003, (ARENA.z0 + ARENA.z1) / 2);
        mesh2.receiveShadow = true;
        const build3 = new Build();
        const  seams = new Build();
        const  IN    = RING_HALF - 0.05;
        const  OUT   = RING_HALF + 1.0;
        const  mid   = (IN + OUT) / 2;

        for (const [sx, sz, len, alongX] of [[0, -1, OUT * 2, true], [0, 1, OUT * 2, true], [-1, 0, IN * 2, false], [1, 0, IN * 2, false]] as const)
        {
            const x  = RING.x + sx * mid;
            const  z = RING.z + sz * mid;
            build3.add({ geo: G.box, color: 0x4A2A1C, x, y: CY + 0.016, z, rot: null, scale: alongX ? [len, 0.026, OUT - IN] : [OUT - IN, 0.026, len] });

            for (let angle2 = -len / 2 + 0.3; angle2 < len / 2; angle2 += 0.3)
            {
                seams.add({ geo: G.box, color: 0x2E1810, x: alongX ? x + angle2 : x, y: CY + 0.03, z: alongX ? z : z + angle2, rot: null, scale: alongX ? [0.012, 0.002, OUT - IN] : [OUT - IN, 0.002, 0.012] });
            }
        }

        add(group7, build3.mesh({ cast: false }));
        detail(null, add(group7, seams.mesh({ cast: false })));
    }
}

    walkway(5, 99, [0x4A2A1C, 0x52301F, 0x2E1810]);
    // 6: dark panelling with thin gold trim
    clad(look({ track: street2, from: 6, to: 99, x: NX, y: CY, z: NZ }), panels);
    // 7: purple cushions
    cushions({ from: 7, to: 99, color: 0x5B2A86, piping: 0xC9A23A });

    {
        const group8  = look({ track: street2, from: 8, to: 99, x: RING.x, y: CY, z: RING.z });
        const drawBuild4 = () =>
{
const  build4 = new Build();
        const  TOP    = RING_HALF + 0.12;
        const  FOOT   = RING_HALF + 0.32;
        const CLAY    = 0xC98A4E;
        const  STRAW  = 0xE2C064;
        // (the mound's a square frustum: a cylinder of four sides, turned to square up)
        build4.add({ geo: new CylinderGeometry(TOP * Math.SQRT2, FOOT * Math.SQRT2, right + 0.004, 4, 1), color: CLAY, x: RING.x, y: CY + (right + 0.004) / 2, z: RING.z, rot: [0, Math.PI / 4, 0] });
        const drawRing = () =>
{
const top = canvasTex(512, 512, (context, width2, height) =>
        {
            const px       = width2 / (TOP * 2);
            const  cx      = width2 / 2;
            const  radius2 = RING_R * px;
            context.fillStyle = '#D29A5C';
            context.fillRect(0, 0, width2, height);
            const shine = context.createRadialGradient(cx, cx, radius2 * 0.2, cx, cx, radius2);
            shine.addColorStop(0, 'rgba(240,190,120,.35)');
            shine.addColorStop(1, 'rgba(240,190,120,0)');
            context.fillStyle = shine;
            context.fillRect(0, 0, width2, height);
            // the band of raked sand round the ring, combed in rings
            context.fillStyle = '#E6CFA2';
            context.beginPath();
            context.arc(cx, cx, radius2 + 0.6 * px, 0, Math.PI * 2);
            context.arc(cx, cx, radius2 + 0.12 * px, 0, Math.PI * 2, COUNTERCLOCKWISE);
            context.fill();
            context.strokeStyle = 'rgba(150,110,60,.35)';
            context.lineWidth = 1.5;

            drawBeginPath();

function drawBeginPath()
{
for (let index = 0.18; index < TOP_STEP_COUNT; index += 0.07)
            {
                context.beginPath();
                context.arc(cx, cx, radius2 + index * px, 0, Math.PI * 2);
                context.stroke();
            }
}
        });
        const face = add(group8, new Mesh(new PlaneGeometry(TOP * 2, TOP * 2), new MeshLambertMaterial({ map: top.tex })));
        face.rotation.x = -Math.PI / 2;
        face.position.set(RING.x, CY + right + 0.006, RING.z);
        face.receiveShadow = true;
        // the ring of bales over the hawser, and the four bulges just out from it
        build4.add({ geo: new TorusGeometry(RING_R, 0.15, 6, 64), color: STRAW, x: RING.x, y: CY + right + 0.07, z: RING.z, rot: [Math.PI / 2, 0, 0] });

        for (let index = 0; index < BUILD_STREET_BUILD4_COUNT; index++)
        {
            const angle3 = (index * Math.PI) / 2;
            build4.add({ geo: new TorusGeometry(RING_R + 0.3, 0.12, 6, 10, 0.24), color: STRAW, x: RING.x, y: CY + right + 0.07, z: RING.z, rot: [Math.PI / 2, 0, angle3 - 0.12] });
        }

        // bales along the top's four edges, and a band of rope on each
        for (let index2 = 0; index2 < BUILD_STREET_BUILD4_COUNT; index2++)
        {
            const alongX  = index2 % 2 === 0;
            const  scale4 = index2 < 2 ? -1 : 1;
            const  x      = RING.x + (alongX ? 0 : scale4 * (TOP - 0.16));
            const  z      = RING.z + (alongX ? scale4 * (TOP - 0.16) : 0);
            build4.add({ geo: G.cyl, color: STRAW, x, y: CY + right + 0.09, z, rot: alongX ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], scale: [0.1, TOP * 2 - 0.4, 0.1] });
        }

        // the steps, cut into the clay over the pallets, east and west, edged in straw
        for (const sx of [-1, 1])
        {
            for (const { out, top: top2 } of PIT_STEPS)
            {
                const x = RING.x + sx * (RING_HALF + out);
                build4.add({ geo: G.box, color: CLAY, x, y: CY + top2 / 2, z: RING.z, rot: null, scale: [0.5, top2 + 0.01, 1.32] });
                build4.add({ geo: G.cyl, color: STRAW, x: x + sx * 0.23, y: CY + top2 - 0.02, z: RING.z, rot: [Math.PI / 2, 0, 0], scale: [0.045, 1.3, 0.045] });
            }
        }
};
drawRing();

        // the salt boxes, red lacquer on black stands, over the tin buckets' corners, and the water bucket
        const color3 = RING_HALF - 0.55;

        for (const [dx, dz] of [[color3, -color3], [-color3, -color3]])
        {
            const x  = RING.x + dx;
            const  z = RING.z + dz;
            build4.add({ geo: rbox({ width: 0.5, height: 0.12, depth: 0.5, radius: 0.015 }), color: 0x1E1612, x, y: CY + right + 0.06, z });
            build4.add({ geo: rbox({ width: 0.46, height: 0.3, depth: 0.46, radius: 0.02 }), color: 0xB0302A, x, y: CY + right + 0.27, z });
            build4.add({ geo: G.box, color: 0xF4F1EA, x, y: CY + right + 0.425, z, rot: null, scale: [0.38, 0.01, 0.38] });
        }

        build4.add({ geo: tube({ top: 0.26, bottom: 0.23, height: 0.36, sides: 14 }), color: 0x9A6A3E, x: RING.x - color3, y: CY + right + 0.18, z: RING.z + color3 });

        for (const y of [0.08, 0.28])
        {
            build4.add({ geo: new TorusGeometry(0.25, 0.015, 4, 16), color: 0x2E2E33, x: RING.x - color3, y: CY + right + y, z: RING.z + color3, rot: [Math.PI / 2, 0, 0] });
        }

        build4.add({ geo: tube({ top: 0.235, bottom: 0.235, height: 0.01, sides: 14 }), color: 0x3C6E8F, x: RING.x - color3, y: CY + right + 0.34, z: RING.z + color3 });
        add(group8, build4.mesh({ cast: true }));
};
drawBuild4();
    }
}
}

const POST = (() =>
{
    const { x0, x1, z0, z1 } = BAR;

    return [compute(x0 + 0.08, 0, z0 + 0.08), compute(x1 - 0.14, 0, z0 + 0.08), compute(x1 - 0.14, 0, z1 - 0.12), compute(x0 + 0.08, 0, z1 - 0.12)];
})();
const POLE = 2.7;

const SIDES: [number, number][] = [[3, 0], [0, 1], [1, 2]];

function buildBowls()
{
    const bowls2                       = tracks.bowls;
    const  { x0, x1, z0, d, top: TOP } = BAR;
    const  MX                          = (x0 + x1) / 2;
    const tops                         = POST.map(vector => compute(vector.x, CY + POLE - 0.1, vector.z));

    // 1–2: its bamboo poles and the crossbar along its back, as they were
    {
        const group  = look({ track: bowls2, from: 1, to: 3, x: MX, y: CY, z: BAR.z });
        const  build = new Build();
        const  SEG   = POLE / 3;

        for (const vector of POST)
        {
            for (let index = 0; index < BUILD_BOWLS_BUILD_COUNT; index++)
            {
                build.add({ geo: G.cyl, color: index % 2 ? 0x8FA552 : 0x7E9446, x: vector.x, y: CY + (index + 0.5) * SEG, z: vector.z, rot: null, scale: [0.06, SEG, 0.06] });
                build.add({ geo: G.cyl, color: 0x5E6E30, x: vector.x, y: CY + (index + 1) * SEG, z: vector.z, rot: null, scale: [0.072, 0.04, 0.072] });
            }
        }

        build.add({ geo: G.cyl, color: 0x7E9446, x: MX, y: CY + POLE - 0.04, z: z0 + 0.08, rot: [0, 0, Math.PI / 2], scale: [0.05, x1 - x0 - 0.1, 0.05] });
        add(group, build.mesh({ cast: true }));
    }

    const strings = (object: Object3D, hang: (at: Vector3, side: number, factor: number) => void) =>
    {
        SIDES.forEach(([i, j], side) =>
        {
            const along = sag({ vector: tops[i], second: tops[j], drop: 0.3, count: 10 });
            wire({ object, pts: along, radius: 0.012, color: 0x1A1614 });

            for (let index2 = 2; index2 < STRINGS_STEP_COUNT; index2 += 2)
            {
                hang(along[index2], side, index2 / 2);
            }
        });
    };

    // 1: rags on the frame, bare bulbs in tin-can shades on the strings, and a scrap of cardboard for a sign
    drawLook2();

function drawLook2()
{
{
        const group2            = look({ track: bowls2, from: 1, to: 2, x: MX, y: CY + POLE, z: z0 });
        const  second           = new Build();
        const  bulbs: Vector3[] = [];
        const  RAG              = [0x9A5A48, 0x5E6E7A, 0xA8946A, 0x7A6E5E];
        strings(group2, (point, side, factor) =>
        {
            if ((factor + side) % 2)
            {
                bulbs.push(compute(point.x, point.y - 0.32, point.z));
                second.add({ geo: tube({ top: 0.05, bottom: 0.09, height: 0.1, sides: 8, open: true }), color: 0x8A9096, x: point.x, y: point.y - 0.18, z: point.z });
                second.add({ geo: G.cyl, color: 0x2A2420, x: point.x, y: point.y - 0.06, z: point.z, rot: null, scale: [0.008, 0.14, 0.008] });
            }
            else
            {
                second.add({ geo: G.box, color: RAG[(factor + side) % 4], x: point.x, y: point.y - 0.26, z: point.z, rot: [0, side === 1 ? 0 : Math.PI / 2, (factor % 2 ? 1 : -1) * 0.12], scale: [0.26, 0.52, 0.015] });
            }
        });

        // (rags over the crossbar too, between where the strings hang)
        for (let i = 0; i < BUILD_BOWLS_SECOND_COUNT; i++)
        {
            second.add({ geo: G.box, color: RAG[(i + 1) % 4], x: x0 + 0.55 + i * 0.85, y: CY + POLE - 0.36, z: z0 + 0.11, rot: [0, 0, (i % 2 ? 1 : -1) * 0.07], scale: [0.46, 0.62, 0.015] });
        }

        balls({ object: group2, material: glow(0xFFF6D8, 0xFFD27A), at: bulbs, radius: 0.085, ry: 0.11 });
        add(group2, second.mesh({ cast: true }));
        const card = board(128, 64, (context, width, height) =>
        {
            context.fillStyle = '#B08A5C';
            context.fillRect(0, 0, width, height);
            context.fillStyle = 'rgba(90,60,30,.25)';

            for (let x = 0; x < width; x += 6)
            {
                context.fillRect(x, 0, 2, height);
            }

            context.fillStyle = '#1E1612';
            context.font = `800 30px ${MINCHO}`;
            context.textAlign = 'center';
            context.textBaseline = 'middle';
            context.save();
            context.translate(width / 2, height / 2 + 2);
            context.rotate(-0.06);
            context.fillText('ちゃんこ', 0, 0);
            context.restore();
        });
        sheet({ object: group2, material: card, x: MX, y: CY + POLE + 0.2, z: z0 + 0.13, width: 1.05, height: 0.52, ry: 0, rz: 0.07 });
    }

    drawDrawWoodSign();
}

function drawDrawWoodSign()
{
drawWoodSign();

function drawWoodSign()
{
const woodSign = () => board(128, 48, (context, width, height) =>
    {
        context.fillStyle = '#C9A877';
        context.fillRect(0, 0, width, height);
        context.fillStyle = 'rgba(120,80,40,.18)';

        for (let y = 4; y < height; y += 7)
        {
            context.fillRect(0, y, width, 1.5);
        }

        context.strokeStyle = '#5B3424';
        context.lineWidth = 4;
        context.strokeRect(2, 2, width - 4, height - 4);
        context.fillStyle = '#2A1810';
        context.font = `800 28px ${MINCHO}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('ちゃんこ', width / 2, height / 2 + 2);
    });
    const PAPER = glow(0xFFF6E6, 0xFFD48A);

    // 2: white paper lanterns on the strings, and a small wooden sign
    {
        const group3          = look({ track: bowls2, from: 2, to: 3, x: MX, y: CY + POLE, z: z0 });
        const  build2         = new Build();
        const  lit: Vector3[] = [];
        strings(group3, point =>
        {
            lit.push(compute(point.x, point.y - 0.22, point.z));

            for (const scale2 of [-1, 1])
            {
                build2.add({ geo: G.cyl, color: 0x1B2430, x: point.x, y: point.y - 0.22 + scale2 * 0.175, z: point.z, rot: null, scale: [0.07, 0.03, 0.07] });
            }
        });
        balls({ object: group3, material: PAPER, at: lit, radius: 0.14, ry: 0.18 });
        add(group3, build2.mesh({ cast: false }));
        sheet({ object: group3, material: woodSign(), x: MX, y: CY + POLE + 0.12, z: z0 + 0.1, width: 0.8, height: 0.3 });
    }

    {
        const group4          = look({ track: bowls2, from: 3, to: 99, x: MX, y: CY, z: BAR.z });
        const  build3         = new Build();
        const  lit: Vector3[] = [];
        const  RAIL           = CY + POLE - 0.06;

        for (const point of POST)
        {
            build3.add({ geo: rbox({ width: 0.1, height: POLE, depth: 0.1, radius: 0.015 }), color: 0x3A2116, x: point.x, y: CY + POLE / 2, z: point.z });
        }

        const addVector2 = () =>
{
for (const [i, j] of SIDES)
        {
            const vector2  = POST[i];
            const  vector3 = POST[j];
            const  alongX  = Math.abs(vector2.x - vector3.x) > ALONG_X_THRESHOLD;
            const  len     = alongX ? Math.abs(vector2.x - vector3.x) : Math.abs(vector2.z - vector3.z);
            build3.add({ geo: rbox({ width: alongX ? len + 0.1 : 0.08, height: 0.08, depth: alongX ? 0.08 : len + 0.1, radius: 0.01 }), color: 0x3A2116, x: (vector2.x + vector3.x) / 2, y: RAIL, z: (vector2.z + vector3.z) / 2 });

            if (alongX)
            {
                continue;
            }

            for (let index2 = 1; index2 <= BUILD_BOWLS_LIT_COUNT; index2++)
            {
                const z = vector2.z + (vector3.z - vector2.z) * (index2 / 4);
                lit.push(compute(vector2.x, RAIL - 0.3, z));
                build3.add({ geo: G.cyl, color: 0x1B2430, x: vector2.x, y: RAIL - 0.1, z, rot: null, scale: [0.006, 0.16, 0.006] });

                for (const scale2 of [-1, 1])
                {
                    build3.add({ geo: G.cyl, color: 0x1B2430, x: vector2.x, y: RAIL - 0.3 + scale2 * 0.175, z, rot: null, scale: [0.07, 0.03, 0.07] });
                }
            }
        }

        balls({ object: group4, material: PAPER, at: lit, radius: 0.14, ry: 0.18 });
        add(group4, build3.mesh({ cast: true }));
        sheet({ object: group4, material: woodSign(), x: MX, y: RAIL + 0.2, z: z0 + 0.08, width: 0.8, height: 0.3 });
        const span   = POST[1].x - POST[0].x - 0.16;
        const  width = span / 3;
        sheets(group4, crestCloth(), [0, 1, 2].map(factor => [POST[0].x + 0.08 + width * (factor + 0.5), RAIL - 0.33, z0 + 0.08, width - 0.04, 0.54] as [number, number, number, number, number]));
};
addVector2();
    }
}

    {
        const group5  = look({ track: bowls2, from: 4, to: 99, x: MX, y: CY + TOP, z: BAR.z });
        const  build4 = new Build();
        const  GOLD   = 0xD2AA4A;
        const  y      = CY + TOP + 0.009;

        for (const vector4 of POST)
        {
            for (const height of [0.12, POLE - 0.2])
            {
                build4.add({ geo: G.box, color: GOLD, x: vector4.x, y: CY + height, z: vector4.z, rot: null, scale: [0.11, 0.05, 0.11] });
            }
        }

        const line = ({ ax, az, bx, bz }: { ax: number; az: number; bx: number; bz: number }) => build4.add({ geo: G.box, color: GOLD, x: (ax + bx) / 2, y, z: (az + bz) / 2, rot: null, scale: [Math.max(0.02, Math.abs(bx - ax)), 0.006, Math.max(0.02, Math.abs(bz - az))] });
        // (the north counter's top, then the west one's, each just in from its edges)
        line({ ax: x0 - 0.01, az: z0 - 0.01, bx: x1, bz: z0 - 0.01 });
        line({ ax: x0 + d + 0.01, az: z0 + d + 0.01, bx: x1, bz: z0 + d + 0.01 });
        line({ ax: x0 - 0.01, az: z0 - 0.01, bx: x0 - 0.01, bz: FLAP.z0 - 0.02 });
        line({ ax: x0 + d + 0.01, az: z0 + d + 0.01, bx: x0 + d + 0.01, bz: FLAP.z0 - 0.02 });
        add(group5, build4.mesh({ cast: false }));
        const vector5 = POST[3];
        const addArm = () =>
{
const  fx     = vector5.x - 0.46;
        const  fy     = CY + 2.25;
        const  fz     = vector5.z - 0.05;
        const  arm    = new Build();
        arm.add({ geo: rbox({ width: 0.5, height: 0.05, depth: 0.05, radius: 0.01 }), color: 0x3A2116, x: vector5.x - 0.22, y: CY + 2.6, z: vector5.z });
        arm.add({ geo: G.cyl, color: 0x1B2430, x: fx, y: CY + 2.47, z: fz, rot: null, scale: [0.008, 0.26, 0.008] });
        arm.add({ geo: K.dot, color: 0x1E1612, x: fx - 0.2, y: fy + 0.04, z: fz + 0.08, rot: null, scale: 0.035 });
        arm.add({ geo: K.dot, color: 0x1E1612, x: fx - 0.2, y: fy + 0.04, z: fz - 0.08, rot: null, scale: 0.035 });
        add(group5, arm.mesh({ cast: false }));
        const body = add(group5, mesh({ geo: K.ball, material: glow(0xF6C552, 0xE89A2A), x: fx, y: fy, z: fz }));
        body.scale.set(0.26, 0.22, 0.22);
        // (High: its spines, its tail and fins)
        const fins = new Build();

        for (let i = 0; i < BUILD_BOWLS_FINS_COUNT; i++)
        {
            const angle  = (i / 14) * Math.PI * 2;
            const  entry = (i % 2 ? 0.5 : -0.3);
            fins.add({ geo: G.cone, color: 0xE8A23A, x: fx + Math.cos(angle) * 0.25, y: fy + Math.sin(entry) * 0.12, z: fz + Math.sin(angle) * 0.21, rot: [Math.sin(angle) * 1.3, 0, -Math.cos(angle) * 1.3], scale: [0.025, 0.07, 0.025] });
        }

        fins.add({ geo: G.cone, color: 0xE8A23A, x: fx + 0.3, y: fy, z: fz, rot: [0, 0, -Math.PI / 2], scale: [0.1, 0.14, 0.03] });

        for (const scale3 of [-1, 1])
        {
            fins.add({ geo: G.cone, color: 0xE8A23A, x: fx - 0.02, y: fy - 0.04, z: fz + scale3 * 0.2, rot: [scale3 * 1.2, 0, 0], scale: [0.05, 0.1, 0.02] });
        }

        detail(null, add(group5, fins.mesh({ cast: false })));
};
addArm();
    }
}
}

const WALLS = (() =>
{
    const door     = (first2: string, second: string) => DOORS.find(object => object.a === first2 && object.b === second)!;
    const gate     = door('prep', 'grow');
    const  prep    = door('kitchen', 'prep');
    const  landing = door('landing', 'kitchen');
    const  arena   = door('kitchen', 'arena');
    const  shop    = door('kitchen', 'craft');

    return [
        { hall: true, side: 'n' as const, a0: PREP.x0 - 0.3, a1: gate.x0 - 0.9, face: PREP.z0 - 0.09 },
        { hall: true, side: 'w' as const, a0: PREP.z0 - 0.3, a1: prep.z0 - 0.3, face: PREP.x0 - 0.2 },
        { hall: true, side: 'w' as const, a0: prep.z1 + 0.3, a1: PREP.z1 + 0.1, face: PREP.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: KITCHEN.x0 - 0.3, a1: landing.x0 - 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: landing.x1 + 0.3, a1: KITCHEN.x1 + 0.3, face: KITCHEN.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: KITCHEN.z0 - 0.3, a1: arena.z0 - 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'w' as const, a0: arena.z1 + 0.3, a1: KITCHEN.z1 + 0.3, face: KITCHEN.x0 - 0.2 },
        { hall: false, side: 'n' as const, a0: CRAFT.x0 - 0.3, a1: shop.x0 - 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'n' as const, a0: shop.x1 + 0.3, a1: CRAFT.x1 + 0.3, face: CRAFT.z0 - 0.2 },
        { hall: false, side: 'w' as const, a0: CRAFT.z0 - 0.3, a1: CRAFT.z1 + 0.1, face: CRAFT.x0 },
    ];
})();

function wainscot({ object, fill, frame, trim, all = false }: { object: Object3D; fill: number; frame: number; trim?: number; all?: boolean })
{
    const build   = new Build();
    const  y0     = 0.2;
    const  y1     = WALL - 0.08;
    const  height = y1 - y0;

    for (const scale2 of WALLS.filter(width => all || width.hall))
    {
        const len    = scale2.a1 - scale2.a0;
        const  count = Math.max(1, Math.round(len / 1.2));
        const  at    = (first2: number, out: number): [number, number] => scale2.side === 'n' ? [first2, scale2.face + out] : [scale2.face + out, first2];

        const piece = ({ first2, y, width, hh, out, depth, color: color2 }: { first2: number; y: number; width: number; hh: number; out: number; depth: number; color: number }) =>
        {
            const [x, z] = at(first2, out);
            build.add({ geo: G.box, color: color2, x, y: CY + y, z, rot: null, scale: scale2.side === 'n' ? [width, hh, depth] : [depth, hh, width] });
        };

        piece({ first2: (scale2.a0 + scale2.a1) / 2, y: (y0 + y1) / 2, width: len, hh: height, out: 0, depth: 0.02, color: fill });

        const applyWainscot = () =>
{
for (const y of [y0, y1])
        {
            piece({ first2: (scale2.a0 + scale2.a1) / 2, y, width: len, hh: 0.06, out: 0.012, depth: 0.03, color: frame });
        }

        for (let index = 0; index <= count; index++)
        {
            piece({ first2: scale2.a0 + (len * index) / count, y: (y0 + y1) / 2, width: 0.07, hh: height, out: 0.012, depth: 0.03, color: frame });
        }

        if (trim !== undefined)
        {
            for (let index2 = 0; index2 < count; index2++)
            {
                const a0  = scale2.a0 + (len * index2) / count + 0.12;
                const  a1 = scale2.a0 + (len * (index2 + 1)) / count - 0.12;

                for (const y of [y0 + 0.1, y1 - 0.1])
                {
                    piece({ first2: (a0 + a1) / 2, y, width: a1 - a0, hh: 0.012, out: 0.016, depth: 0.004, color: trim });
                }

                for (const first2 of [a0, a1])
                {
                    piece({ first2, y: (y0 + y1) / 2, width: 0.012, hh: height - 0.2, out: 0.016, depth: 0.004, color: trim });
                }
            }
        }
};
applyWainscot();
    }

    return add(object, build.mesh({ cast: false }));
}

const LAMPS = [13.8, 16.1, 18.4].map(x => compute(x, CY + 2.7, (PREP.z0 + PREP.z1) / 2 + 0.2));

function buildCrew()
{
    const cellarcrew2 = tracks.cellarcrew;
    const  NX         = (PREP.x0 + PREP.x1) / 2;

    addPrep();

function addPrep()
{
wainscot({ object: look({ track: cellarcrew2, from: 3, to: 8, x: NX, y: CY, z: PREP.z0 }), fill: 0xEFEBE2, frame: 0x3A2116 });
    wainscot({ object: look({ track: cellarcrew2, from: 8, to: 99, x: KITCHEN.x1, y: CY, z: KITCHEN.z1 }), fill: 0x4A2618, frame: 0x2E160E, trim: 0xD2AA4A, all: true });

    {
        const group  = look({ track: cellarcrew2, from: 4, to: 99, x: NX, y: CY + WALL, z: PREP.z0 - 0.3 });
        const  z     = PREP.z0 - 0.3;
        const  build = new Build();
        const at     = [PREP.x0 + 1.5, PREP.x0 + 4.5];
        sheets(group, crestCloth(), at.map(x => [x, CY + 1.6, z, 0.5, 0.7] as [number, number, number, number, number]));

        for (const x of at)
        {
            build.add({ geo: G.cyl, color: 0x2A1810, x, y: CY + 1.97, z, rot: [0, 0, Math.PI / 2], scale: [0.02, 0.62, 0.02] });

            for (const scale2 of [-1, 1])
            {
                build.add({ geo: G.box, color: 0x2A1810, x: x + scale2 * 0.3, y: CY + (WALL + 0.08 + 1.97) / 2, z, rot: null, scale: [0.03, 1.97 - WALL - 0.08, 0.03] });
            }
        }

        add(group, build.mesh({ cast: false }));
    }
}

    // 5–: three warm pendant lamps on long cords (High: the light pooled on the floor under each)
    drawLook();

function drawLook()
{
{
        const group2  = look({ track: cellarcrew2, from: 5, to: 99, x: NX, y: CY + 2.7, z: LAMPS[0].z });
        const  second = new Build();

        for (const vector of LAMPS)
        {
            second.add({ geo: G.cyl, color: 0x1E1612, x: vector.x, y: vector.y + 1.9, z: vector.z, rot: null, scale: [0.008, 3.6, 0.008] });
            second.add({ geo: tube({ top: 0.06, bottom: 0.26, height: 0.2, sides: 14, open: true }), color: 0xB8862E, x: vector.x, y: vector.y + 0.06, z: vector.z });
            second.add({ geo: tube({ top: 0.04, bottom: 0.06, height: 0.05, sides: 8 }), color: 0x2A2420, x: vector.x, y: vector.y + 0.18, z: vector.z });
        }

        add(group2, second.mesh({ cast: false }));
        balls({ object: group2, material: glow(0xFFE6B0, 0xFFB850), at: LAMPS.map(left => compute(left.x, left.y - 0.02, left.z)), radius: 0.09 });
        const pool = canvasTex(64, 64, (context, width, height) =>
        {
            const gr = context.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, width / 2);
            gr.addColorStop(0, 'rgba(255,200,120,.55)');
            gr.addColorStop(1, 'rgba(255,200,120,0)');
            context.fillStyle = gr;
            context.fillRect(0, 0, width, height);
        });
        const material = new MeshBasicMaterial({ map: pool.tex, transparent: true, depthWrite: false, blending: AdditiveBlending });
        const pools    = new Group();

        for (const left of LAMPS)
        {
            const mesh2 = add(pools, new Mesh(new CircleGeometry(1.1, 20), material));
            mesh2.rotation.x = -Math.PI / 2;
            mesh2.position.set(left.x, CY + 0.02, left.z);
            mesh2.renderOrder = 2;
        }

        detail(null, add(group2, pools));
    }
}

    // 7–: the arena's stone floor (as its level 5 lays), a border of dark wood round it
    {
        const group3    = look({ track: cellarcrew2, from: 7, to: 99, x: NX, y: CY, z: (PREP.z0 + PREP.z1) / 2 });
        const  width    = PREP.x1 - PREP.x0;
        const  distance = PREP.z1 - PREP.z0;
        const mesh3     = add(group3, new Mesh(new PlaneGeometry(width, distance), new MeshLambertMaterial({ map: stoneTiles(width / 4, distance / 4) })));
        mesh3.rotation.x = -Math.PI / 2;
        mesh3.position.set(NX, CY + 0.003, (PREP.z0 + PREP.z1) / 2);
        mesh3.receiveShadow = true;
        const build2 = new Build();
        const  end   = 0.14;

        for (const scale3 of [-1, 1])
        {
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX, y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2 + scale3 * (distance / 2 - end / 2), rot: null, scale: [width, 0.006, end] });
            build2.add({ geo: G.box, color: 0x4A2A1C, x: NX + scale3 * (width / 2 - end / 2), y: CY + 0.005, z: (PREP.z0 + PREP.z1) / 2, rot: null, scale: [end, 0.006, distance - end * 2] });
        }

        add(group3, build2.mesh({ cast: false }));
    }
}

const RAGS: Record<Role, [number, number]> = {
    washer:    [0x7A6650, 0x9A8A6A], salter:    [0x6B6F5E, 0xA8977A], picker:    [0x857257, 0x8A7A62],
    cook:      [0x6E5E52, 0x9C8A6A], attendant: [0x7C6A5C, 0xA8977A],
};

const wear = ({ person, geo, color: color2, x, y, z, scale: scale2, rx = 0 }: { person: Person; geo: BufferGeometry; color: number; x: number; y: number; z: number; scale: [number, number, number]; rx?: number }) =>
{
    const mesh2 = mesh({ geo, material: color2, x, y, z });
    mesh2.scale.set(...scale2);
    mesh2.rotation.x = rx;
    person.sew(mesh2);

    return mesh2;
};

let collarGeo: TorusGeometry | null = null;
const COLLAR                        = () => (collarGeo ??= new TorusGeometry(0.19, 0.035, 5, 14));

function uniform(count: number): ((role: Role) => Person) | null
{
    if (count <= 0)
    {
        return null;
    }

    if (count === 1)
    {
        return role =>
        {
            const [shirt, rag] = RAGS[role];
            const  person      = belowGround(new Person(shirt));
            person.headband(rag);
            // patches sewn on, front and back
            wear({ person, geo: G.box, color: 0x5E4E3C, x: 0.09, y: 0.64, z: 0.255, scale: [0.1, 0.09, 0.02] });
            wear({ person, geo: G.box, color: 0x9A8466, x: -0.1, y: 0.5, z: -0.27, scale: [0.11, 0.1, 0.02] });

            return person;
        };
    }

    if (count < UNIFORM_COUNT)
    {
        return () =>
        {
            const person = belowGround(new Person(0x6A7A8C));
            person.headband(0xF4F1EA);

            return person;
        };
    }

    const [band, collar] = count < BANDCOLLAR_COUNT ? [0x2B3A67, 0x2B3A67] : [0x5B2A86, 0x5B2A86];

    return () =>
    {
        const person = belowGround(new Person(0xF4F6F8));
        person.headband(band);
        wear({ person, geo: G.cyl, color: 0xF4F6F8, x: 0, y: 1.21, z: 0.02, scale: [0.18, 0.12, 0.18] });
        wear({ person, geo: COLLAR(), color: collar, x: 0, y: 0.9, z: 0.02, scale: [1, 1, 1], rx: Math.PI / 2 });

        if (count >= UNIFORM_COUNT_2)
        {
            wear({ person, geo: K.dot, color: 0xD2AA4A, x: 0.08, y: 0.72, z: 0.265, scale: [0.035, 0.035, 0.012] });
        }

        return person;
    };
}

const dressedAt = (count: number) =>
{
    const chooseDressedAt = () =>
    {
        if (count <= 0)
        {
            return 0;
        }

        if (count === 1)
        {
            return 1;
        }

        if (count < DRESSED_AT_COUNT)
        {
            return 2;
        }

        if (count < DRESSED_AT_COUNT_2)
        {
            return 6;
        }

        return 8;
    };

    return (chooseDressedAt());
};

let dressed = -1;

// ---------- keeping them in step ----------
let made = false;
// Not with a boss in, nor while a scene has the player: then what's new just pops in (as for the cellar's tiles).
const free = () => !currentFight().rush && !player.held && !staging();

export function updCellarLooks()
{
    if (stage.n !== UPD_CELLAR_LOOKS_STAGE_N_VALUE)
    {
        return;
    }

    if (!made)
    {
        made = true;
        apart(() =>
        {
            buildStreet();
            buildBowls();
            buildCrew();
        }, dice(0x100C5));
    }

    for (const seatGroup of seatGroups)
    {
        seatGroup.g.visible = seatGroup.part === 'base' || parts[seatGroup.part].visible;
    }

    for (const track of Object.values(tracks))
    {
        const count = mods[track.id];

        if (count === track.at)
        {
            continue;
        }

        const up               = track.at >= 0 && count > track.at;
        const  lit: Object3D[] = [];

        const addTrack = () =>
{
for (const left of track.looks)
        {
            const want = left.from <= count && count < left.to;

            if (want && !left.o.visible && up)
            {
                popIn(left.o);
                lit.push(left.o);
            }

            left.o.visible = want;
        }

        if (track.id === 'bowls')
        {
            barFrame.visible = count === 0;
        }

        if (track.id === 'cellarcrew' && dressedAt(count) !== dressed)
        {
            // (in their own clothes to begin with: nothing to change; and clothes made off the game's luck, as scenery is)
            const first = dressed < 0;
            dressed = dressedAt(count);
            const hires = first && !dressed ? [] : quietly(() => dressCrew(uniform(dressed)));

            // (the spotlight's on the prep hall's own, if any are hired)
            if (up)
            {
                const here = hires.filter(object => object.position.x > PREP.x0 && object.position.x < PREP.x1);
                lit.push(...(here.length ? here : hires));
            }
        }
};
addTrack();

        track.at = count;

        if (up && lit.length && free())
        {
            spotlight(lit, { close: track.close(Math.min(count, 8)), when: free });
        }
    }
}
