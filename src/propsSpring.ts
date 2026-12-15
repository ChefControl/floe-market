import { BufferGeometry, Float32BufferAttribute, type Matrix4 } from 'three';
import { at, Build, K, mix, rbox, shade, tube } from './kit';

const ANGLE_POS_COUNT               = 5;
const FACTOR_POS_COUNT              = 5;
const POOL_WATER_RING_THRESHOLD     = 0.52;
const POOL_DAMP_STEP_LIMIT          = 40;
const BOULDER_CALLBACK_THRESHOLD    = 0.6;
const POOL_ROCKS_CALLBACK_THRESHOLD = 0.45;
const K_CALLBACK_THRESHOLD          = 0.5;
const POOL_ROCKS_STEP_COUNT         = 7;
const TUFT_STEP_COUNT               = 7;
const DRY_WALL_HH_THRESHOLD         = 0.08;
const DRY_WALL_THRESHOLD            = 0.14;
const DRY_WALL_ROW_LIMIT            = 3;
const DRY_WALL_CALLBACK_THRESHOLD   = 0.1;
const DRY_WALL_CALLBACK_THRESHOLD_2 = 0.035;
const DRY_WALL_CALLBACK_THRESHOLD_3 = 0.15;
const DRY_WALL_Y_THRESHOLD          = 0.25;
const DRY_WALL_CALLBACK_THRESHOLD_4 = 0.45;
const FOAM_BUILD_COUNT              = 6;

const STONE  = 0x8A949C;
const STONE2 = 0x9AA4AC;
const MOSS   = 0x5E7F3A;
const SNOW   = 0xFFFFFF;
const MUD    = 0x7A5A3A;

const sm = (factor: number) =>
{
    const color2 = Math.max(0, Math.min(1, factor));

    return color2 * color2 * (3 - 2 * color2);
};

const wob = (time: number, seed: number) => Math.sin(time * 0.83 + seed) * 0.5 + Math.sin(time * 2.17 + seed * 2.3) * 0.32 + Math.sin(time * 4.3 + seed * 0.7) * 0.18;

function noise(x: number, z: number)
{
    const heightAt = (i: number, j: number) =>
    {
        const sine = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;

        return sine - Math.floor(sine);
    };

    const i        = Math.floor(x);
    const j        = Math.floor(z);
    const progress = sm(x - i);
    const value    = sm(z - j);

    return (heightAt(i, j) * (1 - progress) + heightAt(i + 1, j) * progress) * (1 - value) + (heightAt(i, j + 1) * (1 - progress) + heightAt(i + 1, j + 1) * progress) * value;
}

const block = () => rbox({ width: 1, height: 1, depth: 1, radius: 0.01 });
const slab  = () => rbox({ width: 1, height: 1, depth: 1, radius: 0.14 });

export interface Hill { x0: number; x1: number; z0: number; z1: number; y: number }

export function hillHeight(hill: Hill, x: number, z: number)
{
    const west  = sm((x - (hill.x0 - 1.9 + wob(z, 1.3) * 0.35)) / 2.3);
    const south = sm((hill.z1 + 0.95 + wob(x, 4.7) * 0.25 - z) / 1.7);
    const north = sm((z - (hill.z0 - 0.4 + wob(x, 9.1) * 0.12)) / 1.1);

    return hill.y * west * south * north;
}

export function hillside({ hill, cx, cz, flat }: { hill: Hill; cx: number; cz: number; flat: { x: number; z: number; r: number } })
{
    const xa            = hill.x0 - 2.6;
    const za            = hill.z0 - 0.7;
    const zb            = hill.z1 + 1.5;
    const nx            = Math.round((hill.x1 - xa) / 0.7);
    const nz            = Math.round((zb - za) / 0.7);
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];

    for (let j = 0; j <= nz; j++)
    {
        const addFlat = () =>
        {
            for (let i = 0; i <= nx; i++)
            {
                const x      = xa + (hill.x1 - xa) * i / nx;
                const z      = za + (zb - za) * j / nz;
                const height = hillHeight(hill, x, z);
                const factor = height / hill.y;
                const calm   = sm((Math.hypot(x - flat.x, z - flat.z) - flat.r) / 2);
                const y      = height + (noise(x * 0.45, z * 0.45) - 0.5) * 0.07 * factor * calm - 0.06 * (1 - sm(height / 0.3));
                pos.push(x - cx, y, z - cz);
                // broad patches, and the banks a little darker than the top
                const slope  = 4 * factor * (1 - factor);
                const second = (0.9 + 0.1 * noise(x * 0.3 + 7.3, z * 0.3 + 2.1)) * (1 - 0.1 * slope);
                col.push(second, second, second * 0.985);

                if (i < nx && j < nz)
                {
                    const first  = j * (nx + 1) + i;
                    const color2 = first + nx + 1;
                    idx.push(first, color2, first + 1, first + 1, color2, color2 + 1);
                }
            }
        };

        addFlat();
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(col, 3));
    geometry.setIndex(idx);
    geometry.computeVertexNormals();

    return geometry;
}

export function wallSlab({ z0, z1, zc, thick, callback }: { z0: number; z1: number; zc: number; thick: number; callback: (z: number) => number })
{
    const count         = Math.round((z1 - z0) / 0.6);
    const pos: number[] = [];
    const item          = thick / 2;

    for (let i = 0; i < count; i++)
    {
        const first  = z0 + (z1 - z0) * i / count - zc;
        const second = z0 + (z1 - z0) * (i + 1) / count - zc;
        const ya     = Math.max(0, callback(first + zc));
        const yb     = Math.max(0, callback(second + zc));
        // the face, from just under the ground up; then the top, back from it
        pos.push(item, -0.05, first, item, ya, first, item, -0.05, second, item, ya, first, item, yb, second, item, -0.05, second);
        pos.push(item, ya, first, -item, ya, first, item, yb, second, -item, ya, first, -item, yb, second, item, yb, second);
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.computeVertexNormals();

    return geometry;
}

export const shore = (first: number) => 1 + 0.09 * Math.sin(2 * first + 0.6) + 0.07 * Math.sin(3 * first + 2.1) + 0.035 * Math.sin(5 * first + 4.0);

export function poolWater({ rx, rz, deep, mid, rim, callback }: { rx: number; rz: number; deep: number; mid: number; rim: number; callback: () => number })
{
    const rings         = [0, 0.28, 0.52, 0.72, 0.88, 1];
    const seg           = 36;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const rgb           = (color2: number) => [(color2 >> 16 & 255) / 255, (color2 >> 8 & 255) / 255, (color2 & 255) / 255];
    rings.forEach((ring2, index) =>
    {
        for (let step = 0; step < seg; step++)
        {

            const angle  = (step + (index % 2) * 0.5 + (index && index < ANGLE_POS_COUNT ? (callback() - 0.5) * 0.7 : 0)) / seg * Math.PI * 2;
            const factor = (ring2 + (index && index < FACTOR_POS_COUNT ? (callback() - 0.5) * 0.11 : 0)) * shore(angle);
            pos.push(Math.cos(angle) * rx * factor, -Math.sin(angle) * rz * factor, 0);
            col.push(...rgb(ring2 < POOL_WATER_RING_THRESHOLD ? mix(deep, mid, ring2 / 0.52) : mix(mid, rim, (ring2 - 0.52) / 0.48)));

            if (index)
            {
                const object = (index - 1) * seg;
                const count  = index * seg;
                const s1     = (step + 1) % seg;

                if (index === 1)
                {
                    idx.push(object, count + s1, count + step);
                }
                else
                {
                    idx.push(object + step, object + s1, count + step, object + s1, count + s1, count + step);
                }
            }
        }
    });
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(col, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => i % 3 === 2 ? 1 : 0), 3));
    geometry.setIndex(idx);

    return geometry;
}

export function damp(ring: [x: number, z: number, angle: number][][], color: number)
{
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const count         = ring.length;
    const radius        = (color >> 16 & 255) / 255;
    const group         = (color >> 8 & 255) / 255;
    const second        = (color & 255) / 255;
    ring.forEach((pair, i) =>
    {
        for (const [x, z, first] of pair)
        {
            pos.push(x, 0, z);
            col.push(radius, group, second, first);
        }

        const object = i * 2;
        const point  = ((i + 1) % count) * 2;
        idx.push(object, point, object + 1, object + 1, point, point + 1);
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new Float32BufferAttribute(col, 4));
    geo.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    geo.setIndex(idx);

    return geo;
}

export function poolDamp(rx: number, rz: number)
{
    const ring: [number, number, number][][] = [];

    for (let step = 0; step < POOL_DAMP_STEP_LIMIT; step++)
    {
        const angle  = step / 40 * Math.PI * 2;
        const factor = shore(angle);
        const out    = 0.75 + 0.3 * wob(angle * 3, 2.2);
        ring.push([[Math.cos(angle) * rx * factor * 0.95, Math.sin(angle) * rz * factor * 0.95, 0.6], [Math.cos(angle) * (rx * factor + out), Math.sin(angle) * (rz * factor + out), 0]]);
    }

    return damp(ring, shade(MUD, 0.7));
}

export interface Rocks { rock: Build; snow: Build }
export const rocks = (): Rocks => ({ rock: new Build(), snow: new Build() });

export function boulder({ into, matrix, scale, callback, moss = 0.75 }: { into: Rocks; matrix: Matrix4; scale: number; callback: () => number; moss?: number })
{
    const build  = new Build();
    const snow   = new Build();
    const stone  = shade(mix(STONE, STONE2, callback()), 0.9 + callback() * 0.16);
    const width  = 0.44 * scale * (0.85 + callback() * 0.3);
    const height = 0.3 * scale * (0.8 + callback() * 0.45);
    const left   = 0.38 * scale * (0.85 + callback() * 0.3);
    build.add({ geo: K.ball, color: stone, x: 0, y: height * 0.35, z: 0, rot: [0, callback() * 3, 0], scale: [width, height, left] });
    const lumps = 1 + Math.floor(callback() * 2.6);

    addCallback();

    function addCallback()
    {
        for (let i = 0; i < lumps; i++)
        {
            const angle  = callback() * Math.PI * 2;
            const radius = 0.45 + callback() * 0.25;
            const factor = 0.45 + callback() * 0.3;
            build.add({ geo: K.ball, color: shade(stone, 0.9 + callback() * 0.18), x: Math.cos(angle) * width * radius, y: height * 0.2 * factor, z: Math.sin(angle) * left * radius, rot: [0, callback() * 3, 0], scale: [width * factor, height * factor * 0.9, left * factor] });
        }

        if (callback() < moss)
        {
            const ox = (callback() - 0.5) * width * 0.3;
            const oz = (callback() - 0.5) * left * 0.3;
            build.add({ geo: K.ball, color: MOSS, x: ox, y: height * 1.22, z: oz, rot: null, scale: [width * 0.6, height * 0.3, left * 0.56] });

            if (callback() < BOULDER_CALLBACK_THRESHOLD)
            {
                build.add({ geo: K.ball, color: shade(MOSS, 1.1), x: ox + width * 0.3, y: height * 1.25, z: oz - left * 0.1, rot: null, scale: [width * 0.28, height * 0.22, left * 0.26] });
            }
        }
    }

    snow.add({ geo: K.ball, color: SNOW, x: 0, y: height * 1.2, z: 0, rot: null, scale: [width * 0.82, height * 0.4, left * 0.8] });
    into.rock.addAll(build, matrix);
    into.snow.addAll(snow, matrix);
}

export function poolRocks({ into, rx, rz, y, callback, gap }: { into: Rocks; rx: number; rz: number; y: number; callback: () => number; gap: { a: number; w: number } })
{
    const off = (first: number) => Math.abs(Math.atan2(Math.sin(first - gap.a), Math.cos(first - gap.a)));

    for (let angle = 0.12 + callback() * 0.2; angle < Math.PI * 2 - 0.1;)
    {
    // the big ones stand at the back (the north-west) and the south; round the rest they're middling and small
        const back   = Math.max(0, Math.cos(angle - 3.9));
        const big    = callback() < 0.2 + back * 0.35;
        const scale  = big ? 1.25 + callback() * 0.55 : 0.6 + callback() * 0.5;
        const factor = shore(angle) + (callback() - 0.4) * 0.07 + 0.11 * scale / rx;

        if (off(angle) > gap.w)
        {
            boulder({ into, matrix: at({ x: Math.cos(angle) * rx * factor, y: y - 0.05 * scale, z: Math.sin(angle) * rz * factor, ry: callback() * 6.3 }), scale, callback });
        }

        // a small one tucked in front of or behind the gap between two
        if (callback() < POOL_ROCKS_CALLBACK_THRESHOLD && off(angle + 0.14) > gap.w)
        {
            const k2 = shore(angle + 0.14) + (callback() < K_CALLBACK_THRESHOLD ? 0.2 : -0.02);
            boulder({ into, matrix: at({ x: Math.cos(angle + 0.14) * rx * k2, y: y - 0.03, z: Math.sin(angle + 0.14) * rz * k2, ry: callback() * 6.3 }), scale: 0.32 + callback() * 0.25, callback, moss: 0.3 });
        }

        angle += (0.2 + 0.2 * scale + callback() * 0.1) * 1.9 / rx;
    }

    for (let i = 0; i < POOL_ROCKS_STEP_COUNT; i++)
    {
        const first   = callback() * Math.PI * 2;
        const factor2 = shore(first) + 0.45 + callback() * 0.7;

        if (off(first) > gap.w + 0.15)
        {
            boulder({ into, matrix: at({ x: Math.cos(first) * rx * factor2, y: y - 0.03, z: Math.sin(first) * rz * factor2, ry: callback() * 6.3 }), scale: 0.25 + callback() * 0.4, callback, moss: 0.4 });
        }
    }
}

export function tuft({ build, x, y, z, height, callback }: { build: Build; x: number; y: number; z: number; height: number; callback: () => number })
{
    const blade = tube({ top: 0, bottom: 1, height: 1, sides: 3 });

    for (let i = 0; i < TUFT_STEP_COUNT; i++)
    {
        const angle = callback() * Math.PI * 2;
        const lean  = 0.1 + callback() * 0.55;
        const hh    = height * (0.55 + callback() * 0.55);
        const one   = new Build().add({ geo: blade, color: 0, x: 0, y: Math.cos(lean) * hh / 2, z: Math.sin(lean) * hh / 2, rot: [lean, 0, 0], scale: [0.035, hh, 0.012] });
        build.addAll(one, at({ x, y, z, ry: angle }));
    }
}

export function dryWall({ build, green, z0, z1, callback, callback2, hidden = () => 0, color = STONE2 }: { build: Build; green: Build; z0: number; z1: number; callback: (z: number) => number; callback2: () => number; hidden?: (z: number) => number; color?: number })
{
    const unseen = new Build();
    const rh     = 0.29;

    // the core, in lengths as high as the hill behind them
    for (let z = z0; z < z1 - 1e-3; z += 0.9)
    {
        const left = Math.min(0.9, z1 - z);
        const hh   = Math.min(callback(z), callback(z + left)) - 0.04;

        if (hh > DRY_WALL_HH_THRESHOLD)
        {
            build.add({ geo: block(), color: shade(color, 0.62), x: -0.1, y: hh / 2, z: z + left / 2, rot: null, scale: [0.2, hh, left] });
        }
    }

    const top  = Math.max(callback(z0), callback((z0 + z1) / 2), callback(z1));
    const rows = Math.ceil(top / rh);

    addCallback2();

    function addCallback2()
    {
        for (let row = 0; row < rows; row++)
        {
            const y = rh * (row + 0.5);

            for (let z = z0 - (row % 2 ? 0.2 : 0) - callback2() * 0.15; z < z1;)
            {
                const left2 = 0.42 + callback2() * 0.42;
                const first = Math.max(z0, z);
                const entry = Math.min(z1, z + left2);
                const mid   = (first + entry) / 2;
                const room  = callback(mid) - 0.1;
                z += left2;

                if (entry - first < DRY_WALL_THRESHOLD || y + rh * 0.3 > room)
                {
                    continue;
                }

                const out    = 0.02 + callback2() * 0.05;
                const color2 = shade(mix(color, STONE, callback2() * 0.7), 0.88 + callback2() * 0.2);
                const seen   = y + rh * 0.65 > Math.min(hidden(first), hidden(entry));
                const to     = seen ? build : unseen;
                to.add({ geo: K.dot, color: color2, x: out - 0.03, y: y + (callback2() - 0.5) * 0.03, z: mid, rot: [callback2() * 0.2 - 0.1, 0, 0], scale: [0.085 + callback2() * 0.03, rh * (0.5 + callback2() * 0.1), (entry - first) / 2 * 0.98] });

                // moss on a stone now and then, low down where it's damp
                if (row < DRY_WALL_ROW_LIMIT && callback2() < DRY_WALL_CALLBACK_THRESHOLD)
                {
                    to.add({ geo: K.dot, color: MOSS, x: out + 0.03, y: y + rh * 0.2, z: mid, rot: null, scale: [0.05, rh * 0.25, (entry - first) * 0.3] });
                }

                if (callback2() < DRY_WALL_CALLBACK_THRESHOLD_2)
                {
                    tuft({ build: seen ? green : unseen, x: out + 0.05, y: y - rh * 0.4, z: mid, height: 0.3, callback: callback2 });
                }
            }
        }
    }

    // the capstones, each its own length and thickness, a gap now and then
    addCallback22();

    function addCallback22()
    {
        for (let z = z0; z < z1 - 0.2;)
        {
            const left3 = Math.min(0.5 + callback2() * 0.6, z1 - z);
            const mid   = z + left3 / 2;
            const y     = callback(mid);
            z += left3 + (callback2() < DRY_WALL_CALLBACK_THRESHOLD_3 ? 0.12 : 0.015);

            if (y < DRY_WALL_Y_THRESHOLD)
            {
                continue;
            }

            const time = 0.07 + callback2() * 0.04;
            // (tipped along the wall where it runs downhill)
            build.add({ geo:   slab(), color: shade(color, 1.0 + callback2() * 0.12), x:     -0.03 + callback2() * 0.03, y:     y - 0.05 + time / 2, z:     mid,
                rot:   [Math.atan2(callback(mid - 0.2) - callback(mid + 0.2), 0.4), (callback2() - 0.5) * 0.06, 0], scale: [0.3 + callback2() * 0.08, time, left3 - 0.02] });

            if (callback2() < DRY_WALL_CALLBACK_THRESHOLD_4)
            {
                tuft({ build: green, x: -0.16 + callback2() * 0.1, y: y + 0.01, z: mid + (callback2() - 0.5) * left3 * 0.6, height: 0.26 + callback2() * 0.2, callback: callback2 });
            }
        }
    }
}

export function foam(build: Build, callback: () => number, radius = 0.3)
{
    for (let i = 0; i < FOAM_BUILD_COUNT; i++)
    {
        const angle  = callback() * Math.PI * 2;
        const factor = callback() * radius;
        build.add({ geo: K.ball, color: i % 2 ? SNOW : mix(SNOW, 0x8FD3E8, 0.25), x: Math.cos(angle) * factor, y: 0.01, z: Math.sin(angle) * factor, rot: null, scale: [0.09 + callback() * 0.08, 0.035, 0.08 + callback() * 0.07] });
    }
}

export function stoneLantern({ build, glow, matrix, snow }: { build: Build; glow: Build; matrix: Matrix4; snow: Build })
{
    const left   = new Build();
    const build2 = new Build();
    const build3 = new Build();
    const color2 = STONE2;
    const dark   = shade(color2, 0.86);
    left.add({ geo: tube({ top: 0.2, bottom: 0.24, height: 0.1, sides: 6 }), color: dark, x: 0, y: 0.05, z: 0 });
    left.add({ geo: tube({ top: 0.085, bottom: 0.11, height: 0.34, sides: 6 }), color: color2, x: 0, y: 0.27, z: 0 });
    left.add({ geo: tube({ top: 0.2, bottom: 0.13, height: 0.07, sides: 6 }), color: dark, x: 0, y: 0.475, z: 0 });

    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    {
        left.add({ geo: rbox({ width: 0.035, height: 0.2, depth: 0.035, radius: 0.008 }), color: color2, x: x * 0.105, y: 0.61, z: z * 0.105 });
    }

    build2.add({ geo: rbox({ width: 0.2, height: 0.17, depth: 0.2, radius: 0.01 }), color: 0xFFD9A0, x: 0, y: 0.61, z: 0 });
    left.add({ geo: tube({ top: 0.06, bottom: 0.3, height: 0.14, sides: 4 }), color: dark, x: 0, y: 0.78, z: 0, rot: [0, Math.PI / 4, 0] });
    left.add({ geo: tube({ top: 0.3, bottom: 0.3, height: 0.025, sides: 4 }), color: color2, x: 0, y: 0.705, z: 0, rot: [0, Math.PI / 4, 0] });
    left.add({ geo: K.ball, color: color2, x: 0, y: 0.9, z: 0, rot: null, scale: [0.055, 0.07, 0.055] });
    build3.add({ geo: tube({ top: 0.05, bottom: 0.27, height: 0.1, sides: 4 }), color: SNOW, x: 0, y: 0.83, z: 0, rot: [0, Math.PI / 4, 0] });
    build.addAll(left, matrix);
    glow.addAll(build2, matrix);
    snow.addAll(build3, matrix);
}
