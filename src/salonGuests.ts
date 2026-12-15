import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three';
import { CHIPS, easeInOut, leaveSeat, onCheer, speaker, tipsy } from './casinoKit';
import { clink } from './sfx';
import { allYear, Person } from './characters';
import { STALL } from './casinoRestroom';
import { SALON, SHIP, stage, UPPER } from './layout';
import { player } from './player';
import { bake, bakePainted, canvasTex, G, mesh, scene, type Part } from './render';
import { drawReels, REELS_PX, slotRow } from './slotMachine';
import { panel as kitPanel } from './uiKit';
import { V } from './util';
import { BAR, BUILD_BAR_PALMS_COUNT, GOLD, HOLD_GLASS_TIP_THRESHOLD, PALMS, ROW, STOOL_X, UPD_POUR_POUR2_T_THRESHOLD, buildRoof, buildSigns, buildWalls, dice, guest, type Fader } from './salonWalls';

export const salonGuestsState = {
    get salon()
    {
        return salon;
    },
};

// ---------- the bar ----------
function buildBar(group: Group)
{
    const { x, z0, z1 } = BAR;
    const wood          = 0x5A2E1F;
    const len           = z1 - z0;
    const mid           = (z0 + z1) / 2;
    group.add(mesh({ geo: new BoxGeometry(0.5, 1.05, len), material: wood, x, y: UPPER + 0.525, z: mid, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.62, 0.06, len + 0.1), material: 0x2A1410, x, y: UPPER + 1.08, z: mid, cast: true }));
    const brass: Part[] = [
        { geo: G.box, at: [x + 0.27, UPPER + 0.3, mid], scale: [0.04, 0.06, len] },
        { geo: G.cyl, at: [x + 0.4, UPPER + 0.18, mid], rot: [Math.PI / 2, 0, 0], scale: [0.025, len, 0.025] },
    ];
    group.add(mesh({ geo: bake(brass), material: GOLD }));
    // the back bar against the stern wall: shelves of bottles under a long mirror, lit from above
    const bx   = SALON.x0 + 0.22;
    const wide = len - 0.2;
    group.add(mesh({ geo: new BoxGeometry(0.3, 0.9, wide), material: wood, x: bx, y: UPPER + 0.45, z: mid, cast: true }));
    group.add(mesh({ geo: new BoxGeometry(0.02, 0.9, wide - 0.6), material: 0xBFD4DC, x: bx - 0.05, y: UPPER + 1.6, z: mid }));
    group.add(mesh({ geo: new BoxGeometry(0.05, 0.04, wide - 0.4), material: new MeshBasicMaterial({ color: 0xFFD98A }), x: bx + 0.05, y: UPPER + 2.12, z: mid }));
    const shelf: Part[]     = [];
    const bottles: Part[][] = [[], [], []];

    for (const y of [1.25, 1.75])
    {
        shelf.push({ geo: G.box, at: [bx + 0.02, UPPER + y, mid], scale: [0.26, 0.04, wide] });
    }

    let count = 0;

    addStools();

    function addStools()
    {
        for (const y of [0.9, 1.27, 1.77])
        {
            for (let z = z0 + 0.2; z <= z1 - 0.2; z += 0.22)
            {
                bottles[count++ % 3].push({ geo: G.cyl, at: [bx + 0.02, UPPER + y + 0.13, z], scale: [0.045, 0.24, 0.045] });
            }
        }

        group.add(mesh({ geo: bake(shelf), material: wood }));
        [0x2E7D4F, 0x8E1F2F, 0xC9A24A].forEach((color2, i) => group.add(mesh({ geo: bake(bottles[i]), material: color2 })));
        // stools in front of the bar
        const stools: Part[] = [];

        for (const z of BAR.stools)
        {
            stools.push({ geo: G.cyl, at: [STOOL_X, UPPER + 0.35, z], scale: [0.05, 0.7, 0.05] });
            stools.push({ geo: G.cyl, at: [STOOL_X, UPPER + 0.72, z], scale: [0.2, 0.07, 0.2] });
        }

        group.add(mesh({ geo: bake(stools), material: GOLD, x: 0, y: 0, z: 0, cast: true }));
        // and a potted palm by the door
        const palms: (Part & { c: number })[] = [];

        for (const [px, pz] of PALMS)
        {
            palms.push({ geo: G.cyl, at: [px, UPPER + 0.1, pz], scale: [0.11, 0.2, 0.11], c: GOLD });
            palms.push({ geo: G.cyl, at: [px, UPPER + 0.32, pz], scale: [0.025, 0.44, 0.025], c: 0x7A5634 });

            for (let i = 0; i < BUILD_BAR_PALMS_COUNT; i++)
            {
                const angle = i / 7 * Math.PI * 2;
                palms.push({ geo: G.box, at: [px + Math.cos(angle) * 0.13, UPPER + 0.52, pz + Math.sin(angle) * 0.13], rot: [0, -angle, 0.5], scale: [0.26, 0.02, 0.07], c: 0x2F7D3E });
            }
        }

        group.add(mesh({ geo: bakePainted(palms), material: new MeshLambertMaterial({ vertexColors: true }), x: 0, y: 0, z: 0, cast: true }));
    }
}

interface Machine { i: number; lever: Group; ctx: CanvasRenderingContext2D; tex: CanvasTexture; from: number[]; to: number[]; spin: number; len: number; next: number }
export const SPINS                                                    = [{ at: 0.35, len: 3.8 }, { at: 5.35, len: 3.55 }, { at: 9.75, len: 3.7 }];
export const STOPS                                                    = [0.56, 0.78, 1];
export const onGuestPull: ((machine: number, spin: number) => void)[] = [];
interface Gambler { p: Person; m: Machine; wait: number; t: number; joy: number; say: ReturnType<typeof speaker> }

export function buildCrowd(group: Group)
{
    // the slot machines against the bow wall, facing aft (the row's turned a quarter round: along it is across)
    const screens = ROW.zs.map((_, i) =>
    {
        const { ctx, tex } = canvasTex(REELS_PX.w, REELS_PX.h, () =>
        {});
        const pos = [i * 3, i * 7 + 2, i * 5 + 4];
        drawReels(ctx, pos);

        return { ctx, tex, pos };
    });
    const row = slotRow(ROW.zs, screens.map(screen => new MeshBasicMaterial({ map: screen.tex })));
    row.g.position.set(ROW.x, UPPER, 0);
    row.g.rotation.y = -Math.PI / 2;
    group.add(row.g);
    const machines: Machine[] = screens.map((screen, i) => ({ i, lever: row.levers[i], ctx: screen.ctx, tex: screen.tex, from: screen.pos, to: screen.pos, spin: 0, len: SPINS[0].len, next: i % SPINS.length }));
    const gamblers: Gambler[] = [0, 1].map((model, i) =>
    {
        const person = guest({ index: i });
        person.position.set(ROW.x - 0.75, UPPER, ROW.zs[model]);
        person.rotation.y = Math.PI / 2;
        group.add(person);

        return { p: person, m: machines[model], wait: 1 + i * 1.7, t: 0, joy: 0, say: speaker(person, 2.1) };
    });
    // the bar: two bartenders behind it, one polishing a glass and one shaking a cocktail, and guests on three stools
    const bartenders = [-1.1, 1.3].map(z =>
    {
        const person = allYear(new Person(0x1F1F1F, 'waiter')).standStill();
        person.position.set(BAR.x - 0.5, UPPER, z);
        person.rotation.y = Math.PI / 2;
        group.add(person);

        return person;
    });
    const drinkers = [0, 2, 3].map((factor, i) =>
    {
        const person = guest({ index: i + 4 });
        const z      = BAR.stools[factor];
        person.position.set(STOOL_X, UPPER + 0.42, z);
        person.rotation.y = -Math.PI / 2;
        group.add(person);

        return { p: person, t: 2 + i * 2.5 };
    });
    // a waiter carrying a tray of champagne up and down along the windows, who stops to serve the player a glass
    const waiter = allYear(new Person(0x24476B, 'waiter'));

    return finishTray();

    function finishTray()
    {
        waiter.position.set(WAITER.x0, UPPER, WAITER.z);
        // the tray sits flat on the palm of the hand held out in front (the arm's turned to level, so the tray's turned back)
        const tray = new Group();
        tray.position.set(0, -0.33, 0.07);
        tray.rotation.x = TRAY_ARM;
        waiter.arms[0].add(tray);
        tray.add(mesh({ geo: new CylinderGeometry(0.18, 0.18, 0.03, 16), material: 0xC0C6CC }));
        const trayGlasses = [[-0.07, 0], [0.07, 0.04], [0, -0.08]].map(([dx, dz]) =>
        {
            const item = flute();
            item.g.position.set(dx, 0.015, dz);
            item.g.scale.setScalar(0.8);
            tray.add(item.g);

            return item.g;
        });
        group.add(waiter);
        // the player's glass and the waiter's own, for a toast
        const glass = flute();
        const his   = flute();

        return finishFan();

        function finishFan()
        {
            for (const item of [glass, his])
            {
                item.g.visible = false;
                item.g.scale.setScalar(0.8 * 1.4);
                scene.add(item.g);
            }

            // a guest at the end of the roulette table, watching the wheel, who cheers when the player wins
            const fan = guest({ index: 7 });
            fan.position.set(FAN.x, UPPER, FAN.z);
            fan.rotation.y = Math.PI / 2;
            group.add(fan);
            const fanSay     = speaker(fan, 2.1);
            const crowdState = {
                machines, gamblers, bartenders, drinkers, waiter, tray, trayGlasses, glass, his, fan, fanSay, clap:      0,
                walk:      { dir: 1, pause: 0 }, waiterSay: speaker(waiter, 1.75), hic:       speaker(player.g, 1.75), hicT:      0,
                pour:      null as Pour | null, buzz:      0,
            };
            onCheer(() =>
            {
                crowdState.clap = 1.4;
                fanSay.say(['Nice!', 'Wow!', 'Lucky!'][Math.floor(dice() * 3)]);
            });

            return crowdState;
        }
    }
}

export const WAITER   = { x0: SALON.x0 + 2.4, x1: STALL.x0 - 1.1, z: SALON.side - 0.9 };
export const FAN      = { x: -5.85, z: -1.55 };
export const TRAY_ARM = 1.6;
// ---------- champagne ----------
const glassMat = new MeshLambertMaterial({ color: 0xE8F4F8, transparent: true, opacity: 0.45, depthWrite: false });

function flute()
{
    const group = new Group();
    const wine  = mesh({ geo: new CylinderGeometry(0.03, 0.013, 0.1, 10).translate(0, 0.05, 0), material: 0xF2D27A });
    wine.position.y = 0.08;
    group.add(
        mesh({ geo: new CylinderGeometry(0.036, 0.015, 0.13, 10), material: glassMat, x: 0, y: 0.145, z: 0 }), wine,
        mesh({ geo: new CylinderGeometry(0.006, 0.006, 0.08, 6), material: glassMat, x: 0, y: 0.04, z: 0 }),
        mesh({ geo: new CylinderGeometry(0.028, 0.028, 0.008, 10), material: glassMat, x: 0, y: 0.004, z: 0 }),
    );
    group.scale.setScalar(1.4);

    return { g: group, wine };
}

export const price = () => CHIPS[stage.n][1];
export const NEAR  = 1.2;
const AWAY         = 2.4;
type Spot = 'tray' | 'held' | 'toast' | 'lips';
const PLAYER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [3.45, 'lips'], [4.35, 'lips'], [4.65, 'held'], [5.1, 'tray'],
];
const WAITER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [4.65, 'held'], [5.1, 'tray'],
];
// When the glasses clink, when each sip is at the lips (and how much of the glass it drinks), and when it's over.
const DRINK             = { clink: 1.3, sips: [[2.0, 2.9, 0.5], [3.45, 4.35, 0.47]], done: 5.1 };
export const TOO_MANY   = 3;
export const SOBER_RATE = 1 / 60;
const TIPSY_SECS        = 5;
interface Pour { t: number; at: Vector3; clinked: boolean }
export const bubbly    = document.getElementById('bubbly')!;
export const bubblyMsg = document.getElementById('bubblyMsg')!;
export const sipBtn    = document.getElementById('sip') as HTMLButtonElement;
const tmpA             = new Vector3();
const tmpB             = new Vector3();
const tmpC             = new Vector3();
const UP               = new Vector3(0, 1, 0);
export const waiterAt  = (color2: ReturnType<typeof buildCrowd>) => tmpB.set(SHIP.x + color2.waiter.position.x, UPPER, SHIP.z + color2.waiter.position.z);
// (E pours one too: it's the panel's main button. Esc turns the waiter down till the player steps away.)
export const card = kitPanel(bubbly, { place: 'card', skin: 'casino', busy: () => !!salon?.crowd.pour });

function spot({ color: color2, who, arm, spot2, other, level }: { color: ReturnType<typeof buildCrowd>; who: Person; arm: Group; spot2: Spot; other: Person; level: number })
{
    const vector = who.getWorldDirection(tmpA).setY(0).normalize();

    if (spot2 === 'tray')
    {
        return { foot: color2.tray.getWorldPosition(V(0, 0, 0)).add(V(0, 0.03, 0)), tip: 0 };
    }

    if (spot2 === 'held')
    {
        return { foot: who.body.localToWorld(V(arm.position.x * 0.6, 0.66, 0.3)), tip: 0 };
    }

    if (spot2 === 'toast')
    {
    // the two glasses touch over the middle, raised to head height, leaning in to each other
        const mine    = who.getWorldPosition(V(0, 0, 0));
        const theirs  = other.getWorldPosition(V(0, 0, 0));
        const mid     = mine.clone().lerp(theirs, 0.5);
        const vector2 = theirs.sub(mine).setY(0).normalize();

        return { foot: mid.addScaledVector(vector2, -0.05).setY(UPPER + 1.0), tip: -0.3 };
    }

    // at the lips: the rim at the mouth, tipped further the emptier it is
    const tip     = 0.95 + 0.6 * (1 - level);
    const mouth   = who.body.localToWorld(V(0, 0.98, 0.05)).addScaledVector(vector, 0.17);
    const vector3 = UP.clone().applyAxisAngle(tmpC.crossVectors(vector, UP).normalize(), tip);

    return { foot: mouth.addScaledVector(vector3, -0.27), tip };
}

function holdGlass({ who, arm, glass, foot, tip }: { who: Person; arm: Group; glass: Group; foot: Vector3; tip: number })
{
    const vector = who.getWorldDirection(tmpA).setY(0).normalize();
    const axis   = tmpC.crossVectors(vector, UP).normalize();
    glass.position.copy(foot);
    glass.quaternion.setFromAxisAngle(axis, tip);
    const stem    = UP.clone().applyQuaternion(glass.quaternion).multiplyScalar(0.06).add(foot);
    const vector2 = arm.parent!.worldToLocal(stem).sub(arm.position).normalize();
    arm.rotation.set(Math.atan2(-vector2.z, -vector2.y), 0, Math.asin(Math.max(-1, Math.min(1, vector2.x))));

    if (tip > HOLD_GLASS_TIP_THRESHOLD)
    {
        who.body.rotation.x = -0.1 * Math.min(1, tip - 0.5);
    }
}

function along({ color: color2, keys, time, who, arm, other, level }: { color: ReturnType<typeof buildCrowd>; keys: [number, Spot][]; time: number; who: Person; arm: Group; other: Person; level: number })
{
    let i = 0;

    while (i < keys.length - 2 && time >= keys[i + 1][0])
    {
        i++;
    }

    const [t0, first]  = keys[i];
    const [t1, second] = keys[i + 1];
    const factor       = easeInOut(Math.max(0, Math.min(1, (time - t0) / (t1 - t0))));
    const start        = spot({ color: color2, who, arm, spot2: first, other, level });
    const end          = spot({ color: color2, who, arm, spot2: second, other, level });

    return { foot: start.foot.lerp(end.foot, factor), tip: start.tip + (end.tip - start.tip) * factor };
}

const left = (time: number, sips: number) =>
    1 - DRINK.sips.slice(0, sips).reduce((total, [first, second, much]) => total + much * Math.max(0, Math.min(1, (time - first) / (second - first))), 0);

export function updPour(color2: ReturnType<typeof buildCrowd>, dt: number)
{
    const pour2  = color2.pour!;
    const vector = waiterAt(color2);
    const pp     = player.g.position;
    const me     = player.g;
    pour2.t += dt;

    // walking off leaves the glasses with the waiter
    if (pour2.t > DRINK.done || Math.hypot(pp.x - vector.x, pp.z - vector.z) > AWAY)
    {
        const placeGlass = () =>
        {
            for (const group of [color2.glass, color2.his])
            {
                group.g.visible = false;
                group.wine.scale.y = 1;
            }

            color2.trayGlasses.forEach(group2 =>
            {
                group2.visible = true;
            });
            color2.pour = null;
            leaveSeat(bubbly);

            if (pour2.t > DRINK.done)
            {
                drank(color2);
            }
        };

        placeGlass();

        return;
    }

    // face each other
    placeHis();

    function placeHis()
    {
        if (!player.moving)
        {
            let dh = Math.atan2(vector.x - pp.x, vector.z - pp.z) - player.h;
            dh = Math.atan2(Math.sin(dh), Math.cos(dh));
            player.h += dh * Math.min(1, dt * 8);
            player.g.rotation.y = player.h;
        }

        color2.trayGlasses[0].visible = color2.trayGlasses[1].visible = pour2.t < UPD_POUR_POUR2_T_THRESHOLD;
        color2.glass.g.visible = color2.his.g.visible = true;
        me.updateMatrixWorld(true);
        color2.waiter.updateMatrixWorld(true);
        const mine = left(pour2.t, 2);
        const his  = left(pour2.t, 1);
        color2.glass.wine.scale.y = Math.max(0.05, mine);
        color2.his.wine.scale.y = Math.max(0.05, his);
        const first  = along({ color: color2, keys: PLAYER_KEYS, time: pour2.t, who: me, arm: me.arms[0], other: color2.waiter, level: mine });
        const second = along({ color: color2, keys: WAITER_KEYS, time: pour2.t, who: color2.waiter, arm: color2.waiter.arms[1], other: me, level: his });
        holdGlass({ who: me, arm: me.arms[0], glass: color2.glass.g, foot: first.foot, tip: first.tip });
        holdGlass({ who: color2.waiter, arm: color2.waiter.arms[1], glass: color2.his.g, foot: second.foot, tip: second.tip });
    }

    if (!pour2.clinked && pour2.t >= DRINK.clink)
    {
        pour2.clinked = true;
        clink(color2.glass.g.position);
        color2.waiterSay.say('To Lady Luck!');
        color2.hic.say('Cheers!');
    }
}

function drank(color2: ReturnType<typeof buildCrowd>)
{
    color2.buzz += 1;

    if (color2.buzz >= TOO_MANY - 0.5)
    {
        color2.buzz = 1;
        tipsy.t = TIPSY_SECS;
        color2.hic.say('Hic!');
        color2.hicT = 2.2;
    }
    else
    {
        color2.hicT = 1.2;
    }
}

// ---------- the salon ----------
let salon: {
    roof: ReturnType<typeof buildRoof>; faders: Fader[]; crowd: ReturnType<typeof buildCrowd>; clock: number;
    roofK: number; chase: Mesh[];
} | null = null;

export function buildSalon(group: Group)
{
    const faders = buildWalls(group);
    const roof   = buildRoof();
    group.add(roof.g);
    buildBar(group);
    salon = { roof, faders, crowd: buildCrowd(group), clock: 0, roofK: 1, chase: buildSigns(group) };
}
