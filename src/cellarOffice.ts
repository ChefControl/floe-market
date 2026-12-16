import { AdditiveBlending, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Group, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D, PointLight, type Side as Facing, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BENCH, DEN_BAR, DESKS, HEARTH, TEPPO } from './ecs/cellarPlan';
import { Fugu } from './fugu';
import { apart, dice } from './kit';
import { ARENA, DEN, DOORS, found, GROW, OFFICE_ROOM, PREP, RESTO } from './layout';
import { copyGeo, G, mesh, paint, scene } from './render';
import { BEAM_R, CABINET, CELLAR_SCALE_COUNT, CELLAR_STEP_COUNT, CELLAR_STEP_COUNT_6, CELLAR_STEP_COUNT_7, CELLAR_X_THRESHOLD_2, CELLAR_Y_THRESHOLD, CY, DAIS, GUESTS, LADDER, OCCLUDE_HEIGHT_THRESHOLD, OCCLUDE_NY_THRESHOLD, OFFICE, PLANT, RACK, RING, SHOW_VENUE_TIME_LIMIT, STRAW, TANK, VAULT, WOOD, WOOD_DARK, add, box, cellar, compute, glow, later, log, parts } from './cellarFloor';

// ---------- the teppo post, where the sparring partner slaps ----------
later(() =>
{
    log({ parent: cellar, color: 0x7A5236, x: TEPPO.x, y: CY + 1.3, z: TEPPO.z, radius: 2.2, height: 2.6 });
});
export const boss     = new Fugu();
export const tankFish = new Group();
const FISH            = [0xE8833A, 0xF2C14E, 0x4FA3D9, 0xE85A6A, 0xF4F1EA, 0xE8833A].map((color2, i) =>
{
    const group = add(tankFish, new Group());
    add(group, mesh({ geo: G.sphere, material: color2 })).scale.set(0.028, 0.038, 0.07);
    const tail = add(group, new Group());
    tail.position.z = -0.065;
    const fin = add(tail, mesh({ geo: G.cone, material: color2, x: 0, y: 0, z: -0.025 }));
    fin.scale.set(0.006, 0.05, 0.045);
    fin.rotation.x = Math.PI / 2;
    group.userData = { tail, x: -0.13 + (i % 3) * 0.13, y: 1.06 + i * 0.075, pace: 0.45 + (i % 4) * 0.12, phase: i * 1.7 };

    return group;
});
let swimT = 0;

export function swimTank(dt: number)
{
    swimT += dt;

    for (const group of FISH)
    {
        const progress = group.userData as { tail: Object3D; x: number; y: number; pace: number; phase: number };
        const angle    = swimT * progress.pace + progress.phase;
        const dz       = Math.cos(angle);
        group.position.set(progress.x, progress.y + Math.sin(angle * 2.3) * 0.02, Math.sin(angle) * 0.55);
        group.rotation.y += ((dz >= 0 ? 0 : Math.PI) - group.rotation.y) * Math.min(1, dt * 6);
        progress.tail.rotation.y = Math.sin(swimT * 11 + progress.phase) * 0.5;
    }
}

later(() =>
{
    // the dais the desk stands on, carpeted red
    const distance2 = DAIS;
    const dw        = distance2.x1 - distance2.x0;
    const dd        = distance2.z1 - distance2.z0;
    box({ parent: cellar, color: 0x4A2A1C, x: (distance2.x0 + distance2.x1) / 2, y: CY + distance2.h / 2, z: (distance2.z0 + distance2.z1) / 2, sx: dw, sy: distance2.h, sz: dd });
    box({ parent: cellar, color: 0x8E2B2B, x: (distance2.x0 + distance2.x1) / 2, y: CY + distance2.h + 0.005, z: (distance2.z0 + distance2.z1) / 2 + 0.05, sx: dw - 0.2, sy: 0.01, sz: dd - 0.1, cast: false });
    // the desk: a mahogany top, two pedestals of drawers with brass pulls, a front panel with a gold trim
    const group = add(cellar, new Group());
    group.position.set(OFFICE.x, CY + distance2.h, OFFICE.z);
    const MAHOGANY = 0x5A2618;
    const DESK     = 0x6E3220;
    const BRASS    = 0xC9A23A;
    box({ parent: group, color: MAHOGANY, x: 0, y: 0.8, z: 0, sx: 2.5, sy: 0.08, sz: 0.9 });

    addShade();

    addHandset();

    // and him, standing behind the desk in front of it, a size bigger than the people who work for him
    addSafe();

    function addShade()
    {
        for (const scale2 of [-1, 1])
        {
            box({ parent: group, color: DESK, x: scale2 * 0.85, y: 0.38, z: 0, sx: 0.7, sy: 0.76, sz: 0.8 });

            for (const y of [0.18, 0.42, 0.64])
            {
                box({ parent: group, color: BRASS, x: scale2 * 0.85, y, z: 0.41, sx: 0.18, sy: 0.03, sz: 0.02, cast: false });
            }
        }

        box({ parent: group, color: DESK, x: 0, y: 0.5, z: 0.36, sx: 1.0, sy: 0.5, sz: 0.06 });
        box({ parent: group, color: BRASS, x: 0, y: 0.74, z: 0.4, sx: 2.4, sy: 0.03, sz: 0.02, cast: false });
        // on it: a green banker's lamp, bricks of cash, gold coins, a black telephone, and the ledger
        box({ parent: group, color: BRASS, x: -0.85, y: 0.86, z: -0.2, sx: 0.2, sy: 0.04, sz: 0.14 });
        add(group, mesh({ geo: G.rope, material: BRASS, x: -0.85, y: 1.0, z: -0.2 })).scale.set(1.2, 0.3, 1.2);
        const shade = add(group, mesh({ geo: new CylinderGeometry(0.12, 0.12, 0.34, 10, 1, false, 0, Math.PI), material: glow(0x2F7A4A, 0x1E5A34), x: -0.85, y: 1.16, z: -0.2 }));
        shade.rotation.set(0, 0, Math.PI / 2);

        for (let i = 0; i < CELLAR_STEP_COUNT_6; i++)
        {
            box({ parent: group, color: 0x5E9C5A, x: 0.35 + (i % 3) * 0.24, y: 0.88 + Math.floor(i / 3) * 0.07, z: -0.15, sx: 0.22, sy: 0.07, sz: 0.12 });
            box({ parent: group, color: 0xF4F1EA, x: 0.35 + (i % 3) * 0.24, y: 0.88 + Math.floor(i / 3) * 0.07, z: -0.15, sx: 0.05, sy: 0.075, sz: 0.125, cast: false });
        }
    }

    function addHandset()
    {
        for (let i = 0; i < CELLAR_SCALE_COUNT; i++)
        {
            add(group, mesh({ geo: G.cyl, material: 0xF2C14E, x: 0.95, y: 0.86 + i * 0.025, z: 0.15 })).scale.set(0.07, 0.02, 0.07);
        }

        box({ parent: group, color: 0x1B1A1E, x: -0.35, y: 0.89, z: -0.25, sx: 0.26, sy: 0.1, sz: 0.18 });
        const handset = box({ parent: group, color: 0x1B1A1E, x: -0.35, y: 0.97, z: -0.25, sx: 0.32, sy: 0.05, sz: 0.07 });
        handset.rotation.y = 0.1;
        box({ parent: group, color: 0x7A1E1E, x: -0.1, y: 0.86, z: 0.15, sx: 0.36, sy: 0.04, sz: 0.26 });
        box({ parent: group, color: 0xEFE3C4, x: -0.1, y: 0.885, z: 0.15, sx: 0.32, sy: 0.01, sz: 0.22, cast: false });
        // his chair: tall and red, a throne of a desk chair
        const group2 = add(cellar, new Group());
        group2.position.set(OFFICE.x, CY + distance2.h, OFFICE.z - 1.35);
        const LEATHER = 0x6B1E22;
        box({ parent: group2, color: LEATHER, x: 0, y: 0.45, z: 0, sx: 0.8, sy: 0.14, sz: 0.6 });
        box({ parent: group2, color: LEATHER, x: 0, y: 1.05, z: -0.24, sx: 0.86, sy: 1.2, sz: 0.14 });

        for (const scale3 of [-1, 1])
        {
            box({ parent: group2, color: LEATHER, x: scale3 * 0.42, y: 0.65, z: 0, sx: 0.12, sy: 0.3, sz: 0.5 });
        }

        add(group2, mesh({ geo: G.cyl, material: 0x2A2A2E, x: 0, y: 0.2, z: 0 })).scale.set(0.06, 0.4, 0.06);

        for (let i = 0; i < CELLAR_STEP_COUNT_6; i++)
        {
            const leg = box({ parent: group2, color: 0x2A2A2E, x: Math.cos(i * 1.257) * 0.2, y: 0.04, z: Math.sin(i * 1.257) * 0.2, sx: 0.4, sy: 0.04, sz: 0.05 });
            leg.rotation.y = -i * 1.257;
        }

        for (let x = -0.33; x <= CELLAR_X_THRESHOLD_2; x += 0.165)
        {
            add(group2, mesh({ geo: G.sphere, material: BRASS, x, y: 1.62, z: -0.16 })).scale.setScalar(0.03);
        }
    }

    function addSafe()
    {
        boss.position.set(OFFICE.x, CY + distance2.h, OFFICE.z - 0.8);
        boss.scale.setScalar(1.15);
        cellar.add(boss);

        // his safe: black iron, a gold wheel and a dial, turned a little to the room
        const safe = add(cellar, new Group());
        safe.position.copy(VAULT);
        safe.rotation.y = -0.45;
        // (the body stops short of the iron bands, so their tops aren't level with its own)
        box({ parent: safe, color: 0x2E3238, x: 0, y: 0.7, z: 0, sx: 1.1, sy: 1.32, sz: 1.0 });
        box({ parent: safe, color: 0x3A3F46, x: 0, y: 0.7, z: 0.505, sx: 0.94, sy: 1.24, sz: 0.02, cast: false });
        add(safe, mesh({ geo: new TorusGeometry(0.2, 0.035, 6, 16), material: BRASS, x: 0.1, y: 0.7, z: 0.53 }));

        addDoor();

        // the filing cabinet, with a lucky cat on it, waving
        const cab = add(cellar, new Group());
        cab.position.set(CABINET.x, CY, CABINET.z);
        box({ parent: cab, color: 0x5B4636, x: 0, y: 0.7, z: 0, sx: 0.6, sy: 1.4, sz: 0.8 });

        for (const y of [0.35, 0.8, 1.2])
        {
            box({ parent: cab, color: BRASS, x: -0.31, y, z: 0, sx: 0.02, sy: 0.05, sz: 0.22, cast: false });
        }

        add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: 0, y: 1.55, z: 0 })).scale.set(0.15, 0.16, 0.13);
        add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: 0, y: 1.76, z: 0 })).scale.setScalar(0.12);

        addRack();

        function addDoor()
        {
            for (let i = 0; i < CELLAR_STEP_COUNT; i++)
            {
                const spoke = box({ parent: safe, color: BRASS, x: 0.1, y: 0.7, z: 0.53, sx: 0.4, sy: 0.03, sz: 0.02, cast: false });
                spoke.rotation.z = i * Math.PI / 4;
            }

            const dial = add(safe, mesh({ geo: G.cyl, material: 0xE8E4D8, x: -0.28, y: 0.95, z: 0.53 }));
            dial.scale.set(0.09, 0.03, 0.09);
            dial.rotation.x = Math.PI / 2;

            for (const y of [0.05, 1.36])
            {
                box({ parent: safe, color: 0x1E2024, x: 0, y, z: 0, sx: 1.14, sy: 0.08, sz: 1.04 });
            }

            // the visitors' chairs, facing the desk, on the rug from the door (in the middle of the wall, facing the desk)
            const door = DOORS.find(time => time.b === 'office')!;
            box({ parent: cellar, color: 0xC9A23A, x: (door.x0 + door.x1) / 2, y: CY + 0.01, z: (DAIS.z1 + OFFICE_ROOM.z1) / 2, sx: 3.0, sy: 0.02, sz: OFFICE_ROOM.z1 - DAIS.z1 - 0.2, cast: false });
            box({ parent: cellar, color: 0x8E2B2B, x: (door.x0 + door.x1) / 2, y: CY + 0.02, z: (DAIS.z1 + OFFICE_ROOM.z1) / 2, sx: 2.8, sy: 0.02, sz: OFFICE_ROOM.z1 - DAIS.z1 - 0.4, cast: false });

            for (const at of GUESTS)
            {
                const ch = add(cellar, new Group());
                ch.position.set(at.x, CY, at.z);
                ch.rotation.y = Math.PI;

                for (const [x, z] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.2], [0.22, 0.2]])
                {
                    box({ parent: ch, color: WOOD_DARK, x, y: 0.22, z, sx: 0.06, sy: 0.44, sz: 0.06 });
                }

                box({ parent: ch, color: 0xA8322D, x: 0, y: 0.47, z: 0, sx: 0.52, sy: 0.08, sz: 0.5 });
                box({ parent: ch, color: WOOD_DARK, x: 0, y: 0.8, z: -0.23, sx: 0.52, sy: 0.6, sz: 0.06 });
            }
        }

        function addRack()
        {
            for (const scale4 of [-1, 1])
            {
                add(cab, mesh({ geo: G.cone, material: 0xF4F1EA, x: 0, y: 1.86, z: scale4 * 0.07 })).scale.set(0.04, 0.07, 0.04);
            }

            add(cab, mesh({ geo: G.sphere, material: 0xF4F1EA, x: -0.02, y: 1.8, z: 0.14 })).scale.set(0.05, 0.08, 0.05);
            addTank();

            const rack = add(cellar, new Group());
            rack.position.set(RACK.x, CY, RACK.z);
            add(rack, mesh({ geo: G.cyl, material: WOOD_DARK, x: 0, y: 0.9, z: 0, cast: true })).scale.set(0.04, 1.8, 0.04);

            for (let i = 0; i < CELLAR_STEP_COUNT_7; i++)
            {
                const foot = box({ parent: rack, color: WOOD_DARK, x: 0, y: 0.03, z: 0, sx: 0.5, sy: 0.04, sz: 0.05 });
                foot.rotation.y = i * Math.PI / 3;
            }

            const spare = add(rack, new Group());
            spare.position.set(0.06, 1.84, 0);
            spare.rotation.set(0.12, 0, -0.2);
            add(spare, mesh({ geo: new CylinderGeometry(0.425, 0.425, 0.028, 20), material: STRAW, x: 0, y: 0, z: 0, cast: true }));
            add(spare, mesh({ geo: new TorusGeometry(0.425, 0.016, 5, 24), material: 0xC9AE62 })).rotation.x = Math.PI / 2;
            add(spare, mesh({ geo: new CylinderGeometry(0.25, 0.26, 0.17, 18), material: STRAW, x: 0, y: 0.095, z: 0, cast: true }));
            add(spare, mesh({ geo: new CylinderGeometry(0.265, 0.265, 0.06, 18), material: 0x1F3A5F, x: 0, y: 0.045, z: 0 }));
            add(rack, mesh({ geo: G.box, material: 0xC49A5A, x: -0.1, y: 1.35, z: 0, cast: true })).scale.set(0.12, 0.7, 0.3);

            function addTank()
            {
                add(cab, mesh({ geo: G.cyl, material: 0xC0392B, x: 0, y: 1.66, z: 0 })).scale.set(0.12, 0.02, 0.12);
                add(cab, mesh({ geo: G.cyl, material: 0xF2C14E, x: -0.12, y: 1.55, z: 0 })).scale.set(0.06, 0.02, 0.06);
                // a fish tank on a cabinet against the west wall, with a little puffer in it
                const tank = add(cellar, new Group());
                tank.position.set(TANK.x, CY, TANK.z);
                box({ parent: tank, color: 0x3E2418, x: 0, y: 0.42, z: 0, sx: 0.6, sy: 0.84, sz: 1.5 });
                box({ parent: tank, color: 0xC9B98E, x: 0, y: 0.9, z: 0, sx: 0.5, sy: 0.08, sz: 1.4, cast: false });
                const glass = add(tank, mesh({ geo: G.box, material: new MeshLambertMaterial({ color: 0x7FC4E8, emissive: 0x1E4A66, transparent: true, opacity: 0.45, depthWrite: false }), x: 0, y: 1.2, z: 0 }));
                glass.scale.set(0.52, 0.66, 1.42);
                glass.renderOrder = 1;
                box({ parent: tank, color: 0x1B1A1E, x: 0, y: 1.55, z: 0, sx: 0.56, sy: 0.05, sz: 1.46, cast: false });
                // a weed or two, and the little puffer on the sand (the swimmers are tankFish, below)
                add(tank, mesh({ geo: G.sphere, material: 0xEBD38E, x: 0.05, y: 1.04, z: 0.3 })).scale.setScalar(0.07);

                for (const [z, height] of [[0.45, 0.25], [0.55, 0.18], [-0.5, 0.22]])
                {
                    add(tank, mesh({ geo: G.cone, material: 0x5E9C5A, x: 0.08, y: 0.94 + height / 2, z })).scale.set(0.04, height, 0.04);
                }

                tankFish.position.copy(tank.position);
                cellar.add(tankFish);
                // a plant in the corner, and the coat rack by the door with his spare hat
                const plant = add(cellar, new Group());
                plant.position.set(PLANT.x, CY, PLANT.z);
                add(plant, mesh({ geo: new CylinderGeometry(0.28, 0.22, 0.5, 12), material: 0x8E4A2E, x: 0, y: 0.25, z: 0, cast: true }));

                for (const [x, y, z, radius] of [[0, 0.8, 0, 0.32], [0.15, 1.05, 0.05, 0.24], [-0.12, 1.0, -0.08, 0.22], [0, 1.25, 0, 0.18]])
                {
                    add(plant, mesh({ geo: G.sphere, material: 0x3E7A3E, x, y, z, cast: true })).scale.setScalar(radius);
                }
            }
        }
    }
});
// ---------- the ladder up to the dock, in the daylight coming down through the hatch ----------
later(() =>
{
    const group = add(cellar, new Group());
    group.position.copy(LADDER);
    group.rotation.y = Math.PI / 2;

    for (const scale2 of [-1, 1])
    {
        box({ parent: group, color: WOOD, x: scale2 * 0.3, y: 3.4, z: 0, sx: 0.08, sy: 6.8, sz: 0.08 });
    }

    for (let y = 0.35; y < CELLAR_Y_THRESHOLD; y += 0.42)
    {
        box({ parent: group, color: WOOD, x: 0, y, z: 0, sx: 0.6, sy: 0.05, sz: 0.06 });
    }

    const beam = add(group, mesh({ geo: new ConeGeometry(BEAM_R, 7.2, 20, 1, true), material: new MeshBasicMaterial({ color: 0xBFE3FF, transparent: true, opacity: 0.09, blending: AdditiveBlending, depthWrite: false }) }));
    beam.position.y = 3.6;
    beam.renderOrder = 2;
});
// ---------- the drummers' drums (the Underground Arena's) ----------
export const DRUMS = [compute(-9.9, CY, RING.z - 2.6), compute(-9.9, CY, RING.z + 2.6)];
later(() =>
{
    for (const at of DRUMS)
    {
        const group = add(parts.drums, new Group());
        group.position.set(at.x, CY, at.z);
        const mesh2 = add(group, mesh({ geo: new CylinderGeometry(0.42, 0.42, 0.55, 16), material: 0x7A3B2E, x: 0, y: 0.75, z: 0, cast: true }));
        mesh2.rotation.z = Math.PI / 2;

        for (const scale2 of [-1, 1])
        {
            add(group, mesh({ geo: new CylinderGeometry(0.43, 0.43, 0.02, 16), material: 0xF2E6CC, x: scale2 * 0.28, y: 0.75, z: 0 })).rotation.z = Math.PI / 2;
        }

        box({ parent: group, color: WOOD_DARK, x: 0, y: 0.3, z: 0, sx: 0.5, sy: 0.6, sz: 0.5 });
    }
});

export function showVenue(time: number)
{
    parts.bleachers.visible = time >= 1;
    parts.tier.visible = parts.drums.visible = time >= 2;
    parts.vip.visible = time >= SHOW_VENUE_TIME_LIMIT;
}

export const southDoor = { shut: true };
export const stallTape = { up: true };

export function showDen(on = true)
{
    parts.den.visible = on;
    parts.denHidden.visible = !on;
    found.den = on;
    lights[9].intensity = on ? DEN_GLOW[0] : 0;
    lights[10].intensity = on ? DEN_GLOW[1] : 0;
    lights[11].intensity = on ? DEN_GLOW[2] : 0;
    lights[12].intensity = on ? DEN_GLOW[3] : 0;
}

export function showGrowRoom(on = true)
{
    parts.grow.visible = on;
    parts.hidden.visible = !on;
    found.grow = on;
    lights[7].intensity = on ? GROW_GLOW : 0;
}

export const lights = [
    new PointLight(0xFFD7A0, 16, 15, 1.2), new PointLight(0xFF9A5A, 9, 10, 1.5), new PointLight(0xFF9A5A, 9, 10, 1.5),
    new PointLight(0xFF9A4A, 8, 8, 1.5), new PointLight(0xCFE8FF, 10, 7, 1.4), new PointLight(0xFFC77A, 8, 9, 1.4),
    new PointLight(0xFFD08A, 8, 9, 1.4), new PointLight(0x9CE6C8, 9, 11, 1.4), new PointLight(0xFFC98A, 7, 8, 1.4),

    ...apart(() => [new PointLight(0xB8E6DE, 12, 13, 1.3), new PointLight(0xFFA27A, 7, 8, 1.4), new PointLight(0xFFD9A0, 7, 7, 1.4), new PointLight(0xFFC4A8, 7, 7, 1.4)], dice(0xDE11)),
    // (and Mama Moray's warm light over her hall and its wing, on dice of its own too)
    ...apart(() => [new PointLight(0xFFC080, 8, 11, 1.4)], dice(0x4E572)),
];
lights[0].position.set(RING.x, CY + 5.35, RING.z);
lights[1].position.set(RING.x, CY + 3.4, ARENA.z0 + 1.5);
lights[2].position.set(ARENA.x0 + 1.5, CY + 3.4, RING.z + 1);
lights[3].position.set(HEARTH.x, CY + 1.1, HEARTH.z + 1.3);
lights[4].position.set(LADDER.x - 1.2, CY + 4, LADDER.z + 0.8);
lights[5].position.set(OFFICE.x + 1.5, CY + 3.4, OFFICE.z + 1.2);
lights[6].position.set((PREP.x0 + PREP.x1) / 2 + 1, CY + 3.2, (PREP.z0 + PREP.z1) / 2);
lights[7].position.set((GROW.x0 + GROW.x1) / 2, CY + 3.0, (GROW.z0 + GROW.z1) / 2);
lights[8].position.set(BENCH.x + 2.2, CY + 2.8, BENCH.z);
lights[9].position.set((DEN.x0 + DEN.x1) / 2 + 1, CY + 3.0, DEN.z0 + 3.2);
lights[10].position.set(DEN_BAR.x0 + 1.5, CY + 2.3, DEN.z0 + 3.4);
lights[11].position.set(DESKS.harry.x + 0.6, CY + 2.3, DESKS.harry.z + 0.5);
lights[12].position.set(DESKS.eddie.x + 1.0, CY + 2.3, DESKS.eddie.z);
lights[13].position.set(RESTO.x1 - 1.0, CY + 2.7, RESTO.z1 + 0.3);
const GROW_GLOW = lights[7].intensity;
const DEN_GLOW  = [lights[9].intensity, lights[10].intensity, lights[11].intensity, lights[12].intensity];
lights[7].intensity = lights[9].intensity = lights[10].intensity = lights[11].intensity = lights[12].intensity = 0;
lights.forEach(pointLight =>
{
    pointLight.visible = false;
    scene.add(pointLight);
});
export const CELLAR_SKY = { bg: new Color(0x1B1512), sky: 0xFFD7A8, grd: 0x4A3428, hemi: 0.4, sun: 0xFFC98F, sunI: 0.34 };
const bakedMats         = new Map<Facing, MeshLambertMaterial>();
const bakedMat          = (side: Facing) => bakedMats.get(side) ?? bakedMats.set(side, new MeshLambertMaterial({ vertexColors: true, side })).get(side)!;
const AO                = { low: 0.6, up: 0.55, under: 0.85 };

function occlude(geometry2: BufferGeometry, lift: number)
{
    const pos = geometry2.attributes.position;
    const nor = geometry2.attributes.normal;
    const col = geometry2.attributes.color;

    for (let i = 0; i < pos.count; i++)
    {
        const height = pos.getY(i) + lift;
        const ny     = nor.getY(i);

        if (ny > OCCLUDE_NY_THRESHOLD && height < OCCLUDE_HEIGHT_THRESHOLD)
        {
            continue;
        }

        const factor = Math.min(1, Math.max(0, height / AO.up));
        const item   = (AO.low + (1 - AO.low) * factor * factor * (3 - 2 * factor)) * (ny < -0.5 ? AO.under : 1);
        col.setXYZ(i, col.getX(i) * item, col.getY(i) * item, col.getZ(i) * item);
    }
}

export const plain = (material2: Material | Material[]): material2 is MeshLambertMaterial => !Array.isArray(material2) && material2 instanceof MeshLambertMaterial
  && !material2.map && !material2.transparent && material2.opacity === 1 && !material2.vertexColors && material2.emissive.getHex() === 0;

export function bakeStill(root: Object3D, keep: Set<Object3D>)
{
    root.updateMatrixWorld(true);
    const toRoot        = root.matrixWorld.clone().invert();
    const m4            = new Matrix4();
    const lift          = root.matrixWorld.elements[13] - CY;
    const bins          = new Map<string, BufferGeometry[]>();
    const baked: Mesh[] = [];

    const walk = (object: Object3D) =>
    {
        for (const object2 of object.children)
        {
            if (keep.has(object2) || !object2.visible)
            {
                continue;
            }

            const mesh2 = object2 as Mesh;

            if (!mesh2.isMesh || (mesh2 as unknown as { isInstancedMesh?: boolean }).isInstancedMesh || object2.children.length || !plain(mesh2.material))
            {
                walk(object2);
                continue;
            }

            const geometry2 = mesh2.geometry.index ? mesh2.geometry.toNonIndexed() : copyGeo(mesh2.geometry);

            const applyBufferAttribute = () =>
            {
                for (const key2 of Object.keys(geometry2.attributes))
                {
                    if (key2 !== 'position' && key2 !== 'normal')
                    {
                        geometry2.deleteAttribute(key2);
                    }
                }

                m4.multiplyMatrices(toRoot, mesh2.matrixWorld);
                geometry2.applyMatrix4(m4);

                // (mirrored, its triangles turn inside out: turned back)
                if (m4.determinant() < 0)
                {
                    for (const bufferAttribute of [geometry2.attributes.position, geometry2.attributes.normal])
                    {
                        for (let i = 0; i < bufferAttribute.count; i += 3)
                        {
                            for (let j = 0; j < bufferAttribute.itemSize; j++)
                            {
                                const time = bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j];
                                bufferAttribute.array[(i + 1) * bufferAttribute.itemSize + j] = bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j];
                                bufferAttribute.array[(i + 2) * bufferAttribute.itemSize + j] = time;
                            }
                        }
                    }
                }
            };

            applyBufferAttribute();

            paint(geometry2, mesh2.material.color.getHex());
            occlude(geometry2, lift);
            const key = `${+mesh2.castShadow}${+mesh2.receiveShadow}${mesh2.material.side}`;
            (bins.get(key) ?? bins.set(key, []).get(key)!).push(geometry2);
            baked.push(mesh2);
        }
    };

    walk(root);

    for (const mesh2 of baked)
    {
        mesh2.removeFromParent();
    }

    for (const [key, geos] of bins)
    {
        const mesh3 = new Mesh(mergeGeometries(geos), bakedMat(Number(key[2]) as Facing));
        mesh3.castShadow = key[0] === '1';
        mesh3.receiveShadow = key[1] === '1';
        root.add(mesh3);
        geos.forEach(geometry2 => geometry2.dispose());
    }
}
