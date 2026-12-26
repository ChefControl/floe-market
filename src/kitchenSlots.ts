import { Color, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { cellar, CY, parts } from './cellar';
import { BAR_PAD, BIN_PADS, COUNTER_PAD, HEARTH, type Ing, machineAt, machinePad, MAX_MACHINES, POT_PAD } from './ecs/cellarPlan';
import { decal, drawPad } from './decals';
import { currentFight, type Machine, mach } from './fight';
import { newCuredFish, newMushroom, newReadyRice, newFillet } from './items';
import { Build, K, quietly, rbox, tube } from './kit';
import { G, mesh } from './render';
import { V, type XZ } from './util';

const SPOTS_FOR_STEP_COUNT             = 5;
const RICE_LOOKS_BUILD_COUNT           = 4;
const RICE_LOOKS_Y_LIMIT               = 3;
const FISH_LOOKS_BUILD_COUNT           = 12;
const FISH_LOOKS_BUILD_COUNT_2         = 5;
export const DRAW_POT_STEW_K_THRESHOLD = 0.002;
export const HOT_THRESHOLD_LIMIT       = 3;
export const DRAW_CREW_THRESHOLD       = 0.3;

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

const box = ({ object, color: color2, x, y, z, sx, sy, sz, cast = true }: { object: Object3D; color: number | MeshLambertMaterial; x: number; y: number; z: number; sx: number; sy: number; sz: number; cast?: boolean }) =>
{
    const mesh2 = add(object, mesh({ geo: G.box, material: color2, x, y, z, cast }));
    mesh2.scale.set(sx, sy, sz);

    return mesh2;
};

const WOOD      = 0x8A5A3B;
const WOOD_DARK = 0x5B3424;
const BAMBOO    = 0xC9A86A;
const IRON      = 0x2E2E33;
const glow      = (color: number, emissive: number) => new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1 });
interface Slot { k: Ing; i: number; g: Group; looks: [Group, Group]; items: Object3D[]; spots: [Vector3[], Vector3[]]; steam: Mesh[] }

function spotsFor(ing: Ing): [Vector3[], Vector3[]]
{
    const ring = ({ count, radius, y, a0 = 0 }: { count: number; radius: number; y: number; a0?: number }) => Array.from({ length: count }, (_, j) => V(Math.sin(a0 + j / count * Math.PI * 2) * radius, y, Math.cos(a0 + j / count * Math.PI * 2) * radius));

    if (ing === 'rice')
    {
    // two rows of three mounds in the rack's top zaru; ten rice balls on the top steamer, seven round, three in the middle
        return [[0, 1, 2, 3, 4, 5].map(j => V(-0.24 + (j % 3) * 0.24, 1.36, -0.09 + Math.floor(j / 3) * 0.18)), [...ring({ count: 7, radius: 0.24, y: 1.17 }), ...ring({ count: 3, radius: 0.09, y: 1.17, a0: 0.5 })]];
    }

    if (ing === 'fish')
    {
    // six slices laid in the salt, round the barrel's dome; ten hanging in the smokehouse's front, two staggered rows
        return [ring({ count: 6, radius: 0.22, y: 1.11, a0: 0.3 }), Array.from({ length: 10 }, (_, j) => j < SPOTS_FOR_STEP_COUNT ? V(-0.38 + j * 0.19, 1.0, 0.52) : V(-0.29 + (j - 5) * 0.19, 0.74, 0.54))];
    }

    return [[0, 1, 2, 3, 4, 5].map(j => V(-0.8 + j * 0.32, 0.36, j % 2 ? -0.18 : 0.18)),
        [...[0, 1, 2, 3, 4].map(j => V(-0.8 + j * 0.4, 0.42, 0.05)), ...[0, 1, 2, 3].map(j => V(-0.6 + j * 0.4, 1.02, 0))]];
}

const shape = (draw: (build: Build) => void) =>
{
    const build = new Build();
    draw(build);

    return build;
};

const looksOnce = new Map<string, Build>();

const look = (key: string, draw: (build: Build) => void) =>
{
    let build = looksOnce.get(key);

    if (!build)
    {
        looksOnce.set(key, build = shape(draw));
    }

    return build.mesh({ cast: true });
};

const BAMBOO_DARK = 0xA88850;
const HOOP        = 0x3A3A40;
const SALT        = 0xF4F4EE;
const WATER       = 0x5E9EC0;

function riceLooks(group: Group): [Group, Group]
{
    const first  = add(group, new Group());
    const second = add(group, new Group());

    const zaru = ({ build, y, width: width2, distance }: { build: Build; y: number; width: number; distance: number }) =>
    {
        build.add({ geo: tube({ top: width2, bottom: width2 * 0.9, height: 0.05, sides: 18 }), color: BAMBOO, x: 0, y: y + 0.025, z: 0, rot: null, scale: [1, 1, distance / width2] });

        for (const factor of [0.75, 0.45])
        {
            build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: y + 0.052, z: 0, rot: [Math.PI / 2, 0, 0], scale: [width2 * factor, distance * factor, 0.05] });
        }

        build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: y + 0.05, z: 0, rot: [Math.PI / 2, 0, 0], scale: [width2, distance, 0.35] });
    };

    // (built off the game's luck, kit.ts' quietly, as new scenery is)
    add(first, look('rack', build => quietly(() =>
    {

        for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
        {
            build.add({ geo: rbox({ width: 0.06, height: 1.3, depth: 0.06, radius: 0.012 }), color: WOOD_DARK, x: x * 0.41, y: 0.65, z: z * 0.25 });
        }

        for (const y of [0.32, 0.68, 1.04, 1.28])
        {
            for (const z of [-0.25, 0.25])
            {
                build.add({ geo: rbox({ width: 0.88, height: 0.045, depth: 0.04, radius: 0.01 }), color: WOOD_DARK, x: 0, y, z });
            }

            for (const x of [-0.41, 0.41])
            {
                build.add({ geo: rbox({ width: 0.04, height: 0.045, depth: 0.54, radius: 0.01 }), color: WOOD_DARK, x, y, z: 0 });
            }

            for (let j = 0; j < RICE_LOOKS_BUILD_COUNT; j++)
            {
                build.add({ geo: rbox({ width: 0.03, height: 0.02, depth: 0.5, radius: 0.006 }), color: BAMBOO_DARK, x: -0.27 + j * 0.18, y: y + 0.03, z: 0 });
            }
        }

        // three tiers of zaru, each heaped with washed rice
        for (const y of [0.34, 0.7, 1.06])
        {
            zaru({ build, y, width: 0.37, distance: 0.235 });
            build.add({ geo: K.dome, color: 0xF2EEE2, x: 0, y: y + 0.05, z: 0, rot: null, scale: [0.3, 0.06, 0.19] });
        }

        // on top, one more, open to the air: the rice in it is what's drying now (the machine's own mounds)
        zaru({ build, y: 1.3, width: 0.42, distance: 0.27 });
        // the drip trough at its foot, with the water that's run off
        build.add({ geo: rbox({ width: 0.8, height: 0.1, depth: 0.46, radius: 0.02 }), color: WOOD, x: 0, y: 0.05, z: 0 });
        build.add({ geo: rbox({ width: 0.72, height: 0.01, depth: 0.38, radius: 0.003 }), color: WATER, x: 0, y: 0.1, z: 0 });
        // a cloth hung over the top rail at the end, for wiping down
        build.add({ geo: rbox({ width: 0.02, height: 0.32, depth: 0.22, radius: 0.005 }), color: 0xE8E2D4, x: 0.435, y: 1.13, z: 0.02 });
    })));
    add(second, look('steam', build =>
    {
        build.add({ geo: rbox({ width: 0.8, height: 0.5, depth: 0.6, radius: 0.05 }), color: IRON, x: 0, y: 0.25, z: 0 });

        for (const x of [-0.3, 0.3])
        {
            for (const z of [-0.22, 0.22])
            {
                build.add({ geo: K.post, color: IRON, x, y: 0.02, z, rot: null, scale: [0.05, 0.04, 0.05] });
            }
        }

        for (let y = 0; y < RICE_LOOKS_Y_LIMIT; y++)
        {
            build.add({ geo: tube({ top: 0.36, bottom: 0.36, height: 0.17, sides: 14 }), color: y % 2 ? 0xB8955A : BAMBOO, x: 0, y: 0.6 + y * 0.18, z: 0 });
            build.add({ geo: K.ring, color: BAMBOO_DARK, x: 0, y: 0.6 + y * 0.18 + 0.07, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.365, 0.365, 0.2] });
        }

        build.add({ geo: tube({ top: 0.35, bottom: 0.35, height: 0.01, sides: 14 }), color: 0xD9BE84, x: 0, y: 1.11, z: 0 });
        // the lid, set down on its edge against the brazier
        build.add({ geo: tube({ top: 0.37, bottom: 0.37, height: 0.05, sides: 14 }), color: BAMBOO_DARK, x: 0.48, y: 0.42, z: 0.05, rot: [0, 0, 1.35] });
    }));
    box({ object: second, color: glow(0xFF7A2A, 0xFF5A10), x: 0, y: 0.22, z: 0.31, sx: 0.4, sy: 0.12, sz: 0.02, cast: false });

    return [first, second];
}

function fishLooks(group: Group): [Group, Group]
{
    const first  = add(group, new Group());
    const second = add(group, new Group());
    add(first, look('barrel', build =>
    {
        build.add({ geo: tube({ top: 0.42, bottom: 0.38, height: 0.96, sides: 16 }), color: WOOD, x: 0, y: 0.48, z: 0 });

        // the staves' joints, round it
        for (let j = 0; j < FISH_LOOKS_BUILD_COUNT; j++)
        {
            const angle = j / 12 * Math.PI * 2;
            build.add({ geo: rbox({ width: 0.012, height: 0.94, depth: 0.02, radius: 0.004 }), color: WOOD_DARK, x: Math.sin(angle) * 0.405, y: 0.48, z: Math.cos(angle) * 0.405, rot: [0, angle, 0] });
        }

        for (const y of [0.14, 0.48, 0.82])
        {
            build.add({ geo: K.ring, color: HOOP, x: 0, y, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.42 - (0.82 - y) * 0.04, 0.42 - (0.82 - y) * 0.04, 0.3] });
        }

        // salt heaped over the brim
        build.add({ geo: tube({ top: 0.39, bottom: 0.39, height: 0.03, sides: 16 }), color: SALT, x: 0, y: 0.96, z: 0 });
        build.add({ geo: K.dome, color: SALT, x: 0, y: 0.96, z: 0, rot: null, scale: [0.37, 0.16, 0.37] });
        // the lid, leaning against its side (towards the wall), and a wooden scoop stuck in the salt
        build.add({ geo: tube({ top: 0.4, bottom: 0.4, height: 0.04, sides: 16 }), color: WOOD_DARK, x: 0.02, y: 0.42, z: -0.52, rot: [1.35, 0, 0] });
        build.add({ geo: rbox({ width: 0.05, height: 0.3, depth: 0.02, radius: 0.008 }), color: WOOD_DARK, x: 0.06, y: 1.18, z: -0.06, rot: [0.35, 0, 0.2] });
        build.add({ geo: K.dome, color: WOOD, x: 0.02, y: 1.03, z: -0.1, rot: [Math.PI, 0, 0], scale: [0.07, 0.05, 0.07] });
    }));
    add(second, look('smoke', build =>
    {
        build.add({ geo: rbox({ width: 0.86, height: 1.2, depth: 0.7, radius: 0.03 }), color: 0x6B4130, x: 0, y: 0.6, z: -0.05 });

        for (let j = 0; j < FISH_LOOKS_BUILD_COUNT_2; j++)
        {
            build.add({ geo: rbox({ width: 0.87, height: 0.012, depth: 0.71, radius: 0.004 }), color: 0x4E2F22, x: 0, y: 0.18 + j * 0.24, z: -0.05 });
        }

        build.add({ geo: rbox({ width: 1.0, height: 0.08, depth: 0.95, radius: 0.02 }), color: WOOD_DARK, x: 0, y: 1.25, z: 0.05 });
        build.add({ geo: rbox({ width: 0.5, height: 0.7, depth: 0.02, radius: 0.005 }), color: 0x3A2A20, x: 0, y: 0.6, z: 0.31 });
        build.add({ geo: rbox({ width: 0.18, height: 0.6, depth: 0.18, radius: 0.02 }), color: 0x4E4A46, x: 0.3, y: 1.55, z: -0.2 });
        build.add({ geo: rbox({ width: 0.95, height: 0.04, depth: 0.04, radius: 0.01 }), color: WOOD_DARK, x: 0, y: 1.08, z: 0.5 });
    }));

    return [first, second];
}

function mushLooks(group: Group): [Group, Group]
{
    const first  = add(group, new Group());
    const second = add(group, new Group());
    box({ object: first, color: WOOD_DARK, x: 0, y: 0.15, z: 0, sx: 2.2, sy: 0.3, sz: 1.0 });
    box({ object: first, color: 0x2A1E16, x: 0, y: 0.31, z: 0, sx: 2.05, sy: 0.02, sz: 0.86, cast: false });

    for (const x of [-0.6, 0.2])
    {
        const left = add(first, mesh({ geo: G.log, material: 0x6B4A2E, x, y: 0.38, z: 0, cast: true }));
        left.scale.set(0.8, 0.9, 0.8);
        left.rotation.z = Math.PI / 2;
    }

    const GLOW = glow(0x8FE0C0, 0x2E9C7A);

    for (const y of [0.35, 0.95])
    {
        box({ object: second, color: WOOD_DARK, x: 0, y: y - 0.03, z: 0, sx: 2.2, sy: 0.06, sz: 0.8 });
        box({ object: second, color: 0x2A1E16, x: 0, y: y + 0.01, z: 0, sx: 2.1, sy: 0.02, sz: 0.7, cast: false });
    }

    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    {
        box({ object: second, color: WOOD_DARK, x: x * 1.05, y: 0.65, z: z * 0.35, sx: 0.06, sy: 1.3, sz: 0.06 });
    }

    box({ object: second, color: GLOW, x: 0, y: 1.32, z: 0, sx: 2.0, sy: 0.04, sz: 0.1, cast: false });

    return [first, second];
}

const LOOKS                    = { rice: riceLooks, fish: fishLooks, mush: mushLooks };
const RAW: Record<Ing, Color>  = { rice: new Color(0xC8B48A), fish: new Color(0xD8394B), mush: new Color(0x8C6542) };
const DONE: Record<Ing, Color> = { rice: new Color(0xFFFBEF), fish: new Color(0xB8743E), mush: new Color(0x8C6542) };

function fishSlice()
{
    const group = new Group();
    const raw   = newFillet();
    // (it stands on its bottom, and the cured one round its middle)
    raw.position.y = -0.04;
    group.add(raw, newCuredFish());

    return group;
}

function itemMesh(ing: Ing): Object3D
{
    const chooseGroup = () =>
    {
        if (ing === 'rice')
        {
            return mesh({ geo: K.dome, material: new MeshLambertMaterial({ color: RAW.rice }) });
        }

        if (ing === 'fish')
        {
            return fishSlice();
        }

        return mesh({ geo: G.cone, material: new MeshLambertMaterial({ color: RAW.mush }) });
    };

    const group = chooseGroup();

    return group;
}

export const smoke         = new MeshLambertMaterial({ color: 0xF4F1EA, transparent: true, opacity: 0.22, depthWrite: false });
export const slots: Slot[] = [];

for (const factor of ['rice', 'fish', 'mush'] as const)
{
    for (let i = 0; i < MAX_MACHINES; i++)
    {
        const at    = machineAt(factor, i);
        const group = add(factor === 'mush' ? parts.grow : cellar, new Group());
        group.position.set(at.x, CY, at.z);

        // racks face south into the hall, barrels and smokehouses north, beds south
        if (factor === 'fish')
        {
            group.rotation.y = Math.PI;
        }

        const looks = LOOKS[factor](group);
        const spots = spotsFor(factor);
        const items = Array.from({ length: 10 }, () => add(group, itemMesh(factor)));
        const steam = factor === 'mush' ? [] : Array.from({ length: 3 }, (_, j) =>
        {
            const mesh2 = add(group, mesh({ geo: G.sphere, material: smoke, x: 0, y: 1.3, z: 0 }));
            mesh2.userData.t = j / 3;

            return mesh2;
        });
        group.visible = false;
        slots.push({ k: factor, i, g: group, looks, items, spots, steam });
    }
}

const MARK = 0.9;

function marker(at: XZ, icon: string, parent: Object3D = cellar)
{
    const decal2 = decal(MARK, (context, width2, height2) => drawPad({ context, width: width2, height: height2, icon }));
    decal2.mesh.position.set(at.x, CY + 0.012, at.z);
    parent.add(decal2.mesh);

    return decal2.mesh;
}

for (const factor2 of ['rice', 'fish'] as const)
{
    marker(BIN_PADS[factor2], factor2 === 'rice' ? '🍚' : '🐟');
}

marker(POT_PAD, '🍲').name = 'potPad';
marker(BAR_PAD, '🏮');
export const counterPad              = marker(COUNTER_PAD, '🍲');
const MARK_ICON: Record<Ing, string> = { rice: '🌾', fish: '🐟', mush: '🍄' };

export const machineMarks = (['rice', 'fish', 'mush'] as const).flatMap(factor3 => Array.from({ length: factor3 === 'mush' ? MAX_MACHINES : 1 }, (_, i) =>
{
    const mesh2 = marker(machinePad(factor3, i), MARK_ICON[factor3], factor3 === 'mush' ? parts.grow : cellar);
    mesh2.visible = false;

    return { k: factor3, i, m: mesh2 };
}));

export function drawSlot(slot2: Slot, dt: number)
{
    const fight                        = currentFight().lines[slot2.k];
    const machine: Machine | undefined = fight.m[slot2.i];
    slot2.g.visible = slot2.i < fight.n;

    if (!slot2.g.visible || !machine)
    {
        return;
    }

    const up = fight.up;
    slot2.looks[0].visible = !up;
    slot2.looks[1].visible = !!up;
    const spots = slot2.spots[up];
    const cap   = mach(slot2.k).cap;
    slot2.items.forEach((it, j) =>
    {
        let point = -1;

        const choosePoint = (): number =>
        {
            if (j < machine.ready)
            {
                return 1;
            }

            if (j === machine.ready && j < cap)
            {
                return machine.p;
            }

            return -1;
        };

        if (slot2.k === 'mush')
        {
            point = choosePoint();
        }
        else if (j < machine.items.length)
        {
            point = machine.items[j];
        }

        it.visible = point >= 0 && j < spots.length;

        if (!it.visible)
        {
            return;
        }

        it.position.copy(spots[j]);

        placeSlot2();

        function placeSlot2()
        {
            if (slot2.k === 'fish')
            {
                it.children[0].visible = point < 1;
                it.children[1].visible = point >= 1;
            }
            else
            {
                ((it as Mesh).material as MeshLambertMaterial).color.lerpColors(RAW[slot2.k], DONE[slot2.k], Math.min(1, point));
            }

            // (a ready one sits up a little bigger, to be seen from across the room)
            const chooseFactor3 = () =>
            {
                if (slot2.k === 'mush')
                {
                    return 0.3 + 0.7 * point;
                }

                if (point >= 1)
                {
                    return 1.25;
                }

                return 1;
            };

            const factor3 = chooseFactor3();

            if (slot2.k === 'rice')
            {
                it.scale.set(0.1 * factor3, (slot2.looks[1].visible ? 0.08 : 0.06) * factor3, 0.1 * factor3);
            }
            else if (slot2.k === 'fish')
            {
            // laid flat round the salt, lengthways, leaning down its slope; hung face on along the smokehouse's front
                it.scale.setScalar(0.55 * factor3);

                if (up)
                {
                    it.rotation.set(Math.PI / 2, 0, 0, 'YXZ');
                }
                else
                {
                    it.rotation.set(-0.35, Math.atan2(spots[j].x, spots[j].z), 0, 'YXZ');
                }
            }
            else
            {
                it.scale.set(0.15 * factor3, 0.1 * factor3, 0.15 * factor3);
            }
        }
    });
    // the steamers and the smokehouse puff while something's in them
    const busy = up && machine.items.some(item => item < 1);

    for (const st of slot2.steam)
    {
        st.visible = !!busy;

        if (!busy)
        {
            continue;
        }

        st.userData.t = (st.userData.t + dt * 0.4) % 1;
        const progress = st.userData.t as number;
        st.position.set(Math.sin(progress * 6 + st.id) * 0.12 + (slot2.k === 'fish' ? 0.3 : 0), (slot2.k === 'fish' ? 1.8 : 1.2) + progress * 1.2, Math.cos(progress * 5) * 0.1 - (slot2.k === 'fish' ? 0.2 : 0));
        st.scale.setScalar(0.1 + progress * 0.25);
    }
}

// ---------- the ledge, the counter and the soup bar ----------
export const MAKE: Record<Ing, () => Mesh> = { rice: newReadyRice, fish: newCuredFish, mush: newMushroom };

export const TRAY: Record<Ing, { across: number; deep: number; w: number; d: number; h: number; turn: number }> = {
    rice: { across: 2, deep: 2, w: 0.25, d: 0.22, h: 0.09, turn: 0 },
    fish: { across: 2, deep: 1, w: 0.33, d: 0, h: 0.08, turn: Math.PI / 2 },
    mush: { across: 4, deep: 2, w: 0.13, d: 0.18, h: 0.08, turn: 0 },
};
export const TRAY_TOP = HEARTH.h * 0.75 + 0.055;
export const TRAY_Z   = HEARTH.z + HEARTH.d / 2 + 0.3;
const dimmed          = new Map<Material, Material>();
const dark            = new Set<Material>();

export function dimOne(mesh2: Mesh)
{
    const was = mesh2.material as Material;

    if (Array.isArray(mesh2.material) || dark.has(was))
    {
        return;
    }

    let material2 = dimmed.get(was);

    if (!material2)
    {
        material2 = quietly(() => was.clone());
        (material2 as MeshLambertMaterial).color?.multiplyScalar(0.45);
        dimmed.set(was, material2);
        dark.add(material2);
    }

    mesh2.material = material2;
}
