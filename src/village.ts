import {
    BoxGeometry, BufferGeometry, Color, DoubleSide, Euler, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial,
    MeshLambertMaterial, Quaternion, Vector3,
} from 'three';
import { seasonLayer, shade } from './kit';
import { HOUSE_PATH_Z } from './layout';
import { C } from './palette';
import { DOOR, FASCIA, SHUTTER, TILE, TRIM, WALL } from './propsWorld';
import { PAL, seasonal, type Swatch } from './season';

const HOUSE_ROW_LIMIT          = 5;
const HOUSE_DISTANCE_THRESHOLD = 3.2;
const VILLAGE_STEP_COUNT       = 4;

const LANE  = { x: 43, z0: -14, z1: 26, w: 2.4 };
const laneX = (z: number) => LANE.x + 1.2 * Math.sin(z / 9);

const LINK          = { x0: 25.2, z: HOUSE_PATH_Z, w: 1.6 };
const SNOWY: Swatch = [1, 0, 0, 0];

class Paint
{
    pos: number[] = []; col: number[] = [];
    private unit = new BoxGeometry(1, 1, 1).toNonIndexed();
    private matrix = new Matrix4(); private rotation = new Quaternion(); private angles = new Euler(); private vector = new Vector3(); private color2 = new Color();
    constructor(public at = new Matrix4())
    {}

    box({ width, height, depth: distance, colour, x, y, z, rz = 0 }: { width: number; height: number; depth: number; colour: number; x: number; y: number; z: number; rz?: number })
    {
        this.matrix.compose(this.vector.set(x, y, z), this.rotation.setFromEuler(this.angles.set(0, 0, rz)), new Vector3(width, height, distance)).premultiply(this.at);
        const point = this.unit.attributes.position;
        this.color2.setHex(colour);

        for (let i = 0; i < point.count; i++)
        {
            this.vector.fromBufferAttribute(point, i).applyMatrix4(this.matrix);
            this.pos.push(this.vector.x, this.vector.y, this.vector.z);
            this.col.push(this.color2.r, this.color2.g, this.color2.b);
        }
    }

    tri(colour: number, ...corners: [number, number, number][])
    {
        this.color2.setHex(colour);

        for (const [x, y, z] of corners)
        {
            this.vector.set(x, y, z).applyMatrix4(this.at);
            this.pos.push(this.vector.x, this.vector.y, this.vector.z);
            this.col.push(this.color2.r, this.color2.g, this.color2.b);
        }
    }
    geometry()
    {
        const geometry2 = new BufferGeometry();
        geometry2.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        geometry2.setAttribute('color', new Float32BufferAttribute(this.col, 3));
        geometry2.computeVertexNormals();

        return geometry2;
    }
}

interface Look { wall: number; roof: number; door: number }
const LOOKS: Look[] = [
    { wall: WALL, roof: TILE, door: DOOR }, { wall: C.paper, roof: C.slate, door: C.navy }, { wall: C.sand, roof: TILE, door: C.timber },
    { wall: C.enamel, roof: FASCIA, door: DOOR }, { wall: TRIM, roof: C.navy, door: C.timber }, { wall: C.paper, roof: TILE, door: C.slate },
];

function house({ at, width, depth: distance, height, look, into }: { at: Matrix4; width: number; depth: number; height: number; look: Look; into: { body: Paint; glow: Paint; snow: Paint; fence: Paint } })
{
    const { body, glow, snow, fence } = into;

    for (const paint of [body, glow, snow, fence])
    {
        paint.at = at;
    }

    const x0 = -width / 2;
    body.box({ width, height, depth: distance, colour: look.wall, x: 0, y: height / 2, z: 0 });
    body.box({ width: width + 0.08, height: 0.22, depth: distance + 0.08, colour: shade(look.wall, 0.78), x: 0, y: 0.11, z: 0 });

    for (const sx of [-1, 1])
    {
        for (const sz of [-1, 1])
        {
            body.box({ width: 0.1, height: height - 0.2, depth: 0.1, colour: TRIM, x: sx * width / 2, y: height / 2 + 0.1, z: sz * distance / 2 });
        }
    }

    // the roof: gable ends in the walls' colour, the eaves' fascia, two slopes overhanging, a ridge
    const span  = width / 2 + 0.35;
    const rise  = 0.42 * width + 0.2;
    const angle = Math.atan2(rise, span);
    const slope = Math.hypot(span, rise);
    const deep  = distance + 0.5;
    const peak  = rise * (width / 2) / span;

    for (const scale of [-1, 1])
    {
        body.tri(look.wall, [-width / 2, height, scale * distance / 2], [scale > 0 ? width / 2 : 0, scale > 0 ? height : height + peak, scale * distance / 2], [scale > 0 ? 0 : width / 2, scale > 0 ? height + peak : height, scale * distance / 2]);
    }

    body.box({ width: width + 0.75, height: 0.12, depth: distance + 0.55, colour: FASCIA, x: 0, y: height + 0.02, z: 0 });

    applyBox();

    function applyBox()
    {
        for (const scale2 of [-1, 1])
        {
            const nx = scale2 * Math.sin(angle);
            const ny = Math.cos(angle);
            const mx = scale2 * span / 2;
            const my = height + rise / 2;
            body.box({ width: slope + 0.14, height: 0.12, depth: deep + 0.1, colour: look.roof, x: mx + nx * 0.06, y: my + ny * 0.06, z: 0, rz: -scale2 * angle });

            // the tiles' rows, as lines across the slope
            for (let row = 1; row < HOUSE_ROW_LIMIT; row++)
            {
                const along = -slope / 2 + row * slope / 5;
                body.box({ width: 0.05, height: 0.03, depth: deep + 0.1, colour: shade(look.roof, 0.82), x: mx + scale2 * Math.cos(angle) * along + nx * 0.13, y: my - Math.sin(angle) * along + ny * 0.13, z: 0, rz: -scale2 * angle });
            }

            snow.box({ width: slope - 0.1, height: 0.08, depth: deep - 0.05, colour: C.snow, x: mx + nx * 0.17, y: my + ny * 0.17, z: 0, rz: -scale2 * angle });
        }

        body.box({ width: 0.16, height: 0.16, depth: deep + 0.16, colour: shade(look.roof, 0.75), x: 0, y: height + rise + 0.1, z: 0 });
        // the chimney: brick, its cap
        const cx = width * 0.18;
        const cz = -distance * 0.25;
        body.box({ width: 0.48, height: 1.5, depth: 0.48, colour: SHUTTER, x: cx, y: height + rise * (1 - cx / span) + 0.2, z: cz });
        body.box({ width: 0.62, height: 0.08, depth: 0.62, colour: shade(SHUTTER, 0.68), x: cx, y: height + rise * (1 - cx / span) + 0.98, z: cz });
        snow.box({ width: 0.58, height: 0.05, depth: 0.58, colour: C.snow, x: cx, y: height + rise * (1 - cx / span) + 1.04, z: cz });
        // the door, its frame and hood, and the step
        body.box({ width: 0.08, height: 1.75, depth: 0.95, colour: look.door, x: x0 - 0.03, y: 0.88, z: 0 });

        applyPane();

        function applyPane()
        {
            for (const scale3 of [-1, 1])
            {
                body.box({ width: 0.09, height: 1.86, depth: 0.09, colour: TRIM, x: x0 - 0.04, y: 0.93, z: scale3 * 0.52 });
            }

            body.box({ width: 0.22, height: 0.06, depth: 1.25, colour: FASCIA, x: x0 - 0.09, y: 1.94, z: 0 });
            body.box({ width: 0.34, height: 0.12, depth: 1.2, colour: 0xB4ADA6, x: x0 - 0.17, y: 0.06, z: 0 });

            // the windows: either side of the door, and one in each gable end, lit, in white frames with a glazing bar
            const pane = ({ x, z, across }: { x: number; z: number; across: boolean }) =>
            {
                const [fx, fz] = across ? [1.05, 0.06] : [0.06, 1.05];
                const [gx, gz] = across ? [0.9, 0.07] : [0.07, 0.9];
                body.box({ width: fx, height: 0.95, depth: fz, colour: TRIM, x, y: 1.35, z });
                glow.box({ width: gx, height: 0.8, depth: gz, colour: 0xFFD98A, x: across ? x : x - 0.01, y: 1.35, z: across ? z + Math.sign(z) * 0.01 : z });
                body.box({ width: across ? 0.05 : 0.08, height: 0.82, depth: across ? 0.08 : 0.05, colour: TRIM, x: across ? x : x - 0.02, y: 1.35, z: across ? z + Math.sign(z) * 0.02 : z });
            };

            for (const scale4 of [-1, 1])
            {
                if (distance > HOUSE_DISTANCE_THRESHOLD)
                {
                    pane({ x: x0 - 0.03, z: scale4 * (distance / 2 - 0.9), across: false });
                }
            }

            for (const scale5 of [-1, 1])
            {
                pane({ x: 0, z: scale5 * (distance / 2 + 0.03), across: true });
            }

            // a white picket fence along the front garden, like her yard's, open at the gate
            const fx = x0 - 1.7;

            for (const sgn of [-1, 1])
            {
                const z0  = sgn * 0.55;
                const z1  = sgn * (distance / 2 + 0.3);
                const len = Math.abs(z1 - z0);
                const mid = (z0 + z1) / 2;
                fence.box({ width: 0.05, height: 0.06, depth: len, colour: TRIM, x: fx, y: 0.42, z: mid });
                fence.box({ width: 0.05, height: 0.06, depth: len, colour: TRIM, x: fx, y: 0.2, z: mid });

                for (let index = 0; index <= Math.round(len / 0.35); index++)
                {
                    fence.box({ width: 0.08, height: 0.6, depth: 0.08, colour: TRIM, x: fx, y: 0.3, z: z0 + sgn * index * len / Math.round(len / 0.35) });
                }
            }
        }
    }
}

export function village(pine: (x: number, z: number, size: number) => void)
{
    // (the fences are painted in with the houses: one mesh for both)
    const body = new Paint();
    const into = { body, glow: new Paint(), snow: new Paint(), fence: body };
    const turn = new Quaternion();
    applyOne();

    function applyOne()
    {
        const up  = new Vector3(0, 1, 0);
        const one = new Vector3(1, 1, 1);
        // [z along the lane, which side (-1 west, facing east; 1 east, facing west), w, d, h, look]
        const HOUSES: [number, -1 | 1, number, number, number, number][] = [
            [-11.5, -1, 3.4, 4.6, 2.5, 0], [-5.2, -1, 3.8, 4.2, 2.7, 1], [0.6, -1, 3.2, 4.8, 2.4, 2], [12.2, -1, 3.6, 4.4, 2.6, 3], [18.6, -1, 3.4, 4.0, 2.5, 4], [24.4, -1, 3.8, 4.6, 2.7, 5],
            [-12.8, 1, 3.6, 4.4, 2.6, 4], [-6.6, 1, 3.2, 4.0, 2.4, 3], [-0.6, 1, 3.8, 4.8, 2.7, 0], [13.6, 1, 3.4, 4.6, 2.5, 1], [20.2, 1, 3.6, 4.2, 2.6, 2], [26, 1, 3.2, 4.4, 2.4, 5],
        ];

        applyPine();

        function applyPine()
        {
            for (const [z, side, width, distance, height, look] of HOUSES)
            {
                const x = laneX(z) + side * (LANE.w / 2 + 2.0 + width / 2);
                // its front (its own -x) to the lane
                house({ at: new Matrix4().compose(new Vector3(x, 0, z), turn.setFromAxisAngle(up, side < 0 ? Math.PI : 0), one), width, depth: distance, height, look: LOOKS[look], into });
                // a pine or two behind it
                pine(x + side * (width / 2 + 1.6), z - distance * 0.3, 0.9);

                if (look % 2)
                {
                    pine(x + side * (width / 2 + 2.4), z + distance * 0.35, 1.1);
                }
            }
        }

        // the chapel, at the junction, facing down her path: white, a slate roof, its tower at the front with a spire
        {
            const at                   = new Matrix4().compose(new Vector3(laneX(LINK.z) + LANE.w / 2 + 5.6, 0, LINK.z), turn.setFromAxisAngle(up, 0), one);
            const { body, glow, snow } = into;

            for (const paint of [body, glow, snow, into.fence])
            {
                paint.at = at;
            }

            const width2    = 6.2;
            const distance2 = 3.8;
            const height2   = 3.4;
            const rise      = 2.4;
            const span      = distance2 / 2 + 0.35;

            const applyApplySlope = () =>
            {
                const applySlope = () =>
                {
                    const angle = Math.atan2(rise, span);
                    const slope = Math.hypot(span, rise);
                    // (the chapel's ridge runs east and west: along its own x)
                    body.box({ width: width2, height: height2, depth: distance2, colour: C.paper, x: 0, y: height2 / 2, z: 0 });
                    body.box({ width: width2 + 0.08, height: 0.24, depth: distance2 + 0.08, colour: shade(C.paper, 0.78), x: 0, y: 0.12, z: 0 });

                    for (const scale of [-1, 1])
                    {
                        body.tri(C.paper, [scale * width2 / 2, height2, -distance2 / 2], [scale * width2 / 2, height2, distance2 / 2], [scale * width2 / 2, height2 + rise * (distance2 / 2) / span, 0]);
                    }

                    for (const scale2 of [-1, 1])
                    {
                        const nz = scale2 * Math.sin(angle);
                        const ny = Math.cos(angle);
                        // (a slope turned about x: built as a box turned about z, then swapped round with a quarter turn)
                        const matrix2 = new Matrix4().compose(new Vector3(0, height2 + rise / 2 + ny * 0.06, scale2 * span / 2 + nz * 0.06), new Quaternion().setFromEuler(new Euler(scale2 * angle, 0, 0)), new Vector3(width2 + 0.5, 0.12, slope + 0.14));

                        for (const [point, colour, lift] of [[body, C.slate, 0], [snow, C.snow, 0.11]] as const)
                        {
                            const save = point.at;
                            point.at = new Matrix4().multiplyMatrices(at, matrix2).multiply(new Matrix4().makeTranslation(0, lift / 0.12, 0));
                            point.box({ width: 1, height: 1, depth: 1, colour, x: 0, y: 0, z: 0 });
                            point.at = save;
                        }
                    }

                    body.box({ width: width2 + 0.4, height: 0.14, depth: distance2 + 0.4, colour: FASCIA, x: 0, y: height2 + 0.03, z: 0 });

                    // tall windows down its sides, lit
                    for (const scale3 of [-1, 1])
                    {
                        for (const x of [-1.6, 0, 1.6])
                        {
                            body.box({ width: 0.7, height: 1.7, depth: 0.06, colour: TRIM, x, y: 1.75, z: scale3 * (distance2 / 2 + 0.03) });
                            glow.box({ width: 0.56, height: 1.5, depth: 0.07, colour: 0xFFD98A, x, y: 1.75, z: scale3 * (distance2 / 2 + 0.035) });
                        }
                    }
                };

                applySlope();

                // the tower at its west end (towards her path), the door in its foot, a spire
                const tx = -width2 / 2 - 0.9;
                const tw = 1.8;
                const th = 6.6;
                body.box({ width: tw, height: th, depth: tw, colour: C.paper, x: tx, y: th / 2, z: 0 });
                body.box({ width: tw + 0.3, height: 0.16, depth: tw + 0.3, colour: FASCIA, x: tx, y: th, z: 0 });
                body.box({ width: 0.08, height: 2.0, depth: 1.0, colour: C.timber, x: tx - tw / 2 - 0.03, y: 1.0, z: 0 });

                for (const scale4 of [-1, 1])
                {
                    body.box({ width: 0.09, height: 2.1, depth: 0.09, colour: TRIM, x: tx - tw / 2 - 0.04, y: 1.05, z: scale4 * 0.55 });
                }

                body.box({ width: 0.06, height: 0.8, depth: 0.5, colour: TRIM, x: tx - tw / 2 - 0.03, y: 4.9, z: 0 });
                glow.box({ width: 0.07, height: 0.65, depth: 0.36, colour: 0xFFD98A, x: tx - tw / 2 - 0.04, y: 4.9, z: 0 });
                // the spire: four faces up to a point
                const sy                     = th + 0.08;
                const sh                     = 3.2;
                const radius                 = tw / 2 + 0.12;
                const c4: [number, number][] = [[-radius, -radius], [radius, -radius], [radius, radius], [-radius, radius]];

                for (let i = 0; i < VILLAGE_STEP_COUNT; i++)
                {
                    const [ax, az] = c4[i];
                    const [bx, bz] = c4[(i + 1) % 4];
                    body.tri(C.slate, [tx + ax, sy, az], [tx, sy + sh, 0], [tx + bx, sy, bz]);
                }
            };

            applyApplySlope();
        }
    }

    // the lane, and her path carried on to it: packed snow, then earth, like her path
    const lane: number[] = [];

    const strip = (pts: [number, number][], width3: number) =>
    {
        for (let i = 0; i < pts.length - 1; i++)
        {
            const [x0, z0] = pts[i];
            const [x1, z1] = pts[i + 1];
            const len      = Math.hypot(x1 - x0, z1 - z0);
            const nx       = -(z1 - z0) / len * width3 / 2;
            const nz       = (x1 - x0) / len * width3 / 2;
            lane.push(x0 - nx, 0, z0 - nz, x0 + nx, 0, z0 + nz, x1 + nx, 0, z1 + nz, x0 - nx, 0, z0 - nz, x1 + nx, 0, z1 + nz, x1 - nx, 0, z1 - nz);
        }
    };

    const along: [number, number][] = [];

    return finishLaneGeo();

    function finishLaneGeo()
    {
        for (let z = LANE.z0; z <= LANE.z1; z += 1)
        {
            along.push([laneX(z), z]);
        }

        strip(along, LANE.w);
        strip([[LINK.x0, LINK.z], [laneX(LINK.z), LINK.z]], LINK.w);
        // (wound either way: drawn from both sides, so it shows however a strip runs)
        const laneGeo = new BufferGeometry();
        laneGeo.setAttribute('position', new Float32BufferAttribute(lane, 3));
        laneGeo.setAttribute('normal', new Float32BufferAttribute(lane.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
        const laneMat = seasonal(PAL.path);
        laneMat.side = DoubleSide;
        const laneMesh = new Mesh(laneGeo, laneMat);
        laneMesh.position.y = 0.004;

        const group = new Group();
        group.add(
            // (both sides: the gable ends and the spire are wound either way)
            new Mesh(into.body.geometry(), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })),
            new Mesh(into.glow.geometry(), new MeshBasicMaterial({ color: 0xFFD98A })),
            seasonLayer(new Mesh(into.snow.geometry(), new MeshLambertMaterial({ color: C.snow })), SNOWY),
            laneMesh,
        );

        return group;
    }
}
