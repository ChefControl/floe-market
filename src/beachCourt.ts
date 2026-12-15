import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, type Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
import { crowdModel, type Person } from './characters';
import { sandEdge } from './beachEdge';
import { decal, drawPad } from './decals';
import { apart, Build, detail, dice, jitter, K, rbox, seasonLayer } from './kit';
import { BEACH } from './layout';
import { C } from './palette';
import { player } from './player';
import { bakePainted, canvasTex, mesh, painted, scene } from './render';
import { current, type Swatch } from './season';
import { bubble } from './speech';
import { V, type XZ } from './util';
import { crowdStyle } from './wardrobe';

const UMBRELLA_BUILD2_COUNT       = 8;
const TEX_STEP_COUNT              = 1400;
const TEX_THRESHOLD               = 0.5;
const SMALL_TIME_THRESHOLD        = 0.02;
const BUILD_ROW_LIMIT             = 5;
export const MISS_RALLY_N_LIMIT   = 15;
export const MISS_RALLY_N_LIMIT_2 = 5;
const COURT_X                     = 10.6;
export const HIM                  = { x: COURT_X, z: -15.3 };
export const PAD                  = { x: COURT_X, z: -11.3 };
export const REACH                = 0.95;
export const UMBRELLAS: XZ[]      = [{ x: 8.75, z: -9.3 }, { x: 8.65, z: -16.7 }];
export const TOWER                = { x: 11.0, z: -18.1 };
export const COOL                 = { x: 9.35, z: -15.9 };
const BLUE                        = 0x0038B8;
// The paddle's angle in the arm at its ready pose, so it stands upright there (a paddle held up in front).
export const READY       = -0.9;
const SNOWY: Swatch      = [1, 0, 0, 0];
export const beachSeason = () => current() === 'spring' || current() === 'summer';
export const T0          = 1.15;
export const T_MIN       = 0.5;
export const FASTER      = 0.94;
const EARLY              = [0.28, 0.12];
export const LATE        = 0.07;
export const SERVE       = 0.8;
export const SWING       = 0.25;
export const DROP        = 0.6;
export const OVER        = 1.4;
type Rally = 'idle' | 'serve' | 'toYou' | 'toHim' | 'missed';
// The rally, for tests too: what's happening, the hits so far, how long the ball's flight is and how far into it.
export const rally = { state: 'idle' as Rally, n: 0, T: T0, t: 0, over: 0 };
export const early = (time = rally.T) => EARLY[1] + (EARLY[0] - EARLY[1]) * (time - T_MIN) / (T0 - T_MIN);

// ---------- the beach ----------
export interface Built {

    g: Group;

    fair: Group;

    snow: Mesh;
    him:  Person;

    his: Group; yours: Group; ball: Mesh; shadow: Mesh; shadowMat: MeshBasicMaterial;
    pad:  Mesh;
    says: ReturnType<typeof bubble>;
}

function paddle(blade: number, turn: number)
{
    const group = new Group();
    group.position.set(0, -0.315, 0.004);
    group.rotation.set(-READY, turn, 0);
    const second = new Build()
        .add({ geo: new CylinderGeometry(0.018, 0.02, 0.12, 6), color: C.ink, x: 0, y: 0.05, z: 0 })
        .add({ geo: new CylinderGeometry(0.115, 0.115, 0.018, 14), color: blade, x: 0, y: 0.2, z: 0, rot: [Math.PI / 2, 0, 0] })
        .add({ geo: new CylinderGeometry(0.118, 0.118, 0.008, 14), color: C.snow, x: 0, y: 0.2, z: 0, rot: [Math.PI / 2, 0, 0] });
    group.add(second.mesh());

    return group;
}

function umbrella({ build2, x, z, first, second }: { build2: Build; x: number; z: number; first: number; second: number })
{
    build2.add({ geo: K.post, color: C.snow, x, y: 1.0, z, rot: [0, 0, 0.06], scale: [0.025, 2.0, 0.025] });

    for (let i = 0; i < UMBRELLA_BUILD2_COUNT; i++)
    {
        const panel = new ConeGeometry(1.05, 0.42, 1, 1, true, i * Math.PI / 4, Math.PI / 4);
        build2.add({ geo: panel, color: i % 2 ? second : first, x: x + 0.12, y: 2.02, z, rot: [0, 0, 0.06] });
    }

    build2.add({ geo: K.ball, color: second, x: x + 0.13, y: 2.24, z, rot: null, scale: 0.04 });
}

function sand(width: number, distance: number)
{
    const lo  = mesh({ geo: new PlaneGeometry(width, distance), material: C.sand });
    const css = (color2: number, first = 1) => `rgba(${color2 >> 16},${color2 >> 8 & 255},${color2 & 255},${first})`;
    const tex = canvasTex(128, 512, (context, cw, ch) =>
    {
        context.fillStyle = css(C.sand);
        context.fillRect(0, 0, cw, ch);

        for (let i = 0; i < TEX_STEP_COUNT; i++)
        {
            context.fillStyle = jitter(0, 1) < TEX_THRESHOLD ? css(C.wetSand, 0.35) : css(C.snow, 0.35);
            context.fillRect(jitter(0, cw), jitter(0, ch), 1.2, 1.2);
        }

        context.strokeStyle = css(C.wetSand, 0.28);
        context.lineWidth = 2;

        for (let y = 8; y < ch; y += 14)
        {
            context.beginPath();

            for (let x = 0; x <= cw; x += 8)
            {
                context.lineTo(x, y + Math.sin(x * 0.09 + y) * 3);
            }

            context.stroke();
        }
    });
    const hi = mesh({ geo: new PlaneGeometry(width, distance), material: new MeshLambertMaterial({ map: tex.tex }) });

    for (const mesh2 of [lo, hi])
    {
        mesh2.rotation.x = -Math.PI / 2;
        mesh2.receiveShadow = true;
    }

    detail(lo, hi);

    return [lo, hi];
}

interface Block { w: number; h: number; d: number; c: number; x: number; y: number; z: number; ry: number; rz: number }
type Add = (options: { width: number; height: number; depth: number; color: number; x: number; y: number; z: number; ry?: number; rz?: number }) => void;

function blocks(callback: (add2: Add) => void)
{
    const out: Block[] = [];
    callback(({ width, height: height2, depth: distance, color: color2, x, y, z, ry = 0, rz = 0 }) => out.push({ w: width, h: height2, d: distance, c: color2, x, y, z, ry, rz }));

    return out;
}

let BOX: BoxGeometry;

function twin(group: Group, bs: Block[])
{
    if (!BOX)
    {
        BOX = new BoxGeometry(1, 1, 1);
    }

    const lo = mesh({ geo: bakePainted(bs.map(block => ({ geo: BOX, c: block.c, at: [block.x, block.y, block.z], rot: [0, block.ry, block.rz], scale: [block.w, block.h, block.d] }))), material: painted, x: 0, y: 0, z: 0, cast: true });
    const hi = new Build();

    for (const block of bs)
    {
        const time  = Math.min(block.w, block.h, block.d);
        const small = time < SMALL_TIME_THRESHOLD;
        hi.add({ geo: small ? BOX : rbox({ width: block.w, height: block.h, depth: block.d, radius: Math.min(0.015, time / 3) }), color: block.c, x: block.x, y: block.y, z: block.z, rot: [0, block.ry, block.rz], scale: small ? [block.w, block.h, block.d] : undefined });
    }

    const high = hi.mesh({ cast: true, material: painted });
    group.add(lo, high);
    detail(lo, high);
}

export function build(): Built
{
    const group = new Group();
    const fair  = new Group();
    group.visible = false;
    group.add(fair);
    scene.add(group);
    // ---- the sand, the wet strip along the water, and the snow on them in winter ----
    const width    = BEACH.x1 - BEACH.x0;
    const distance = BEACH.z1 - BEACH.z0;
    const sandy    = sand(width, distance);

    return finishSnow();

    function finishSnow()
    {
        addBeach();

        function addBeach()
        {
            for (const mesh2 of sandy)
            {
                mesh2.position.set(BEACH.x0 + width / 2, 0.004, BEACH.z0 + distance / 2);
                group.add(mesh2);
            }
        }

        const wet = mesh({ geo: new PlaneGeometry(0.6, BEACH.shore - BEACH.z0), material: C.wetSand });
        wet.rotation.x = -Math.PI / 2;
        wet.position.set(BEACH.x0 + 0.3, 0.006, (BEACH.z0 + BEACH.shore) / 2);
        group.add(wet);
        const snow = seasonLayer(mesh({ geo: new PlaneGeometry(width, distance), material: C.snow }), SNOWY);
        snow.rotation.x = -Math.PI / 2;
        snow.position.set(BEACH.x0 + width / 2, 0.008, BEACH.z0 + distance / 2);
        group.add(snow);

        // ---- what stands on it: umbrellas and towels and the cool box, in season; and the tower ----
        const props = new Build();

        return finishHim();

        function finishHim()
        {
            for (const point of UMBRELLAS)
            {
                umbrella({ build2: props, x: point.x, z: point.z, first: C.paper, second: C.rope });
            }

            fair.add(props.mesh());
            twin(fair, blocks((add2: Add) =>
            {
                for (const [i, point2] of UMBRELLAS.entries())
                {
                    // a towel before each, striped across
                    const tx     = point2.x + 0.75;
                    const color2 = i ? C.tomato : C.amber;
                    add2({ width: 0.8, height: 0.012, depth: 1.6, color: color2, x: tx, y: 0.012, z: point2.z });

                    for (const factor of [-1, 1])
                    {
                        add2({ width: 0.8, height: 0.014, depth: 0.12, color: C.snow, x: tx, y: 0.013, z: point2.z + factor * 0.55 });
                    }
                }

                // the cool box
                add2({ width: 0.55, height: 0.36, depth: 0.38, color: BLUE, x: COOL.x, y: 0.18, z: COOL.z });
                add2({ width: 0.57, height: 0.08, depth: 0.4, color: C.snow, x: COOL.x, y: 0.39, z: COOL.z });
            }));
            twin(group, blocks((add2: Add) =>
            {

                const { x, z } = TOWER;
                const top      = 1.5;
                const roof     = C.rope;

                for (const [dx, dz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]])
                {
                    add2({ width: 0.1, height: top, depth: 0.1, color: C.post, x: x + dx, y: top / 2, z: z + dz });
                }

                add2({ width: 1.4, height: 0.08, depth: 1.4, color: C.plank, x, y: top, z });
                add2({ width: 1.2, height: 0.95, depth: 0.06, color: C.snow, x, y: top + 0.5, z: z - 0.6 });
                add2({ width: 1.2, height: 0.95, depth: 0.06, color: C.snow, x, y: top + 0.5, z: z + 0.6 });
                add2({ width: 0.06, height: 0.95, depth: 1.2, color: C.snow, x: x + 0.6, y: top + 0.5, z });
                add2({ width: 0.06, height: 0.3, depth: 1.2, color: C.snow, x: x - 0.6, y: top + 0.18, z });
                add2({ width: 1.55, height: 0.08, depth: 1.55, color: roof, x, y: top + 1.0, z });
                add2({ width: 0.9, height: 0.12, depth: 0.1, color: roof, x: x + 0.05, y: top + 0.85, z: z + 0.64 });

                for (let row2 = 0; row2 < BUILD_ROW_LIMIT; row2++)
                {
                    add2({ width: 0.5, height: 0.04, depth: 0.06, color: C.post, x, y: 0.25 + row2 * 0.3, z: z + 0.95 - row2 * 0.03 });
                }

                for (const factor of [-1, 1])
                {
                    add2({ width: 0.05, height: top + 0.1, depth: 0.05, color: C.post, x: x + factor * 0.26, y: (top + 0.1) / 2, z: z + 0.92, ry: 0, rz: 0 });
                }
            }));

            // ---- the beachgoers, sitting it out under the umbrellas ----
            UMBRELLAS.forEach((point2, i) =>
            {
                const st = crowdStyle(271_200 + i * 13);
                Object.assign(st, { summer: i ? 'shades' : 'straw', skirt: null });
                const person = crowdModel(st, 'parka');
                person.restyle(i ? C.lacquer : C.shallows, st);
                person.season = 'summer';
                person.wear();
                person.position.set(point2.x + 0.65, -0.2, point2.z + (i ? 0.2 : -0.2));
                person.rotation.y = Math.PI / 2 + (i ? 0.3 : -0.3);

                for (const leg of person.legs)
                {
                    leg.rotation.x = -1.5;
                }

                for (const arm of person.arms)
                {
                    arm.rotation.x = 0.3;
                }

                fair.add(person);
            });

            // ---- the regular, tanned, in a sun hat and his beach clothes, his paddle and the ball ----
            const st = crowdStyle(271_301);
            Object.assign(st, { woman: false, skirt: null, skin: 0xC68B5E, summer: 'sunhat', summerC: BLUE, hat: 'bare', glasses: null, legs: C.navy, height: 1.02 });
            const him = crowdModel(st, 'parka');
            him.restyle(C.snow, st);
            him.season = 'summer';
            him.wear();
            him.position.set(HIM.x, 0, HIM.z);
            fair.add(him);

            return finishBall();

            function finishBall()
            {
                const his = paddle(C.endGrain, 0.7);
                him.arms[0].add(his);
                const yours = paddle(C.endGrain, -0.7);
                yours.visible = false;
                player.g.arms[0].add(yours);
                const ball = mesh({ geo: K.ball, material: C.tomato, x: HIM.x, y: 1.4, z: HIM.z + 0.5, cast: true });
                ball.scale.setScalar(0.07);
                ball.userData.noBatch = true;
                scene.add(ball);
                const shadowMat = new MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.25, depthWrite: false });
                const shadow    = mesh({ geo: K.dot, material: shadowMat });
                shadow.scale.set(0.06, 0.002, 0.06);
                shadow.userData.noBatch = true;
                scene.add(shadow);
                const pad = decal(1.9, (context, cw, ch) => drawPad({ context, width: cw, height: ch, icon: '🏓' })).mesh;
                pad.position.set(PAD.x, 0.012, PAD.z);
                fair.add(pad);

                group.add(apart(() => sandEdge(sandy[0], sandy[1], wet), dice(0x5A4DF)));
                const says = bubble(scene, 2.0);

                return { g: group, fair, snow, him, his, yours, ball, shadow, shadowMat, pad, says };
            }
        }
    }
}

export const from     = new Vector3();
export const to       = new Vector3();
export const on       = new Vector3();
export const beachCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
