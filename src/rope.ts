import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { shade } from './kit';

const LAY_SIDE_LENGTH_SQ_THRESHOLD = 1e-8;
const LAY_N1_LENGTH_SQ_THRESHOLD   = 1e-10;

const SEGS  = 14;
const SIDES = 5;
const RINGS = SEGS + 1;

const vector  = new Vector3();
const side    = new Vector3();
const up      = new Vector3();
const vector2 = new Vector3();
const n1      = new Vector3();
const n2      = new Vector3();
const UP      = new Vector3(0, 1, 0);
const vector3 = new Vector3(1, 0, 0);
const line    = new Float32Array(RINGS * 3);

export interface Hang {

    sag?: number;

    wave?:  number;
    waves?: number;
    phase?: number;

    floor?: (x: number, z: number) => number;
}

export const sagOf = (span: number, slack: number) => Math.sqrt(Math.max(0, 0.375 * span * slack));

export function ropeGeometry(radius: number, strands?: number)
{
    const geometry        = new BufferGeometry();
    const index: number[] = [];
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3));
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3));

    applyShade();

    function applyShade()
    {
        if (strands !== undefined)
        {
            const col  = new Uint8Array(RINGS * SIDES * 3);
            const dark = shade(strands, 0.78);

            for (let i = 0; i < RINGS; i++)
            {
                for (let j = 0; j < SIDES; j++)
                {
                // (each ring's turned a little on from the last, lay(), so a side's stripe winds round)
                    const color  = j < 2 ? dark : strands;
                    const object = (i * SIDES + j) * 3;
                    col[object] = color >> 16 & 255;
                    col[object + 1] = color >> 8 & 255;
                    col[object + 2] = color & 255;
                }
            }

            geometry.setAttribute('color', new BufferAttribute(col, 3, true));
        }
    }

    for (let i = 0; i < SEGS; i++)
    {
        for (let j = 0; j < SIDES; j++)
        {
            const first  = i * SIDES + j;
            const second = i * SIDES + (j + 1) % SIDES;
            const color2 = first + SIDES;
            const entry  = second + SIDES;
            index.push(first, color2, second, second, color2, entry);
        }
    }

    geometry.setIndex(index);
    geometry.userData.r = radius;

    return geometry;
}

export function lay({ geometry, from, to, hang = {} }: { geometry: BufferGeometry; from: Vector3; to: Vector3; hang?: Hang })
{
    const pos     = geometry.attributes.position as BufferAttribute;
    const nor     = geometry.attributes.normal as BufferAttribute;
    const values  = pos.array as Float32Array;
    const values2 = nor.array as Float32Array;
    const radius  = Number(geometry.userData.r);
    vector.subVectors(to, from);
    // the wave swings across the line and, half as far, up and down
    side.crossVectors(vector, UP);

    applySag();

    function applySag()
    {
        if (side.lengthSq() < LAY_SIDE_LENGTH_SQ_THRESHOLD)
        {
            side.copy(vector3);
        }
        else
        {
            side.normalize();
        }

        up.crossVectors(side, vector).normalize();
        const sag   = hang.sag ?? 0;
        const wave  = hang.wave ?? 0;
        const waves = hang.waves ?? 0;
        const phase = hang.phase ?? 0;

        for (let i = 0; i < RINGS; i++)
        {
            const progress = i / SEGS;
            const bow      = Math.sin(progress * Math.PI);
            const width    = wave ? wave * bow * Math.sin(progress * waves * Math.PI * 2 - phase) : 0;
            const x        = from.x + vector.x * progress + side.x * width + up.x * width * 0.5;
            const z        = from.z + vector.z * progress + side.z * width + up.z * width * 0.5;
            let y          = from.y + vector.y * progress - sag * 4 * progress * (1 - progress) + side.y * width + up.y * width * 0.5;

            if (hang.floor && i && i < SEGS)
            {
                y = Math.max(y, hang.floor(x, z));
            }

            line[i * 3] = x;
            line[i * 3 + 1] = y;
            line[i * 3 + 2] = z;
        }
    }

    for (let i = 0; i < RINGS; i++)
    {
        const first  = Math.max(0, i - 1) * 3;
        const second = Math.min(SEGS, i + 1) * 3;
        const object = i * 3;
        vector2.set(line[second] - line[first], line[second + 1] - line[first + 1], line[second + 2] - line[first + 2]);
        n1.crossVectors(vector2, UP);

        const applyNormalize = () =>
        {
            if (n1.lengthSq() < LAY_N1_LENGTH_SQ_THRESHOLD)
            {
                n1.copy(vector3);
            }
            else
            {
                n1.normalize();
            }

            n2.crossVectors(vector2, n1).normalize();

            for (let j = 0; j < SIDES; j++)
            {
                const th     = (j / SIDES + i * 0.11) * Math.PI * 2;
                const cosine = Math.cos(th);
                const sine   = Math.sin(th);
                const value  = (i * SIDES + j) * 3;
                const nx     = n1.x * cosine + n2.x * sine;
                const ny     = n1.y * cosine + n2.y * sine;
                const nz     = n1.z * cosine + n2.z * sine;
                values[value] = line[object] + nx * radius;
                values[value + 1] = line[object + 1] + ny * radius;
                values[value + 2] = line[object + 2] + nz * radius;
                values2[value] = nx;
                values2[value + 1] = ny;
                values2[value + 2] = nz;
            }
        };

        applyNormalize();
    }

    pos.needsUpdate = nor.needsUpdate = true;
}
