import { Color, Group, type Material, Mesh, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { cellar, CY, parts } from './cellar';
import { BAR_PAD, BIN_PADS, COUNTER_PAD, HEARTH, type Ing, LADDER_PAD, machineAt, machinePad, MAX_MACHINES, POT_PAD } from './ecs/cellarPlan';
import { decal, drawPad } from './decals';
import { currentFight, type Machine, mach } from './fight';
import { newCuredFish, newMushroom, newReadyRice, newFillet } from './items';
import { MUSHROOM_MIDDLE } from './items/food';
import { apart, dice, K, quietly } from './kit';
import { looksOf } from './kitchenSlots/looks';
import { G, mesh } from './render';
import { V, type XZ } from './util';

const SPOTS_FOR_STEP_COUNT             = 5;
export const DRAW_POT_STEW_K_THRESHOLD = 0.002;
export const HOT_THRESHOLD_LIMIT       = 3;
export const DRAW_CREW_THRESHOLD       = 0.3;
const MUSHROOM_TURN                    = 2.4;

export const add = <Item extends Object3D>(object: Object3D, object2: Item) =>
{
    object.add(object2);

    return object2;
};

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

    return [[0, 1, 2, 3, 4, 5].map(j => V(-0.8 + j * 0.32, 0.34, j % 2 ? -0.26 : 0.26)),
        [...[0, 1, 2, 3, 4].map(j => V(-0.8 + j * 0.4, 0.37, 0.18)), ...[0, 1, 2, 3].map(j => V(-0.6 + j * 0.4, 0.97, 0))]];
}

const RAW_RICE  = new Color(0xC8B48A);
const DONE_RICE = new Color(0xFFFBEF);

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
            return mesh({ geo: K.dome, material: new MeshLambertMaterial({ color: RAW_RICE }) });
        }

        if (ing === 'fish')
        {
            return fishSlice();
        }

        return newMushroom();
    };

    const group = chooseGroup();

    return group;
}

export const smoke         = new MeshLambertMaterial({ color: 0xF4F1EA, transparent: true, opacity: 0.22, depthWrite: false });
export const slots: Slot[] = [];
const lookDice             = dice(0x10C5);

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

        const looks = apart(() => looksOf(factor, group), lookDice);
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
quietly(() => marker(LADDER_PAD, '🪜'));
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
            else if (slot2.k === 'rice')
            {
                ((it as Mesh).material as MeshLambertMaterial).color.lerpColors(RAW_RICE, DONE_RICE, Math.min(1, point));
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
                it.scale.setScalar(factor3);
                it.position.y += MUSHROOM_MIDDLE * factor3;
                it.rotation.y = j * MUSHROOM_TURN;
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
