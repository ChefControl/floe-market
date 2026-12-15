import { ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, RepeatWrapping, Shape, type Texture } from 'three';
import { newBowl } from './items';
import { canvasTex, G, mat, mesh } from './render';
import type { XZ } from './util';

const RUBBER_TOP_THRESHOLD = 0.5;
const SEND_WAITING_LENGTH  = 40;

const STEEL      = 0x5E676E;
const STEEL_DARK = 0x33393D;
const HOLE       = 0x0B0C0D;
const ROLLER     = 0x6C7378;
const BRASS      = 0xB8923A;

const BELT = { w: 0.48, top: 0.075 };
const HOOD = { w: 0.7, h: 0.38, d: 0.62 };

let cheekGeo: ExtrudeGeometry | null = null;
const cheek                          = () => cheekGeo ??= (() =>
{
    const sh = new Shape();
    sh.moveTo(0, 0);
    sh.lineTo(HOOD.d, 0);
    sh.lineTo(0, HOOD.h);
    sh.closePath();
    const geometry = new ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false });
    geometry.translate(0, 0, -0.025);
    geometry.rotateY(-Math.PI / 2);

    return geometry;
})();

const DIP     = 0.18;
const TILE    = 1;
const CLEAT   = 0.22;
const cleatAt = new Matrix4();

export interface Stretch { from: number; to: number; up?: boolean; down?: boolean; rise?: number }

export interface UnderBelt {

    group: Group;

    parts: { s: Stretch; g: Group; belt: Mesh; up: Group | null; down: Group | null }[];

    send(mush: boolean, leave: number | undefined, off: (mush: boolean) => void): void;
    update(dt: number): void;

    at(distance: number): { x: number; z: number; ry: number };

    length: number;
    ride:   number;
    speed:  number;

    riding(past?: number): number;
}

// The belt's rubber: dark, with a slat across every so often and, now and then, a faint arrow the way it runs.
let rubber: Texture | null = null;

function rubberTex()
{
    if (rubber)
    {
        return rubber;
    }

    rubber = canvasTex(64, 256, (context, width, height) =>
    {
        context.fillStyle = '#26282A';
        context.fillRect(0, 0, width, height);
        context.fillStyle = '#1A1B1C';

        for (let y = 0; y < height; y += 32)
        {
            context.fillRect(0, y, width, 5);
        }

        context.strokeStyle = 'rgba(200, 190, 160, 0.22)';
        context.lineWidth = 5;
        context.beginPath();
        context.moveTo(width * 0.25, 150);
        context.lineTo(width * 0.5, 120);
        context.lineTo(width * 0.75, 150);
        context.stroke();
    }).tex;
    rubber.wrapS = rubber.wrapT = RepeatWrapping;

    return rubber;
}

function rubberTop(run: number)
{
    const boxGeometry = G.box.clone();
    const uv          = boxGeometry.getAttribute('uv');
    const pos         = boxGeometry.getAttribute('position');
    const nor         = boxGeometry.getAttribute('normal');

    for (let i = 0; i < uv.count; i++)
    {
        if (nor.getY(i) > RUBBER_TOP_THRESHOLD)
        {
            uv.setY(i, (pos.getZ(i) + 0.5) * run / TILE);
        }
    }

    return boxGeometry;
}

export function underBelt(path: XZ[], y: number, { speed = 1.6, gap = 0.3, stretches }: {
    speed?: number; gap?: number; stretches: Stretch[];
}): UnderBelt
{
    const group  = new Group();
    const legs   = path.slice(1).map((point, i) => ({ a: path[i], b: point, len: Math.hypot(point.x - path[i].x, point.z - path[i].z) }));
    const length = legs.reduce((total, left) => total + left.len, 0);

    const at = (distance: number) =>
    {
        for (const leg of legs)
        {
            if (distance <= leg.len || leg === legs[legs.length - 1])
            {
                const factor = Math.min(1, Math.max(0, distance / leg.len));

                return { x: leg.a.x + (leg.b.x - leg.a.x) * factor, z: leg.a.z + (leg.b.z - leg.a.z) * factor, ry: Math.atan2(leg.b.x - leg.a.x, leg.b.z - leg.a.z) };
            }

            distance -= leg.len;
        }

        return { x: path[0].x, z: path[0].z, ry: 0 };
    };

    const tex = rubberTex().clone();
    tex.needsUpdate = true;
    const rubberMat = new MeshLambertMaterial({ map: tex });
    const steelMat  = new MeshLambertMaterial({ color: STEEL });

    const hood = (point: Group, hz: number, back: 1 | -1) =>
    {
        const group2 = new Group();
        point.add(group2);

        const box = ({ color: color2, x, height, z, sx, sy, sz, shadow = true }: { color: number; x: number; height: number; z: number; sx: number; sy: number; sz: number; shadow?: boolean }) =>
        {
            const mesh2 = mesh({ geo: G.box, material: color2, x, y: height, z, cast: shadow });
            mesh2.scale.set(sx, sy, sz);
            group2.add(mesh2);

            return mesh2;
        };

        // (each cheek a wedge, as built facing +z from its mouth: turned about for one behind)
        for (const scale2 of [-1, 1])
        {
            const mesh2 = new Mesh(cheek(), steelMat);
            mesh2.castShadow = true;
            mesh2.position.set(scale2 * (HOOD.w / 2 - 0.025), 0, hz);
            mesh2.rotation.y = back > 0 ? 0 : Math.PI;
            group2.add(mesh2);
        }

        const top = box({ color: STEEL, x: 0, height: HOOD.h / 2 + 0.012, z: hz + back * HOOD.d / 2, sx: HOOD.w, sy: 0.03, sz: Math.hypot(HOOD.d, HOOD.h) + 0.02 });
        top.rotation.x = back * Math.atan2(HOOD.h, HOOD.d);
        box({ color: STEEL_DARK, x: 0, height: HOOD.h, z: hz + back * 0.015, sx: HOOD.w + 0.03, sy: 0.05, sz: 0.07 });
        box({ color: BRASS, x: 0, height: HOOD.h + 0.027, z: hz + back * 0.015, sx: HOOD.w + 0.035, sy: 0.012, sz: 0.075, shadow: false });
        box({ color: HOLE, x: 0, height: (HOOD.h - 0.04) / 2, z: hz + back * 0.04, sx: HOOD.w - 0.1, sy: HOOD.h - 0.05, sz: 0.03, shadow: false });
        box({ color: STEEL_DARK, x: 0, height: 0.015, z: hz + back * (HOOD.d + 0.02), sx: HOOD.w + 0.03, sy: 0.03, sz: 0.06 });

        return group2;
    };

    return finishPlaceCleats();

    function finishPlaceCleats(): UnderBelt
    {
        const cleats: { cl: InstancedMesh; len: number; run: number }[] = [];
        let moved                                                       = 0;

        const placeCleats = () =>
        {
            for (const { cl, len, run } of cleats)
            {
            // (each going round on its own: out of sight under the rollers between the ends)
                const factor = moved * len / run;
                const loop   = cl.count * CLEAT;

                for (let i = 0; i < cl.count; i++)
                {
                    cleatAt.makeScale(BELT.w - 0.04, 0.025, 0.025).setPosition(0, BELT.top + 0.012, 0.1 + ((i * CLEAT + factor) % loop));
                    cl.setMatrixAt(i, cleatAt);
                }

                cl.instanceMatrix.needsUpdate = true;
            }
        };

        const parts = stretches.map(stretch =>
        {
            const point  = at(stretch.from);
            const run    = stretch.to - stretch.from;
            const rise   = stretch.rise ?? 0;
            const group2 = new Group();
            group2.position.set(point.x, y, point.z);
            group2.rotation.y = point.ry;
            group.add(group2);
            // (a climbing stretch's belt tilted up along it, its hoods and legs standing level)
            const tilt = new Group();
            const len  = Math.hypot(run, rise);
            tilt.rotation.x = -Math.atan2(rise, run);
            group2.add(tilt);

            const box = ({ group: group3, color: color2, x, height, z, sx, sy, sz }: { group: Group; color: number; x: number; height: number; z: number; sx: number; sy: number; sz: number }) =>
            {
                const mesh2 = mesh({ geo: G.box, material: color2, x, y: height, z, cast: true });
                mesh2.scale.set(sx, sy, sz);
                group3.add(mesh2);

                return mesh2;
            };

            // the frame either side, the rubber between, and a roller at each end (under a hood, where there's one)
            return finishBelt();

            function finishBelt()
            {
                for (const factor of [-1, 1])
                {
                    box({ group: tilt, color: STEEL_DARK, x: factor * (BELT.w / 2 + 0.03), height: BELT.top / 2 + 0.005, z: len / 2, sx: 0.06, sy: BELT.top + 0.01, sz: len });
                }

                const belt = new Mesh(rubberTop(run), rubberMat);
                belt.position.set(0, BELT.top - 0.01, len / 2);
                belt.scale.set(BELT.w, 0.02, len);
                tilt.add(belt);

                addBelt();

                function addBelt()
                {
                    for (const z of [0.02, len - 0.02])
                    {
                        const mesh2 = mesh({ geo: G.cyl, material: ROLLER, x: 0, y: BELT.top - 0.03, z, cast: false });
                        mesh2.scale.set(0.05, BELT.w + 0.04, 0.05);
                        mesh2.rotation.z = Math.PI / 2;
                        tilt.add(mesh2);
                    }

                    if (rise)
                    {

                        const cl = new InstancedMesh(G.box, mat(STEEL_DARK), Math.max(1, Math.floor((len - 0.2) / CLEAT)));
                        cl.castShadow = cl.receiveShadow = true;
                        cl.frustumCulled = false;
                        tilt.add(cl);
                        cleats.push({ cl, len, run });

                        for (const factor2 of [-1, 1])
                        {
                            box({ group: tilt, color: STEEL, x: factor2 * (BELT.w / 2 + 0.05), height: BELT.top + 0.07, z: len / 2 + 0.05, sx: 0.025, sy: 0.05, sz: len - 0.1 });
                        }

                        for (const item of [0.4, 0.75])
                        {
                            for (const factor3 of [-1, 1])
                            {
                                const height = rise * item;
                                box({ group: group2, color: STEEL_DARK, x: factor3 * (BELT.w / 2 + 0.03), height: height / 2, z: run * item, sx: 0.04, sy: height, sz: 0.04 });
                            }
                        }
                    }
                }

                return { s: stretch, g: group2, belt, up: stretch.up ? hood(group2, 0, -1) : null, down: stretch.down ? hood(group2, run, 1) : null };
            }
        });
        placeCleats();
        // the bowls on show, a few of each kind, given each frame to whichever riders are on a stretch
        const ride  = BELT.top + 0.035;
        const room  = Math.ceil(stretches.reduce((total, stretch) => total + stretch.to - stretch.from, 0) / gap) + 1;
        const shown = [false, true].flatMap(mush => Array.from({ length: room }, () =>
        {
            const mesh2 = newBowl({ mush });
            mesh2.scale.setScalar(0.78);
            mesh2.visible = false;
            group.add(mesh2);

            return { o: mesh2, mush };
        }));
        type Rider = { d: number; mush: boolean; leave: number; off: (mush: boolean) => void };
        const riders: Rider[]  = [];
        const waiting: Rider[] = [];

        const dip = (distance: number) =>
        {
            const stretch = stretches.find(stretch2 => distance >= stretch2.from && distance <= stretch2.to);

            if (!stretch)
            {
                return 1;
            }

            const down = stretch.down && parts[stretches.indexOf(stretch)].down?.visible ? Math.max(0, 1 - (stretch.to - distance) / DIP) : 0;
            const up   = stretch.up ? Math.max(0, 1 - (distance - stretch.from) / DIP) : 0;

            return Math.max(down, up);
        };

        return {
            group, parts, at, length, ride, speed,
            send(mush, leave, off)
            {
                waiting.push({ d: 0, mush, leave: Math.min(leave ?? length, length), off });

                if (waiting.length > SEND_WAITING_LENGTH)
                {
                    waiting.shift()!.off(false);
                }
            },
            riding: past => [...riders, ...waiting].filter(rider => past === undefined || rider.leave >= past).length,
            update(dt)
            {
            // the rubber (and a climbing stretch's cleats) going along at the bowls' pace: `speed` along the floor
                moved += speed * dt;
                tex.offset.y = -(moved / TILE) % 1;
                placeCleats();
                const last = Math.min(...riders.map(rider => rider.d), Infinity);

                if (waiting.length && last >= gap)
                {
                    riders.push(waiting.shift()!);
                }

                for (let i = riders.length - 1; i >= 0; i--)
                {
                    const rider = riders[i];
                    rider.d += speed * dt;

                    if (rider.d >= rider.leave)
                    {
                        riders.splice(i, 1);
                        rider.off(rider.mush);
                    }
                }

                for (const scale2 of shown)
                {
                    scale2.o.visible = false;
                }

                placeRider2();

                function placeRider2()
                {
                    for (const rider2 of riders)
                    {
                        const factor = dip(rider2.d);

                        if (factor >= 1)
                        {
                            continue;
                        }

                        const scale3 = shown.find(object => object.mush === rider2.mush && !object.o.visible);

                        if (!scale3)
                        {
                            continue;
                        }

                        const point = at(rider2.d);
                        const on    = stretches.find(stretch => rider2.d >= stretch.from && rider2.d <= stretch.to);
                        const up    = on?.rise ? on.rise * (rider2.d - on.from) / (on.to - on.from) : 0;
                        scale3.o.position.set(point.x, y + ride + up - factor * 0.25, point.z);
                        scale3.o.rotation.y = point.ry;
                        scale3.o.visible = true;
                    }
                }
            },
        };
    }
}
