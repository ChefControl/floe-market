import { CatmullRomCurve3, Group, type Material, Matrix4, Mesh, MeshLambertMaterial, type Object3D, PlaneGeometry, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { cellar, CY, type Place } from './cellar';
import { hooksAlong } from './cellarWalls/lanterns';
import { apart, dice, K } from './kit';
import { ARENA } from './layout';
import { canvasTex, type CanvasTex, type Draw, MINCHO, mesh } from './render';

const SAWDUST_STEP_COUNT        = 700;
export const UNIFORM_COUNT      = 6;
export const BANDCOLLAR_COUNT   = 8;
export const UNIFORM_COUNT_2    = 8;
export const DRESSED_AT_COUNT   = 6;
export const DRESSED_AT_COUNT_2 = 8;
export const cellarLooks        = apart(() => new Group(), dice(0x100C4));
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

// ---------- Fix up the arena ----------
export const onBack = ({ side, first2, y, out }: { side: 'n' | 'w'; first2: number; y: number; out: number }): [number, number, number, number] =>
    side === 'n' ? [first2, CY + y, ARENA.z0 - 0.135 + out, 0] : [ARENA.x0 - 0.135 + out, CY + y, first2, Math.PI / 2];

export const LANTERNS = { n: hooksAlong(ARENA.x0, ARENA.x1), w: hooksAlong(ARENA.z0, ARENA.z1) };

export const BANNERS: { side: 'n' | 'w'; a: number }[] = [
    ...[-10.75, -8.4, -3.45, -1.2, 1.2, 3.1].map(first2 => ({ side: 'n' as const, a: first2 })),
    ...[-6.8, -4.4, -2.0, 0.4, 2.8].map(first2 => ({ side: 'w' as const, a: first2 })),
];
export const seatGroups: { g: Object3D; part: Place['part'] }[] = [];
