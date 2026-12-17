import { BufferAttribute, type BufferGeometry, CylinderGeometry, Euler, Matrix4, RingGeometry, TorusGeometry, Vector3 } from 'three';
import { Build, K, quietly, rbox, shade, tube } from './kit';
import { FACTOR_DISTANCE_THRESHOLD, IRON, PICKET, SNOW, STREET_LAMP_TRIM_COUNT, lit, turned } from './streetBuildings';

export { partMatrix, pineTier, pineTrunk, bush, road, WALL, TRIM, FASCIA, TILE, DOOR, SHUTTER, type Lit, house } from './streetBuildings';

export function picketFence(runs: { from: [number, number]; to: [number, number]; pickets: [number, number][]; inward: [number, number] }[], posts: [number, number][], y: number)
{
    const build = new Build();
    const snow  = new Build();
    const white = 0xFFFFFF;

    addRun();

    for (const [px, pz] of posts)
    {
        build.add({ geo: rbox({ width: 0.1, height: 0.66, depth: 0.1, radius: 0.03 }), color: white, x: px, y: y + 0.33, z: pz });
        build.add({ geo: rbox({ width: 0.13, height: 0.04, depth: 0.13, radius: 0.015 }), color: shade(white, 0.92), x: px, y: y + 0.67, z: pz });
        build.add({ geo: K.ball, color: white, x: px, y: y + 0.73, z: pz, rot: null, scale: 0.055 });
        snow.add({ geo: K.dome, color: SNOW, x: px, y: y + 0.765, z: pz, rot: null, scale: [0.06, 0.035, 0.06] });
    }

    return { fence: build, snow };

    function addRun()
    {
        for (const run of runs)
        {
            const [x0, z0] = run.from;
            const [x1, z1] = run.to;
            const alongX   = Math.abs(x1 - x0) > Math.abs(z1 - z0);
            const distance = Math.hypot(x1 - x0, z1 - z0);
            const ry       = alongX ? 0 : Math.PI / 2;
            const ix       = run.inward[0] * 0.045;
            const iz       = run.inward[1] * 0.045;

            for (const [px, pz] of run.pickets)
            {
                build.add({ geo: PICKET, color: white, x: px, y, z: pz, rot: [0, ry, 0] });
            }

            for (const ry2 of [0.22, 0.45])
            {
                const geometry = alongX ? rbox({ width: distance, height: 0.06, depth: 0.035, radius: 0.012 }) : rbox({ width: 0.035, height: 0.06, depth: distance, radius: 0.012 });
                build.add({ geo: geometry, color: shade(white, 0.94), x: (x0 + x1) / 2 + ix, y: y + ry2, z: (z0 + z1) / 2 + iz });
            }

            const sg = alongX ? rbox({ width: distance - 0.04, height: 0.035, depth: 0.06, radius: 0.015 }) : rbox({ width: 0.06, height: 0.035, depth: distance - 0.04, radius: 0.015 });
            snow.add({ geo: sg, color: SNOW, x: (x0 + x1) / 2 + ix, y: y + 0.49, z: (z0 + z1) / 2 + iz });
        }
    }
}

const SCROLL = quietly(() => new TorusGeometry(1, 0.11, 4, 8, Math.PI / 2));
const BRACE  = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(
    new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(-1, 0, 0))).toArray().slice(0, 3) as [number, number, number];

export function streetLamp(height: number, reach: number, bulb: number)
{
    const lit2                 = lit();
    const { body, trim, snow } = lit2;
    body.add({ geo: rbox({ width: 0.3, height: 0.1, depth: 0.3, radius: 0.03 }), color: IRON, x: 0, y: 0.05, z: 0 });
    body.add({ geo: tube({ top: 0.08, bottom: 0.13, height: 0.25, sides: 8 }), color: IRON, x: 0, y: 0.22, z: 0 });
    body.add({ geo: tube({ top: 0.05, bottom: 0.065, height: height - 0.3, sides: 8 }), color: IRON, x: 0, y: 0.3 + (height - 0.3) / 2, z: 0 });

    addTrim();

    return lit2;

    function addTrim()
    {
        for (const y of [0.36, height - 0.55])
        {
            trim.add({ geo: K.ring, color: shade(IRON, 1.25), x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.075, 0.075, 0.3] });
        }

        body.add({ geo: K.ball, color: IRON, x: 0, y: height + 0.04, z: 0, rot: null, scale: 0.07 });
        trim.add({ geo: K.dot, color: IRON, x: 0, y: height + 0.13, z: 0, rot: null, scale: 0.03 });
        // the arm, and a scroll under it bracing it to the post
        body.add({ geo: tube({ top: 0.03, bottom: 0.03, height: reach, sides: 6 }), color: IRON, x: 0, y: height, z: reach / 2, rot: [Math.PI / 2, 0, 0] });
        trim.add({ geo: SCROLL, color: IRON, x: 0, y: height, z: 0, rot: BRACE, scale: [0.16, 0.16, 0.18] });
        // the lantern hanging from the arm's end: a hood, its glass, the frame round it and a finial under it
        const ly = bulb - 0.1;
        body.add({ geo: tube({ top: 0.03, bottom: 0.17, height: 0.1, sides: 8 }), color: IRON, x: 0, y: ly + 0.13, z: reach });
        lit2.glow.add({ geo: tube({ top: 0.12, bottom: 0.085, height: 0.17, sides: 8 }), color: 0, x: 0, y: ly - 0.01, z: reach });

        for (let i = 0; i < STREET_LAMP_TRIM_COUNT; i++)
        {
            const angle = i * Math.PI / 2 + Math.PI / 4;
            trim.add({ geo: rbox({ width: 0.014, height: 0.18, depth: 0.014, radius: 0.005 }), color: IRON, x: Math.sin(angle) * 0.105, y: ly - 0.01, z: reach + Math.cos(angle) * 0.105, rot: [Math.cos(angle) * 0.2, 0, -Math.sin(angle) * 0.2] });
        }

        trim.add({ geo: tube({ top: 0.09, bottom: 0.05, height: 0.04, sides: 8 }), color: IRON, x: 0, y: ly - 0.11, z: reach });
        trim.add({ geo: K.dot, color: IRON, x: 0, y: ly - 0.15, z: reach, rot: null, scale: 0.025 });
        snow.add({ geo: K.dome, color: SNOW, x: 0, y: ly + 0.17, z: reach, rot: null, scale: [0.15, 0.06, 0.15] });
        snow.add({ geo: rbox({ width: 0.06, height: 0.03, depth: reach - 0.1, radius: 0.012 }), color: SNOW, x: 0, y: height + 0.035, z: reach / 2 });
    }
}

const ARCH = quietly(() => new CylinderGeometry(1, 1, 1, 10, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2));

export function mailbox(top: number)
{
    const lit2                 = lit();
    const { body, trim, snow } = lit2;
    const red                  = 0xD8394B;
    const wood                 = 0x7A5236;
    const y                    = top - 0.19;
    body.add({ geo: rbox({ width: 0.09, height: y - 0.07, depth: 0.09, radius: 0.025 }), color: wood, x: 0, y: (y - 0.07) / 2, z: 0 });
    body.add({ geo: rbox({ width: 0.2, height: 0.04, depth: 0.34, radius: 0.015 }), color: shade(wood, 0.9), x: 0, y: y - 0.1, z: 0 });

    for (const scale2 of [-1, 1])
    {
        trim.add({ geo: rbox({ width: 0.03, height: 0.12, depth: 0.03, radius: 0.01 }), color: shade(wood, 0.9), x: 0, y: y - 0.15, z: scale2 * 0.07, rot: [scale2 * 0.6, 0, 0] });
    }

    body.add({ geo: rbox({ width: 0.24, height: 0.14, depth: 0.42, radius: 0.02 }), color: red, x: 0, y, z: 0 });
    body.add({ geo: ARCH, color: red, x: 0, y: y + 0.07, z: 0, rot: null, scale: [0.12, 0.12, 0.42] });
    trim.add({ geo: rbox({ width: 0.22, height: 0.12, depth: 0.02, radius: 0.008 }), color: shade(red, 0.85), x: 0, y: y + 0.02, z: -0.215 });
    trim.add({ geo: ARCH, color: shade(red, 0.85), x: 0, y: y + 0.07, z: -0.215, rot: null, scale: [0.11, 0.11, 0.02] });
    trim.add({ geo: K.dot, color: 0xE8EEF2, x: 0, y: y + 0.1, z: -0.23, rot: null, scale: 0.02 });
    trim.add({ geo: rbox({ width: 0.02, height: 0.2, depth: 0.025, radius: 0.008 }), color: 0xF2C14E, x: 0.13, y: y + 0.08, z: 0.08 });
    trim.add({ geo: rbox({ width: 0.02, height: 0.07, depth: 0.11, radius: 0.01 }), color: 0xF2C14E, x: 0.13, y: y + 0.15, z: 0.13 });
    trim.add({ geo: K.dot, color: shade(red, 0.7), x: 0.125, y, z: 0.08, rot: null, scale: 0.02 });
    snow.add({ geo: ARCH, color: SNOW, x: 0, y: y + 0.075, z: 0, rot: null, scale: [0.128, 0.13, 0.4] });

    return lit2;
}

export function pathEdging({ x0, x1, half, y }: { x0: number; x1: number; half: number; y: number })
{
    const build  = new Build();
    const count2 = Math.max(1, Math.round((x1 - x0) / 0.55));
    const left   = (x1 - x0) / count2;

    for (const scale2 of [-1, 1])
    {
        for (let i = 0; i < count2; i++)
        {
            build.add({ geo:   rbox({ width: +(left - 0.04).toFixed(3), height: y + 0.03, depth: 0.1, radius: 0.03 }), color: (i + (scale2 > 0 ? 1 : 0)) % 2 ? 0xB9B2A8 : 0xA9A298,
                x:     x0 + (i + 0.5) * left, y:     (y + 0.03) / 2 - 0.02, z:     scale2 * (half + 0.05) });
        }
    }

    return build;
}

export function present({ build, width, height: height2, depth: distance, wrap, ribbon, matrix }: { build: Build; width: number; height: number; depth: number; wrap: number; ribbon: number; matrix: Matrix4 })
{
    const point = new Build();
    const rib   = 0.045;
    const rd    = shade(ribbon, 0.86);
    point.add({ geo: rbox({ width, height: height2, depth: distance, radius: 0.02 }), color: wrap, x: 0, y: height2 / 2, z: 0 });
    point.add({ geo: rbox({ width: width + 0.012, height: height2 + 0.012, depth: rib, radius: 0.01 }), color: ribbon, x: 0, y: height2 / 2, z: 0 });
    point.add({ geo: rbox({ width: rib, height: height2 + 0.012, depth: distance + 0.012, radius: 0.01 }), color: ribbon, x: 0, y: height2 / 2, z: 0 });

    for (const scale2 of [-1, 1])
    {
        point.add({ geo: K.ring, color: ribbon, x: scale2 * 0.038, y: height2 + 0.03, z: 0, rot: [0, 0, scale2 * 0.55], scale: [0.036, 0.03, 0.17] });
        point.add({ geo: rbox({ width: 0.02, height: 0.005, depth: 0.07, radius: 0.002 }), color: rd, x: scale2 * 0.02, y: height2 + 0.008, z: scale2 * 0.035, rot: [0, scale2 * 0.5, 0] });
    }

    point.add({ geo: K.ball, color: rd, x: 0, y: height2 + 0.016, z: 0, rot: null, scale: [0.02, 0.016, 0.024] });
    build.addAll(point, matrix);
}

export function guideArrow(gold: number)
{
    const head = turned({ profile: [[0, 0], [0.05, 0.02], [0.12, 0.09], [0.3, 0.3], [0.41, 0.44], [0.4, 0.5], [0.3, 0.53], [0.15, 0.545]], seg: 8 })
        .toNonIndexed();
    head.computeVertexNormals();

    return new Build()
        .add({ geo: head, color: gold, x: 0, y: 0, z: 0 })
        .add({ geo: turned({ profile: [[0.15, 0.53], [0.15, 0.95], [0.11, 1.0], [0, 1.02]], seg: 16 }), color: gold, x: 0, y: 0, z: 0 })
        .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.475, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.4, 0.4, 0.3] })
        .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.56, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.155, 0.155, 0.25] });
}

export function softRing()
{
    const geometry  = new RingGeometry(0.94, 1.24, 48, 10);
    const position2 = geometry.attributes.position;
    const values    = new Float32Array(position2.count * 4);

    for (let i = 0; i < position2.count; i++)
    {
        const distance = Math.hypot(position2.getX(i), position2.getY(i));

        // solid across the Low ring's band (1 to 1.14), fading to nothing either side
        const chooseFactor = () =>
        {
            if (distance < 1)
            {
                return (distance - 0.94) / 0.06;
            }

            if (distance > FACTOR_DISTANCE_THRESHOLD)
            {
                return 1 - (distance - 1.14) / 0.1;
            }

            return 1;
        };

        const factor = chooseFactor();
        values.set([1, 1, 1, Math.max(0, Math.min(1, factor))], i * 4);
    }

    geometry.setAttribute('color', new BufferAttribute(values, 4));

    return geometry as BufferGeometry;
}
