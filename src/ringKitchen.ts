import { CanvasTexture, Mesh, type Object3D, Sprite, SpriteMaterial } from 'three';
import { cellar, CY, POT_TOP } from './cellar';
import { BAR, BAR_PLACES, CHUTE, chuteY, COUNTER, type Ing, LEDGE, LIFTS, machineAt, machinePad, MOTOR_AT, POT, STORES } from './ecs/cellarPlan';
import { animPerson, belowGround, Person } from './characters';
import { currentFight, potWaits, type Role, STALL_CAP, type Worker } from './fight';
import { fly } from './holder';
import { newBowl, newRice, newFillet } from './items';
import { ctx2d, FONT } from './render';
import { V } from './util';
import { DRAW_CREW_THRESHOLD, MAKE, TRAY_TOP, TRAY_Z, add, counterPad, drawSlot, machineMarks, slots } from './kitchenSlots';
import { DOWN, LIE, LOOP, MAKE_RAW, POT_LOW, SLIDE_MAX, SLIDE_PULL, SLOPE, TIP, drawBar, drawBarSteam, drawPot, drawSlide, kitchenBarState, ledge, loopAt, onBar, potFill, serveBowls, sliding, tally, trays } from './kitchenBar';

export { slideParts, slideShows } from './kitchenBar';

function drawLift(dt: number)
{
    for (const tray2 of trays)
    {
        tray2.s = (tray2.s + dt * 0.55) % LOOP;
        const at   = loopAt(tray2.s);
        const lift = LIFTS[tray2.k];
        // (the shaft's front faces west, into the hall; the tray pivots on its west edge, and tips its back up)
        tray2.g.position.set(lift.x - at.d - 0.2, CY + at.y, lift.z);
        const tip  = tray2.s - DOWN;
        const over = tip >= 0 && tip < TIP ? Math.sin((tip / TIP) * Math.PI) : 0;
        tray2.pan.rotation.z = over * (Math.PI / 2);

        // the load rides down and tips off onto the chute's top end, a hop down; the tray comes back up empty
        const addTray2 = () =>
        {
            if (tray2.s < DOWN)
            {
                tray2.load.visible = true;
                tray2.dropped = false;
            }
            else if (!tray2.dropped && tip > TIP * 0.3)
            {
                tray2.dropped = true;
                tray2.load.visible = false;
                const mesh3 = add(cellar, MAKE_RAW[tray2.k]());
                tray2.load.getWorldPosition(mesh3.position);
                mesh3.rotation.set(0, 0, SLOPE);
                const x       = CHUTE.from - 0.15;
                const onto    = V(x, CY + chuteY(x) + LIE, LIFTS[tray2.k].z);
                const factor4 = tray2.k;
                fly({ object: mesh3, toFn: () => onto, dur: 0.2, arc: 0.06, done: () => sliding.push({ m: mesh3, k: factor4, v: 0.25 }) });
            }
        };

        addTray2();
    }

    // the chutes: what's on them slides down, picking up speed, and drops off the lip into the store
    for (let i = sliding.length - 1; i >= 0; i--)
    {
        const it     = sliding[i];
        const object = it.m;
        it.v = Math.min(SLIDE_MAX, it.v + SLIDE_PULL * dt);
        object.position.x -= dt * it.v * Math.cos(SLOPE);
        object.position.y = CY + chuteY(object.position.x) + LIE;

        if (object.position.x <= CHUTE.to)
        {
            sliding.splice(i, 1);
            const into = V(STORES[it.k].x, CY + 0.76, object.position.z);
            fly({ object, toFn: () => into, dur: 0.22, arc: 0.04, done: () => cellar.remove(object) });
        }
    }
}

const DRESS: Record<Role, () => Person> = {
    washer: () =>
    {
        const person = belowGround(new Person(0xD8B65A));
        person.headband(0xFFFFFF);

        return person;
    },
    salter: () =>
    {
        const person = belowGround(new Person(0xC9774F));
        person.headband(0x2B3A67);

        return person;
    },
    picker:    () => belowGround(new Person(0x7FA35B, 'farmer')),
    cook:      () => belowGround(new Person(0xF4F6F8, 'chef')),
    attendant: () =>
    {
        const person = belowGround(new Person(0x8E6BB5));
        person.headband(0xFFFFFF);

        return person;
    },
};
interface Hand { p: Person; key: string; load: Mesh[] }
const hands                                  = new Map<Role, Hand>();
let uniform: ((role: Role) => Person) | null = null;

export function dressCrew(make: ((role: Role) => Person) | null): Object3D[]
{
    uniform = make;

    return [...hands].map(([role, hand]) =>
    {
        const person = add(cellar, make ? make(role) : DRESS[role]());
        person.position.copy(hand.p.position);
        person.rotation.copy(hand.p.rotation);
        hand.p.removeFromParent();
        // (what they carry goes with the old clothes: it's put in the new ones' arms next frame)
        hand.p = person;
        hand.key = '';
        hand.load = [];

        return person;
    });
}

function loadFor(worker: Worker): [string, () => Mesh, number]
{
    const carry2 = worker.carry;

    if (!carry2)
    {
        return ['', newRice, 0];
    }

    if (carry2.k === 'bowl')
    {
        return ['bowl' + carry2.bowls.length, () => newBowl({ mush: carry2.bowls[0] }), Math.min(8, carry2.bowls.length)];
    }

    const chooseMake = () =>
    {
        if (carry2.ready)
        {
            return MAKE[carry2.k];
        }

        if (carry2.k === 'rice')
        {
            return newRice;
        }

        return newFillet;
    };

    const make = chooseMake();

    return [`${carry2.k}${carry2.ready}${carry2.n}`, make, Math.min(8, carry2.n)];
}

function handOf(worker: Worker)
{
    const role = worker.role as Role;
    let hand   = hands.get(role);

    if (!hand)
    {
        const person = add(cellar, uniform ? uniform(role) : DRESS[role]());
        person.position.set(worker.x, CY, worker.z);
        hand = { p: person, key: '', load: [] };
        hands.set(role, hand);
    }

    return hand;
}

function drawCrew(dt: number)
{
    for (const worker of currentFight().crew)
    {
        if (worker.role === 'you')
        {
            continue;
        }

        const hand   = handOf(worker);
        const person = hand.p;
        person.position.set(worker.x, CY, worker.z);

        const placeKey = () =>
        {
            if (worker.moving)
            {
                person.rotation.y = worker.h;
            }
            else if (worker.cooking > 0)
            {
                person.rotation.y = Math.PI;
            }

            const [key, make, count] = loadFor(worker);

            if (key !== hand.key)
            {
                hand.key = key;
                hand.load.forEach(mesh3 => person.remove(mesh3));
                hand.load = Array.from({ length: count }, (_, j) =>
                {
                    const mesh3 = add(person, make());
                    mesh3.position.set(0, 0.5 + j * 0.085, 0.42);

                    return mesh3;
                });
            }

            animPerson({ person, moving: worker.moving, dt, carrying: count > 0 });

            if (worker.cooking > 0)
            {
                person.arms[1].rotation.x = -1.4 + Math.sin(currentFight().t * 8) * 0.4;
            }
        };

        placeKey();

        if (worker.role === 'attendant' && currentFight().slide && !worker.moving && Math.hypot(worker.x - MOTOR_AT.x, worker.z - MOTOR_AT.z) < DRAW_CREW_THRESHOLD)
        {
            person.rotation.y = Math.PI / 2;
            person.arms[1].rotation.x = -1.25 + Math.sin(currentFight().t * 5) * 0.22;
            person.arms[0].rotation.x = -0.7 - Math.max(0, Math.sin(currentFight().t * 0.9)) * 0.6;
        }
    }
}

export const crewPerson = (role: Role) => hands.get(role)?.p ?? null;

export function built(what: { line: Ing; all?: boolean } | { role: Role }): Object3D[]
{
    if ('role' in what)
    {
        const fight = currentFight().crew.find(worker => worker.role === what.role);

        return fight ? [handOf(fight).p] : [];
    }

    const fight2 = currentFight().lines[what.line].n;

    {
        const result = [];

        for (const slot2 of slots.filter(slot2 => slot2.k === what.line && (what.all ? slot2.i < fight2 : slot2.i === fight2 - 1)))
        {
            result.push(slot2.g);
        }

        return result;
    }
}

function bubble(text: string)
{
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const context = ctx2d(cv);
    context.fillStyle = '#fff';
    context.beginPath();
    context.arc(64, 58, 52, 0, 7);
    context.fill();
    context.beginPath();
    context.moveTo(52, 104);
    context.lineTo(64, 124);
    context.lineTo(76, 104);

    return finishSprite();

    function finishSprite()
    {
        context.fill();
        context.font = '800 46px ' + FONT;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = '#173042';
        context.fillText(text, 64, 60);
        const sprite = new Sprite(new SpriteMaterial({ map: new CanvasTexture(cv), depthTest: false }));
        sprite.renderOrder = 5;
        sprite.visible = false;
        sprite.scale.setScalar(0.8);
        cellar.add(sprite);

        return sprite;
    }
}

const potAsks: Record<Ing, Sprite> = { rice: bubble('🌾?'), fish: bubble('🐟?'), mush: bubble('🍄?') };
const barAsk                       = bubble('🍲?');
let waitT                          = 0;
let dryT                           = 0;
const SHOW_AFTER                   = 1.5;

function drawBubbles(dt: number)
{
    const want = potWaits();
    waitT = want ? waitT + dt : 0;

    for (const [ing, sprite] of Object.entries(potAsks) as [Ing, Sprite][])
    {
        sprite.visible = ing === want && waitT > SHOW_AFTER;
        sprite.position.set(POT.x, CY + 2.6, POT.z);
    }

    const rushNow = currentFight().rush;
    const hungry  = currentFight().bout.phase === 'prep' && (rushNow ? !rushNow.done : currentFight().queue.length > 0) && !currentFight().stall.length;
    dryT = hungry ? dryT + dt : 0;
    // (over the square's middle, by its name board)
    barAsk.visible = dryT > SHOW_AFTER;
    barAsk.position.set(BAR.x, CY + 3.3, BAR.z);
}

export const potShows = () => ({
    stew:   potFill.visible ? (potFill.position.y + POT_TOP - POT_LOW) / (POT_TOP - POT_LOW) : 0,
    tag:    tally.visible ? kitchenBarState.tallyN : 0,
    landed: currentFight().counter.length - kitchenBarState.inAir,
});
export const barShows = () => ({ out: onBar.filter(second => second && !second.sold).length, waiting: onBar.filter(second => second?.sold).length });
export const bubbles  = () => ({ pot: (Object.keys(potAsks) as Ing[]).find(ing => potAsks[ing].visible) ?? null, bar: barAsk.visible });

// ---------- every frame ----------
export function updRingKitchen(dt: number)
{
    for (const slot2 of slots)
    {
        drawSlot(slot2, dt);
    }

    for (const mk of machineMarks)
    {
        const fight = currentFight().lines[mk.k].n;
        const at    = machinePad(mk.k, mk.i, fight);
        mk.m.visible = mk.i < fight;
        mk.m.position.x = at.x;
        mk.m.position.z = at.z;
    }

    for (const factor4 of ['rice', 'fish', 'mush'] as const)
    {
        ledge[factor4].forEach((mesh3, j) =>
        {
            mesh3.visible = j < currentFight().pantry[factor4];
        });
    }

    counterPad.visible = !currentFight().slide;
    serveBowls();
    drawSlide(dt);
    drawBar();
    drawBarSteam(dt);
    drawPot(dt);
    drawLift(dt);
    drawCrew(dt);
    drawBubbles(dt);
}

export const ledgeAt = (ing: Ing) => V(LEDGE[ing].x, CY + TRAY_TOP + 0.1, TRAY_Z);

export const barAt = (j: number) =>
{
    const point = BAR_PLACES[Math.max(0, Math.min(j, STALL_CAP - 1))];

    return V(point.x, CY + BAR.top + 0.1, point.z);
};

export const counterAt = () => V(COUNTER.x, CY + 0.9, COUNTER.z);

export const machineSpot = (ing: Ing, i: number) =>
{
    const point = machineAt(ing, i);

    return V(point.x, CY + 0.9, point.z);
};
