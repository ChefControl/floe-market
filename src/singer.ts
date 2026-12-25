import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Person } from './characters';
import { isHigh, onQuality } from './graphics';
import { Build, K, quietly, shade } from './kit';
import { C } from './palette';
import { addTurned } from './propsMachines';
import { G } from './render';

const FACTOR_STEP_COUNT  = 4;
const FLOWERS_STEP_COUNT = 4;

const STEM  = 0x4E7A3A;
const LILAC = 0xB07CC6;

const STEM_LEN = 0.17;
const WRAP     = { r: 0.075, h: 0.22, tip: -0.05 };
const up       = new Vector3(0, 1, 0);
const turn     = new Quaternion();

function along({ second, geo, color, at, dir, scale }: { second: Build; geo: BufferGeometry; color: number; at: Vector3; dir: Vector3; scale: [number, number, number] })
{
    second.pieces.push({ geo, c: color, m: new Matrix4().compose(at, turn.setFromUnitVectors(up, dir), new Vector3(...scale)) });
}

type Flower = 'rose' | 'daisy' | 'tulip';

const BUNCH: Flower[] = ['rose', 'daisy', 'tulip', 'daisy', 'rose'];

function bloom({ kind, hi }: { kind: Flower; hi: boolean })
{
    const build2 = new Build();
    build2.add({ geo: K.ball, color: STEM, x: 0, y: 0.004, z: 0, rot: null, scale: [0.018, 0.014, 0.018] });

    const ring = ({ count, color, radius, y, tilt, width, left, start = 0 }: { count: number; color: number; radius: number; y: number; tilt: number; width: number; left: number; start?: number }) =>
    {
        for (let i = 0; i < count; i++)
        {
            const angle = start + i * Math.PI * 2 / count;
            addTurned({ build: build2, geo: K.ball, color, pos: [Math.sin(angle) * radius, y, Math.cos(angle) * radius], rot: [-tilt, angle, 0], order: 'YXZ', scale: [width, 0.006, left] });
        }
    };

    return finishRing();

    function finishRing()
    {
        if (kind === 'rose')
        {
            if (!hi)
            {
                build2.add({ geo: K.ball, color: C.red, x: 0, y: 0.03, z: 0, rot: null, scale: [0.04, 0.032, 0.04] });

                return build2;
            }

            build2.add({ geo: K.ball, color: shade(C.red, 0.78), x: 0, y: 0.034, z: 0, rot: null, scale: [0.02, 0.024, 0.02] });
            ring({ count: 5, color: shade(C.red, 0.9), radius: 0.018, y: 0.03, tilt: 1.15, width: 0.022, left: 0.028 });
            ring({ count: 5, color: C.red, radius: 0.032, y: 0.022, tilt: 0.65, width: 0.026, left: 0.034, start: Math.PI / 5 });
        }
        else if (kind === 'daisy')
        {
            if (!hi)
            {
                build2.add({ geo: K.ball, color: C.gold, x: 0, y: 0.012, z: 0, rot: null, scale: [0.05, 0.01, 0.05] });
                build2.add({ geo: K.dot, color: C.timber, x: 0, y: 0.02, z: 0, rot: null, scale: [0.018, 0.01, 0.018] });

                return build2;
            }

            ring({ count: 10, color: C.gold, radius: 0.034, y: 0.012, tilt: 0.2, width: 0.011, left: 0.026 });
            build2.add({ geo: K.dome, color: C.timber, x: 0, y: 0.012, z: 0, rot: null, scale: [0.02, 0.014, 0.02] });
        }
        else
        {
            if (!hi)
            {
                build2.add({ geo: K.ball, color: LILAC, x: 0, y: 0.035, z: 0, rot: null, scale: [0.028, 0.04, 0.028] });

                return build2;
            }

            ring({ count: 3, color: shade(LILAC, 0.9), radius: 0.012, y: 0.035, tilt: 1.35, width: 0.022, left: 0.04 });
            ring({ count: 3, color: LILAC, radius: 0.018, y: 0.033, tilt: 1.25, width: 0.024, left: 0.042, start: Math.PI / 3 });
        }

        return build2;
    }
}

function flowers({ second, hi }: { second: Build; hi: boolean })
{
    const bunch = new Build();
    // the cone, its tip in his fist and its mouth open toward the heads
    bunch.add({ geo: G.cone, color: C.paper, x: 0, y: WRAP.tip + WRAP.h / 2, z: 0, rot: [Math.PI, 0, 0], scale: [WRAP.r, WRAP.h, WRAP.r] });
    const mouth = WRAP.tip + WRAP.h;
    // greenery filling its mouth, that the stems come up through
    bunch.add({ geo: K.dome, color: STEM, x: 0, y: mouth - 0.005, z: 0, rot: null, scale: [WRAP.r * 0.92, 0.03, WRAP.r * 0.92] });
    BUNCH.forEach((kind, i) =>
    {
    // four round the edge and one in the middle, each stem from inside the cone out past its mouth
        const angle  = i * Math.PI / 2 + Math.PI / 4;
        const factor = i < FACTOR_STEP_COUNT ? 0.32 : 0;
        const dir    = new Vector3(Math.sin(angle) * factor, 1, Math.cos(angle) * factor).normalize();
        const from   = new Vector3(dir.x * 0.02, mouth - 0.08, dir.z * 0.02);
        const to     = from.clone().addScaledVector(dir, STEM_LEN);
        along({ second: bunch, geo: K.post, color: STEM, at: from.clone().lerp(to, 0.5), dir, scale: [0.009, STEM_LEN, 0.009] });
        bunch.addAll(bloom({ kind, hi }), new Matrix4().compose(to, turn.setFromUnitVectors(up, dir), new Vector3(1, 1, 1)));

        if (hi && i < FLOWERS_STEP_COUNT)
        {
            const out = new Vector3(Math.sin(angle + Math.PI / 4), 1.2, Math.cos(angle + Math.PI / 4)).normalize();
            along({ second: bunch, geo: K.ball, color: STEM, at: new Vector3(out.x * 0.07, mouth + 0.01, out.z * 0.07), dir: out, scale: [0.018, 0.05, 0.008] });
        }
    });

    if (hi)
    {
        bunch.add({ geo: K.post, color: C.red, x: 0, y: 0.06, z: 0, rot: null, scale: [0.042, 0.022, 0.042] });
    }

    // in the fist (the hand's ball, below), hanging down and forward
    const hang = new Vector3(0, -0.72, 0.7).normalize();
    second.addAll(bunch, new Matrix4().compose(new Vector3(0, -0.32, 0.01), turn.setFromUnitVectors(up, hang), new Vector3(1, 1, 1)));
}

export function singerLook(person: Person)
{
    const grip    = person.grips[1];
    const bunches = quietly(() => [flowersIn(false), flowersIn(true)]);
    grip.add(...bunches);
    let wearing = false;

    const show = () =>
    {
        bunches[0].visible = wearing && !isHigh();
        bunches[1].visible = wearing && isHigh();
    };

    show();
    onQuality(show);

    return (on: boolean) =>
    {
        wearing = on;
        show();
        person.disguised = on;
        person.redress();
    };
}

function flowersIn(hi: boolean)
{
    const bunch = new Build();
    flowers({ second: bunch, hi });

    return bunch.mesh();
}
