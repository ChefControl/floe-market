import { BufferGeometry, Euler, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three';
import { isHigh, onQuality } from './graphics';
import { Build, K, rbox, shade, tube } from './kit';
import { scene } from './render';

const ROULETTE_TABLE_BUILD_COUNT  = 8;
const ROULETTE_TURRET_BUILD_COUNT = 4;

const BRASS = 0xC9A04A;

type V3 = [x: number, y: number, z: number];
const qq = new Quaternion();
const ee = new Euler();
const pp = new Vector3();
const ss = new Vector3();

export function addTurned({ build, geo, color: color2, pos, rot, order, scale = [1, 1, 1] }: { build: Build; geo: BufferGeometry; color: number; pos: V3; rot: V3; order: 'XYZ' | 'YXZ'; scale?: V3 })
{
    qq.setFromEuler(ee.set(rot[0], rot[1], rot[2], order));
    build.pieces.push({ geo, c: color2, m: new Matrix4().compose(pp.set(...pos), qq, ss.set(...scale)) });

    return build;
}

const hoops = new Map<string, TorusGeometry>();

function hoop(radius: number, time: number)
{
    const key         = `${radius},${time}`;
    let torusGeometry = hoops.get(key);

    if (!torusGeometry)
    {
        torusGeometry = new TorusGeometry(radius, time, 5, 28);
        hoops.set(key, torusGeometry);
    }

    return torusGeometry;
}

// ---------- the auto harpoon ----------

// ---------- the ice net ----------

// ---------- the roulette table ----------
const FELT = 0x2E7D4F;
const BODY = 0x6B3E26;
const BOWL = 0x8A5A3B;

export function rouletteTable()
{
    const build = new Build();
    build.add({ geo: rbox({ width: 1.32, height: 0.07, depth: 1.02, radius: 0.025 }), color: shade(BODY, 0.7), x: 0, y: 0.035, z: 0 });
    build.add({ geo: rbox({ width: 1.4, height: 0.56, depth: 1.1, radius: 0.04 }), color: BODY, x: 0, y: 0.34, z: 0 });

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: rbox({ width: 1.2, height: 0.34, depth: 0.014, radius: 0.008 }), color: shade(BODY, 0.86), x: 0, y: 0.32, z: scale2 * 0.553 });
        build.add({ geo: rbox({ width: 0.014, height: 0.34, depth: 0.9, radius: 0.008 }), color: shade(BODY, 0.86), x: scale2 * 0.703, y: 0.32, z: 0 });
    }

    build.add({ geo: rbox({ width: 1.43, height: 0.035, depth: 1.13, radius: 0.012 }), color: BOWL, x: 0, y: 0.6, z: 0 });
    // the felt and its padded rail
    build.add({ geo: rbox({ width: 1.55, height: 0.06, depth: 1.25, radius: 0.02 }), color: FELT, x: 0, y: 0.65, z: 0 });
    const rail = 0x3B2416;

    addCells();

    // the bowl, with a brass rim and eight diamonds round its slope
    build.add({ geo: tube({ top: 0.46, bottom: 0.4, height: 0.12, sides: 28 }), color: BOWL, x: 0, y: 0.74, z: 0 });
    build.add({ geo: hoop(0.405, 0.018), color: shade(BOWL, 0.8), x: 0, y: 0.69, z: 0, rot: [Math.PI / 2, 0, 0] });
    build.add({ geo: new TorusGeometry(0.455, 0.014, 5, 32), color: BRASS, x: 0, y: 0.8, z: 0, rot: [Math.PI / 2, 0, 0] });

    for (let i = 0; i < ROULETTE_TABLE_BUILD_COUNT; i++)
    {
        const angle = i / 8 * Math.PI * 2 + Math.PI / 8;
        build.add({ geo: K.dot, color: BRASS, x: Math.cos(angle) * 0.433, y: 0.792, z: Math.sin(angle) * 0.433, rot: [0, -angle, 0], scale: [0.018, 0.008, 0.01] });
    }

    return build;

    function addCells()
    {
        for (const scale3 of [-1, 1])
        {
            build.add({ geo: rbox({ width: 1.55, height: 0.05, depth: 0.08, radius: 0.024 }), color: rail, x: 0, y: 0.7, z: scale3 * 0.585 });
            build.add({ geo: rbox({ width: 0.08, height: 0.05, depth: 1.11, radius: 0.024 }), color: rail, x: scale3 * 0.735, y: 0.7, z: 0 });
        }

        // betting squares down the player's side, and chips on the corners
        const cells = [0x2E9E49, 0xD8394B, 0x22303C, 0xD8394B, 0x22303C, 0xD8394B, 0x22303C];
        cells.forEach((cell, i) => build.add({ geo: rbox({ width: 0.07, height: 0.006, depth: 0.075, radius: 0.003 }), color: cell, x: 0.6, y: 0.681, z: -0.3 + i * 0.1 }));
        build.add({ geo: rbox({ width: 0.004, height: 0.004, depth: 0.7, radius: 0.002 }), color: 0xF4F1EA, x: 0.645, y: 0.682, z: 0 });
        build.add({ geo: rbox({ width: 0.004, height: 0.004, depth: 0.7, radius: 0.002 }), color: 0xF4F1EA, x: 0.555, y: 0.682, z: 0 });
        const chip = tube({ top: 0.035, bottom: 0.035, height: 0.012, sides: 10 });

        for (const [x, z, count2, color2] of [[0.58, 0.44, 5, 0xD8394B], [0.5, 0.47, 3, 0x355C9E], [-0.6, -0.42, 4, 0xF4F1EA]] as const)
        {
            for (let i = 0; i < count2; i++)
            {
                build.add({ geo: chip, color: i % 2 ? color2 : shade(color2, 0.85), x, y: 0.687 + i * 0.013, z });
            }

            build.add({ geo: K.ring, color: 0xFFFFFF, x, y: 0.687 + (count2 - 1) * 0.013 + 0.0065, z, rot: [Math.PI / 2, 0, 0], scale: [0.026, 0.026, 0.04] });
        }
    }
}

export function rouletteTurret()
{
    const build = new Build();
    build.add({ geo: tube({ top: 0.03, bottom: 0.05, height: 0.05, sides: 10 }), color: 0xF2C14E, x: 0, y: 0.04, z: 0 });
    build.add({ geo: tube({ top: 0.016, bottom: 0.016, height: 0.08, sides: 8 }), color: 0xF2C14E, x: 0, y: 0.09, z: 0 });
    build.add({ geo: K.ball, color: 0xF2C14E, x: 0, y: 0.14, z: 0, rot: null, scale: 0.025 });

    for (let i = 0; i < ROULETTE_TURRET_BUILD_COUNT; i++)
    {
        const angle = i * Math.PI / 2;
        build.add({ geo: K.post, color: 0xE3B23C, x: Math.cos(angle) * 0.035, y: 0.1, z: Math.sin(angle) * 0.035, rot: [0, -angle, Math.PI / 2], scale: [0.008, 0.07, 0.008] });
        build.add({ geo: K.ball, color: 0xF2C14E, x: Math.cos(angle) * 0.072, y: 0.1, z: Math.sin(angle) * 0.072, rot: null, scale: 0.014 });
    }

    return build;
}

// ---------- the chopping block's bucket and cleaver ----------

onQuality(() => scene.traverse(object =>
{
    if (object.userData.gfx)
    {
        object.visible = (object.userData.gfx === 'high') === isHigh();
    }
}));
