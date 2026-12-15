import type { Material } from 'three';
import { atTable, takeSeat } from './casinoKit';
import { animPerson } from './characters';
import { byTheStall } from './casinoRestroom';
import { atTheWall } from './wallOfShame';
import { inSalon, pushOutOfBox, SALON, SHIP, UPPER } from './layout';
import { player } from './player';
import { drawReels } from './slotMachine';
import { state } from './uiKit';
import { money, V, type XZ } from './util';
import { wallet } from './wallet';
import { BAR, DOOR, FADE_FACTOR_THRESHOLD, FADE_STEP_COUNT, PALMS, ROW, STOOL_X, TUB, UPD_CROWD_DICE_THRESHOLD, UPD_CROWD_GM_T_THRESHOLD, UPD_SALON_SCALE2_ROOF_K_THRESHOLD, UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2, UPD_SALON_SCALE2_ROOF_K_THRESHOLD_3, UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4, UPD_SALON_WALL_K_THRESHOLD, WIN_DICE_THRESHOLD, bulbsOff, bulbsOn, dice } from './salonWalls';

export { BAR, ROW, carpet, strut, oblong, slab, JACK } from './salonWalls';
import { FAN, NEAR, SOBER_RATE, SPINS, STOPS, TOO_MANY, TRAY_ARM, WAITER, bubbly, bubblyMsg, buildCrowd, card, onGuestPull, price, salonGuestsState, sipBtn, updPour, waiterAt } from './salonGuests';

export { SPINS, onGuestPull, buildSalon } from './salonGuests';

// Buys the player a glass from the waiter, if they're by him and can pay: the camera comes in close while they drink.
function buyChampagne()
{
    const crowd2 = salonGuestsState.salon?.crowd;

    if (!crowd2 || crowd2.pour || bubbly.hidden || wallet.money < price())
    {
        return;
    }

    wallet.money -= price();
    const pp     = player.g.position;
    const vector = waiterAt(crowd2);
    crowd2.pour = { t: 0, at: V((pp.x + vector.x) / 2, UPPER + 1.05, (pp.z + vector.z) / 2), clinked: false };
    // the camera looks in from the side (the windows' side) and a little in front of the player, to see them drink
    const vector2 = V(vector.x - pp.x, 0, vector.z - pp.z).normalize();
    const side    = V(-vector2.z, 0, vector2.x);

    if (side.z < 0)
    {
        side.negate();
    }

    takeSeat({ at: crowd2.pour.at, from: side.addScaledVector(vector2, 0.75).add(V(0, 0.6, 0)).normalize(), wide: 1.9, tall: 1.8 }, bubbly);
    refreshBubbly();
}

sipBtn.addEventListener('click', buyChampagne);
let shown = '';

// The panel's message and button, set only when they change.
function refreshBubbly()
{
    const crowd2 = salonGuestsState.salon!.crowd;
    const text   = crowd2.pour ? 'Cheers! 🥂' : `Champagne · ${money(price())}`;

    const chooseSay = () =>
    {
        if (crowd2.pour)
        {
            return 'Bottoms up!';
        }

        if (wallet.money < price())
        {
            return `A glass is ${money(price())}`;
        }

        if (crowd2.buzz >= TOO_MANY - 1.5)
        {
            return 'Steady now… 🥂';
        }

        return 'Champagne? 🥂';
    };

    const say = chooseSay();

    const chooseState = () =>
    {
        if (crowd2.pour)
        {
            return 'busy';
        }

        if (wallet.money < price())
        {
            return 'broke';
        }

        return 'ok';
    };

    state(sipBtn, chooseState());

    if (shown === text + say)
    {
        return;
    }

    shown = text + say;
    sipBtn.textContent = text;
    bubblyMsg.textContent = say;
}

function fade(mats: Material[], base: number[], factor: number)
{
    mats.forEach((material2, i) =>
    {
        material2.opacity = base[i] * factor;
        material2.depthWrite = factor > FADE_FACTOR_THRESHOLD && i < FADE_STEP_COUNT;
    });
}

export function updSalon(dt: number, point: XZ & { y: number }, all: boolean)
{
    if (!salonGuestsState.salon)
    {
        return;
    }

    const scale2 = salonGuestsState.salon;
    const inside = !all && inSalon(point);
    scale2.clock += dt;
    scale2.roofK += ((inside ? 0 : 1) - scale2.roofK) * Math.min(1, dt * 8);

    placePoint2();

    function placePoint2()
    {
        if (!inside && scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD)
        {
            scale2.roofK = 1;
        }

        scale2.roof.g.visible = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_2;
        scale2.roof.mats.forEach((material2, i) =>
        {
            material2.opacity = scale2.roof.base[i] * scale2.roofK;
            material2.depthWrite = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_3 && scale2.roof.base[i] === 1;
        });
        scale2.roof.lights.visible = scale2.roof.soakers.visible = scale2.roofK > UPD_SALON_SCALE2_ROOF_K_THRESHOLD_4;
        scale2.roof.radar.rotation.y += dt * 1.6;

        for (const point2 of scale2.roof.steam)
        {
            point2.t = (point2.t + dt / 2.6) % 1;
            const radius = 0.25 + point2.t * 0.2;
            const angle  = point2.a + point2.t * 1.2;
            point2.w.position.set(TUB.x + Math.cos(angle) * radius, point2.y + 0.05 + point2.t * 0.7, TUB.z + Math.sin(angle) * radius);
            point2.w.scale.setScalar(0.08 + point2.t * 0.16);
            point2.m.opacity = 0.35 * Math.sin(Math.PI * point2.t) * scale2.roofK;
        }
    }

    for (const second of scale2.roof.foam)
    {
        second.t += dt;
        const factor = 0.5 + 0.5 * Math.sin(second.t * 7) * Math.sin(second.t * 2.3);
        second.f.scale.set(0.07 + 0.05 * factor, 0.02, 0.07 + 0.05 * factor);
    }

    scale2.roof.flag.rotation.y = Math.sin(scale2.clock * 2.2) * 0.15;
    const wallK = 0.12 + 0.88 * scale2.roofK;

    for (const fader of scale2.faders)
    {
        fade(fader.mats, fader.base, wallK);
        fader.meshes[0].castShadow = wallK > UPD_SALON_WALL_K_THRESHOLD;
    }

    // the bulbs chase round the signs
    const on = Math.floor(scale2.clock * 3) % 2;
    scale2.chase.forEach((mesh2, i) =>
    {
        mesh2.material = i === on ? bulbsOn : bulbsOff;
    });
    updCrowd(scale2.crowd, dt, scale2.clock);
}

function updCrowd(color2: ReturnType<typeof buildCrowd>, dt: number, clock: number)
{
    placeMachine22();

    function placeMachine22()
    {
        for (const gm of color2.gamblers)
        {
            const person   = gm.p;
            const machine2 = gm.m;
            animPerson({ person, moving: false, dt, carrying: false });
            gm.say.upd(dt);
            gm.wait -= dt;

            if (gm.wait <= 0 && machine2.spin <= 0)
            {
                gm.wait = 3 + dice() * 5;
                // the machine plays its next spin from the recording, and the reels go round for as long as it sounds
                const next2 = machine2.next;
                machine2.next = (next2 + 1) % SPINS.length;
                machine2.spin = machine2.len = SPINS[next2].len;
                gm.t = 0;
                onGuestPull.forEach(callback => callback(machine2.i, next2));
                // where the reels will stop: now and then three of a kind, a win
                const win  = dice() < WIN_DICE_THRESHOLD;
                const same = Math.floor(dice() * 20);
                machine2.from = machine2.to.map(Math.round);
                machine2.to = machine2.from.map((item, i) => item + 20 * (2 + i) + (((win ? same : Math.floor(dice() * 20)) - item) % 20 + 20) % 20);
                gm.joy = win ? -1 : 0;
            }

            const placeMachine2 = () =>
            {
                if (machine2.spin > 0)
                {
                    gm.t += dt;
                    machine2.spin -= dt;
                    machine2.lever.rotation.x = Math.sin(Math.min(1, gm.t / 0.4) * Math.PI) * 1.1;
                    // each reel slows to a stop, left to right
                    const shown = machine2.from.map((item, i) => item + (machine2.to[i] - item) * (1 - Math.pow(1 - Math.min(1, gm.t / (STOPS[i] * machine2.len)), 3)));

                    if (Math.floor(clock * 20) % 2 === 0 || machine2.spin <= 0)
                    {
                        drawReels(machine2.ctx, shown);
                        machine2.tex.needsUpdate = true;
                    }

                    if (machine2.spin <= 0 && gm.joy < 0)
                    {
                        gm.joy = 1.4;
                        gm.say.say(dice() < UPD_CROWD_DICE_THRESHOLD ? 'Jackpot!' : 'Yes!');
                    }
                }

                // pulling with the right arm; both arms up for a win
                person.arms[1].rotation.x = gm.t < UPD_CROWD_GM_T_THRESHOLD && machine2.spin > 0 ? -1.4 : -0.5;

                if (gm.joy > 0)
                {
                    gm.joy -= dt;
                    person.arms[0].rotation.x = person.arms[1].rotation.x = -2.8;
                }
                else
                {
                    person.arms[0].rotation.x = -0.4;
                }
            };

            placeMachine2();
        }
    }

    // one bartender polishes a glass, the other shakes cocktails now and then; the guests at the bar sip now and then
    const [polish, shake] = color2.bartenders;
    animPerson({ person: polish, moving: false, dt, carrying: false });
    animPerson({ person: shake, moving: false, dt, carrying: false });
    polish.arms[0].rotation.x = -1.2 + Math.sin(clock * 5) * 0.25;
    polish.arms[0].rotation.z = Math.cos(clock * 5) * 0.25;
    polish.arms[1].rotation.x = -1.1;
    shake.arms[0].rotation.x = shake.arms[1].rotation.x = -2.0 + Math.sin(clock * 16) * 0.25 * (Math.sin(clock * 0.9) > 0 ? 1 : 0);

    placeDrinker();

    function placeDrinker()
    {
        for (const drinker of color2.drinkers)
        {
            animPerson({ person: drinker.p, moving: false, dt, carrying: false });

            for (const leg of drinker.p.legs)
            {
                leg.rotation.x = -1.45;
            }

            drinker.t -= dt;

            if (drinker.t < -1.2)
            {
                drinker.t = 4 + dice() * 4;
            }

            drinker.p.arms[0].rotation.x = drinker.t < 0 ? -2.0 : -0.7;
            drinker.p.arms[1].rotation.x = -0.7;
        }
    }

    // the waiter walks up and down with the tray, pausing at each end, and stops for the player to offer a glass
    placeWAt();

    function placeWAt()
    {
        const waiter2 = color2.waiter;
        const walk    = color2.walk;
        const pp      = player.g.position;
        const wAt     = waiterAt(color2);
        const near    = !!color2.pour || card.near(inSalon(pp) && !atTable() && !byTheStall() && !atTheWall() && Math.hypot(pp.x - wAt.x, pp.z - wAt.z) < NEAR);

        if (near !== !bubbly.hidden)
        {
            bubbly.hidden = !near;

            if (near)
            {
                shown = '';
            }
        }

        if (near)
        {
            refreshBubbly();
        }

        color2.waiterSay.upd(dt);
        color2.hic.upd(dt);

        placeWaiter2();

        function placeWaiter2()
        {
            if (color2.hicT > 0 && (color2.hicT -= dt) <= 0)
            {
                color2.hic.say('Hic!');
            }

            color2.buzz = Math.max(0, color2.buzz - dt * SOBER_RATE);
            let face = walk.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

            if (near)
            {
                animPerson({ person: waiter2, moving: false, dt, carrying: true });
                face = Math.atan2(pp.x - wAt.x, pp.z - wAt.z);
            }
            else if (walk.pause > 0)
            {
                walk.pause -= dt;
                animPerson({ person: waiter2, moving: false, dt, carrying: true });
            }
            else
            {
                waiter2.position.x += walk.dir * 1.1 * dt;

                if (waiter2.position.x > WAITER.x1 || waiter2.position.x < WAITER.x0)
                {
                    waiter2.position.x = Math.max(WAITER.x0, Math.min(WAITER.x1, waiter2.position.x));
                    walk.dir *= -1;
                    walk.pause = 2.5;
                }

                animPerson({ person: waiter2, moving: true, dt, carrying: true });
            }

            const turn = ((face - waiter2.rotation.y) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
            waiter2.rotation.y += turn * Math.min(1, dt * 6);
            waiter2.arms[0].rotation.x = -TRAY_ARM;
            waiter2.arms[0].rotation.z = 0;
        }

        waiter2.arms[1].rotation.x = -0.4;

        if (color2.pour)
        {
            updPour(color2, dt);
        }

        // the fan by the tables claps along with a win
        animPerson({ person: color2.fan, moving: false, dt, carrying: false });
        color2.fanSay.upd(dt);
    }

    if (color2.clap > 0)
    {
        color2.clap -= dt;
        const factor = Math.abs(Math.sin(color2.clap * 14)) * 0.35;
        color2.fan.arms[0].rotation.x = color2.fan.arms[1].rotation.x = -1.3;
        color2.fan.arms[0].rotation.z = -0.3 - factor;
        color2.fan.arms[1].rotation.z = 0.3 + factor;
    }
}

export function collideSalon(point: XZ)
{
    if (!salonGuestsState.salon)
    {
        return;
    }

    const x    = (value: number) => SHIP.x + value;
    const z    = (value: number) => SHIP.z + value;
    const bar1 = STOOL_X + 0.25;
    const row0 = ROW.x - 1.0;
    const rowZ = [ROW.zs[0] - 0.37, ROW.zs[ROW.zs.length - 1] + 0.37];
    pushOutOfBox({ point, cx: x((SALON.x0 + bar1) / 2), cz: z((BAR.z0 + BAR.z1) / 2), hx: (bar1 - SALON.x0) / 2 + 0.3, hz: (BAR.z1 - BAR.z0) / 2 + 0.3 });
    pushOutOfBox({ point, cx: x((row0 + SALON.x1) / 2), cz: z((rowZ[0] + rowZ[1]) / 2), hx: (SALON.x1 - row0) / 2 + 0.3, hz: (rowZ[1] - rowZ[0]) / 2 + 0.3 });

    for (const [px, pz] of PALMS)
    {
        pushOutOfBox({ point, cx: x(px), cz: z(pz), hx: 0.15 + 0.3, hz: 0.15 + 0.3 });
    }

    pushOutOfBox({ point, cx: x(FAN.x), cz: z(FAN.z), hx: 0.25 + 0.3, hz: 0.25 + 0.3 });

    // the east wall either side of the door
    for (const scale2 of [-1, 1])
    {
        pushOutOfBox({ point, cx: x(SALON.x1), cz: z(scale2 * (DOOR + SALON.side) / 2), hx: 0.08 + 0.3, hz: (SALON.side - DOOR) / 2 });
    }
}

export const pourTo = (time: number) =>
{
    if (salonGuestsState.salon?.crowd.pour)
    {
        salonGuestsState.salon.crowd.pour.t = time;
    }
};

export const salonView = () => ({
    roof:     salonGuestsState.salon?.roofK ?? 1, fan:      salonGuestsState.salon?.crowd.fanSay.text ?? '', guests:   salonGuestsState.salon ? 2 + 3 + 2 + 1 + 1 + 2 : 0,
    waiter:   salonGuestsState.salon?.crowd.waiterSay.text ?? '', drinking: !!salonGuestsState.salon?.crowd.pour, says:     salonGuestsState.salon?.crowd.hic.text ?? '',
    radar:    salonGuestsState.salon?.roof.radar.rotation.y ?? 0,
    staff:    salonGuestsState.salon ? [salonGuestsState.salon.crowd.fan.position, salonGuestsState.salon.crowd.waiter.position] : [],
});
