import { CanvasTexture, Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Vector3 } from 'three';
import { cellar, CY, LIFT_LOOP, POT_TOP, potMesh, potStew } from './cellar';
import { BAR, BAR_PLACES, BINS, CHUTE, COUNTER, HEARTH, type Ing, LEDGE, POT, STORES } from './ecs/cellarPlan';
import { COUNTER_CAP, currentFight, inPot, POT_CAP, STALL_CAP } from './fight';
import { fly } from './holder';
import { newBowl, newRice, newFillet } from './items';
import { hopperAt, lineParts, lineShows, lineToStall, updLine } from './bowlLine';
import { ctx2d, FONT, G, mesh } from './render';
import { fanAt, heading, turnedAt } from './swarm';
import { V } from './util';
import { DRAW_POT_STEW_K_THRESHOLD, HOT_THRESHOLD_LIMIT, MAKE, TRAY, TRAY_TOP, TRAY_Z, add, dimOne, smoke } from './kitchenSlots';
import { simulation } from './simulation';

const { counts } = simulation.cellar;

export const kitchenBarState = {
    get inAir()
    {
        return inAir;
    },
    get tallyN()
    {
        return tallyN;
    },
};
const dim = (object: Object3D) => object.traverse(object2 =>
{
    const mesh2 = object2 as Mesh;

    if (!mesh2.isMesh)
    {
        return;
    }

    dimOne(mesh2);
    const wear = mesh2.onBeforeRender;

    mesh2.onBeforeRender = function (...first)
    {
        wear.apply(this, first);
        dimOne(mesh2);
    };
});

export const ledge = Object.fromEntries((['rice', 'fish', 'mush'] as const).map(factor3 => [factor3, Array.from({ length: 8 }, (_, j) =>
{
    const mesh2 = add(cellar, MAKE[factor3]());
    const time  = TRAY[factor3];
    const count = time.across * time.deep;
    const i     = j % count;
    dim(mesh2);
    const col  = i % time.across;
    const row  = Math.floor(i / time.across);
    const half = 0.045;
    mesh2.position.set(LEDGE[factor3].x + (col - (time.across - 1) / 2) * time.w, CY + TRAY_TOP + half + Math.floor(j / count) * time.h, TRAY_Z + (row - (time.deep - 1) / 2) * time.d);
    mesh2.rotation.y = time.turn;
    mesh2.visible = false;

    return mesh2;
})])) as Record<Ing, Mesh[]>;

function bowlRows(cap: number, at: (j: number) => Vector3, scale = 1)
{
    return [false, true].map(mush => Array.from({ length: cap }, (_, j) =>
    {
        const second = add(cellar, newBowl({ mush }));
        second.position.copy(at(j));
        second.scale.setScalar(scale);
        second.visible = false;

        return second;
    }));
}

const counterBowls = bowlRows(COUNTER_CAP, j => V(COUNTER.x - 0.25 + (j % 3) * 0.3, CY + 0.85 + Math.floor(j / 12) * 0.11, COUNTER.z - 0.55 + (Math.floor(j / 3) % 4) * 0.33));
const ON_TOP       = 0.045;
const barBowls     = bowlRows(STALL_CAP, j => V(BAR_PLACES[j].x, CY + BAR.top + ON_TOP, BAR_PLACES[j].z), 0.78);
const barSteam     = Array.from({ length: 3 }, (_, j) =>
{
    const mesh2 = add(cellar, mesh({ geo: G.sphere, material: smoke, x: BAR.x, y: CY + BAR.top, z: BAR.z }));
    mesh2.userData.t = j / 3;

    return mesh2;
});

export function drawBarSteam(dt: number)
{
    const count = currentFight().stall.length;
    barSteam.forEach((mesh2, j) =>
    {
    // (the j-th wisp over the bowl a third of the way further along those out)
        const over = BAR_PLACES[Math.floor(((j + 0.5) / barSteam.length) * count)];
        mesh2.visible = count > j;

        if (!mesh2.visible)
        {
            return;
        }

        mesh2.userData.t = (mesh2.userData.t + dt * 0.3) % 1;
        const progress = mesh2.userData.t as number;
        mesh2.position.set(over.x + Math.sin(progress * 6 + mesh2.id) * 0.06, CY + BAR.top + 0.12 + progress * 0.8, over.z + Math.cos(progress * 5 + mesh2.id) * 0.06);
        mesh2.scale.setScalar(0.05 + progress * 0.15);
    });
}

let seen  = -1;
let inAir = 0;

export function serveBowls()
{
    const count = currentFight().counter.length;

    if (seen < 0 || counts.poured < seen)
    {
        seen = counts.poured;
    } // (a game just loaded, or a new cellar: nothing in the air)

    const fresh = Math.min(counts.poured - seen, count);

    for (let time = 0; time < fresh; time++)
    {
        const j     = count - fresh + time;
        const fight = currentFight().counter[j];
        const slot  = counterBowls[fight ? 1 : 0][j];

        if (!slot)
        {
            continue;
        }

        const second = add(cellar, newBowl({ mush: fight }));
        second.position.set(POT.x + (j % 3 - 1) * 0.2, CY + POT_TOP + 0.1, POT.z);
        second.name = 'potFlight';
        inAir++;
        // (into the bowl line's hopper, once it's in: bowlLine.ts)
        fly({ object: second, toFn:   currentFight().slide ? hopperAt : () => slot.position, dur:    0.5, arc:    1.1, done:   () =>
        {
            cellar.remove(second);
            inAir = Math.max(0, inAir - 1);
        } });
    }

    seen = counts.poured;
    inAir = Math.min(inAir, count);
    showBowls(counterBowls, currentFight().slide ? [] : currentFight().counter.slice(0, count - inAir));
}

export const slideParts = lineParts;
export const slideShows = () => lineShows();
let slidSeen            = -1;
let dropT               = 0;

export function drawSlide(dt: number)
{
    if (slidSeen < 0 || counts.slid < slidSeen)
    {
        slidSeen = counts.slid;
    } // (a game just loaded: nothing on it)

    const fresh = Math.min(counts.slid - slidSeen, currentFight().stall.length);
    slidSeen = counts.slid;
    // (more go along it a second, at its best, than there's room to draw: one in a while is shown setting off)
    dropT -= dt;

    if (fresh && dropT <= 0)
    {
        dropT = 0.3;
        lineToStall(currentFight().stall[currentFight().stall.length - 1]);
    }

    updLine(dt);
}

export const onBar: ({ mush: boolean; sold: boolean } | null)[] = Array<null>(STALL_CAP).fill(null);
let soldSeen                                                    = -1;

export function drawBar()
{
    const kept = onBar.filter(second => second && !second.sold).length;

    applySold();

    // the fans just at the bar: each takes the sold bowl nearest them, and any no one else is coming for
    const owed = () => onBar.reduce((total, second2) => total + (second2?.sold ? 1 : 0), 0);
    const here = turnedAt();

    for (let i = 0; i < here.length; i++)
    {
        const point = here[i];
        const spare = Math.max(1, Math.ceil((owed() - heading()) / (here.length - i)));

        for (let step = 0; step < spare; step++)
        {
            let best = -1;
            let bd   = Infinity;
            onBar.forEach((second2, j) =>
            {
                if (second2?.sold)
                {
                    const distance = Math.hypot(BAR_PLACES[j].x - point.x, BAR_PLACES[j].z - point.z);

                    if (distance < bd)
                    {
                        bd = distance;
                        best = j;
                    }
                }
            });

            if (best < 0)
            {
                break;
            }

            hop({ mush: onBar[best]!.mush, offset: best, key: point.key, wait: step * 0.07 });
            onBar[best] = null;
        }
    }

    // (once the stall shuts, anything still waiting is cleared away)
    if (currentFight().bout.phase !== 'prep')
    {
        onBar.forEach((second2, j) =>
        {
            if (second2?.sold)
            {
                onBar[j] = null;
            }
        });
    }

    barBowls.forEach(mesh2 => mesh2.forEach(mesh3 =>
    {
        mesh3.visible = false;
    }));
    onBar.forEach((second2, j) =>
    {
        if (second2)
        {
            barBowls[second2.mush ? 1 : 0][j].visible = true;
        }
    });

    function applySold()
    {
        if (soldSeen < 0 || counts.sold < soldSeen)
        {
            soldSeen = counts.sold;
        } // (a game just loaded: nothing's owed)

        let bought = counts.sold - soldSeen;
        soldSeen = counts.sold;

        let gone = kept - currentFight().stall.length;

        for (let j = 0; j < onBar.length && gone > 0; j++)
        {
            const second = onBar[j];

            if (!second || second.sold)
            {
                continue;
            }

            if (bought > 0 && currentFight().bout.phase === 'prep')
            {
                second.sold = true;
                bought--;
            }
            else
            {
                onBar[j] = null;
            }

            gone--;
        }

        // and bowls put out on the stall go in the first free places, in the order they were put out
        for (let index = Math.min(kept, currentFight().stall.length); index < currentFight().stall.length; index++)
        {
            const j = onBar.indexOf(null);

            if (j < 0)
            {
                break;
            }

            onBar[j] = { mush: currentFight().stall[index], sold: false };
        }
    }
}

function hop({ mush, offset: j, key, wait }: { mush: boolean; offset: number; key: number; wait: number })
{
    const second = add(cellar, newBowl({ mush }));
    const to     = V(0, 0, 0);
    second.position.copy(barBowls[0][j].position);
    second.scale.setScalar(0.78);

    const hands = () =>
    {
        const point = fanAt(key);

        if (point)
        {
            to.set(point.x, CY + 0.85, point.z);
        }

        return to;
    };

    hands();
    fly({ object: second, toFn: hands, dur: 0.32 + wait, arc: 0.45, done: () => cellar.remove(second) });
}

function showBowls(rows: Mesh[][], line: boolean[])
{
    rows.forEach(mesh2 => mesh2.forEach(second =>
    {
        second.visible = false;
    }));
    line.forEach((enabled, j) =>
    {
        const second = rows[enabled ? 1 : 0][j];

        if (second)
        {
            second.visible = true;
        }
    });
}

// ---------- the pot ----------
const SOUP: Record<Ing, [number, number, number]> = { rice: [239, 230, 207], fish: [233, 138, 107], mush: [140, 101, 66] };
const steam                                       = Array.from({ length: 6 }, (_, j) =>
{
    const mesh2 = add(cellar, mesh({ geo: G.sphere, material: smoke, x: POT.x, y: CY + POT_TOP, z: POT.z }));
    mesh2.userData.t = j / 6;
    mesh2.name = 'potSteam';

    return mesh2;
});
// The stew: the bowls in the pot, cooked and not yet ladled out; empty once they're all out, brimming when it's full.
export const potFill = potMesh.getObjectByName('potFill')!;
// Where the stew stands with none left: on the pot's floor, so the last bowl's worth sinks away rather than vanishing.
export const POT_LOW = HEARTH.h + 0.115;
let stewK            = 0;
const STEW_FALL      = 0.3;
// The tally tag hung on the pot's front, saying how many bowls are in it (unlit, so the fire can't wash it out).
const tallyCv = document.createElement('canvas');
tallyCv.width = 192;
tallyCv.height = 96;
const tallyTex     = new CanvasTexture(tallyCv);
export const tally = add(potMesh, new Mesh(new PlaneGeometry(0.62, 0.31), new MeshBasicMaterial({ map: tallyTex, transparent: true })));
tally.position.set(0, HEARTH.h + 0.48, 0.93);
tally.rotation.x = -0.25;
tally.name = 'potTally';
const cord = add(potMesh, mesh({ geo: G.box, material: 0x3E3E44, x: 0, y: HEARTH.h + 0.67, z: 0.89 }));
cord.scale.set(0.02, 0.1, 0.02);
cord.name = 'potCord';
let tallyN = -1;

function drawTally(count: number)
{
    tally.visible = cord.visible = count > 0;

    if (count === tallyN)
    {
        return;
    }

    drawFillStyle();

    function drawFillStyle()
    {
        tallyN = count;
        const context = ctx2d(tallyCv);
        context.clearRect(0, 0, 192, 96);
        context.fillStyle = '#3A2616';
        context.beginPath();
        context.roundRect(4, 4, 184, 88, 16);
        context.fill();
        context.fillStyle = '#5C3C22';
        context.beginPath();
        context.roundRect(10, 10, 172, 76, 12);
        context.fill();
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = '800 46px ' + FONT;
        context.fillText('🍲', 58, 50);
        context.fillStyle = '#FFF4DF';
        context.font = '900 50px ' + FONT;
        context.fillText(String(count), 128, 52);
        tallyTex.needsUpdate = true;
    }
}

export function drawPot(dt: number)
{
    const ready = currentFight().pot.length;
    stewK = Math.max(Math.min(1, ready / POT_CAP), stewK - STEW_FALL * dt);
    potFill.visible = stewK > DRAW_POT_STEW_K_THRESHOLD;
    const y = POT_LOW + (POT_TOP - POT_LOW) * stewK;
    // the pot narrows towards its foot, so the stew does too
    const radius = 0.66 + 0.2 * (y - HEARTH.h - 0.08) / 0.56 - 0.05;
    potFill.position.y = y - POT_TOP;
    potFill.scale.set(Math.min(1, radius / 0.8), 1, Math.min(1, radius / 0.8));
    drawTally(ready);
    const ks  = inPot();
    const mix = [0, 1, 2].map(i => ks.reduce((total, ing) => total + SOUP[ing][i] / 255 / ks.length, 0));
    potStew.color.setRGB(mix[0], mix[1], mix[2]);
    // steaming for a while after each batch
    const hot = currentFight().cooked.length > 0 && currentFight().t - currentFight().cooked[currentFight().cooked.length - 1] < HOT_THRESHOLD_LIMIT;

    for (const mesh2 of steam)
    {
        mesh2.visible = hot;

        if (!hot)
        {
            continue;
        }

        mesh2.userData.t = (mesh2.userData.t + dt * 0.35) % 1;
        const progress = mesh2.userData.t as number;
        mesh2.position.set(POT.x + Math.sin(progress * 7 + mesh2.id) * 0.3, CY + POT_TOP + progress * 1.9, POT.z + Math.cos(progress * 5 + mesh2.id) * 0.3);
        mesh2.scale.setScalar(0.18 + progress * 0.45);
    }
}

const LL          = LIFT_LOOP;
export const DOWN = LL.top - LL.bottom;
const ACROSS      = LL.front - LL.back;
export const LOOP = 2 * (DOWN + ACROSS);
const TRAYS       = 4;
export const TIP  = 0.5;

export function loopAt(scale2: number)
{
    scale2 = ((scale2 % LOOP) + LOOP) % LOOP;

    if (scale2 < DOWN)
    {
        return { y: LL.top - scale2, d: LL.front };
    }

    if (scale2 < DOWN + ACROSS)
    {
        return { y: LL.bottom, d: LL.front - (scale2 - DOWN) };
    }

    if (scale2 < 2 * DOWN + ACROSS)
    {
        return { y: LL.bottom + (scale2 - DOWN - ACROSS), d: LL.back };
    }

    return { y: LL.top, d: LL.back + (scale2 - 2 * DOWN - ACROSS) };
}

export const MAKE_RAW = { rice: newRice, fish: newFillet };

export const trays = (['rice', 'fish'] as const).flatMap(factor3 => Array.from({ length: TRAYS }, (_, i) =>
{
    const group2 = add(cellar, new Group());
    // (a plank tray with a lip at the back, pivoting on its front edge, the hall's side)
    const pan = add(group2, new Group());
    add(pan, mesh({ geo: G.box, material: 0xD9B98A, x: 0.2, y: 0, z: 0, cast: true })).scale.set(0.4, 0.05, 0.62);
    add(pan, mesh({ geo: G.box, material: 0xB8955A, x: 0.39, y: 0.04, z: 0, cast: false })).scale.set(0.03, 0.06, 0.62);
    const load = add(pan, MAKE_RAW[factor3]());
    load.position.set(0.2, 0.03, 0);

    return { k: factor3, g: group2, pan, s: (i * LOOP) / TRAYS, load, dropped: false };
}));

// what's in each store and on each tray by the wall: a little heap in each, laid flat, always there
for (const factor3 of ['rice', 'fish'] as const)
{
    // (on the tray, two side by side and two on them, lengthways along the wall, clear of the store's trough)
    const tray: [number, number, number, number][] = [[-0.02, 0.6, -0.15, 0.15], [-0.02, 0.6, 0.15, -0.1], [-0.04, 0.66, -0.08, 0.3], [-0.04, 0.66, 0.1, -0.25]];
    // (in the store: the rice's sacks heaped in the tub, over its brim; the fish laid on the crate's ice, side by side)
    const store: [number, number, number, number][] = factor3 === 'rice'
        ? [[-0.12, 0.75, -0.08, 0.4], [0.13, 0.75, -0.05, 1.5], [-0.05, 0.75, 0.14, 2.6], [-0.03, 0.79, 0.02, 3.7]]
        : [[-0.17, 0.76, -0.05, 1.67], [0.17, 0.76, 0.06, 1.45], [-0.05, 0.8, 0.02, 1.8]];

    for (const [at, heap, turn] of [[BINS[factor3], tray, Math.PI / 2], [STORES[factor3], store, 0]] as const)
    {
        for (const [x, y, z, ry] of heap)
        {
            const mesh2 = add(cellar, MAKE_RAW[factor3]());
            mesh2.position.set(at.x + x, CY + y, at.z + z);
            mesh2.rotation.y = turn + ry;
        }
    }
}

export const SLOPE                                                     = Math.atan2(CHUTE.y0 - CHUTE.y1, CHUTE.from - CHUTE.to);
export const LIE                                                       = 0.005;
export const SLIDE_PULL                                                = 2.2;
export const SLIDE_MAX                                                 = 1.8;
export const sliding: { m: Object3D; k: 'rice' | 'fish'; v: number }[] = [];
