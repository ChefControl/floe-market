import { Euler, IcosahedronGeometry, LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from 'three';
import { Build, quietly } from './kit';
import type { Part } from './render';

const TURNED_DISTANCE_THRESHOLD = 1e-6;

export function turned({ profile, seg, lumps = 0, out = 0, droop = 0, from = 0.45 }: { profile: [number, number][]; seg: number; lumps?: number; out?: number; droop?: number; from?: number })
{
    const geometry  = new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), seg);
    const position2 = geometry.attributes.position;

    applyPosition2();

    geometry.computeVertexNormals();
    // the lathe's first and last columns are the same points: share their normals so the seam doesn't show
    const normal2 = geometry.attributes.normal;
    const count2  = profile.length;
    const vector  = new Vector3();
    const vector2 = new Vector3();

    for (let j = 0; j < count2; j++)
    {
        const first  = j;
        const second = seg * count2 + j;
        vector.fromBufferAttribute(normal2, first).add(vector2.fromBufferAttribute(normal2, second)).normalize();
        normal2.setXYZ(first, vector.x, vector.y, vector.z);
        normal2.setXYZ(second, vector.x, vector.y, vector.z);
    }

    return geometry;

    function applyPosition2()
    {
        if (lumps)
        {
            for (let i = 0; i < position2.count; i++)
            {
                const x        = position2.getX(i);
                const z        = position2.getZ(i);
                const distance = Math.hypot(x, z);

                if (distance < TURNED_DISTANCE_THRESHOLD)
                {
                    continue;
                }

                const wave   = Math.cos(lumps * Math.atan2(x, z));
                const factor = Math.max(0, Math.min(1, (distance - from) / (1 - from))) ** 1.5;
                const scale2 = 1 + out * wave * factor;
                position2.setXYZ(i, x * scale2, position2.getY(i) - droop * (1 + wave) / 2 * factor, z * scale2);
            }
        }
    }
}

const rotation = new Quaternion();
const angles   = new Euler();
const p3       = new Vector3();
const s3       = new Vector3();

const partMatrix = (part: Part) => new Matrix4().compose(
    p3.set(...part.at), rotation.setFromEuler(angles.set(...(part.rot ?? [0, 0, 0]))), s3.set(...(part.scale ?? [1, 1, 1])));

const LUMP = quietly(() => new IcosahedronGeometry(1, 1));

const BUSH: [x: number, y: number, z: number, radius: number][] = [
    [0, 0.05, 0, 0.85],
    ...[0, 1, 2].map(i => [Math.sin(i * 2.1) * 0.55, 0.02, Math.cos(i * 2.1) * 0.55, 0.55 - (i % 2) * 0.06] as [number, number, number, number]),
];

export function bush(build: Build, part: Part)
{
    const matrix = partMatrix(part);
    const build2 = new Build();
    // turned by where it stands, so they don't all look alike
    const ry = (part.at[0] * 1.7 + part.at[2] * 2.3) % (Math.PI * 2);

    for (const [x, y, z, radius] of BUSH)
    {
        const cosine = Math.cos(ry);
        const sine   = Math.sin(ry);
        build2.add({ geo: LUMP, color: 0xFFFFFF, x: x * cosine + z * sine, y, z: z * cosine - x * sine, rot: null, scale: radius });
    }

    build.addAll(build2, matrix);
}
