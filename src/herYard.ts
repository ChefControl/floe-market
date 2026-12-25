import { BoxGeometry, ExtrudeGeometry, Group, type Matrix4, Mesh, MeshBasicMaterial, type Object3D, Shape } from 'three';
import { HER_DOOR, HER_WALL, RAIN_PAD } from './ecs/home';
import { chimney } from './fx';
import { at, Build, detail, pack, quietly, seasonLayer } from './kit';
import { HOUSE_PATH_Z, YARD } from './layout';
import { house, type Lit, mailbox, picketFence, streetLamp } from './propsWorld';
import { bake, G, mat, mesh, type Part, scene } from './render';
import { seasonal, shelter } from './season';
import { FY, V } from './util';
import { treeGroup } from './world';

const BUILD_THRESHOLD = 0.6;
const FREE_THRESHOLD  = 0.1;

const HOUSE = { ...HER_DOOR, w: 4, d: 5.6, h: 2.5 };

const roofMat = seasonal([0xF7FAFC, 0xB0574F, 0xB0574F, 0xB0574F]);

// ---------- the house and the yard ----------
function build()
{
    // Everything but the lawn and the trees, as it's drawn on Low (a High version is built beside it, below).
    const low: Object3D[] = [];

    const put = (...object: Object3D[]) =>
    {
        low.push(...object);
    };

    // Low picket fence around the yard, open where the path comes in.
    addGable();

    function addGable()
    {
        const fx  = YARD.x0 - 0.45;
        const fz0 = YARD.z0 - 0.45;
        const fz1 = YARD.z1 + 0.45;
        // baked: the pickets (which cast shadows) in one mesh, the rails (which don't) in another
        const pickets: Part[] = [];
        addPicket();

        // The house: rose walls, a gable roof (snowy in winter), a red door, and her windows, lit.
        const { x, z, w, d, h } = HOUSE;
        put(mesh({ geo: new BoxGeometry(w, h, d), material: 0xE7B3AC, x, y: FY + h / 2, z, cast: true }));
        const gable = new Shape();
        gable.moveTo(-w / 2 - 0.35, 0);
        gable.lineTo(0, 1.6);
        gable.lineTo(w / 2 + 0.35, 0);
        gable.closePath();
        const roofGeo = new ExtrudeGeometry(gable, { depth: d + 0.5, bevelEnabled: false });
        roofGeo.translate(0, 0, -(d + 0.5) / 2);
        put(mesh({ geo: roofGeo, material: [mat(0xE7B3AC), roofMat], x, y: FY + h, z, cast: true }));
        put(mesh({ geo: new BoxGeometry(w + 0.75, 0.12, d + 0.55), material: 0x8E4B45, x, y: FY + h + 0.02, z, cast: true }));
        addAttic();

        function addPicket()
        {
            const rails: Part[] = [];
            const picketGeo     = new BoxGeometry(0.08, 0.6, 0.08);
            const picket        = (x: number, z: number) => pickets.push({ geo: picketGeo, at: [x, FY + 0.3, z] });

            for (let z = fz0; z <= fz1 + 0.01; z += 0.35)
            {
                if (Math.abs(z - HOUSE_PATH_Z) > BUILD_THRESHOLD)
                {
                    picket(fx, z);
                }
            }

            for (let x = fx + 0.35; x < HER_WALL; x += 0.35)
            {
                picket(x, fz0);
                picket(x, fz1);
            }

            for (const [z0, z1] of [[fz0, HOUSE_PATH_Z - 0.6], [HOUSE_PATH_Z + 0.6, fz1]])
            {
                rails.push({ geo: new BoxGeometry(0.05, 0.06, z1 - z0), at: [fx, FY + 0.42, (z0 + z1) / 2] });
            }

            for (const z of [fz0, fz1])
            {
                rails.push({ geo: new BoxGeometry(HER_WALL - fx, 0.06, 0.05), at: [(fx + HER_WALL) / 2, FY + 0.42, z] });
            }

            put(mesh({ geo: bake(pickets), material: 0xFFFFFF, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(rails), material: 0xFFFFFF }));
        }

        function addAttic()
        {
            put(mesh({ geo: new BoxGeometry(0.5, 1.1, 0.5), material: 0x9C5A50, x: x + 0.8, y: FY + h + 1.1, z: z - 1.4, cast: true }));
            put(mesh({ geo: new BoxGeometry(0.08, 1.75, 0.95), material: 0x8E2B2B, x: HER_WALL - 0.03, y: FY + 0.88, z }));
            const knob = mesh({ geo: G.sphere, material: 0xF2C14E, x: HER_WALL - 0.09, y: FY + 0.85, z: z - 0.32 });
            knob.scale.setScalar(0.05);
            put(knob);
            const glow = new MeshBasicMaterial({ color: 0xFFD98A });

            for (const wz of [z - 1.65, z + 1.65])
            {
                put(mesh({ geo: new BoxGeometry(0.06, 0.95, 1.05), material: 0xFFFFFF, x: HER_WALL - 0.03, y: FY + 1.35, z: wz }));
                put(mesh({ geo: new BoxGeometry(0.07, 0.8, 0.9), material: glow, x: HER_WALL - 0.04, y: FY + 1.35, z: wz }));
                put(mesh({ geo: new BoxGeometry(0.08, 0.82, 0.05), material: 0xFFFFFF, x: HER_WALL - 0.05, y: FY + 1.35, z: wz }));
            }

            // Her bedroom window, on the side that faces the market's camera, so it's always in view.
            for (const wx of [x - 0.85, x + 0.85])
            {
                put(mesh({ geo: new BoxGeometry(1.05, 0.95, 0.06), material: 0xFFFFFF, x: wx, y: FY + 1.35, z: z + d / 2 + 0.03 }));
                put(mesh({ geo: new BoxGeometry(0.9, 0.8, 0.07), material: glow, x: wx, y: FY + 1.35, z: z + d / 2 + 0.04 }));
                put(mesh({ geo: new BoxGeometry(0.05, 0.82, 0.08), material: 0xFFFFFF, x: wx, y: FY + 1.35, z: z + d / 2 + 0.05 }));
            }

            const attic = mesh({ geo: G.cyl, material: glow, x, y: FY + h + 0.55, z: z + d / 2 + 0.26 });
            attic.rotation.x = Math.PI / 2;
            attic.scale.set(0.32, 0.06, 0.32);
            put(attic);
            // Porch lamp by the door, and a street lamp over the circle.
            addPorch();

            function addPorch()
            {
                const porch = mesh({ geo: G.sphere, material: glow, x: HER_WALL - 0.12, y: FY + 1.95, z: z + 0.75 });
                porch.scale.setScalar(0.1);
                put(porch);
                // The street lamp stands just inside the fence, out of the player's way, leaning over toward the circle.
                const lx   = RAIN_PAD.x;
                const lz   = fz0 + 0.15;
                const pole = mesh({ geo: G.cyl, material: 0x2C3A47, x: lx, y: FY + 1.3, z: lz, cast: true });
                pole.scale.set(0.06, 2.6, 0.06);
                put(pole);
                put(mesh({ geo: new BoxGeometry(0.08, 0.06, 0.5), material: 0x2C3A47, x: lx, y: FY + 2.6, z: lz + 0.22 }));
                const bulb = mesh({ geo: G.sphere, material: glow, x: lx, y: FY + 2.5, z: lz + 0.45 });
                bulb.scale.set(0.13, 0.1, 0.13);
                put(bulb);
                // Her red mailbox by the gate, out on the grass well clear of the fence, its door facing the path.
                const mx   = fx - 0.95;
                const mz   = HOUSE_PATH_Z + 0.95;
                const post = mesh({ geo: G.cyl, material: 0x7A5236, x: mx, y: (FY + 0.8) / 2, z: mz, cast: true });
                post.scale.set(0.05, FY + 0.8, 0.05);
                put(post);
                put(mesh({ geo: new BoxGeometry(0.24, 0.26, 0.42), material: 0xD8394B, x: mx, y: FY + 0.9, z: mz, cast: true }));
                // High: the same house, yard fence, lamp and mailbox in more detail (propsWorld.ts), the windows lit the same.
                quietly(() =>
                {
                    const group = new Group();
                    const lo    = new Group();
                    lo.add(...low);
                    scene.add(lo);
                    // everything the house, fence, lamp and mailbox are made of, put in place, baked into four meshes
                    const hi: Lit = { body: new Build(), trim: new Build(), glow: new Build(), snow: new Build() };

                    const place = (lit: Lit, matrix: Matrix4) =>
                    {
                        hi.body.addAll(lit.body, matrix);
                        hi.trim.addAll(lit.trim, matrix);
                        hi.glow.addAll(lit.glow, matrix);
                        hi.snow.addAll(lit.snow, matrix);
                    };

                    place(house({ width: w, depth: d, height: h, chimney: [0.8, -1.4] }), at({ x, y: FY, z }));
                    // smoke from the chimney pot (fx.ts, on High)
                    chimney(V(x + 0.88, FY + h + 2.0, z - 1.4));
                    place(streetLamp(2.6, 0.45, 2.5), at({ x: lx, y: FY, z: lz }));
                    place(mailbox(FY + 1.03), at({ x: mx, y: 0, z: mz }));
                    // the fence: its three stretches (the west one in two either side of the gate), posts at the corners and the gate
                    const gate                      = [HOUSE_PATH_Z - 0.55, HOUSE_PATH_Z + 0.55];
                    const posts: [number, number][] = [[fx, fz0], [fx, fz1], [fx, gate[0]], [fx, gate[1]]];
                    const free                      = ([px, pz]: [number, number]) => posts.every(([qx, qz]) => Math.hypot(px - qx, pz - qz) > FREE_THRESHOLD);
                    const along                     = (pts: [number, number][]) => pts.filter(free);

                    const collectFilter = () =>
                    {
                        const result = [];

                        for (const candidate of pickets.map(part => [part.at[0], part.at[2]] as [number, number]))
                        {
                            const [px] = candidate;

                            if (px === fx)
                            {
                                result.push(candidate);
                            }
                        }

                        return result;
                    };

                    const west         = collectFilter();
                    const xs: number[] = [];

                    addSnow();

                    function addSnow()
                    {
                        for (let px = fx + 0.35; px < HER_WALL; px += 0.35)
                        {
                            xs.push(px);
                        }

                        const { fence, snow } = picketFence([
                            { from: [fx, fz0], to: [fx, gate[0]], pickets: along(west.filter(([, pz]) => pz < HOUSE_PATH_Z)), inward: [1, 0] },
                            { from: [fx, gate[1]], to: [fx, fz1], pickets: along(west.filter(([, pz]) => pz > HOUSE_PATH_Z)), inward: [1, 0] },
                            { from: [fx, fz0], to: [HER_WALL, fz0], pickets: along(xs.map(px => [px, fz0])), inward: [0, 1] },
                            { from: [fx, fz1], to: [HER_WALL, fz1], pickets: along(xs.map(px => [px, fz1])), inward: [0, -1] },
                        ], posts, FY);
                        hi.body.addAll(fence, at({ x: 0, y: 0, z: 0 }));
                        hi.snow.addAll(snow, at({ x: 0, y: 0, z: 0 }));
                        group.add(hi.body.mesh(), hi.trim.mesh({ cast: false }), seasonLayer(hi.snow.mesh({ cast: false }), [1, 0, 0, 0]));
                        group.add(new Mesh(pack(hi.glow.pieces), glow));
                        scene.add(group);
                        detail(lo, group);
                    }
                });
                // A few trees round the back.
                scene.add(treeGroup([[30.5, HOUSE_PATH_Z - 3.8, 1.2, 0], [31.2, HOUSE_PATH_Z + 3.2, 1, 0], [24.5, HOUSE_PATH_Z + 5.2, 0.9, 0]]));
            }
        }
    }
}

build();
shelter({ x0: HER_WALL - 0.4, x1: HER_WALL + HOUSE.w + 0.4, z0: HOUSE.z - HOUSE.d / 2 - 0.3, z1: HOUSE.z + HOUSE.d / 2 + 0.3, top: FY + HOUSE.h + 1.6, on: () => true });
