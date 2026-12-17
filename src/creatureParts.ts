import { BoxGeometry, CircleGeometry, ConeGeometry, Euler, ExtrudeGeometry, type Group, Matrix4, type Object3D, Quaternion, Shape, SphereGeometry, Vector3 } from 'three';
import { Build, K, quietly, shade } from './kit';
import type { Monster } from './ecs/cellarNumbers';
import type { Pose, RikishiModel } from './rikishi';

const SPOTS_VECTOR2_LENGTH_SQ_THRESHOLD           = 0.05;
export const KEEP_VECTOR2_Z_THRESHOLD             = 0.2;
export const CRAB_BUILD_COUNT                     = 3;
export const JAWS_BUILD_COUNT                     = 3;
export const SNAP_THRESHOLD                       = 0.92;
export const KEEP_VECTOR2_Z_THRESHOLD_2           = 0.3;
export const ANIM_THRESHOLD                       = 0.5;
export const SHARK_BUILD_COUNT                    = 9;
export const SHARK_BUILD_COUNT_2                  = 8;
export const SHARK_BUILD_COUNT_3                  = 3;
export const TAN_VECTOR2_Z_THRESHOLD              = 0.25;
export const TAN_VECTOR2_Y_THRESHOLD              = 0.55;
export const PUFFER_VECTOR2_X_THRESHOLD           = 0.75;
export const PUFFER_VECTOR2_Y_THRESHOLD           = 0.5;
export const PUFFER_VECTOR2_Z_THRESHOLD           = 0.5;
export const PUFFER_VECTOR2_X_THRESHOLD_2         = 0.6;
export const PUFFER_VECTOR2_X_THRESHOLD_3         = 0.8;
export const PUFFER_VECTOR2_Y_THRESHOLD_2         = 0.35;
export const KEEP_VECTOR2_Y_THRESHOLD             = 0.25;
export const KEEP_VECTOR2_Z_THRESHOLD_3           = 0.6;
export const PUFFER_VECTOR2_Y_THRESHOLD_3         = 0.2;
export const PUFFER_VECTOR2_Z_THRESHOLD_2         = 0.4;
export const KEEP_VECTOR2_Z_THRESHOLD_4           = 0.5;
export const ANIM_PUFF_THRESHOLD                  = 0.02;
export const ANIM_RIKISHI_MODEL_AGITATE_THRESHOLD = 0.05;
export type Kind = Monster;
export interface Look { skin: number; belt: number; kind?: Kind; under?: number; shell?: number; back?: number }

export const LOOKS: Record<Kind, Look> = {
    octopus: { kind: 'octopus', skin: 0xC9739F, under: 0xE7B7CF, belt: 0x5B2A4A },
    crab:    { kind: 'crab', skin: 0xE58A62, shell: 0xC2452B, under: 0xF2C9A0, belt: 0x5A2416 },
    catfish: { kind: 'catfish', skin: 0x6B6748, under: 0xCFC29C, belt: 0x3B342E },
    shark:   { kind: 'shark', skin: 0x6F88A0, under: 0xEEF0F0, belt: 0x2B3440 },
    puffer:  { kind: 'puffer', skin: 0x8E8358, back: 0x6E6542, under: 0xF2EEE2, belt: 0x2B2238 },
};

// What each one shouts when his slap lands (on High, as the other words).
export const SLAPS: Record<Kind, string[]> = {
    octopus: ['SPLAT!', 'SLAP!', 'THWAP!'], crab:    ['SNIP!', 'CLACK!', 'SNAP!'], catfish: ['SPLOP!', 'SLAP!', 'GLORP!'],
    shark:   ['CHOMP!', 'SLAP!', 'CHOMP!'], puffer:  ['PAF!', 'POMF!', 'WHAP!'],
};
export interface Beast { hands: boolean; anim?: (time: number, dt: number, pose: Pose) => void }

export interface Kit {
    r: RikishiModel;
    bone(options: { object: Object3D; x: number; y: number; z: number; rot?: V3 | null; scale?: number }): Group;
    part(at: Object3D, make: (build: Build) => void): void;
}
type V3 = [number, number, number];
export const SPH  = quietly(() => new SphereGeometry(1, 12, 9));
export const CONE = quietly(() => new ConeGeometry(1, 1, 8));
export const BOX  = quietly(() => new BoxGeometry(1, 1, 1));

export const FIN = quietly(() =>
{
    const shape = new Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(0.3, 0.6, 1.1, 1);
    shape.quadraticCurveTo(0.72, 0.5, 1, 0);
    shape.lineTo(0, 0);

    return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(-0.5, 0, -0.5);
});

export const TAIL = quietly(() =>
{
    const shape = new Shape();
    shape.moveTo(0, 0.1);
    shape.quadraticCurveTo(0.3, 0.42, 0.78, 1);
    shape.quadraticCurveTo(0.42, 0.48, 0.38, 0.04);
    shape.quadraticCurveTo(0.5, -0.2, 0.62, -0.48);
    shape.quadraticCurveTo(0.24, -0.26, 0, -0.1);
    shape.lineTo(0, 0.1);

    return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.5);
});

export function lay(x: Vector3, y: Vector3): V3
{
    ee.setFromRotationMatrix(new Matrix4().makeBasis(x.normalize(), y.normalize(), x.clone().cross(y).normalize()));

    return [ee.x, ee.y, ee.z];
}

export const clamp01 = (factor: number) => Math.min(1, Math.max(0, factor));
const lerp           = (first: number, second: number, factor: number) => first + (second - first) * factor;

export const hash = (i: number) =>
{
    const x = Math.sin(i * 12.9898 + 0.7) * 43758.5453;

    return x - Math.floor(x);
};

export const tint = (color: number, factor: number) => factor < 1 ? shade(color, factor) : mixWhite(color, factor - 1);

function mixWhite(color: number, factor: number)
{
    const ch = (scale2: number) => Math.round(((color >> scale2) & 255) + (255 - ((color >> scale2) & 255)) * factor);

    return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

export function chain({ kit, object, count, len, r0, r1, color, object2 = {} }: { kit: Kit; object: Object3D; count: number; len: number; r0: number; r1: number; color: number; object2?: { flat?: boolean; suck?: number } })
{
    const js: Group[] = [];
    let at            = object;

    for (let i = 0; i < count; i++)
    {
        const j   = kit.bone({ object: at, x: 0, y: i ? -len : 0, z: 0 });
        const rad = lerp(r0, r1, i / Math.max(1, count - 1));
        kit.part(j, build =>
        {
            build.add({ geo: SPH, color, x: 0, y: -len / 2, z: 0, rot: null, scale: [object2.flat ? 0.022 : rad, len * 0.64, rad] });

            if (object2.suck)
            {
                build.add({ geo: SPH, color: object2.suck, x: 0, y: -len / 2, z: rad * 0.82, rot: null, scale: [rad * 0.55, rad * 0.55, 0.015] });
            }
        });
        js.push(j);
        at = j;
    }

    return js;
}

export function broad(kit: Kit, width: number, color: number)
{
    const rikishiModel = kit.r;
    const x            = 0.32 + 0.12 * rikishiModel.item + width;
    rikishiModel.arms.forEach(arm =>
    {
        arm.sh.position.x = arm.s * x;
        kit.part(arm.sh, build => build.add({ geo: SPH, color, x: 0, y: -0.05, z: 0, rot: null, scale: [0.165, 0.17, 0.16] }));
    });
    kit.part(rikishiModel.spine, build => build.add({ geo: SPH, color, x: 0, y: 0.6, z: -0.05, rot: null, scale: [x + 0.05, 0.17, 0.27 * rikishiModel.item] }));
}

export interface Round { at: V3; r: V3; rot?: V3 }
const qq           = new Quaternion();
const ee           = new Euler();
const vector       = new Vector3(0, 0, 1);
const UP           = new Vector3(0, 1, 0);
export const BALL  = quietly(() => new SphereGeometry(1, 16, 12));
export const SMALL = quietly(() => new SphereGeometry(1, 8, 6));
const DISC         = quietly(() => new CircleGeometry(1, 6));
export const SPIKE = quietly(() => new ConeGeometry(1, 1, 6, 1, true).translate(0, 0.5, 0));

export const FAN = quietly(() =>
{
    const shape = new Shape();
    shape.moveTo(-0.07, 0);
    shape.quadraticCurveTo(-0.5, 0.5, -0.46, 0.86);
    const count = 5;

    for (let i = 0; i < count; i++)
    {
        const x0 = -0.46 + (0.92 * i) / count;
        const x1 = -0.46 + (0.92 * (i + 1)) / count;
        const y  = (x: number) => 0.86 + 0.12 * Math.cos(x * 2.2);
        shape.quadraticCurveTo((x0 + x1) / 2, y((x0 + x1) / 2) + 0.07, x1, y(x1) - 0.02);
    }

    shape.quadraticCurveTo(0.5, 0.5, 0.07, 0);
    shape.lineTo(-0.07, 0);

    return new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5);
});

export function orient(y: Vector3, x: Vector3): V3
{
    const yy = y.clone().normalize();
    const zz = x.clone().cross(yy).normalize();
    const xx = yy.clone().cross(zz).normalize();
    ee.setFromRotationMatrix(new Matrix4().makeBasis(xx, yy, zz));

    return [ee.x, ee.y, ee.z];
}

export function point(vector2: Vector3): V3
{
    ee.setFromQuaternion(qq.setFromUnitVectors(UP, vector2.clone().normalize()));

    return [ee.x, ee.y, ee.z];
}

export function spread(count: number)
{
    const out: Vector3[] = [];

    for (let i = 0; i < count; i++)
    {
        const y     = 1 - (2 * (i + 0.5)) / count;
        const root2 = Math.sqrt(1 - y * y);
        const angle = i * 2.39996;
        out.push(new Vector3(Math.cos(angle) * root2, y, Math.sin(angle) * root2));
    }

    return out;
}

export function spots({ build, round2, count, size, color, seed, keep }: { build: Build; round2: Round; count: number; size: number; color: number; seed: number; keep: (vector2: Vector3) => boolean })
{
    const build2 = new Build();
    const mean   = (round2.r[0] + round2.r[1] + round2.r[2]) / 3;

    { let i = 0;

        for (let  made = 0; made < count && i < count * 10; i++)
        {
            const vector2 = new Vector3(hash(seed + i) * 2 - 1, hash(seed + i + 0.31) * 2 - 1, hash(seed + i + 0.63) * 2 - 1);

            if (vector2.lengthSq() > 1 || vector2.lengthSq() < SPOTS_VECTOR2_LENGTH_SQ_THRESHOLD)
            {
                continue;
            }

            vector2.normalize();

            if (!keep(vector2))
            {
                continue;
            }

            made++;
            const sz = (size * (0.7 + hash(seed + i + 0.9) * 0.6)) / mean;
            ee.setFromQuaternion(qq.setFromUnitVectors(vector, vector2));
            build2.add({ geo: DISC, color, x: vector2.x, y: vector2.y, z: vector2.z, rot: [ee.x, ee.y, ee.z], scale: [sz, sz, 1] });
        }
    }

    build.addAll(build2, new Matrix4().compose(new Vector3(...round2.at), qq.identity(), new Vector3(...round2.r)));
}

export function glare({ build, scale: scale2, vector2, vector3, er, skin, brow, iris }: { build: Build; scale: number; vector2: Vector3; vector3: Vector3; er: number; skin: number; brow: number; iris: number })
{
    const vector4 = vector3.clone().normalize();
    const at      = (factor: number) => vector2.clone().addScaledVector(vector4, factor);
    const v3      = point(vector4);
    let vector5   = at(-er * 0.5);
    build.add({ geo: SPH, color: skin, x: vector5.x, y: vector5.y, z: vector5.z, rot: null, scale: [er * 1.12, er * 1.12, er * 1.12] });
    build.add({ geo: SPH, color: 0x1A1612, x: vector2.x, y: vector2.y, z: vector2.z, rot: null, scale: [er, er, er] });
    vector5 = at(er * 0.5);
    build.add({ geo: SPH, color: iris, x: vector5.x, y: vector5.y, z: vector5.z, rot: v3, scale: [er * 0.8, er * 0.56, er * 0.8] });
    vector5 = at(er * 0.72);
    addLid();

    function addLid()
    {
        build.add({ geo: SPH, color: 0x070605, x: vector5.x, y: vector5.y - er * 0.02, z: vector5.z, rot: v3, scale: [er * 0.36, er * 0.38, er * 0.36] });
        vector5 = at(er * 0.9);
        build.add({ geo: K.dot, color: 0xFFFFFF, x: vector5.x - scale2 * er * 0.22, y: vector5.y + er * 0.3, z: vector5.z, rot: v3, scale: [er * 0.14, er * 0.12, er * 0.14] });
        const yaw = Math.atan2(vector4.x, vector4.z);
        const lid = vector2.clone().addScaledVector(vector4, -er * 0.06);
        lid.y += er * 0.42;
        lid.x -= scale2 * er * 0.1;
        build.add({ geo: SPH, color: skin, x: lid.x, y: lid.y, z: lid.z, rot: [0, yaw, scale2 * 0.34], scale: [er * 1.04, er * 0.74, er * 1.04] });
        const bw = vector2.clone().addScaledVector(vector4, er * 0.3);
        bw.y += er * 0.72;
        bw.x -= scale2 * er * 0.3;
        build.add({ geo: SMALL, color: brow, x: bw.x, y: bw.y, z: bw.z, rot: [0.3, yaw, scale2 * 0.5], scale: [er * 0.85, er * 0.22, er * 0.55] });
    }
}

export function dots({ build, round2, count, size, color, seed, keep, out = 1 }: { build: Build; round2: Round; count: number; size: number; color: number; seed: number; keep: (vector2: Vector3) => boolean; out?: number })
{
    const build2 = new Build();
    const mean   = (round2.r[0] + round2.r[1] + round2.r[2]) / 3;

    { let i = 0;

        for (let  made = 0; made < count && i < count * 6; i++)
        {
            const vector2 = new Vector3(hash(seed + i) * 2 - 1, hash(seed + i + 0.31) * 2 - 1, hash(seed + i + 0.63) * 2 - 1).normalize();

            if (!keep(vector2))
            {
                continue;
            }

            made++;
            const sz = (size * (0.6 + hash(seed + i + 0.9) * 0.7)) / mean;
            ee.setFromQuaternion(qq.setFromUnitVectors(vector, vector2));
            build2.add({ geo: K.dot, color, x: vector2.x * out, y: vector2.y * out, z: vector2.z * out, rot: [ee.x, ee.y, ee.z], scale: [sz, sz, sz * 0.3] });
        }
    }

    build.addAll(build2, new Matrix4().compose(new Vector3(...round2.at), qq.setFromEuler(ee.set(...(round2.rot ?? [0, 0, 0]))), new Vector3(...round2.r)));
}

export function eye({ build, x, y, z, rad, skin, bar = false }: { build: Build; x: number; y: number; z: number; rad: number; skin: number; bar?: boolean })
{
    build.add({ geo: SPH, color: 0xF6EEDA, x, y, z, rot: null, scale: [rad, rad, rad] });

    if (bar)
    {
        build.add({ geo: BOX, color: 0x15110F, x: x * 1.04, y, z: z + rad * 0.92, rot: null, scale: [rad * 1.1, rad * 0.32, 0.01] });
    }
    else
    {
        build.add({ geo: SPH, color: 0x15110F, x: x * 1.04, y: y - rad * 0.05, z: z + rad * 0.72, rot: null, scale: [rad * 0.52, rad * 0.52, rad * 0.4] });
    }

    build.add({ geo: SPH, color: skin, x, y: y + rad * 0.42, z: z + rad * 0.05, rot: null, scale: [rad * 1.12, rad * 0.62, rad * 1.08] });
}
