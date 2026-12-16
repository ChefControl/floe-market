import {
    CanvasTexture, CircleGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
    PlaneGeometry, RepeatWrapping, SphereGeometry, Vector3,
} from 'three';
import { leaveSeat, losses, speaker, takeSeat } from './casinoKit';
import { decal, drawPad } from './decals';
import { drawIcon } from './icons';
import { dice, quietly } from './kit';
import { easeInOut, easeOut, within } from './ecs/ease';
import { CRY, shutStall, startCry } from './ecs/restroom';
import { CRY_PAD, DOOR, DOOR_Z, SEAT, SIT, STALL } from './ecs/yachtPlan';
import { SHIP, UPPER } from './layout';
import { drawPlayer, player } from './player';
import { bake, canvasTex, G, mesh, scene, type Part } from './render';
import { lose } from './sfx';
import { panel as kitPanel } from './uiKit';
import { money, V } from './util';
import { simulation } from './simulation';

const PUDDLE_OPACITY_THRESHOLD = 0.01;
const WAILING_WIDTH_THRESHOLD  = 0.5;

const GOLD      = 0xE3B23C;
const PANEL     = 0xF4EFE6;
const PORCELAIN = 0xFBFBF8;

const OPEN    = 1.5;
const OPENING = 0.35;
const SINK    = { x: 2.6 };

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
        { geo: G.box, at: [x1 - 0.14, UPPER + 0.66, SIT.z], scale: [0.2, 0.46, 0.44] },
        { geo: G.box, at: [x1 - 0.14, UPPER + 0.9, SIT.z], scale: [0.24, 0.04, 0.48] },
        { geo: G.cyl, at: [x1 - 0.45, UPPER + 0.19, SIT.z], scale: [0.17, 0.38, 0.15] },
        { geo: G.cyl, at: [x1 - 0.46, UPPER + SEAT - 0.02, SIT.z], scale: [0.23, 0.04, 0.2] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.36, z0 + 0.2], scale: [0.06, 0.72, 0.06] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.76, z0 + 0.22], scale: [0.2, 0.1, 0.17] },
        { geo: G.cyl, at: [x1 - 0.07, UPPER + 0.62, SIT.z - 0.5], rot: [Math.PI / 2, 0, 0], scale: [0.06, 0.11, 0.06] },
    ];
    const gold: Part[] = [
        { geo: G.box, at: [x1 - 0.25, UPPER + 0.82, SIT.z - 0.14], scale: [0.03, 0.03, 0.08] },
        { geo: G.cyl, at: [SINK.x, UPPER + 0.88, z0 + 0.1], scale: [0.018, 0.14, 0.018] },
        { geo: G.box, at: [SINK.x, UPPER + 0.94, z0 + 0.16], scale: [0.03, 0.03, 0.12] },
        { geo: G.cyl, at: [SINK.x, UPPER + 1.3, z0 + 0.035], rot: [Math.PI / 2, 0, 0], scale: [0.21, 0.01, 0.21] },
        { geo: G.box, at: [x1 - 0.03, UPPER + 0.7, SIT.z - 0.5], scale: [0.04, 0.03, 0.16] },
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
        pad.mesh.position.set(CRY_PAD.x, UPPER + 0.01, CRY_PAD.z);
        group.add(pad.mesh);
        // the puddle: on the floor in front of the toilet, and the bit that seeps out under the door
        const wet  = new MeshLambertMaterial({ color: 0x8FD6F5, transparent: true, opacity: 0, depthWrite: false });
        const disc = new CircleGeometry(1, 20);
        const pool = mesh({ geo: disc, material: wet, x: SIT.x - 0.35, y: UPPER + 0.012, z: SIT.z });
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

const { restroom }     = simulation.casino;
const { watch: stall } = restroom;

// The tears and the puddle: how many lines they've sobbed, and what's in the air and on the floor.
const cry = { isShown: false, said: 0, tear: 0, eye: 0, n: 0, drops: [] as Drop[], dry: 0 };

const panel  = document.getElementById('tears')!;
const msg    = document.getElementById('tearsMsg')!;
const cryBtn = document.getElementById('cry') as HTMLButtonElement;

export function buildRestroom(group: Group)
{
    room = quietly(() => build(group), dice(0x7EA75));
    shutStall(simulation.obstacles);
}

const world = (x: number, y: number, z: number) => V(SHIP.x + x, y, SHIP.z + z);

stall.started = () =>
{
    Object.assign(cry, { isShown: true, said: 0, tear: 0, dry: 0 });
    Object.assign(pose, { lift: 0, tuck: 0, lean: 0, drop: 0, rock: 0 });
    lose();

    takeSeat({ at: world(STALL.x0 + 0.85, UPPER + 0.75, (STALL.z0 + STALL.z1) / 2), from: V(-0.08, 0.62, 0.78).normalize(), wide: 2.6, tall: 2.2 }, panel);
    refresh();
};

cryBtn.addEventListener('click', () => startCry(simulation));
// (E cries too: it's the panel's main button. Esc leaves the stall be till the player steps away.)
const card = kitPanel(panel, { place: 'card', skin: 'casino', busy: () => restroom.isCrying });
stall.card = wanted => card.near(wanted);

let shown = '';

// The panel's message and button, set only when they change.
function refresh()
{
    const down = losses.down;

    const chooseSay = () =>
    {
        if (cry.isShown)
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
    const text = cry.isShown ? 'Sniff…' : 'Cry it out 😢';
    cryBtn.disabled = cry.isShown || down <= 0;

    if (shown === say + text + cryBtn.disabled)
    {
        return;
    }

    shown = say + text + cryBtn.disabled;
    msg.textContent = say;
    cryBtn.textContent = text;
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
        room!.sobs.say(line.replace('$', money(restroom.lost)));
        cry.said++;
    }
}

// Down on the lid, 1, or on their feet, 0.
function bendLegs(factor: number)
{
    for (const leg of player.g.legs)
    {
        leg.rotation.x = -1.45 * easeInOut(factor);
    }
}

function drawCry(dt: number)
{
    const { t: time } = restroom;
    drawPlayer();

    if (time >= CRY.shut && time < CRY.sobbed)
    {
        bendLegs(1);
        sob(time - CRY.shut, dt);
    }
    else if (time >= CRY.inside && time < CRY.shut)
    {
        bendLegs(within(time, CRY.inside, CRY.sat));
        hold({ to: REST, drop: 0, rock: 0, dt });
    }
    else if (time >= CRY.sobbed && time < CRY.up)
    {
        bendLegs(1 - within(time, CRY.sobbed, CRY.up));
        hold({ to: REST, drop: 0, rock: 0, dt: dt * 1.3 });
    }

    player.g.rotation.y = player.h;
    drawStall(time);
}

// The door: open to let them in, shut while they cry, open to let them out, shut behind them. The puddle grows while they sob.
function drawStall(time: number)
{
    const open = time < CRY.shut ? within(time, 0, OPENING) * (1 - within(time, CRY.sat - 0.2, CRY.shut))
        : within(time, CRY.sobbed, CRY.up) * (1 - within(time, CRY.out, CRY.done));
    const sobbed = Math.max(0, Math.min(time, CRY.sobbed) - CRY.shut);
    room!.door.rotation.y = -OPEN * easeInOut(open);
    puddle(easeOut(Math.min(1, sobbed / 5)), easeOut(Math.max(0, Math.min(1, (sobbed - PUDDLE.seepAt) / 3))), 0.6);
}

function drawEnd()
{
    drawPlayer();
    drawStall(CRY.done);
    Object.assign(cry, { isShown: false, dry: PUDDLE.dry });
    leaveSeat(panel);
    room!.sobs.say('Much better.');
    refresh();
}

export function updRestroom(dt: number)
{
    if (!room)
    {
        return;
    }

    const near = restroom.isOpen;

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

    if (restroom.isCrying)
    {
        drawCry(dt);
    }
    else if (cry.isShown)
    {
        drawEnd();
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
    crying: restroom.isCrying, t:      restroom.t, says:   room?.sobs.text ?? '', puddle: room?.pool.visible ? room.pool.scale.x : 0,
    door:   room ? -room.door.rotation.y : 0, tears:  cry.drops.length, pad:    CRY_PAD,
});
