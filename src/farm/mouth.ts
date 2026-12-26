import { BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial } from 'three';
import { apart, detail, dice } from '../kit';
import { canvasTex } from '../render';

const LUCK   = 5;
const PIECES = 8;
const LENGTH = 1.5;
const NARROW = 0.6;
const WIDE   = 1.9;
const SIDES  = 0.4;
// On High it lies over the swell.
const LOW_Y  = 0.016;
const HIGH_Y = 0.112;

// Where the channel runs out into the sea: a faint fan of its paler water.
export const mouth = () => apart(() =>
{
    const material = new MeshLambertMaterial({ color: 0xBFEFF5, emissive: 0x204050, transparent: true, depthWrite: false, map: fadingOut() });
    const shape    = fan();
    const low      = at(LOW_Y, shape, material);
    const high     = at(HIGH_Y, shape, material);
    detail(low, high);

    return new Group().add(low, high);
}, dice(LUCK));

function at(y: number, shape: BufferGeometry, material: MeshLambertMaterial)
{
    const water = new Mesh(shape, material);
    water.position.y = y;
    water.receiveShadow = true;
    water.userData.noBatch = true;

    return water;
}

function fadingOut()
{
    return canvasTex(32, 64, (context, width, height) =>
    {
        context.clearRect(0, 0, width, height);

        for (let y = 0; y < height; y++)
        {
            for (let x = 0; x < width; x++)
            {
                context.fillStyle = `rgba(255,255,255,${strengthAt(x / (width - 1), 1 - y / (height - 1)).toFixed(3)})`;
                context.fillRect(x, y, 1, 1);
            }
        }
    }).tex;
}

// `out` is 0 at the channel's end and 1 out at sea.
function strengthAt(across: number, out: number)
{
    const side   = Math.min(1, (1 - Math.abs(2 * across - 1)) / SIDES);
    const streak = 0.8 + 0.2 * Math.cos(across * Math.PI * 8);

    return 0.5 * (1 - out) ** 1.25 * streak * side * side * (3 - 2 * side);
}

// Like a funnel: it widens slowly at first, then faster.
function fan()
{
    const positions: number[] = [];
    const uvs: number[]       = [];
    const corners: number[]   = [];

    for (let i = 0; i <= PIECES; i++)
    {
        const out  = i / PIECES;
        const half = (NARROW + (WIDE - NARROW) * out ** 1.6) / 2;
        positions.push(-half, 0, -out * LENGTH, half, 0, -out * LENGTH);
        uvs.push(0, out, 1, out);

        if (i)
        {
            corners.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
        }
    }

    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
    shape.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    shape.setIndex(corners);
    shape.computeVertexNormals();

    return shape;
}
