import {
    BufferAttribute, BufferGeometry, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Shape, SphereGeometry,
    Vector2, Vector3, type Path,
} from 'three';
import type { Person } from './characters';
import { Build, K, mix, quietly, rbox, shade, tube } from './kit';

const KITCHEN_LINE_COLOR_VALUE    = 0xFFD24A;
const REGISTER_DESK_BUILD_COUNT   = 4;
const REGISTER_DESK_BUILD_COUNT_2 = 3;
const COLOR_BUILD_COUNT           = 3;

const CLOCKWISE = true;

const STEEL      = 0xB8C4CC;
const STEEL_TOP  = 0xE9EEF2;
const CHROME     = 0xD5DEE5;
const WOOD       = 0xB5774A;
const HINOKI     = 0xE9D9C0;
const KNIFE_GRIP = 0x4A2F22;

function stadium(path: Path, loser: number, radius: number)
{
    path.moveTo(-loser, -radius);
    path.lineTo(loser, -radius);
    path.absarc(loser, 0, radius, -Math.PI / 2, Math.PI / 2, !CLOCKWISE);
    path.lineTo(-loser, radius);
    path.absarc(-loser, 0, radius, Math.PI / 2, Math.PI * 1.5, !CLOCKWISE);
}

function ring({ loser, r0, r1, y0, y1, bevel = 0 }: { loser: number; r0: number; r1: number; y0: number; y1: number; bevel?: number })
{
    const shape = new Shape();
    stadium(shape, loser, r1);
    const hole = new Shape();
    stadium(hole, loser, r0);
    shape.holes.push(hole);

    return new ExtrudeGeometry(shape, {
        depth:          y1 - y0 - bevel * 2, curveSegments:  18, bevelEnabled:   bevel > 0, bevelThickness: bevel, bevelSize:      bevel,
        bevelOffset:    -bevel, bevelSegments:  2,
    });
}

const flat: [number, number, number] = [-Math.PI / 2, 0, 0];

export function sushiBar({ loser, rIn, rOut, height, beltR, beltHalf, fy }: { loser: number; rIn: number; rOut: number; height: number; beltR: number; beltHalf: number; fy: number })
{
    const build = new Build();
    const body  = 0x7A3B2E;
    const top   = HINOKI;
    const add   = ({ r0, r1, y0, y1, color, bevel = 0 }: { r0: number; r1: number; y0: number; y1: number; color: number; bevel?: number }) =>
        build.add({ geo: ring({ loser, r0, r1, y0, y1, bevel }), color, x: 0, y: fy + y0 + bevel, z: 0, rot: flat });
    // kick plate, set back a little under the body
    add({ r0: rIn + 0.04, r1: rOut - 0.04, y0: 0, y1: 0.11, color: 0x3A2420 });
    add({ r0: rIn, r1: rOut, y0: 0.1, y1: height - 0.04, color: body, bevel: 0.015 });
    // panels between the seats on the straights, and round the ends
    const trim = shade(body, 1.22);
    const th   = height - 0.26;
    const ty   = fy + 0.15 + th / 2;

    for (let x = -loser + 0.525; x < loser; x += 1.05)
    {
        for (const scale of [-1, 1])
        {
            build.add({ geo: rbox({ width: 0.05, height: th, depth: 0.03, radius: 0.012 }), color: trim, x, y: ty, z: scale * (rOut + 0.008) });
        }
    }

    addShade();

    return build;

    function addShade()
    {
        for (const scale2 of [-1, 1])
        {
            for (const angle of [-Math.PI / 3, 0, Math.PI / 3])
            {
                const radius = rOut + 0.008;
                build.add({ geo: rbox({ width: 0.05, height: th, depth: 0.03, radius: 0.012 }), color: trim, x: scale2 * (loser + Math.cos(angle) * radius), y: ty, z: Math.sin(angle) * radius, rot: [0, scale2 * Math.PI / 2 - angle * scale2, 0] });
            }
        }

        // a rail just over the kick plate
        add({ r0: rOut - 0.005, r1: rOut + 0.01, y0: 0.13, y1: 0.17, color: shade(body, 0.8), bevel: 0.006 });
        // the counter top: cream, with a rounded wood lip round the outside and a thin one on the chefs' side
        add({ r0: rIn + 0.03, r1: rOut - 0.08, y0: height - 0.05, y1: height, color: top });
        add({ r0: rOut - 0.09, r1: rOut + 0.03, y0: height - 0.07, y1: height, color: WOOD, bevel: 0.015 });
        add({ r0: rIn - 0.01, r1: rIn + 0.04, y0: height - 0.06, y1: height, color: WOOD, bevel: 0.012 });
        // the belt's channel: a dark bed between two steel rails
        add({ r0: beltR - beltHalf, r1: beltR + beltHalf, y0: height - 0.01, y1: height + 0.003, color: 0x26323B });

        for (const scale3 of [-1, 1])
        {
            const radius2 = beltR + scale3 * (beltHalf + 0.017);
            add({ r0: radius2 - 0.017, r1: radius2 + 0.017, y0: height - 0.01, y1: height + 0.03, color: CHROME, bevel: 0.007 });
        }
    }
}

export function beltSlat(len: number, width: number)
{
    const build = new Build();
    build.add({ geo: rbox({ width: len, height: 0.01, depth: width - 0.03, radius: 0.004 }), color: 0x3C4C58, x: 0, y: 0, z: 0 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: len * 0.8, height: 0.012, depth: 0.022, radius: 0.005 }), color: 0x8A99A6, x: 0, y: -0.001, z: scale * (width / 2 - 0.012) });
    }

    return build;
}

export function kitchenLine({ width, depth: distance, height, fy }: { width: number; depth: number; height: number; fy: number })
{
    const build = new Build();
    const fine  = new Build();
    build.add({ geo: rbox({ width: width - 0.1, height: 0.08, depth: distance - 0.1, radius: 0.02 }), color: shade(STEEL, 0.55), x: 0, y: fy + 0.04, z: 0 });
    build.add({ geo: rbox({ width, height: height - 0.08, depth: distance, radius: 0.03 }), color: STEEL, x: 0, y: fy + 0.08 + (height - 0.08) / 2, z: 0 });
    const count2 = Math.round(width);
    const dw     = width / count2;

    buildFixtures();

    fine.add({ geo: rbox({ width: 0.36, height: 0.006, depth: 0.035, radius: 0.003 }), color: CHROME, x: 4.55, y: fy + height + 0.078, z: 0.24, rot: [0, 0.12, 0] });
    fine.add({ geo: rbox({ width: 0.15, height: 0.022, depth: 0.026, radius: 0.009 }), color: KNIFE_GRIP, x: 4.31, y: fy + height + 0.086, z: 0.27, rot: [0, 0.12, 0] });

    return { b: build, fine };

    function buildFixtures()
    {
        for (let i = 0; i < count2; i++)
        {
            for (const scale of [-1, 1])
            {
                const x = -width / 2 + dw * (i + 0.5);
                const z = scale * (distance / 2 + 0.008);
                build.add({ geo: rbox({ width: dw - 0.08, height: height - 0.26, depth: 0.02, radius: 0.01 }), color: shade(STEEL, 1.07), x, y: fy + 0.13 + (height - 0.26) / 2, z });
                // a bar handle on two little posts, near the top of each door
                fine.add({ geo: rbox({ width: dw * 0.36, height: 0.022, depth: 0.022, radius: 0.009 }), color: CHROME, x, y: fy + height - 0.17, z: z + scale * 0.035 });

                for (const entry of [-1, 1])
                {
                    fine.add({ geo: tube({ top: 0.008, bottom: 0.008, height: 0.03, sides: 6 }), color: CHROME, x: x + entry * dw * 0.15, y: fy + height - 0.17, z: z + scale * 0.017, rot: [Math.PI / 2, 0, 0] });
                }
            }
        }

        build.add({ geo: rbox({ width: width + 0.06, height: 0.05, depth: distance + 0.06, radius: 0.02 }), color: STEEL_TOP, x: 0, y: fy + height + 0.01, z: 0 });

        addFine();

        // the chopping board under the tuna, with the end grain darker, and a long knife in front of the fish
        build.add({ geo: rbox({ width: 1.5, height: 0.05, depth: 0.6, radius: 0.018 }), color: HINOKI, x: 4.9, y: fy + height + 0.05, z: 0 });

        for (const scale4 of [-1, 1])
        {
            fine.add({ geo: rbox({ width: 0.04, height: 0.052, depth: 0.6, radius: 0.012 }), color: shade(HINOKI, 0.88), x: 4.9 + scale4 * 0.73, y: fy + height + 0.05, z: 0 });
        }

        function addFine()
        {
            for (const scale2 of [-1, 1])
            {
                fine.add({ geo: rbox({ width: width + 0.04, height: 0.012, depth: 0.02, radius: 0.005 }), color: shade(STEEL_TOP, 0.92), x: 0, y: fy + height + 0.038, z: scale2 * (distance / 2 + 0.015) });
            }

            // the glass case: steel corners and rim, a tray of crushed ice, the fish laid on it
            const gy = fy + height + 0.04;
            const gh = 0.42;
            const gw = 2.4;
            const gd = 0.7;
            build.add({ geo: rbox({ width: gw + 0.04, height: 0.025, depth: gd + 0.04, radius: 0.01 }), color: CHROME, x: 0, y: fy + height + 0.045, z: 0 });

            for (const sx of [-1, 1])
            {
                for (const sz of [-1, 1])
                {
                    fine.add({ geo: tube({ top: 0.014, bottom: 0.014, height: gh, sides: 6 }), color: CHROME, x: sx * gw / 2, y: gy + gh / 2, z: sz * gd / 2 });
                }
            }

            for (const scale3 of [-1, 1])
            {
                fine.add({ geo: rbox({ width: gw + 0.03, height: 0.025, depth: 0.025, radius: 0.01 }), color: CHROME, x: 0, y: gy + gh, z: scale3 * gd / 2 });
                fine.add({ geo: rbox({ width: 0.025, height: 0.025, depth: gd + 0.03, radius: 0.01 }), color: CHROME, x: scale3 * gw / 2, y: gy + gh, z: 0 });
            }

            build.add({ geo: rbox({ width: gw - 0.1, height: 0.02, depth: gd - 0.18, radius: 0.008 }), color: 0xF2F8FB, x: 0, y: fy + height + 0.065, z: 0 });
            [0xFF8A5C, 0xD8394B, 0xFFD24A, 0xFF8A5C, 0xD8394B, 0xFFD24A].forEach((color, i) =>
            {
                const x = -0.95 + i * 0.38;
                const y = fy + height + 0.07;
                build.add({ geo: rbox({ width: 0.32, height: 0.06, depth: 0.24, radius: 0.015 }), color, x, y, z: 0 });

                if (color === KITCHEN_LINE_COLOR_VALUE)
                {
                    fine.add({ geo: rbox({ width: 0.07, height: 0.064, depth: 0.244, radius: 0.012 }), color: 0x1F3A2A, x, y, z: 0 });
                }
                else
                {
                    for (const factor of [-1, 0, 1])
                    {
                        fine.add({ geo: rbox({ width: 0.01, height: 0.004, depth: 0.2, radius: 0.002 }), color: mix(color, 0xFFFFFF, 0.45), x: x + factor * 0.085, y: y + 0.03, z: 0, rot: [0, 0.4, 0] });
                    }
                }

                // a little price tag in front of each
                fine.add({ geo: rbox({ width: 0.1, height: 0.05, depth: 0.008, radius: 0.004 }), color: 0xFFFDF5, x, y: y + 0.0, z: 0.19, rot: [-0.3, 0, 0] });
                fine.add({ geo: K.dot, color: 0xC0392B, x: x - 0.025, y: y + 0.005, z: 0.195, rot: null, scale: 0.01 });
            });

            // the rice cookers, their fronts to the cooks
            for (const x of [-5.3, -4.4])
            {
                const addBody = () =>
                {
                    const y0   = fy + height + 0.02;
                    const body = 0x9AA9B4;
                    const lid  = 0x5B6B78;
                    build.add({ geo: tube({ top: 0.38, bottom: 0.34, height: 0.5, sides: 16 }), color: body, x, y: y0 + 0.25, z: 0 });
                    build.add({ geo: tube({ top: 0.385, bottom: 0.385, height: 0.04, sides: 16 }), color: shade(body, 1.1), x, y: y0 + 0.44, z: 0 });
                    build.add({ geo: tube({ top: 0.33, bottom: 0.3, height: 0.03, sides: 16 }), color: shade(body, 0.6), x, y: y0 + 0.005, z: 0 });
                    build.add({ geo: tube({ top: 0.4, bottom: 0.4, height: 0.05, sides: 16 }), color: lid, x, y: y0 + 0.53, z: 0 });
                    build.add({ geo: K.dome, color: shade(lid, 1.12), x, y: y0 + 0.55, z: 0, rot: null, scale: [0.36, 0.07, 0.36] });
                    // the lid's handle, and its steam vent
                    build.add({ geo: rbox({ width: 0.2, height: 0.03, depth: 0.05, radius: 0.012 }), color: 0x2C3A47, x, y: y0 + 0.66, z: 0 });

                    for (const entry2 of [-1, 1])
                    {
                        build.add({ geo: rbox({ width: 0.03, height: 0.05, depth: 0.04, radius: 0.01 }), color: 0x2C3A47, x: x + entry2 * 0.08, y: y0 + 0.63, z: 0 });
                    }

                    fine.add({ geo: tube({ top: 0.03, bottom: 0.035, height: 0.025, sides: 8 }), color: 0x2C3A47, x: x + 0.2, y: y0 + 0.6, z: -0.06 });

                    // carrying handles at the sides
                    for (const entry3 of [-1, 1])
                    {
                        fine.add({ geo: rbox({ width: 0.04, height: 0.03, depth: 0.16, radius: 0.01 }), color: 0x2C3A47, x: x + entry3 * 0.39, y: y0 + 0.4, z: 0 });
                    }

                    // the control panel: a little screen and two buttons
                    const pz = 0.358;
                    const py = y0 + 0.22;
                    fine.add({ geo: rbox({ width: 0.22, height: 0.13, depth: 0.02, radius: 0.008 }), color: 0x2C3A47, x, y: py, z: pz, rot: [-0.08, 0, 0] });
                    fine.add({ geo: rbox({ width: 0.12, height: 0.035, depth: 0.01, radius: 0.004 }), color: 0xBFF3E8, x, y: py + 0.03, z: pz + 0.009, rot: [-0.08, 0, 0] });
                    fine.add({ geo: K.dot, color: 0x5BC26B, x: x - 0.04, y: py - 0.03, z: pz + 0.012, rot: null, scale: [0.02, 0.02, 0.01] });
                    fine.add({ geo: K.dot, color: 0xF2A33D, x: x + 0.04, y: py - 0.03, z: pz + 0.012, rot: null, scale: [0.02, 0.02, 0.01] });
                };

                addBody();
            }
        }
    }
}

export function registerDesk({ width, distance, fy, tx }: { width: number; distance: number; fy: number; tx: number })
{
    const build = new Build();
    const red   = 0x8E2B2B;
    const gold  = 0xF2C14E;
    const till  = 0x22303C;
    build.add({ geo: rbox({ width: width - 0.06, height: 0.08, depth: distance - 0.06, radius: 0.02 }), color: shade(red, 0.55), x: 0, y: fy + 0.04, z: 0 });
    build.add({ geo: rbox({ width, height: 0.72, depth: distance, radius: 0.03 }), color: red, x: 0, y: fy + 0.44, z: 0 });

    for (const scale of [-1, 1])
    {
        for (const entry of [-1, 1])
        {
            build.add({ geo: rbox({ width: width / 2 - 0.12, height: 0.5, depth: 0.02, radius: 0.015 }), color: shade(red, 1.15), x: entry * width / 4, y: fy + 0.43, z: scale * (distance / 2 + 0.006) });
        }
    }

    build.add({ geo: rbox({ width: width + 0.04, height: 0.05, depth: distance + 0.04, radius: 0.018 }), color: gold, x: 0, y: fy + 0.82, z: 0 });

    for (const scale2 of [-1, 1])
    {
        build.add({ geo: K.dot, color: gold, x: 0, y: fy + 0.43, z: scale2 * (distance / 2 + 0.02), rot: null, scale: [0.035, 0.035, 0.012] });
    }

    // the till: its drawer, a sloping keypad, and a screen at the back facing the same way
    const y = fy + 0.845;
    build.add({ geo: rbox({ width: 0.4, height: 0.13, depth: 0.3, radius: 0.02 }), color: till, x: tx, y: y + 0.065, z: 0 });
    build.add({ geo: rbox({ width: 0.36, height: 0.006, depth: 0.01, radius: 0.003 }), color: shade(till, 1.8), x: tx, y: y + 0.05, z: 0.151 });
    build.add({ geo: rbox({ width: 0.08, height: 0.016, depth: 0.014, radius: 0.006 }), color: CHROME, x: tx, y: y + 0.075, z: 0.156 });
    build.add({ geo: rbox({ width: 0.34, height: 0.05, depth: 0.15, radius: 0.015 }), color: shade(till, 1.25), x: tx, y: y + 0.15, z: 0.05, rot: [0.35, 0, 0] });

    addRegisterDesk();

    return build;

    function addRegisterDesk()
    {
        for (let i = 0; i < REGISTER_DESK_BUILD_COUNT; i++)
        {
            for (let j = 0; j < REGISTER_DESK_BUILD_COUNT_2; j++)
            {
                const chooseColor = () =>
                {
                    if (i === COLOR_BUILD_COUNT && j === 2)
                    {
                        return 0x5BC26B;
                    }

                    if (i === COLOR_BUILD_COUNT && j === 0)
                    {
                        return 0xE0392B;
                    }

                    return 0xE8EEF2;
                };

                const color = chooseColor();
                // laid on the keypad's slope: its top is 0.025 over its middle, and falls 0.365 for each step toward the front
                const kz = -0.045 + j * 0.045;
                build.add({ geo: rbox({ width: 0.045, height: 0.012, depth: 0.03, radius: 0.004 }), color, x: tx - 0.07 + i * 0.047, y: y + 0.15 + 0.029 - kz * 0.365, z: 0.05 + kz, rot: [0.35, 0, 0] });
            }
        }

        build.add({ geo: rbox({ width: 0.3, height: 0.13, depth: 0.05, radius: 0.015 }), color: till, x: tx, y: y + 0.235, z: -0.1, rot: [-0.15, 0, 0] });
        build.add({ geo: rbox({ width: 0.24, height: 0.08, depth: 0.01, radius: 0.005 }), color: 0x7FE0C0, x: tx, y: y + 0.24, z: -0.072, rot: [-0.15, 0, 0] });
        // a roll of receipt paper
        build.add({ geo: tube({ top: 0.03, bottom: 0.03, height: 0.06, sides: 10 }), color: 0xFFFDF5, x: tx - 0.15, y: y + 0.16, z: -0.08, rot: [0, 0, Math.PI / 2] });
    }
}

export function stool()
{
    const build = new Build();
    const leg   = 0x2C3A47;
    const red   = 0xC0392B;
    build.add({ geo: tube({ top: 0.15, bottom: 0.18, height: 0.03, sides: 14 }), color: leg, x: 0, y: 0.015, z: 0 });
    build.add({ geo: K.dome, color: shade(leg, 1.2), x: 0, y: 0.03, z: 0, rot: null, scale: [0.07, 0.025, 0.07] });
    build.add({ geo: tube({ top: 0.042, bottom: 0.05, height: 0.42, sides: 8 }), color: leg, x: 0, y: 0.24, z: 0 });
    build.add({ geo: K.ring, color: shade(leg, 1.9), x: 0, y: 0.2, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.16, 0.16, 0.14] });

    for (const radius of [0, Math.PI / 2])
    {
        build.add({ geo: tube({ top: 0.01, bottom: 0.01, height: 0.3, sides: 6 }), color: shade(leg, 1.9), x: 0, y: 0.2, z: 0, rot: [0, radius, Math.PI / 2] });
    }

    build.add({ geo: tube({ top: 0.2, bottom: 0.16, height: 0.035, sides: 14 }), color: shade(leg, 1.3), x: 0, y: 0.47, z: 0 });
    build.add({ geo: tube({ top: 0.22, bottom: 0.22, height: 0.05, sides: 16 }), color: red, x: 0, y: 0.5, z: 0 });
    build.add({ geo: K.dome, color: shade(red, 1.08), x: 0, y: 0.523, z: 0, rot: null, scale: [0.205, 0.022, 0.205] });
    build.add({ geo: K.ring, color: shade(red, 0.8), x: 0, y: 0.522, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.214, 0.214, 0.12] });

    return build;
}

export function chefBoard()
{
    const build = new Build();
    build.add({ geo: rbox({ width: 0.5, height: 0.04, depth: 0.22, radius: 0.012 }), color: HINOKI, x: 0, y: 0, z: 0 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.025, height: 0.042, depth: 0.22, radius: 0.008 }), color: shade(HINOKI, 0.88), x: scale * 0.235, y: 0, z: 0 });
    }

    build.add({ geo: rbox({ width: 0.17, height: 0.005, depth: 0.024, radius: 0.002 }), color: CHROME, x: 0.02, y: 0.023, z: -0.085 });
    build.add({ geo: rbox({ width: 0.08, height: 0.016, depth: 0.02, radius: 0.007 }), color: KNIFE_GRIP, x: -0.1, y: 0.027, z: -0.085 });

    return build;
}

const PLEATED = quietly(() =>
{
    const count2   = 20;
    const geometry = new CylinderGeometry(1, 1, 1, count2, 1, true);
    const point    = geometry.attributes.position;

    for (let i = 0; i < point.count; i++)
    {
        const factor = (i % (count2 + 1)) % 2 ? 0.9 : 1;
        point.setX(i, point.getX(i) * factor);
        point.setZ(i, point.getZ(i) * factor);
    }

    geometry.computeVertexNormals();

    return geometry;
});

const PUFF = quietly(() =>
{
    const geometry = new SphereGeometry(1, 20, 9);
    const point    = geometry.attributes.position;
    const vector   = new Vector3();

    for (let i = 0; i < point.count; i++)
    {
        vector.fromBufferAttribute(point, i);
        const lobe = 1 + 0.08 * Math.cos(Math.atan2(vector.z, vector.x) * 10) * Math.max(0, 1 - Math.abs(vector.y - 0.1) * 1.4);
        point.setXYZ(i, vector.x * lobe, vector.y, vector.z * lobe);
    }

    geometry.computeVertexNormals();

    return geometry;
});

// Pleats a chef's toque on High (the band and puff keep their size, place and growing: only their shape changes).
export function pleatToque(person: Person)
{
    person.pleat(PLEATED, PUFF);
}

export function roundSlice({ radius, height, second, seg = 14 }: { radius: number; height: number; second: number; seg?: number })
{
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[]  = [];

    const vert = ({ x, y, z, nx, ny, nz, progress, value }: { x: number; y: number; z: number; nx: number; ny: number; nz: number; progress: number; value: number }) =>
    {
        pos.push(x, y, z);
        const distance = Math.hypot(nx, ny, nz);
        nor.push(nx / distance, ny / distance, nz / distance);
        uv.push(progress, value);

        return pos.length / 3 - 1;
    };

    // a ring of seg + 1 vertices (the last on top of the first, for the texture's seam)
    const ringAt = ({ rad, y, ny, side, cap }: { rad: number; y: number; ny: number; side: boolean; cap: number }) =>
    {
        const ids: number[] = [];

        for (let j = 0; j <= seg; j++)
        {
            const angle  = j / seg * Math.PI * 2;
            const cosine = Math.cos(angle);
            const sine   = Math.sin(angle);
            const out    = Math.abs(ny) < 1 ? 1 : 0;
            const ur     = side ? 0 : cap;

            const chooseValue = (): number =>
            {
                if (side)
                {
                    if (y > 0)
                    {
                        return 1;
                    }

                    return 0;
                }

                return 0.5 + sine * ur * Math.sign(y);
            };

            ids.push(vert({ x: rad * sine, y, z: rad * cosine, nx: sine * out, ny, nz: cosine * out, progress: side ? j / seg : 0.5 + cosine * ur, value: chooseValue() }));
        }

        return ids;
    };

    const groups: number[][] = [[], [], []];

    addQuad();

    const index: number[] = [];
    const geo             = new BufferGeometry();
    // each triangle turned to face outward (the way its vertices' normals point)
    const compute  = (i: number) => new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const compute2 = (i: number) => new Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    groups.forEach((tris, index2) =>
    {
        const start = index.length;

        for (let index3 = 0; index3 < tris.length; index3 += 3)
        {
            const [first, b2, color] = [tris[index3], tris[index3 + 1], tris[index3 + 2]];
            const face               = compute(b2).sub(compute(first)).cross(compute(color).sub(compute(first)));

            if (face.dot(compute2(first).add(compute2(b2)).add(compute2(color))) < 0)
            {
                index.push(first, color, b2);
            }
            else
            {
                index.push(first, b2, color);
            }
        }

        geo.addGroup(start, index.length - start, index2);
    });
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);

    return geo;

    function addQuad()
    {
        const quad = (group: number, first: number[], b2: number[]) =>
        {
            for (let j = 0; j < seg; j++)
            {
                groups[group].push(first[j], b2[j], first[j + 1], first[j + 1], b2[j], b2[j + 1]);
            }
        };

        const capUv = (rad: number) => rad / radius * 0.5;
        const edge  = 0.47;
        // side: straight down between the roundings
        quad(0, ringAt({ rad: radius, y: height / 2 - second, ny: 0, side: true, cap: 0 }), ringAt({ rad: radius, y: -height / 2 + second, ny: 0, side: true, cap: 0 }));

        // top and bottom: the cap, then the rounding out to the side
        for (const [group, sy] of [[1, 1], [2, -1]] as const)
        {
            const mid   = vert({ x: 0, y: sy * height / 2, z: 0, nx: 0, ny: sy, nz: 0, progress: 0.5, value: 0.5 });
            const inner = ringAt({ rad: radius - second, y: sy * height / 2, ny: sy, side: false, cap: capUv(radius - second) });
            const outer = ringAt({ rad: radius, y: sy * (height / 2 - second), ny: sy * 0.9, side: false, cap: edge });

            for (let j = 0; j < seg; j++)
            {
                groups[group].push(mid, inner[j], inner[j + 1]);
            }

            quad(group, inner, outer);
        }
    }
}

const lathe = (pts: number[][], seg = 16) => new LatheGeometry(pts.map(([radius, y]) => new Vector2(radius, y)), seg);

export function plate(color: number, line: number)
{
    const build = new Build();
    const y0    = -0.0175;
    const y1    = 0.0175;
    build.add({ geo: lathe([[0, y0 + 0.006], [0.118, y0 + 0.006], [0.12, y0], [0.14, y0], [0.15, y0 + 0.008]]), color: shade(color, 0.9), x: 0, y: 0, z: 0 });
    build.add({ geo: lathe([[0.15, y0 + 0.008], [0.198, y1 - 0.007], [0.2, y1 - 0.002]]), color, x: 0, y: 0, z: 0 });
    build.add({ geo: lathe([[0.2, y1 - 0.002], [0.196, y1], [0.19, y1]]), color, x: 0, y: 0, z: 0 });
    build.add({ geo: lathe([[0.19, y1], [0.18, y1]], 16), color: line, x: 0, y: 0, z: 0 });
    build.add({ geo: lathe([[0.18, y1], [0.16, y1 - 0.004], [0.14, y1 - 0.007], [0, y1 - 0.007]]), color, x: 0, y: 0, z: 0 });

    return build;
}

// A slice of fish for nigiri: a ball flattened to a slice, with enough sides to keep its outline smooth.
const SLICE = quietly(() => new SphereGeometry(1, 12, 4));

export function nigiri(tops: number[])
{
    const build = new Build();
    tops.forEach((top2, i) =>
    {
        const x = (i - (tops.length - 1) / 2) * 0.11;
        build.add({ geo: K.dot, color: 0xFFFDF5, x, y: 0.045, z: 0, rot: null, scale: [0.047, 0.03, 0.074] });
        build.add({ geo: SLICE, color: top2, x, y: 0.076, z: 0, rot: null, scale: [0.053, 0.018, 0.09] });
    });

    return build;
}

export const boxTray = () => new Build().add({ geo: rbox({ width: 0.34, height: 0.08, depth: 0.26, radius: 0.014 }), color: 0x22262B, x: 0, y: 0, z: 0 });

export function boxLid(color: number, band: number, seal: number)
{
    const build = new Build();
    build.add({ geo: rbox({ width: 0.35, height: 0.025, depth: 0.27, radius: 0.009 }), color, x: 0, y: 0, z: 0 });
    build.add({ geo: rbox({ width: 0.07, height: 0.004, depth: 0.274, radius: 0.0015 }), color: band, x: 0.06, y: 0.012, z: 0 });

    for (const scale of [-1, 1])
    {
        build.add({ geo: rbox({ width: 0.07, height: 0.085, depth: 0.004, radius: 0.0015 }), color: band, x: 0.06, y: -0.045, z: scale * 0.135 });
    }

    build.add({ geo: K.dot, color: seal, x: 0.06, y: 0.014, z: 0, rot: null, scale: [0.018, 0.004, 0.018] });

    return build;
}
