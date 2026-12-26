import { BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, TubeGeometry, Vector3 } from 'three';
import { apart, detail, dice } from '../kit';
import { type Kind, waterPaint } from './waterPaint';

const LUCK   = 0xFA53;
const THREAD = { steps: 6, rings: 10, thick: 0.035, sides: 5 };

const paints = apart(() => ({
    field: { low: waterPaint('field', { moves: false }), high: waterPaint('field', { moves: true }) },
    ditch: { low: waterPaint('ditch', { moves: false }), high: waterPaint('ditch', { moves: true }) },
    pool:  { low: waterPaint('pool', { moves: false }), high: waterPaint('pool', { moves: true }) },
}), dice(LUCK));

const falling = apart(() => new MeshLambertMaterial({ color: 0xBFE6EE, transparent: true, opacity: 0.8 }), dice(LUCK));

// Still on Low, moving on High.
export function painted(shape: BufferGeometry, kind: Kind)
{
    const low  = laid(shape, paints[kind].low);
    const high = laid(shape, paints[kind].high);
    detail(low, high);

    return new Group().add(low, high);
}

function laid(shape: BufferGeometry, material: MeshLambertMaterial)
{
    const water = new Mesh(shape, material);
    water.receiveShadow = true;

    return water;
}

// A flooded field. Shaped like a hipped roof that lies flat, so each point knows how far it is from the bank.
export function field(width: number, depth: number)
{
    const x     = width / 2;
    const z     = depth / 2;
    const reach = Math.min(x, z);
    const spots = [-x, -z, x, -z, x, z, -x, z, reach - x, reach - z, x - reach, z - reach];
    const shape = new BufferGeometry();
    const flat  = [];

    for (let i = 0; i < spots.length; i += 2)
    {
        flat.push(spots[i], 0, spots[i + 1]);
    }

    shape.setAttribute('position', new Float32BufferAttribute(flat, 3));
    shape.setAttribute('edge', new Float32BufferAttribute([0, 0, 0, 0, reach, reach], 1));
    shape.setAttribute('flow', new Float32BufferAttribute(spots, 2));
    shape.setIndex([1, 0, 4, 3, 2, 5, 0, 3, 5, 0, 5, 4, 2, 1, 4, 2, 4, 5]);
    shape.computeVertexNormals();

    return painted(shape, 'field');
}

// Water that runs along a line, and over an edge where the line drops. It's lit as if it lay level, or a fall would turn grey.
export function running(line: Vector3[], width: number)
{
    const half                = width / 2;
    const positions: number[] = [];
    const edges: number[]     = [];
    const flows: number[]     = [];
    const corners: number[]   = [];
    let along                 = 0;

    line.forEach((point, i) =>
    {
        const ahead = heading(line, i);
        along += i ? point.distanceTo(line[i - 1]) : 0;

        for (const side of [-1, 0, 1])
        {
            positions.push(point.x - ahead.z * side * half, point.y, point.z + ahead.x * side * half);
            edges.push(side ? 0 : half);
            flows.push(side * half, along, steepness(line, i));
        }

        if (i)
        {
            const at = i * 3;
            corners.push(at - 3, at - 2, at, at - 2, at + 1, at, at - 2, at - 1, at + 1, at - 1, at + 2, at + 1);
        }
    });

    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(positions, 3));
    shape.setAttribute('edge', new Float32BufferAttribute(edges, 1));
    shape.setAttribute('flow', new Float32BufferAttribute(flows, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    shape.setIndex(corners);

    return painted(shape, 'ditch');
}

// A thin fall from a pipe's mouth to the water below it.
export function thread(from: Vector3, to: Vector3)
{
    const points = [];

    for (let i = 0; i <= THREAD.steps; i++)
    {
        const along = i / THREAD.steps;
        const point = from.clone().lerp(to, along);
        point.y = from.y - (from.y - to.y) * along ** 2;
        points.push(point);
    }

    return new Mesh(new TubeGeometry(new CatmullRomCurve3(points), THREAD.rings, THREAD.thick, THREAD.sides), falling);
}

// 0 where a line lies level, 1 where it drops straight down.
function steepness(line: Vector3[], i: number)
{
    const from = line[Math.max(0, i - 1)];
    const drop = from.y - line[i].y;

    return drop > 0 ? drop / from.distanceTo(line[i]) : 0;
}

// Which way a line goes at one of its points, seen from above.
export function heading(line: Vector3[], i: number)
{
    const from = line[Math.max(0, i - 1)];
    const to   = line[Math.min(line.length - 1, i + 1)];

    return new Vector3(to.x - from.x, 0, to.z - from.z).normalize();
}
