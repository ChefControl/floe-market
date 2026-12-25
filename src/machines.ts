import { Group, Quaternion, type Vector3 } from 'three';
import { REACH } from './ecs/fishing';
import { HARPOON, NET } from './ecs/marketPlan';
import { type Line, lineFloor } from './fishing';
import { apart, dice, quietly } from './kit';
import { gunHead } from './dock/fishing';
import { pieceOf } from './models';
import { standing } from './models/places';
import { painted, scene } from './render';
import { lay, ropeGeometry, sagOf } from './rope';
import { FY, V } from './util';

const AIM_FLAT_THRESHOLD = 0.3;

const ROPE = 0xE3C26B;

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
    // (built on dice of its own, so neither the game's luck nor the scenery's dice move for it)
    const dart = apart(() => new Group(), dice(0x4A28));
    group.add(quietly(() => pieceOf('harpoonTurret', 'body')));
    const head = new Group();
    head.position.y = HEAD_Y;
    group.add(head);
    head.rotation.order = 'YXZ';
    head.add(gunHead());

    return finishPose();

    function finishPose(): Turret
    {
        const rope = apart(() =>
        {
            dart.add(pieceOf('harpoonDart', 'dart'));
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
    group.add(standing('fishNet'));
    scene.add(group);

    return group;
}
