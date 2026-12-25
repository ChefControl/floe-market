import { GLASS_S } from './ecs/champagne';
import { FAN } from './ecs/salonPlan';
import { CanvasTexture, Group, Mesh, Vector3, type Object3D } from 'three';
import { leaveSeat, onCheer, speaker } from './casinoKit';
import { clink } from './sfx';
import { allYear, Person } from './characters';
import { easeInOut } from './ecs/ease';
import { apart, dice as diceOf } from './kit';
import { placed, still } from './modelPlaces';
import { copyIn, copyOf, joined, meshesOf, partOf } from './models';
import { simulation } from './simulation';
import { SALON, SHIP, UPPER } from './layout';
import { player } from './player';
import { canvasTex, scene } from './render';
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
    group.add(...apart(() => [counter(), bottles(), palms()], diceOf(BAR_LUCK)));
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

    const rows = joined(all);

    for (const row of meshesOf(rows))
    {
        row.castShadow = false;
    }

    return rows;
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
    const row = slotMachines(ROW.zs, screens.map(screen => screen.tex));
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

            // a guest at the end of the roulette table, watching the wheel, who cheers when the player wins
            const fan = guest({ index: 7 });
            fan.position.set(FAN.x, UPPER, FAN.z);
            fan.rotation.y = Math.PI / 2;
            group.add(fan);
            const fanSay     = speaker(fan, 2.1);
            const crowdState = {
                machines, gamblers, bartenders, drinkers, waiter, tray, trayGlasses, glass, his, fan, fanSay, clap:       0,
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
    const glass = copyOf('champagneFlute');
    glass.scale.setScalar(size);

    for (const mesh of meshesOf(glass))
    {
        mesh.castShadow = false;
    }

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
    reach(who, side, UP.clone().applyQuaternion(glass.quaternion).multiplyScalar(grip).add(foot));

    if (tip > LEANS_BACK)
    {
        who.body.rotation.x = -0.1 * Math.min(1, tip - 0.5);
    }
}

// Turns the arm until its hand points at `target`. The hand is out to the side of the shoulder, not straight below it.
function reach(who: Person, side: number, target: Vector3)
{
    const arm    = who.arms[side];
    const hand   = tmpA.copy(who.grips[side].position).add(IN_GRIP);
    const wanted = arm.parent!.worldToLocal(target).sub(arm.position).setLength(hand.length());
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
