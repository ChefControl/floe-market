import { GLASS_S } from './ecs/champagne';
import { FAN } from './ecs/salonPlan';
import { CanvasTexture, Group, Mesh, Vector3, type Object3D } from 'three';
import { leaveSeat, onCheer, speaker } from './casinoKit';
import { clink } from './sfx';
import { allYear, Person } from './characters';
import { easeInOut } from './ecs/ease';
import { apart, dice as diceOf, rbox } from './kit';
import { placed, still } from './modelPlaces';
import { copyIn, copyOf, joined, meshesOf, partOf, without } from './models';
import { simulation } from './simulation';
import { SALON, SHIP, UPPER } from './layout';
import { player } from './player';
import { canvasTex, mesh, scene } from './render';
import { drawReels, REELS_PX, slotMachines } from './slotMachine';
import { panel as kitPanel } from './uiKit';
import { V } from './util';
import { BAR, PALMS, ROW, STOOL_X, buildRoof, buildSigns, buildWalls, dice, guest, type Fader } from './salonWalls';

const LEANS_BACK = 0.5;
const PICKED_UP  = 0.05;

export const salonGuestsState = {
    get salon()
    {
        return salon;
    },
};

// ---------- the bar ----------
const BAR_LUCK   = 0xBA12;
const TRAY_LUCK  = 0x7124;
const GLASS_LUCK = 0x7125;
// Where the glasses stand on the tray, and how high that is in its model.
const GLASSES_AT  = 0.015;
const TRAY_FLOOR  = 0.03;
const GLASS_SPOTS = [[-0.07, 0], [0.07, 0.04], [0, -0.08]];
// How big a glass is on the tray, and in a hand, where it has to be seen.
const SIZES       = { tray: 0.8, hand: 1.12 };
const INTO_ROOM   = Math.PI / 2;
const BACK_BAR_X  = SALON.x0 + 0.22;
const SHELVES     = [0.9, 1.27, 1.77];
const PAINTS      = ['', 'red', 'gold'];
const BOTTLE_GAP  = 0.22;
const SHELF_START = 0.2;

function buildBar(group: Group)
{
    group.add(...apart(() => [counter(), bottles(), palms(), step()], diceOf(BAR_LUCK)));
}

function counter()
{
    const middle = (BAR.z0 + BAR.z1) / 2;
    const things = [
        placed(copyOf('barCounter'), { x: BAR.x, y: UPPER, z: middle, turn: INTO_ROOM }),
        placed(copyOf('yachtBackBar'), { x: BACK_BAR_X, y: UPPER, z: middle, turn: INTO_ROOM }),
    ];

    for (const z of BAR.stools)
    {
        things.push(placed(copyOf('yachtBarStool'), { x: STOOL_X, y: UPPER, z }));
    }

    return still(things);
}

function bottles()
{
    const all = new Group();

    for (const shelf of SHELVES)
    {
        for (let z = BAR.z0 + SHELF_START; z <= BAR.z1 - SHELF_START; z += BOTTLE_GAP)
        {
            const paint  = PAINTS[all.children.length % PAINTS.length];
            const bottle = paint ? copyIn('barBottle', paint) : copyOf('barBottle');
            all.add(placed(bottle, { x: BACK_BAR_X + 0.02, y: UPPER + shelf, z }));
        }
    }

    return shadowless(joined(all));
}

function shadowless(model: Group)
{
    for (const part of meshesOf(model))
    {
        part.castShadow = false;
    }

    return model;
}

// ---------- the bartenders ----------
const SHAKER_LUCK = 0x5A4E;
// Seen over the counter, their heads between the shelves and their headbands' ends between the bottles.
const BEHIND = { x: BAR.x - 0.52, up: 0.54, zs: [-1.1, 1.3] };
const AISLE  = { x: SALON.x0 + 0.61, wide: 0.5, ends: 0.15, wood: 0x4A2416 };
// From between their feet: the glass being polished, and the shaker, leaning over to their right.
const POLISHED = { size: 1.4, y: 0.58, z: 0.34, stem: 0.075 };
const WIPE     = { x: -0.1, y: 0.21, z: 0.02, round: 0.03, speed: 5 };
const SHAKEN   = { size: 1.3, y: 0.65, z: 0.34, lean: 0.5, far: 0.04, speed: 16, turns: 0.9 };

// Along the aisle, its edges under the counter and the back bar.
function step()
{
    const long  = BAR.z1 - BAR.z0 - 2 * AISLE.ends;
    const plank = mesh({ geo: rbox({ width: AISLE.wide, height: BEHIND.up, depth: long }), material: AISLE.wood });
    plank.receiveShadow = true;

    return placed(plank, { x: AISLE.x, y: UPPER + BEHIND.up / 2, z: (BAR.z0 + BAR.z1) / 2 });
}

function handOver([polisher, mixer]: Person[])
{
    const glass  = without(flute(POLISHED.size).g, 'wine');
    const shaker = shadowless(copyIn('barBottle', 'gold'));
    shaker.scale.setScalar(SHAKEN.size);
    shaker.rotation.z = SHAKEN.lean;
    polisher.body.add(placed(glass, { x: 0, y: POLISHED.y, z: POLISHED.z }));
    mixer.body.add(shaker);

    return shaker;
}

// One wipes round and round the glass he holds by its stem, the other shakes a cocktail now and then, a hand at each end.
export function tendBar({ bartenders, shaker }: ReturnType<typeof buildCrowd>, clock: number)
{
    const [polisher, mixer] = bartenders;
    const round             = clock * WIPE.speed;
    reach(polisher, 1, held.set(0, POLISHED.y + POLISHED.stem, POLISHED.z));
    reach(polisher, 0, held.set(WIPE.x + Math.cos(round) * WIPE.round, POLISHED.y + WIPE.y + Math.sin(round) * WIPE.round, POLISHED.z + WIPE.z));

    const isShaking = Math.sin(clock * SHAKEN.turns) > 0;
    shaker.position.set(0.05, SHAKEN.y + (isShaking ? Math.sin(clock * SHAKEN.speed) * SHAKEN.far : 0), SHAKEN.z);
    reach(mixer, 1, held.set(0.05, shaker.position.y + 0.03, SHAKEN.z));
    reach(mixer, 0, held.set(-0.1, shaker.position.y + 0.27, SHAKEN.z));
}

// In the restroom's corner, leaning out of it towards the light.
function palms()
{
    return still(PALMS.map(([x, z]) => placed(copyOf('yachtPalm'), { x, y: UPPER, z })));
}

interface Machine { i: number; lever: Object3D; ctx: CanvasRenderingContext2D; tex: CanvasTexture; from: number[]; to: number[]; spin: number; len: number; next: number }
export const SPINS                                                    = [{ at: 0.35, len: 3.8 }, { at: 5.35, len: 3.55 }, { at: 9.75, len: 3.7 }];
export const STOPS                                                    = [0.56, 0.78, 1];
export const onGuestPull: ((machine: number, spin: number) => void)[] = [];
// Which way the guests face: their drinks and levers before them, and their faces to the room's open side, where they're seen from.
const AT_MACHINE = { off: 0.7, faces: 1.2 };
const FAN_FACES  = 1;
const DRINK_LUCK = 0xD21;
// How far an arm is forward and out to the side. Arms don't bend, and a guest's never leaves their side by more than about 35 degrees.
interface Hang { lift: number; out: number }
const LOOSE: Hang = { lift: 0, out: 0.12 };
const LAP: Hang   = { lift: 0.3, out: 0.28 };
const LOW: Hang   = { lift: 0.14, out: 0.24 };
// Each sits their own way. Whoever has no glass in their left hand has put it on the bar.
const ON_STOOL = [
    { faces: -0.55, right: LOOSE, left: LAP, hasGlass: true },
    { faces: -0.45, right: LAP, left: LAP, hasGlass: false },
    { faces: -0.5, right: LAP, left: LOW, hasGlass: true },
];
const ON_BAR = { x: BAR.x + 0.2, y: 1.11, z: -0.3 };
// Now and then they nod to the bartender, and the hand with the glass comes up a little.
const NOD = { lean: 0.09, lift: 0.08 };

export const NOD_S = 1.2;
// How far forward their legs hang, under their coats.
export const LEGS_HANG = 0.4;

interface Drinker { p: Person; glass: Group; way: typeof ON_STOOL[number]; t: number }

export function sit({ p: person, glass, way, t: time }: Drinker)
{
    const nod = time < 0 ? Math.sin(Math.PI * Math.min(1, -time / NOD_S)) : 0;
    person.body.rotation.x = NOD.lean * nod;
    hang(person, 0, way.right);
    hang(person, 1, way.left);

    if (way.hasGlass)
    {
        person.arms[1].rotation.x -= NOD.lift * nod;
        keepUpright(glass, person.arms[1]);
    }
}

function hang({ arms }: Person, side: number, { lift, out }: Hang)
{
    arms[side].rotation.set(-lift, 0, side === 0 ? -out : out);
}

// Held by its stem, however the arm hangs.
function keepUpright(glass: Group, arm: Group)
{
    glass.quaternion.copy(arm.quaternion).invert();
    glass.position.copy(IN_GRIP).addScaledVector(leaning.copy(UP).applyQuaternion(glass.quaternion), -STEM);
}

// A slot player leans in as the lever goes down.
const PULL = { lean: 0.05, arm: { lift: 0.34, out: 0.12 } };

export function standAtMachine(person: Person, isPulling: boolean)
{
    hang(person, 0, isPulling ? PULL.arm : LOW);
    hang(person, 1, LOOSE);
    person.body.rotation.x = isPulling ? PULL.lean : 0;
}

// Hops for a win, arms by their sides.
const HOP = { high: 0.08, speed: 11 };

export function hop(person: Person, time: number)
{
    hang(person, 0, LOW);
    hang(person, 1, LOW);
    person.body.position.y += Math.abs(Math.sin(time * HOP.speed)) * HOP.high;
}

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
    const row = slotMachines(ROW.zs.map((z, i) => ({ x: z, z: ROW.out[i], turn: ROW.turn })), screens.map(screen => screen.tex));
    row.g.position.set(ROW.x, UPPER, 0);
    row.g.rotation.y = -Math.PI / 2;
    group.add(row.g);
    const machines: Machine[] = screens.map((screen, i) => ({ i, lever: row.levers[i], ctx: screen.ctx, tex: screen.tex, from: screen.pos, to: screen.pos, spin: 0, len: SPINS[0].len, next: i % SPINS.length }));
    const gamblers: Gambler[] = [0, 1].map((model, i) =>
    {
        const person = guest({ index: i });
        person.position.set(ROW.x - ROW.out[model] - AT_MACHINE.off * Math.cos(ROW.turn), UPPER, ROW.zs[model] + AT_MACHINE.off * Math.sin(ROW.turn));
        person.rotation.y = AT_MACHINE.faces;
        group.add(person);

        return { p: person, m: machines[model], wait: 1 + i * 1.7, t: 0, joy: 0, say: speaker(person, 2.1) };
    });
    // the bar: two bartenders on a step behind it, one polishing a glass and one shaking a cocktail, and guests on three stools
    const bartenders = BEHIND.zs.map(z =>
    {
        const person = allYear(new Person(0x1F1F1F, 'waiter')).standStill();
        person.position.set(BEHIND.x, UPPER + BEHIND.up, z);
        person.rotation.y = Math.PI / 2;
        group.add(person);

        return person;
    });
    const shaker   = apart(() => handOver(bartenders), diceOf(SHAKER_LUCK));
    const drinkers = [0, 2, 3].map((factor, i) =>
    {
        const person = guest({ index: i + 4 });
        const z      = BAR.stools[factor];
        person.position.set(STOOL_X, UPPER + 0.42, z);
        const way = ON_STOOL[i];
        person.rotation.y = way.faces;
        group.add(person);
        const glass = apart(() => flute(SIZES.hand).g, diceOf(DRINK_LUCK + i));

        if (way.hasGlass)
        {
            person.grips[1].add(glass);
        }
        else
        {
            group.add(placed(glass, { x: ON_BAR.x, y: UPPER + ON_BAR.y, z: z + ON_BAR.z }));
        }

        return { p: person, glass, way, t: 2 + i * 2.5 };
    });
    // a waiter carrying a tray of champagne up and down along the windows, who stops to serve the player a glass
    const waiter = allYear(new Person(0x24476B, 'waiter'));

    return finishTray();

    function finishTray()
    {
        waiter.position.set(champagne.waiter.x, UPPER, champagne.waiter.z);
        // the tray sits flat on the palm of the hand held out in front (the arm's turned to level, so the tray's turned back)
        const tray = new Group();
        tray.position.set(0, -0.33, 0.07);
        tray.rotation.x = TRAY_ARM;
        waiter.grips[0].add(tray);
        const trayGlasses = apart(() => laidTray(tray), diceOf(TRAY_LUCK));
        group.add(waiter);
        // the player's glass and the waiter's own, for a toast
        const [glass, his] = apart(() => [flute(SIZES.hand), flute(SIZES.hand)], diceOf(GLASS_LUCK));

        return finishFan();

        function finishFan()
        {
            for (const item of [glass, his])
            {
                item.g.visible = false;
                scene.add(item.g);
            }

            // a guest at the corner of the roulette table, watching whoever plays, who cheers when the player wins
            const fan = guest({ index: 7 });
            fan.position.set(FAN.x, UPPER, FAN.z);
            fan.rotation.y = FAN_FACES;
            group.add(fan);
            const fanSay     = speaker(fan, 2.1);
            const crowdState = {
                machines, gamblers, bartenders, shaker, drinkers, waiter, tray, trayGlasses, glass, his, fan, fanSay, clap:       0,
                waiterSay:  speaker(waiter, 1.75), hic:        speaker(player.g, 1.75), hicT:       0,
                clinked:    false, isDrinking: false, drunk:      null as { isTipsy: boolean } | null,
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

function laidTray(tray: Group)
{
    tray.add(placed(copyOf('champagneTray'), { x: 0, y: GLASSES_AT - TRAY_FLOOR, z: 0 }));

    return GLASS_SPOTS.map(([x, z]) =>
    {
        const glass = flute(SIZES.tray);
        tray.add(placed(glass.g, { x, y: GLASSES_AT, z }));

        return glass.g;
    });
}

export const TRAY_ARM = 1.6;

// ---------- champagne ----------
function flute(size: number)
{
    const glass = shadowless(copyOf('champagneFlute'));
    glass.scale.setScalar(size);

    return { g: glass, wine: partOf(glass, 'wine') };
}

export const { champagne } = simulation.casino;
// A glass in the hand, from its foot up: where it's held by the stem or the bowl, and its rim.
const STEM       = 0.06;
const BOWL       = 0.15;
const GLASS_LONG = 0.21 * SIZES.hand;
// The rims just touch over the middle: how far each glass's foot and hand are from there, and how far out an arm reaches at that height.
const TOAST = { tip: 0.5, y: 0.78, foot: 0.145, hand: 0.115, reach: 0.358, slack: 0.11 };
// The middle of a hand, from its grip (person.ts).
const IN_GRIP = new Vector3(0, -0.315, 0.004);
type Spot = 'tray' | 'held' | 'toast' | 'lips';
const PLAYER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [3.45, 'lips'], [4.35, 'lips'], [4.65, 'held'], [GLASS_S, 'tray'],
];
const WAITER_KEYS: [number, Spot][] = [
    [0, 'tray'], [0.6, 'held'], [0.85, 'held'], [1.2, 'toast'], [1.4, 'toast'], [1.7, 'held'], [2.0, 'lips'], [2.9, 'lips'],
    [3.2, 'held'], [4.65, 'held'], [GLASS_S, 'tray'],
];
// When the glasses clink, when each sip is at the lips (and how much of the glass it drinks), and when it's over.
const DRINK = { clink: 1.3, sips: [[2.0, 2.9, 0.5], [3.45, 4.35, 0.47]] };
// The wine shrinks to this towards the bottom of the bowl, narrower as well as lower, or it would come through the glass.
const LAST_DROP        = 0.05;
export const bubbly    = document.getElementById('bubbly')!;
export const bubblyMsg = document.getElementById('bubblyMsg')!;
export const sipBtn    = document.getElementById('sip') as HTMLButtonElement;
const tmpA             = new Vector3();
const tmpB             = new Vector3();
const tmpC             = new Vector3();
const held             = new Vector3();
const leaning          = new Vector3();
const UP               = new Vector3(0, 1, 0);
export const waiterAt  = (color2: ReturnType<typeof buildCrowd>) => tmpB.set(SHIP.x + color2.waiter.position.x, UPPER, SHIP.z + color2.waiter.position.z);
// (E pours one too: it's the panel's main button. Esc turns the waiter down till the player steps away.)
export const card = kitPanel(bubbly, { place: 'card', skin: 'casino', busy: () => !!champagne.glass });
champagne.watch.card = wanted => card.near(wanted);

// Each says where the glass's foot is, how far it's tipped, and how far up it is held.
function spot({ color: color2, who, side, spot2, other, level }: { color: ReturnType<typeof buildCrowd>; who: Person; side: number; spot2: Spot; other: Person; level: number })
{
    if (spot2 === 'tray')
    {
        return { foot: color2.tray.getWorldPosition(V(0, 0, 0)).add(V(0, 0.03, 0)), tip: 0, grip: STEM };
    }

    if (spot2 === 'held')
    {
        return { foot: who.body.localToWorld(V(who.arms[side].position.x * 0.6, 0.66, 0.375)), tip: 0, grip: STEM };
    }

    if (spot2 === 'toast')
    {
        return { foot: toasting(who, other, who.arms[side].position.x), tip: -TOAST.tip, grip: STEM };
    }

    // at the lips: the rim at the mouth, tipped further the emptier it is
    const vector  = who.getWorldDirection(tmpA).setY(0).normalize();
    const tip     = 0.95 + 0.6 * (1 - level);
    const mouth   = who.body.localToWorld(V(0, 0.99, 0.05)).addScaledVector(vector, 0.22);
    const vector3 = UP.clone().applyAxisAngle(tmpC.crossVectors(vector, UP).normalize(), tip);

    return { foot: mouth.addScaledVector(vector3, -GLASS_LONG), tip, grip: BOWL };
}

// Between the two, and further in across them the closer they stand, so both hands reach.
function toasting(who: Person, other: Person, shoulder: number)
{
    const mine   = who.getWorldPosition(V(0, 0, 0));
    const theirs = other.getWorldPosition(V(0, 0, 0));
    const middle = mine.clone().lerp(theirs, 0.5);
    const out    = mine.distanceTo(middle) - TOAST.hand;
    const inward = Math.sqrt(Math.max(0, TOAST.reach ** 2 - out ** 2));
    // whoever walks off takes their glass along
    const parted = Math.max(0, out - TOAST.reach - TOAST.slack);
    const ahead  = theirs.sub(mine).setY(0).normalize();
    const aside  = tmpC.crossVectors(UP, ahead);

    return middle.addScaledVector(ahead, -TOAST.foot - parted).addScaledVector(aside, shoulder - Math.sign(shoulder) * inward).setY(UPPER + TOAST.y);
}

function holdGlass({ who, side, glass, foot, tip, grip }: { who: Person; side: number; glass: Group; foot: Vector3; tip: number; grip: number })
{
    const vector = who.getWorldDirection(tmpA).setY(0).normalize();
    const axis   = tmpC.crossVectors(vector, UP).normalize();
    glass.position.copy(foot);
    glass.quaternion.setFromAxisAngle(axis, tip);
    reach(who, side, who.body.worldToLocal(UP.clone().applyQuaternion(glass.quaternion).multiplyScalar(grip).add(foot)));

    if (tip > LEANS_BACK)
    {
        who.body.rotation.x = -0.1 * Math.min(1, tip - 0.5);
    }
}

// Turns the arm until its hand points at `target`, from between the feet. The hand is out to the side of the shoulder.
function reach(who: Person, side: number, target: Vector3)
{
    const arm    = who.arms[side];
    const hand   = tmpA.copy(who.grips[side].position).add(IN_GRIP);
    const wanted = target.sub(arm.position).setLength(hand.length());
    const across = Math.hypot(hand.x, hand.y);
    const swing  = Math.asin(Math.max(-1, Math.min(1, wanted.x / across)));
    const lift   = Math.atan2(wanted.z, wanted.y) - Math.atan2(hand.z, -across * Math.cos(swing));
    arm.rotation.set(lift, 0, swing - Math.atan2(hand.x, -hand.y));
}

function along({ color: color2, keys, time, who, side, other, level }: { color: ReturnType<typeof buildCrowd>; keys: [number, Spot][]; time: number; who: Person; side: number; other: Person; level: number })
{
    let i = 0;

    while (i < keys.length - 2 && time >= keys[i + 1][0])
    {
        i++;
    }

    const [t0, first]  = keys[i];
    const [t1, second] = keys[i + 1];
    const factor       = easeInOut(Math.max(0, Math.min(1, (time - t0) / (t1 - t0))));
    const start        = spot({ color: color2, who, side, spot2: first, other, level });
    const end          = spot({ color: color2, who, side, spot2: second, other, level });

    return { foot: start.foot.lerp(end.foot, factor), tip: start.tip + (end.tip - start.tip) * factor, grip: start.grip + (end.grip - start.grip) * factor };
}

const left = (time: number, sips: number) =>
    1 - DRINK.sips.slice(0, sips).reduce((total, [first, second, much]) => total + much * Math.max(0, Math.min(1, (time - first) / (second - first))), 0);

export function drawGlass(color2: ReturnType<typeof buildCrowd>, time: number)
{
    const me = player.g;
    placeHis();

    if (!color2.clinked && time >= DRINK.clink)
    {
        color2.clinked = true;
        clink(color2.glass.g.position);
        color2.waiterSay.say('To Lady Luck!');
        color2.hic.say('Cheers!');
    }

    function placeHis()
    {
        if (!player.moving)
        {
            player.g.rotation.y = player.h;
        }

        color2.trayGlasses[0].visible = color2.trayGlasses[1].visible = time < PICKED_UP;
        color2.glass.g.visible = color2.his.g.visible = true;
        me.updateMatrixWorld(true);
        color2.waiter.updateMatrixWorld(true);
        const mine = left(time, 2);
        const his  = left(time, 1);
        color2.glass.wine.scale.setScalar(Math.max(LAST_DROP, mine));
        color2.his.wine.scale.setScalar(Math.max(LAST_DROP, his));
        const first  = along({ color: color2, keys: PLAYER_KEYS, time, who: me, side: 0, other: color2.waiter, level: mine });
        const second = along({ color: color2, keys: WAITER_KEYS, time, who: color2.waiter, side: 1, other: me, level: his });
        holdGlass({ who: me, side: 0, glass: color2.glass.g, ...first });
        holdGlass({ who: color2.waiter, side: 1, glass: color2.his.g, ...second });
    }
}

// It's over: drunk up, or they've walked off and left it with him.
export function putGlassesBack(crowd: ReturnType<typeof buildCrowd>)
{
    for (const group of [crowd.glass, crowd.his])
    {
        group.g.visible = false;
        group.wine.scale.setScalar(1);
    }

    crowd.trayGlasses.forEach(group =>
    {
        group.visible = true;
    });
    crowd.isDrinking = false;
    leaveSeat(bubbly);

    if (crowd.drunk)
    {
        hiccup(crowd, crowd.drunk);
        crowd.drunk = null;
    }
}

function hiccup(crowd: ReturnType<typeof buildCrowd>, { isTipsy }: { isTipsy: boolean })
{
    crowd.hicT = isTipsy ? 2.2 : 1.2;

    if (isTipsy)
    {
        crowd.hic.say('Hic!');
    }
}

champagne.watch.drunk = how =>
{
    salon!.crowd.drunk = how;
};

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
