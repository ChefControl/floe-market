import { CatmullRomCurve3, DoubleSide, Group, type Material, Matrix4, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellar, CY, type Place, RING_TOP } from './cellar';
import { TUNNEL_W, TUNNELS } from './cellarPlan';
import { apart, dice, K } from './kit';
import { ARENA } from './layout';
import { canvasTex, type CanvasTex, type Draw, MINCHO, mesh } from './render';

const TIN_STEP_COUNT                        = 26;
const PLANKS_STEP_COUNT                     = 4;
const PANELS_STEP_COUNT                     = 40;
const SAWDUST_STEP_COUNT                    = 700;
const BACK_THRESHOLD                        = 0.4;
export const PALLET_BUILD_COUNT             = 5;
export const BUILD_STREET_SIDE_LIMIT        = 4;
export const TOP_STEP_COUNT                 = 0.6;
export const BUILD_STREET_BUILD4_COUNT      = 4;
export const BUILD_BOWLS_BUILD_COUNT        = 3;
export const STRINGS_STEP_COUNT             = 10;
export const BUILD_BOWLS_SECOND_COUNT       = 4;
export const ALONG_X_THRESHOLD              = 0.1;
export const BUILD_BOWLS_LIT_COUNT          = 3;
export const BUILD_BOWLS_FINS_COUNT         = 14;
export const UNIFORM_COUNT                  = 6;
export const BANDCOLLAR_COUNT               = 8;
export const UNIFORM_COUNT_2                = 8;
export const DRESSED_AT_COUNT               = 6;
export const DRESSED_AT_COUNT_2             = 8;
export const UPD_CELLAR_LOOKS_STAGE_N_VALUE = 3;
export const COUNTERCLOCKWISE               = true;
export const cellarLooks                    = apart(() => new Group(), dice(0x100C4));
cellar.add(cellarLooks);
export const compute = (x: number, y: number, z: number) => new Vector3(x, y, z);
export const glow    = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });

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
export const hash = (i: number) =>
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

export const tracks: Record<Track['id'], Track> = {
    street:     { id: 'street', looks: [], at: -1, close: count => [0.6, 0.8, 0.7, 0.85, 0.8, 0.9, 0.85, 0.75, 0.6][count] ?? 0.8 },
    bowls:      { id: 'bowls', looks: [], at: -1, close: () => 0.45 },
    cellarcrew: { id: 'cellarcrew', looks: [], at: -1, close: count => [0.6, 0.55, 0.55, 0.65, 0.55, 0.65, 0.55, 0.7, 0.65][count] ?? 0.6 },
};
export const looksOf = (id: Track['id']): readonly Readonly<Look>[] => tracks[id].looks;

export function look({ track, from, to, x, y, z }: { track: Track; from: number; to: number; x: number; y: number; z: number })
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

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

export function sheet({ object, material, x, y, z, width, height, ry = 0, rz = 0 }: { object: Object3D; material: Material; x: number; y: number; z: number; width: number; height: number; ry?: number; rz?: number })
{
    const mesh2 = add(object, new Mesh(new PlaneGeometry(width, height), material));
    mesh2.position.set(x, y, z);
    mesh2.rotation.set(0, ry, rz);
    mesh2.receiveShadow = true;

    return mesh2;
}

export function sheets(object: Object3D, material: Material, list: [number, number, number, number, number, number?, number?][])
{
    const m4   = new Matrix4();
    const geos = list.map(([x, y, z, width, height, ry = 0, rz = 0]) =>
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

export function flat({ object, material, list, y }: { object: Object3D; material: Material; list: [number, number, number, number][]; y: number })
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

export function balls({ object, material, at, radius, ry = radius }: { object: Object3D; material: Material; at: Vector3[]; radius: number; ry?: number })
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

export const sag = ({ vector, second, drop, count }: { vector: Vector3; second: Vector3; drop: number; count: number }) => Array.from({ length: count + 1 }, (_, i) =>
{
    const time    = i / count;
    const vector2 = vector.clone().lerp(second, time);
    vector2.y -= drop * 4 * time * (1 - time);

    return vector2;
});
export const wire = ({ object, pts, radius, color: color2 }: { object: Object3D; pts: Vector3[]; radius: number; color: number }) => add(object, mesh({ geo: new TubeGeometry(new CatmullRomCurve3(pts), pts.length * 2, radius, 4), material: color2 }));
const tin         = (base: string, rust: string) => tiles(128, (context, width, height) =>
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
export const TIN = [tin('#8A9096', '#8E4A22'), tin('#9A7A5E', '#6E3416')];

export const planks = tiles(256, (context, width, height) =>
{
    const count = 8;
    const tones = ['#C9A06A', '#BF955F', '#D1A872', '#C49A64'];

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

export const panels = tiles(256, (context, width, height) =>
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

export const stoneTiles = tiles(256, (context, width, height) =>
{
    context.fillStyle = '#3A3836';
    context.fillRect(0, 0, width, height);
    const count  = 4;
    const scale2 = width / count;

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

export const sawdust = () => (sawdustTex ??= canvasTex(128, 128, (context, width, height) =>
{
    for (let i = 0; i < SAWDUST_STEP_COUNT; i++)
    {
        const angle = hash(i) * Math.PI * 2;
        const root  = Math.sqrt(hash(i + 900)) * width * 0.48;
        context.fillStyle = i % 3 ? 'rgba(226,196,140,.85)' : 'rgba(190,150,96,.8)';
        context.fillRect(width / 2 + Math.cos(angle) * root, height / 2 + Math.sin(angle) * root, 2 + hash(i + 3) * 3, 1.5);
    }
}));

export const banner = (field: string, band: string, ink: string) => canvasTex(64, 256, (context, width, height) =>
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
export const board = (width: number, height: number, draw: Draw) => new MeshLambertMaterial({ map: canvasTex(width, height, draw).tex });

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

export const crestCloth = () => (indigoCloth ??= new MeshLambertMaterial({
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
export const right = RING_TOP;
const BACK         = (['n', 'w'] as const).flatMap(side =>
{
    const time     = TUNNELS.find(progress => progress.side === side)!;
    const g0       = time.at - TUNNEL_W / 2 - 0.35;
    const g1       = time.at + TUNNEL_W / 2 + 0.35;
    const [a0, a1] = side === 'n' ? [ARENA.x0 - 0.3, ARENA.x1 + 0.3] : [ARENA.z0 - 0.3, ARENA.z1 + 0.3];
    const face     = side === 'n' ? ARENA.z0 - 0.135 : ARENA.x0 - 0.135;

    return [{ side, a0, a1: g0, y0: 0.5, face }, { side, a0: g0, a1: g1, y0: 2.15, face: face + 0.045 }, { side, a0: g1, a1, y0: 0.5, face }].filter(scale2 => scale2.a1 - scale2.a0 > BACK_THRESHOLD);
});

export const onBack = ({ side, first2, y, out }: { side: 'n' | 'w'; first2: number; y: number; out: number }): [number, number, number, number] =>
    side === 'n' ? [first2, CY + y, ARENA.z0 - 0.135 + out, 0] : [ARENA.x0 - 0.135 + out, CY + y, first2, Math.PI / 2];

export function clad(object: Object3D, tex: (width: number, height: number) => MeshLambertMaterial['map'])
{
    for (const scale2 of BACK)
    {
        const width         = scale2.a1 - scale2.a0;
        const height        = 6.1 - scale2.y0;
        const material      = new MeshLambertMaterial({ map: tex(width / 2, height / 2) });
        const [x, y, z, ry] = scale2.side === 'n' ? [(scale2.a0 + scale2.a1) / 2, CY + (scale2.y0 + 6.1) / 2, scale2.face, 0] : [scale2.face, CY + (scale2.y0 + 6.1) / 2, (scale2.a0 + scale2.a1) / 2, Math.PI / 2];
        sheet({ object, material, x, y, z, width, height, ry });
    }
}

export const LANTERNS = {
    n: Array.from({ length: Math.floor((ARENA.x1 - 1 - ARENA.x0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.x0 + 1.5 + i * 2.4),
    w: Array.from({ length: Math.floor((ARENA.z1 - 1 - ARENA.z0 - 1.5) / 2.4) + 1 }, (_, i) => ARENA.z0 + 1.5 + i * 2.4),
};

export const BANNERS: { side: 'n' | 'w'; a: number }[] = [
    ...[-10.75, -8.4, -3.45, -1.2, 1.2, 3.1].map(first2 => ({ side: 'n' as const, a: first2 })),
    ...[-6.8, -4.4, -2.0, 0.4, 2.8].map(first2 => ({ side: 'w' as const, a: first2 })),
];
export const seatGroups: { g: Object3D; part: Place['part'] }[] = [];
