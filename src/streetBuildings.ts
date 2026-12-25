import { LatheGeometry, Vector2, Vector3 } from 'three';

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
