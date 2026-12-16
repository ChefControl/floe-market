import {
    CanvasTexture, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
    PlaneGeometry, RepeatWrapping, SphereGeometry, Vector3,
} from 'three';
import { atTable, easeInOut, easeOut, leaveSeat, losses, speaker, takeSeat } from './casinoKit';
import { decal, drawPad } from './decals';
import { drawIcon } from './icons';
import { inputVec } from './input';
import { dice, quietly } from './kit';
import { inSalon, SALON, SHIP, UPPER } from './layout';
import { holdPlayer, placePlayer, player, releasePlayer, turnPlayer } from './player';
import { bake, canvasTex, G, mesh, scene, type Part } from './render';
import { lose } from './sfx';
import { panel as kitPanel } from './uiKit';
import { d2xz, money, V, type XZ } from './util';
import { simulation } from './simulation';

const WALK_LEGS_THRESHOLD      = 0.01;
const PUDDLE_OPACITY_THRESHOLD = 0.01;
const WAILING_WIDTH_THRESHOLD  = 0.5;
const UPD_CRY_TIME_THRESHOLD   = 0.25;

const GOLD      = 0xE3B23C;
const PANEL     = 0xF4EFE6;
const PORCELAIN = 0xFBFBF8;

export const STALL = { x0: 2.0, x1: SALON.x1 - 0.06, z0: 1.45, z1: SALON.side - 0.06, h: 1.7 };

const DOOR   = { z0: 1.98, z1: 2.7, h: 1.55 };
const DOOR_Z = (DOOR.z0 + DOOR.z1) / 2;

const OPEN = 1.5;
const PAD  = { x: STALL.x0 - 0.62, z: DOOR_Z };

const TOILET = { z: DOOR_Z, seat: 0.42 };
const SIT    = { x: STALL.x1 - 0.52, y: TOILET.seat - 0.335 };
const SINK   = { x: 2.6 };

const REACH = 0.6;

const time = { open: 0.35, inside: 1.5, sat: 1.9, shut: 2.1, sobbed: 8.7, up: 9.1, out: 10.3, done: 10.7 };

const SOB = { secs: 1.6, hide: 0.65 };

const SOBS      = ['*sniff*', 'Waaah!', 'My $…', '*sob*', 'Why, Lady Luck?', 'Waaah!'];
const SAY_EVERY = 1.1;

const PUDDLE = { r: 0.62, seepAt: 2.5, dry: 25 };
// Tears in flight at most, and how often they come while wailing and while the hands are over the face.
const DROPS      = 32;
const GRAVITY    = 9.8;
const WAIL_EVERY = 0.035;
const DRIP_EVERY = 0.22;

function build(group: Group)
{
    const { x0, x1, z0, z1, h } = STALL;
    // the partitions: cream panels capped in gold, the west one with a gap for the door and a header over it
    drawAcross();

    const white: Part[] = [
        { geo: G.box, at: [x1 - 0.14, UPPER + 0.66, TOILET.z], scale: [0.2, 0.46, 0.44] },
        { geo: G.box, at: [x1 - 0.14, UPPER + 0.9, TOILET.z], scale: [0.24, 0.04, 0.48] },
        { geo: G.cyl, at: [x1 - 0.45, UPPER + 0.19, TOILET.z], scale: [0.17, 0.38, 0.15] },
        { geo: G.cyl, at: [x1 - 0.46, UPPER + TOILET.seat - 0.02, TOILET.z], scale: [0.23, 0.04, 0.2] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.36, z0 + 0.2], scale: [0.06, 0.72, 0.06] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.76, z0 + 0.22], scale: [0.2, 0.1, 0.17] },
        { geo: G.cyl, at: [x1 - 0.07, UPPER + 0.62, TOILET.z - 0.5], rot: [Math.PI / 2, 0, 0], scale: [0.06, 0.11, 0.06] },
    ];
    const gold: Part[] = [
        { geo: G.box, at: [x1 - 0.25, UPPER + 0.82, TOILET.z - 0.14], scale: [0.03, 0.03, 0.08] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.88, z0 + 0.1], scale: [0.018, 0.14, 0.018] },
        { geo: G.box, at: [SINK.x, UPPER + 0.94, z0 + 0.16], scale: [0.03, 0.03, 0.12] },
        { geo: G.cyl, at: [SINK.x, UPPER + 1.3, z0 + 0.035], rot: [Math.PI / 2, 0, 0], scale: [0.21, 0.01, 0.21] },
        { geo: G.box, at: [x1 - 0.03, UPPER + 0.7, TOILET.z - 0.5], scale: [0.04, 0.03, 0.16] },
    ];
    group.add(mesh({ geo: bake(white), material: PORCELAIN, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(gold), material: GOLD }));
    group.add(mesh({ geo: bake([{ geo: G.cyl, at: [SINK.x, UPPER + 1.3, z0 + 0.042], rot: [Math.PI / 2, 0, 0], scale: [0.18, 0.01, 0.18] }]), material: 0xBFD4DC }));
    // the door, on its hinge, with a gold knob each side and the 😢 on the outside
    const door = new Group();
    door.position.set(x0, UPPER, DOOR.z1);
    group.add(door);
    const width = DOOR.z1 - DOOR.z0 - 0.02;
    door.add(mesh({ geo: bake([{ geo: G.box, at: [0, 0.04 + DOOR.h / 2, -width / 2 - 0.01], scale: [0.04, DOOR.h - 0.04, width] }]), material: PANEL, x: 0, y: 0, z: 0, cast: true }));
    door.add(mesh({ geo: bake([-1, 1].map(scale2 => ({ geo: G.sphere, at: [scale2 * 0.04, 0.85, -width + 0.08] as Part['at'], scale: [0.03, 0.03, 0.03] as Part['scale'] }))), material: GOLD }));
    const sign = new Mesh(new PlaneGeometry(0.22, 0.22), new MeshBasicMaterial({ map: badge(), transparent: true }));
    sign.position.set(-0.025, 1.25, -width / 2 - 0.01);
    sign.rotation.y = -Math.PI / 2;
    door.add(sign);
    // the pad in front of the door
    const pad = decal(1.15, (context, cw, ch) => drawPad({ context, width: cw, height: ch, icon: '😢' }));

    return finishTears();

    function drawAcross()
    {
        const panels: Part[] = [];
        const trim: Part[]   = [];
        const along          = ({ xa, xb, z, y0, y1 }: { xa: number; xb: number; z: number; y0: number; y1: number }) =>
            panels.push({ geo: G.box, at: [(xa + xb) / 2, UPPER + (y0 + y1) / 2, z], scale: [xb - xa, y1 - y0, 0.06] });
        const across = ({ za, zb, x, y0, y1 }: { za: number; zb: number; x: number; y0: number; y1: number }) =>
            panels.push({ geo: G.box, at: [x, UPPER + (y0 + y1) / 2, (za + zb) / 2], scale: [0.06, y1 - y0, zb - za] });
        along({ xa: x0 - 0.03, xb: x1, z: z0, y0: 0, y1: h });
        across({ za: z0, zb: DOOR.z0, x: x0, y0: 0, y1: h });
        across({ za: DOOR.z1, zb: z1, x: x0, y0: 0, y1: h });
        across({ za: DOOR.z0, zb: DOOR.z1, x: x0, y0: DOOR.h + 0.03, y1: h });
        trim.push({ geo: G.box, at: [(x0 + x1) / 2 - 0.02, UPPER + h + 0.02, z0], scale: [x1 - x0 + 0.05, 0.04, 0.09] });
        trim.push({ geo: G.box, at: [x0, UPPER + h + 0.02, (z0 + z1) / 2], scale: [0.09, 0.04, z1 - z0 + 0.05] });
        group.add(mesh({ geo: bake(panels), material: PANEL, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: bake(trim), material: GOLD }));
        // the tiled floor inside
        const { tex: tex2 } = canvasTex(64, 64, (context, scale2) =>
        {
            context.fillStyle = '#F4F7F8';
            context.fillRect(0, 0, scale2, scale2);
            context.fillStyle = '#C9D9DF';
            context.fillRect(0, 0, scale2 / 2, scale2 / 2);
            context.fillRect(scale2 / 2, scale2 / 2, scale2 / 2, scale2 / 2);
        });
        tex2.wrapS = tex2.wrapT = RepeatWrapping;
        tex2.repeat.set((x1 - x0) / 0.5, (z1 - z0) / 0.5);
        const floor = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0), new MeshLambertMaterial({ map: tex2 }));
        floor.rotation.x = -Math.PI / 2;
        floor.position.set((x0 + x1) / 2, UPPER + 0.004, (z0 + z1) / 2);
        floor.receiveShadow = true;
        group.add(floor);
    }

    function finishTears()
    {
        pad.mesh.position.set(PAD.x, UPPER + 0.01, PAD.z);
        group.add(pad.mesh);
        // the puddle: on the floor in front of the toilet, and the bit that seeps out under the door
        const wet  = new MeshLambertMaterial({ color: 0x8FD6F5, transparent: true, opacity: 0, depthWrite: false });
        const disc = new CircleGeometry(1, 20);
        const pool = mesh({ geo: disc, material: wet, x: SIT.x - 0.35, y: UPPER + 0.012, z: TOILET.z });
        const seep = mesh({ geo: disc, material: wet, x: x0 - 0.12, y: UPPER + 0.012, z: DOOR_Z });

        for (const mesh2 of [pool, seep])
        {
            mesh2.rotation.x = -Math.PI / 2;
            mesh2.visible = false;
            mesh2.receiveShadow = false;
            group.add(mesh2);
        }

        // the tears: one mesh for them all, drawn where each is
        const tears = new InstancedMesh(new SphereGeometry(0.038, 6, 4), new MeshBasicMaterial({ color: 0x6FD0FF }), DROPS);
        tears.count = 0;
        tears.frustumCulled = false;
        tears.userData.noBatch = true;
        scene.add(tears);

        return { door, pad, wet, pool, seep, tears, sobs: speaker(player.g, 1.75) };
    }
}

function badge(): CanvasTexture
{
    const { tex } = canvasTex(64, 64, (context, width) =>
    {
        context.fillStyle = '#E3B23C';
        context.beginPath();
        context.arc(width / 2, width / 2, width / 2 - 1, 0, Math.PI * 2);
        context.fill();
        drawIcon({ context, icon: '😢', x: width / 2, y: width / 2, size: 50 });
    });

    return tex;
}

interface Drop { at: Vector3; v: Vector3 }
let room: ReturnType<typeof build> | null = null;

const cry = { on: false, t: 0, from: V(0, 0, 0), lost: 0, said: 0, tear: 0, eye: 0, n: 0, drops: [] as Drop[], dry: 0 };

const panel  = document.getElementById('tears')!;
const msg    = document.getElementById('tearsMsg')!;
const cryBtn = document.getElementById('cry') as HTMLButtonElement;

export function buildRestroom(group: Group)
{
    room = quietly(() => build(group), dice(0x7EA75));
    blockStall();
}

const world = (x: number, y: number, z: number) => V(SHIP.x + x, y, SHIP.z + z);

export function byTheStall()
{
    const point = player.g.position;

    return !!room && inSalon(point) && d2xz(point, { x: SHIP.x + PAD.x, z: SHIP.z + PAD.z }) < REACH * REACH;
}

function startCry()
{
    if (!room || cry.on || panel.hidden || losses.down <= 0)
    {
        return;
    }

    Object.assign(cry, { on: true, t: 0, lost: losses.down, said: 0, tear: 0, dry: 0 });
    Object.assign(pose, { lift: 0, tuck: 0, lean: 0, drop: 0, rock: 0 });
    cry.from.copy(player.g.position);
    losses.down = 0;
    holdPlayer('cry');
    simulation.obstacles.boxes.restroom = [];
    lose();

    takeSeat({ at: world(STALL.x0 + 0.85, UPPER + 0.75, (STALL.z0 + STALL.z1) / 2), from: V(-0.08, 0.62, 0.78).normalize(), wide: 2.6, tall: 2.2 }, panel);
    refresh();
}

cryBtn.addEventListener('click', startCry);
// (E cries too: it's the panel's main button. Esc leaves the stall be till the player steps away.)
const card = kitPanel(panel, { place: 'card', skin: 'casino', busy: () => cry.on });

let shown = '';

// The panel's message and button, set only when they change.
function refresh()
{
    const down = losses.down;

    const chooseSay = () =>
    {
        if (cry.on)
        {
            return 'Let it all out… 😢';
        }

        if (down > 0)
        {
            return `Down ${money(down)} 😢`;
        }

        return 'Nothing to cry about… yet';
    };

    const say  = chooseSay();
    const text = cry.on ? 'Sniff…' : 'Cry it out 😢';
    cryBtn.disabled = cry.on || down <= 0;

    if (shown === say + text + cryBtn.disabled)
    {
        return;
    }

    shown = say + text + cryBtn.disabled;
    msg.textContent = say;
    cryBtn.textContent = text;
}

const lerp = (first: number, second: number, factor: number) => first + (second - first) * factor;

const within = (time2: number, first: number, second: number) => Math.max(0, Math.min(1, (time2 - first) / (second - first)));

// The stall is in the way, except of somebody crying in it.
function blockStall()
{
    const { x0, x1, z0, z1 } = STALL;
    simulation.obstacles.boxes.restroom = [{ x: SHIP.x + (x0 + x1) / 2, z: SHIP.z + (z0 + z1) / 2, hx: (x1 - x0) / 2 + 0.3, hz: (z1 - z0) / 2 + 0.3 }];
}

function turn(height: number, dt: number, rate = 10)
{
    turnPlayer({ to: height, rate }, dt);
}

function walk(path: XZ[], factor: number, dt: number)
{
    const legs   = path.slice(1).map((point, i) => Math.hypot(point.x - path[i].x, point.z - path[i].z));
    let distance = factor * legs.reduce((total, second) => total + second, 0);
    let i        = 0;

    while (i < legs.length - 1 && distance > legs[i])
    {
        distance -= legs[i++];
    }

    const point  = path[i];
    const second = path[i + 1];
    const item   = Math.min(1, distance / (legs[i] || 1));
    placePlayer({ x: SHIP.x + lerp(point.x, second.x, item), y: UPPER, z: SHIP.z + lerp(point.z, second.z, item) });

    if (legs[i] > WALK_LEGS_THRESHOLD)
    {
        turn(Math.atan2(second.x - point.x, second.z - point.z), dt, 14);
    }
}

const tmpM = new Matrix4();
const tmpS = new Vector3();
const tmpF = new Vector3();
const tmpE = new Vector3();

// Lets a tear go from one eye or the other: a squirt out sideways while wailing, a drip while the hands are over it.
function tear(wailing: boolean)
{
    const radius = room!;
    const person = player.g;
    cry.eye = 1 - cry.eye;
    cry.n++;
    const scale2 = cry.eye ? 1 : -1;
    person.updateMatrixWorld(true);
    const from = person.body.localToWorld(tmpE.set(scale2 * 0.085, 1.05, wailing ? 0.19 : 0.25));
    tmpS.set(Math.cos(player.h), 0, -Math.sin(player.h)).multiplyScalar(scale2);
    tmpF.set(Math.sin(player.h), 0, Math.cos(player.h));
    const vector = wailing ? tmpS.clone().multiplyScalar(1.1 + (cry.n * 0.618 % 1) * 0.4).addScaledVector(tmpF, 0.35).setY(1.2)
        : tmpS.clone().multiplyScalar(0.15).addScaledVector(tmpF, 0.3);

    if (cry.drops.length >= DROPS)
    {
        cry.drops.shift();
    }

    cry.drops.push({ at: from.clone(), v: vector });
    radius.tears.count = cry.drops.length;
}

// The tears in flight fall, and go into the puddle when they reach the floor.
function updTears(dt: number)
{
    const radius = room!;
    cry.drops = cry.drops.filter(drop2 =>
    {
        drop2.v.y -= GRAVITY * dt;
        drop2.at.addScaledVector(drop2.v, dt);

        return drop2.at.y > UPPER + 0.02;
    });
    cry.drops.forEach((drop2, i) => radius.tears.setMatrixAt(i, tmpM.makeTranslation(drop2.at.x, drop2.at.y, drop2.at.z)));
    radius.tears.count = cry.drops.length;
    radius.tears.instanceMatrix.needsUpdate = true;
}

function puddle(factor: number, seep: number, opacity: number)
{
    const radius = room!;
    radius.wet.opacity = opacity;
    radius.pool.visible = factor > 0 && opacity > PUDDLE_OPACITY_THRESHOLD;
    radius.seep.visible = seep > 0 && opacity > PUDDLE_OPACITY_THRESHOLD;
    radius.pool.scale.set(PUDDLE.r * factor, PUDDLE.r * factor * 0.8, 1);
    radius.seep.scale.set(0.3 * seep, 0.42 * seep, 1);
}

const smooth = (first: number, second: number, x: number) =>
{
    const factor = within(x, first, second);

    return factor * factor * (3 - 2 * factor);
};

const pose = { lift: 0, tuck: 0, lean: 0, drop: 0, rock: 0 };

const HIDE = { lift: 2.2, tuck: 0.62, lean: 0.22 };
const WAIL = { lift: 0.75, tuck: -0.55, lean: -0.18 };
const REST = { lift: 0, tuck: 0, lean: 0 };

const EASE = 7;

function hold({ to, drop, rock, dt }: { to: { lift: number; tuck: number; lean: number }; drop: number; rock: number; dt: number })
{
    const factor = 1 - Math.exp(-EASE * dt);
    const person = player.g;
    const second = person.body;
    pose.lift += (to.lift - pose.lift) * factor;
    pose.tuck += (to.tuck - pose.tuck) * factor;
    pose.lean += (to.lean - pose.lean) * factor;
    pose.drop += (drop - pose.drop) * factor;
    pose.rock += (rock - pose.rock) * factor;
    person.arms[0].rotation.set(-pose.lift, 0, pose.tuck);
    person.arms[1].rotation.set(-pose.lift, 0, -pose.tuck);
    second.rotation.x = pose.lean;
    second.position.y = pose.drop;
    second.rotation.z = pose.rock;
}

function sob(scale2: number, dt: number)
{
    const factor = (scale2 % SOB.secs) / SOB.secs;
    // how far into the wail: rising after the hidden part, and sinking back before the next sob
    const width = smooth(SOB.hide - 0.05, SOB.hide + 0.12, factor) * (1 - smooth(0.88, 1, factor));
    const to    = { lift: HIDE.lift + (WAIL.lift - HIDE.lift) * width, tuck: HIDE.tuck + (WAIL.tuck - HIDE.tuck) * width, lean: HIDE.lean + (WAIL.lean - HIDE.lean) * width };
    // three heaves while the hands are over the face, the shoulders shaking a little; lifted up in the wail
    const heave = Math.sin(Math.PI * 3 * factor / SOB.hide) ** 2 * (1 - width);
    hold({ to, drop: -0.02 + 0.03 * heave + 0.03 * width, rock: Math.sin(scale2 * 11) * 0.02 * (1 - width), dt });
    cry.tear -= dt;

    while (cry.tear <= 0)
    {
        const wailing = width > WAILING_WIDTH_THRESHOLD;
        cry.tear += wailing ? WAIL_EVERY : DRIP_EVERY;
        tear(wailing);
    }

    if (scale2 >= cry.said * SAY_EVERY + 0.2)
    {
        const line = SOBS[cry.said % SOBS.length];
        room!.sobs.say(line.replace('$', money(cry.lost)));
        cry.said++;
    }
}

function sit(factor: number)
{
    const person = player.g;
    placePlayer({ x: person.position.x, y: UPPER + SIT.y * easeInOut(factor), z: person.position.z });

    for (const leg of person.legs)
    {
        leg.rotation.x = -1.45 * easeInOut(factor);
    }
}

function updCry(dt: number)
{
    const radius = room!;
    const time2  = (cry.t += dt);
    const person = player.g;

    // moving gets them up and out
    if (time2 > time.shut && time2 < time.sobbed && inputVec())
    {
        cry.t = time.sobbed;
    }

    const pad: XZ     = { x: cry.from.x - SHIP.x, z: cry.from.z - SHIP.z };
    const out: XZ     = { x: PAD.x, z: PAD.z };
    const doorway: XZ = { x: STALL.x0 + 0.3, z: DOOR_Z };
    const front: XZ   = { x: SIT.x - 0.3, z: TOILET.z };
    const seat: XZ    = { x: SIT.x, z: TOILET.z };
    simulation.player.moving = false;

    placeShip2();

    placeOpen();

    function placeShip2()
    {
        if (time2 < time.inside)
        {
            // the door opens, and in they go
            if (time2 < UPD_CRY_TIME_THRESHOLD)
            {
                turn(Math.PI / 2, dt);
            }
            else
            {
                walk([pad, { x: STALL.x0 - 0.3, z: DOOR_Z }, doorway, front], easeInOut(within(time2, 0.25, time.inside)), dt);
                simulation.player.moving = true;
            }
        }
        else if (time2 < time.sobbed)
        {
            // turned round to face the door, sitting down on the lid, and sobbing once it's shut
            const placeShip = () =>
            {
                const factor = within(time2, time.inside, time.sat);
                placePlayer({ x: SHIP.x + lerp(front.x, seat.x, easeOut(factor)), y: UPPER, z: SHIP.z + seat.z });
                turn(-Math.PI / 2, dt, 12);
                sit(factor);

                if (time2 > time.shut)
                {
                    sob(time2 - time.shut, dt);
                }
                else
                {
                    hold({ to: REST, drop: 0, rock: 0, dt });
                }
            };

            placeShip();
        }
        else if (time2 < time.up)
        {
            // up off the lid, the door opening
            const factor2 = within(time2, time.sobbed, time.up);
            placePlayer({ x: SHIP.x + lerp(seat.x, front.x, easeOut(factor2)), y: UPPER, z: SHIP.z + seat.z });
            sit(1 - factor2);
            hold({ to: REST, drop: 0, rock: 0, dt: dt * 1.3 });
        }
        else if (time2 < time.out)
        {
            walk([front, doorway, { x: STALL.x0 - 0.3, z: DOOR_Z }, out], easeInOut(within(time2, time.up, time.out)), dt);
            simulation.player.moving = true;
        }
        else
        {
            placePlayer({ x: SHIP.x + out.x, y: UPPER, z: SHIP.z + out.z });
        }
    }

    function placeOpen()
    {
        person.rotation.y = player.h;
        // the door: open to let them in, shut while they cry, open to let them out, shut behind them
        const open = time2 < time.shut ? within(time2, 0, time.open) * (1 - within(time2, time.sat - 0.2, time.shut))
            : within(time2, time.sobbed, time.up) * (1 - within(time2, time.out, time.done));
        radius.door.rotation.y = -OPEN * easeInOut(open);
        // the puddle grows while they sob
        const scale2 = Math.max(0, Math.min(time2, time.sobbed) - time.shut);
        puddle(easeOut(Math.min(1, scale2 / 5)), easeOut(Math.max(0, Math.min(1, (scale2 - PUDDLE.seepAt) / 3))), 0.6);

        if (time2 >= time.done)
        {
            Object.assign(cry, { on: false, dry: PUDDLE.dry });
            releasePlayer('cry');
            blockStall();
            leaveSeat(panel);
            radius.sobs.say('Much better.');
            refresh();
        }
    }
}

export function updRestroom(dt: number)
{
    if (!room)
    {
        return;
    }

    const near = cry.on || card.near(byTheStall() && !atTable());

    if (near !== !panel.hidden)
    {
        panel.hidden = !near;

        if (near)
        {
            shown = '';
        }
    }

    if (near)
    {
        refresh();
    }

    room.sobs.upd(dt);

    if (cry.on)
    {
        updCry(dt);
    }
    else if (cry.dry > 0)
    {
        cry.dry = Math.max(0, cry.dry - dt);
        const factor = cry.dry / PUDDLE.dry;
        puddle(0.75 + 0.25 * factor, 0.6 + 0.4 * factor, 0.6 * Math.min(1, factor * 3));
    }

    if (cry.drops.length)
    {
        updTears(dt);
    }
}

export const restroomView = () => ({
    crying: cry.on, t:      cry.t, says:   room?.sobs.text ?? '', puddle: room?.pool.visible ? room.pool.scale.x : 0,
    door:   room ? -room.door.rotation.y : 0, tears:  cry.drops.length, pad:    PAD,
});
