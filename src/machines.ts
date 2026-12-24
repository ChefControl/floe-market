import {
    CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshLambertMaterial, PlaneGeometry,
    Quaternion, TorusGeometry, TubeGeometry, BoxGeometry, type Vector3,
} from 'three';
import { REACH } from './ecs/fishing';
import { HARPOON, NET } from './ecs/marketPlan';
import { type Line, lineFloor } from './fishing';
import { apart, baked, detail, dice, quietly, seasonLayer, shadowsOf } from './kit';
import { oldLook } from './oldLooks';
import { netRig, netSnow, turretBase, turretHead } from './propsMachines';
import { canvasTex, G, mesh, painted, scene } from './render';
import { lay, ropeGeometry, sagOf } from './rope';
import { FY, V } from './util';

const AIM_FLAT_THRESHOLD  = 0.3;
const BUILD_NET_LOW_COUNT = 7;

const STEEL = 0x5B6B78;
const DARK  = 0x3C4C58;
const CORAL = 0xFF6B4A;
const WOOD  = 0x8A5A3B;
const ROPE  = 0xE3C26B;

const SEAT = V(0, 0.04, 0.77);

const HEAD_Y = 0.72;

const REST = 0.07;

export interface Turret {
    g:    Group;
    head: Group;

    line: Line;

    ready(dt: number, target: Vector3 | null, wind: number): void;

    fired(fish: Vector3, next: number): void;
}

const vector = V(0, 0, 1);
const muzzle = V(0, 0, 0);
const hit    = V(0, 0, 0);
const to     = V(0, 0, 0);
const tail   = V(0, 0, 0);
const let0   = V(0, 0, 0);
const aimQ   = new Quaternion();
const wrap   = (first: number) => first - Math.round(first / (Math.PI * 2)) * Math.PI * 2;

const smooth = (factor: number) =>
{
    const color2 = Math.max(0, Math.min(1, factor));

    return color2 * color2 * (3 - 2 * color2);
};

export function buildTurret(): Turret
{
    const group = new Group();
    group.position.set(HARPOON.x, FY, HARPOON.z);
    const [low, lowHead] = quietly(() => [new Group(), new Group()]);
    // (what's new is built on dice of its own, so neither the game's luck nor the scenery's dice move for it)
    const [lowDart, dart] = apart(() => [new Group(), new Group()], dice(0x4A28));
    group.add(low);
    low.add(mesh({ geo: new CylinderGeometry(0.5, 0.55, 0.12, 18), material: WOOD, x: 0, y: 0.06, z: 0, cast: true }));
    low.add(mesh({ geo: new CylinderGeometry(0.16, 0.22, 0.42, 12), material: DARK, x: 0, y: 0.33, z: 0, cast: true }));
    low.add(mesh({ geo: new CylinderGeometry(0.24, 0.24, 0.06, 16), material: CORAL, x: 0, y: 0.56, z: 0, cast: true }));
    const head = new Group();
    head.position.y = HEAD_Y;
    group.add(head);
    head.rotation.order = 'YXZ';
    head.add(lowHead);

    // the yoke, and the barrel between its arms
    assembleMachine();

    return finishPose();

    function assembleMachine()
    {
        addBarrel();

        // a reel of rope on the side, for reeling the catch in
        const reel = mesh({ geo: new CylinderGeometry(0.13, 0.13, 0.1, 16), material: DARK, x: 0.22, y: 0.02, z: -0.05, cast: true });
        reel.rotation.z = Math.PI / 2;
        lowHead.add(reel);
        const coil = mesh({ geo: new TorusGeometry(0.1, 0.035, 8, 18), material: ROPE, x: 0.22, y: 0.02, z: -0.05 });
        coil.rotation.y = Math.PI / 2;
        lowHead.add(coil);

        // handles at the back
        for (const scale4 of [-1, 1])
        {
            const grip = mesh({ geo: new CylinderGeometry(0.025, 0.025, 0.22, 8), material: DARK, x: scale4 * 0.09, y: 0.04, z: -0.38 });
            grip.rotation.x = 0.5;
            lowHead.add(grip);
        }

        function addBarrel()
        {
            for (const scale2 of [-1, 1])
            {
                lowHead.add(mesh({ geo: new BoxGeometry(0.05, 0.28, 0.22), material: DARK, x: scale2 * 0.13, y: -0.04, z: 0, cast: true }));
            }

            const barrel = mesh({ geo: new CylinderGeometry(0.075, 0.085, 1.1, 14), material: STEEL, x: 0, y: 0.04, z: 0.25, cast: true });
            barrel.rotation.x = Math.PI / 2;
            lowHead.add(barrel);

            for (const z of [0.78, -0.22])
            {
                const band = mesh({ geo: new CylinderGeometry(0.095, 0.095, 0.07, 14), material: CORAL, x: 0, y: 0.04, z, cast: true });
                band.rotation.x = Math.PI / 2;
                lowHead.add(band);
            }

            const shaft = mesh({ geo: new CylinderGeometry(0.022, 0.022, 0.42, 8), material: WOOD, x: 0, y: 0.04, z: 0.98 });
            shaft.rotation.x = Math.PI / 2;
            lowDart.add(shaft);
            const tip = mesh({ geo: new ConeGeometry(0.05, 0.18, 10), material: 0xD9E2E8, x: 0, y: 0.04, z: 1.27, cast: true });
            tip.rotation.x = Math.PI / 2;
            lowDart.add(tip);

            for (const scale3 of [-1, 1])
            {
                const barb = mesh({ geo: new ConeGeometry(0.02, 0.1, 6), material: 0xD9E2E8, x: scale3 * 0.05, y: 0.04, z: 1.17 });
                barb.rotation.set(-Math.PI / 2, 0, scale3 * 0.6);
                lowDart.add(barb);
            }
        }
    }

    function finishPose(): Turret
    {
        const parts = quietly(() =>
        {
            const high  = turretBase().mesh();
            const point = turretHead();

            shadowsOf(point.dart.pieces[0].geo, point.dart.pieces[2].geo);
            const highHead = point.head.mesh();
            group.add(high);
            head.add(highHead);
            detail(low, high);
            detail(lowHead, highHead);
            oldLook('gunBase', { parent: group, old: [low, high] });
            oldLook('gunHead', { parent: head, old: [lowHead, highHead] });

            return point;
        });

        const rope = apart(() =>
        {
            // (it casts its shadow as itself: it's a handful of triangles, and the kit's plainer copy of a cone is no cone)
            const highDart = baked({ pieces: parts.dart.pieces, cast: false });
            highDart.castShadow = true;

            for (const group2 of [lowDart, highDart])
            {
                group2.position.copy(SEAT).negate();
            }

            const lo = new Group();
            const hi = new Group();
            lo.add(lowDart);
            hi.add(highDart);
            dart.add(lo, hi);
            detail(lo, hi);
            oldLook('gunDart', { parent: dart, old: [lo, hi] });
            dart.userData.noBatch = true;
            group.add(dart);

            return ropeGeometry(0.02, ROPE);
        }, dice(0x4A29));
        scene.add(group);

        let yaw   = 0;
        let pitch = REST;
        let wind  = 0;
        let kick  = 0;
        let seat  = 0;

        let out  = false;
        let lets = REACH + 0.24;
        let back = 0.8;
        let held = false;

        const pose = () =>
        {
            const slide = 0.09 * kick + 0.05 * wind + 0.025 * seat;
            head.rotation.set(pitch - 0.16 * kick + 0.05 * wind, yaw, 0);
            head.position.set(-Math.sin(yaw) * slide, HEAD_Y, -Math.cos(yaw) * slide);
            head.updateMatrix();
            muzzle.copy(SEAT).applyMatrix4(head.matrix);

            if (!out)
            {
                dart.position.copy(muzzle);
                dart.quaternion.copy(head.quaternion);
            }
        };

        const aim = (point: Vector3, factor: number) =>
        {
            const dx   = point.x;
            const dz   = point.z;
            const flat = Math.hypot(dx, dz);

            if (flat < AIM_FLAT_THRESHOLD)
            {
                return;
            }

            yaw += wrap(Math.atan2(dx, dz) - yaw) * factor;
            pitch += (Math.max(-0.9, Math.min(0.6, Math.atan2(HEAD_Y + SEAT.y - point.y, flat))) - pitch) * factor;
        };

        const floor      = (x: number, z: number) => lineFloor(x + group.position.x, z + group.position.z) - group.position.y;
        const line: Line = {
            geo: rope, material: painted,
            draw({ time, from: _from, fish, other })
            {
                if (!out)
                {
                    return false;
                }

                // (the rope's laid in the world's frame, the harpoon in the platform's)
                const world = (vector2: Vector3) => vector2.add(group.position);
                hit.copy(fish).sub(group.position);
                hit.y += 0.05;
                kick = Math.exp(-time / 0.07);

                if (time >= back)
                {
                // home: it seats with a little knock
                    out = false;
                    seat = 1;
                    pitch = REST;
                    pose();

                    return false;
                }

                return finishDart();

                function finishDart(): boolean
                {
                    if (other === null)
                    {
                        // on its way out, fast at first, the rope whipping after it
                        const placeScale5 = () =>
                        {
                            aim(hit, 1);
                            pose();
                            const scale5 = time / REACH;
                            const far    = 1 - (1 - scale5) ** 1.6;
                            to.subVectors(hit, muzzle);
                            const span = to.length();
                            dart.position.copy(muzzle).addScaledVector(to, far);
                            dart.quaternion.setFromUnitVectors(vector, to.normalize());
                            lay({ geometry: rope, from:     world(tail.copy(muzzle)), to:       world(to.copy(dart.position)), hang:     {
                                sag: sagOf(span * far, 0.05 * span * far * (1 - scale5)), wave: 0.11 * (1 - scale5) * Math.min(1, far * 3), waves: 2, phase: time * 55, floor: lineFloor,
                            } });
                            held = false;
                        };

                        placeScale5();

                        return true;
                    }

                    if (time < lets)
                    {
                        // struck: the rope's taut, twanging as it takes the fish's weight, and the barrel follows the fish up
                        const placeSince = () =>
                        {
                            aim(hit, 0.5);
                            pose();
                            to.subVectors(hit, muzzle).normalize();
                            dart.position.copy(hit);

                            if (!held)
                            {
                                aimQ.setFromUnitVectors(vector, to);
                                held = true;
                            }

                            dart.quaternion.copy(aimQ);
                            const since = time - REACH;
                            lay({ geometry: rope, from: world(tail.copy(muzzle)), to: world(to.copy(hit)), hang: { wave: 0.08 * Math.exp(-since / 0.07) * Math.cos(since * 75), phase: -Math.PI / 2 } });
                            let0.copy(hit);
                        };

                        placeSince();

                        return true;
                    }

                    // let go: the fish flies on, and the harpoon's reeled back in, its rope slack at first and tightening as it comes
                    const progress = (time - lets) / (back - lets);
                    const entry    = smooth(progress);
                    pitch += (REST - pitch) * entry;
                    pose();
                    to.subVectors(muzzle, let0);
                    const span = to.length() * (1 - entry);
                    dart.position.copy(let0).addScaledVector(to, entry);
                    dart.position.y = Math.max(dart.position.y - Math.sin(progress * Math.PI) * Math.min(0.9, span * 0.3), floor(dart.position.x, dart.position.z) + 0.05);
                    // (it comes home point last, and lines up with the barrel as it nears it)
                    dart.quaternion.copy(aimQ).slerp(head.quaternion, entry * entry);
                    lay({ geometry: rope, from:     world(tail.copy(muzzle)), to:       world(to.copy(dart.position)), hang:     {
                        sag: sagOf(span, 0.12 * span * Math.sin(progress * Math.PI)), wave: 0.07 * Math.sin(progress * Math.PI), waves: 1.5, phase: -time * 30, floor: lineFloor,
                    } });

                    return true;
                }
            },
            done()
            {
                if (out)
                {
                    out = false;
                    pose();
                }
            },
        };
        pose();

        return {
            g: group, head, line,
            ready(dt, target, width)
            {
                seat = Math.max(0, seat - dt / 0.14);

                if (out)
                {
                    return;
                }

                kick = Math.max(0, kick - dt / 0.1);
                wind = smooth(width);

                if (target)
                {
                    hit.copy(target).sub(group.position);
                    aim(hit, Math.min(1, dt * 7));
                }
                else
                {
                    pitch += (REST - pitch) * Math.min(1, dt * 4);
                }

                pose();
            },
            fired(fish, next)
            {
                wind = 0;
                kick = 1;
                held = false;
                back = Math.max(REACH + 0.18, Math.min(0.8, next - 0.16));
                lets = REACH + (back - REACH) * 0.55;
                hit.copy(fish).sub(group.position);
                aim(hit, 1);
                // (the harpoon's still in the muzzle as the gun kicks: it's out from the next frame)
                pose();
                out = true;
            },
        };
    }
}

export function buildNet()
{
    const group = new Group();
    group.position.set(NET.x, 0, NET.z);
    const winner = 3.5;
    const TOP    = 1.45;
    const BOTTOM = 0.12;
    const SAG    = 0.16;

    const low = quietly(() => new Group());
    group.add(low);

    addLow();

    // the net: a diamond mesh of rope, sagging in the middle and bellying out a little with the current
    drawPos();

    quietly(() =>
    {
        const high = new Group();
        high.add(netRig({ winner, top: TOP, bottom: BOTTOM, sag: SAG }).mesh(), seasonLayer(netSnow(winner).mesh({ cast: false }), [1, 0, 0, 0]));
        group.add(high);
        detail(low, high);
    });
    oldLook('fishNet', { parent: group, old: [...group.children] });
    scene.add(group);

    return group;

    function addLow()
    {
        for (const scale2 of [-1, 1])
        {
            const pole = mesh({ geo: G.cyl, material: 0x7A5236, x: scale2 * (winner / 2 + 0.05), y: 0.55, z: 0, cast: true });
            pole.scale.set(0.09, 2.1, 0.09);
            low.add(pole);
            low.add(mesh({ geo: new CylinderGeometry(0.1, 0.1, 0.12, 10), material: ROPE, x: scale2 * (winner / 2 + 0.05), y: TOP - 0.02, z: 0 }));
            low.add(mesh({ geo: new CylinderGeometry(0.11, 0.09, 0.06, 10), material: 0xE9D9C0, x: scale2 * (winner / 2 + 0.05), y: 1.62, z: 0, cast: true }));
            const buoy = mesh({ geo: G.sphere, material: CORAL, x: scale2 * (winner / 2 + 0.45), y: 0.06, z: 0.2, cast: true });
            buoy.scale.setScalar(0.16);
            low.add(buoy);
        }
    }

    function drawPos()
    {
        const netTex = canvasTex(256, 96, (context, width, height) =>
        {
            context.clearRect(0, 0, width, height);
            context.strokeStyle = '#F4F6F8';
            context.lineWidth = 2.5;

            for (let x = -height; x < width + height; x += 16)
            {
                context.beginPath();
                context.moveTo(x, 0);
                context.lineTo(x + height, height);
                context.stroke();
                context.beginPath();
                context.moveTo(x, height);
                context.lineTo(x + height, 0);
                context.stroke();
            }
        });
        const sheet = new PlaneGeometry(winner, TOP - BOTTOM, 16, 6);
        const pos   = sheet.attributes.position;

        for (let i = 0; i < pos.count; i++)
        {
            const progress = pos.getX(i) / winner + 0.5;
            const value    = pos.getY(i) / (TOP - BOTTOM) + 0.5; // 0..1 across, 0..1 up
            const dip      = Math.sin(progress * Math.PI) * SAG * value;
            pos.setY(i, pos.getY(i) - dip);
            pos.setZ(i, Math.sin(progress * Math.PI) * 0.18 * (1 - value * 0.5));
        }

        sheet.computeVertexNormals();
        const net = new Mesh(sheet, new MeshLambertMaterial({ map: netTex.tex, transparent: true, alphaTest: 0.35, side: DoubleSide }));
        net.position.y = (TOP + BOTTOM) / 2;
        group.add(net);
        // the top rope, sagging like the net, with cork floats along it
        const top = new CatmullRomCurve3(Array.from({ length: 9 }, (_, i) =>
        {
            const progress2 = i / 8;

            return V((progress2 - 0.5) * (winner + 0.1), TOP - Math.sin(progress2 * Math.PI) * SAG, Math.sin(progress2 * Math.PI) * 0.05);
        }));
        low.add(new Mesh(new TubeGeometry(top, 24, 0.025, 6), new MeshLambertMaterial({ color: ROPE })));

        for (let i = 1; i < BUILD_NET_LOW_COUNT; i++)
        {
            const point = top.getPoint(i / 7);
            const cork  = mesh({ geo: new CylinderGeometry(0.07, 0.07, 0.14, 10), material: 0xD9A441, x: point.x, y: point.y, z: point.z, cast: true });
            cork.rotation.z = Math.PI / 2;
            low.add(cork);
        }
    }
}
