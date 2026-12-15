import { BITE_DPS, CONTACT_DPS, DISHES, FACTOR_DISTANCE_LIMIT, GARNISH_K, GARNISH_SHOTS, GUNS, LURE_R, PLAYER_SPEED, STEP_THRESHOLD_LIMIT, STEP_ZN_ACC_THRESHOLD, dist, fieldWidth, height, hit, hurt, near, spawn, spawnGap, toSegment, type Dir, type Input, type Run, type Thrown, type Zombie } from './hazardHits';

export { type Taste, type TasteInfo, TASTES, TASTE_LIST, COAT_TIME, IMMUNE_TIME, SPREAD_R, LEVEL_TIME, LEVELS, type GunId, type Gun, GUNS, type Dir, MOVES, type DishId, type Dish, DISHES, type Loadout, type Zombie, type Shot, type Zone, type Thrown, type Stamp, type Garnish, type Serving, type Run, type Input, newRun, level, stripPos, hordeHp, ringNeed, hit, TECHNIQUES, pair, technique } from './hazardHits';

// ---------- techniques ----------
export interface Technique { name: string; does: (run: Run, z: Zombie) => void }

export function startServe(run: Run, slot: number)
{
    if (run.over || slot >= run.servings.length || run.servings[slot] <= 0)
    {
        return false;
    }

    if (run.serving?.ready)
    {
        return false;
    }

    run.serving = { slot, typed: 0, ready: false, smudge: 0 };

    return true;
}

// An arrow while serving: the next step of the code, or a slip that smudges the ticket and starts it over.
export function press(run: Run, dir: Dir): 'step' | 'done' | 'slip' | null
{
    const serving2 = run.serving;

    if (!serving2 || serving2.ready)
    {
        return null;
    }

    const code = DISHES[run.loadout.dishes[serving2.slot]].code;

    if (code[serving2.typed] !== dir)
    {
        serving2.typed = 0;
        serving2.smudge = 0.4;

        return 'slip';
    }

    serving2.typed++;

    if (serving2.typed < code.length)
    {
        return 'step';
    }

    serving2.ready = true;

    return 'done';
}

export function letGo(run: Run)
{
    if (run.serving && !run.serving.ready)
    {
        run.serving = null;
    }
}

export function throwDish(run: Run, at: { x: number; y: number })
{
    const serving2 = run.serving;

    if (!serving2?.ready)
    {
        return false;
    }

    const point    = run.player;
    const distance = Math.hypot(at.x - point.x, at.y - point.y);
    const factor   = distance > FACTOR_DISTANCE_LIMIT ? 420 / distance : 1;
    run.thrown.push({ x: point.x + (at.x - point.x) * factor, y: point.y + (at.y - point.y) * factor, fromX: point.x, fromY: point.y, t: 0.5, dish: run.loadout.dishes[serving2.slot] });
    run.servings[serving2.slot]--;
    run.serving = null;

    return true;
}

function land(run: Run, th: Thrown)
{
    const dish = DISHES[th.dish];

    if (dish.kind === 'zone')
    {
        run.zones.push({ x: th.x, y: th.y, r: dish.r, t: 5, kind: 'syrup', acc: 0 });

        return;
    }

    for (const z of near({ run, at: th, radius: dish.r }))
    {
        hit({ run, z, dmg: dish.dmg, taste: dish.taste, fill: 1 });
    }
}

export function shove(run: Run)
{
    const point = run.player;

    for (const z of near({ run, at: point, radius: 60 }))
    {
        const distance = dist(z, point) || 1;
        z.x += (z.x - point.x) / distance * 80;
        z.y += (z.y - point.y) / distance * 80;
        hurt(run, z, 5);
    }
}

export function reload(run: Run)
{
    if (run.reloadT > 0 || run.ammo === GUNS[run.loadout.gun].mag)
    {
        return;
    }

    run.reloadT = GUNS[run.loadout.gun].reload;
}

function fire(run: Run, aim: { x: number; y: number })
{
    const gun   = GUNS[run.loadout.gun];
    const point = run.player;

    if (run.cooldown > 0 || run.reloadT > 0)
    {
        return;
    }

    if (run.ammo <= 0)
    {
        reload(run);

        return;
    }

    run.ammo--;
    run.cooldown = 1 / gun.rate;
    const boosted = run.boost > 0;

    if (boosted)
    {
        run.boost--;
    }

    const angle = Math.atan2(aim.y - point.y, aim.x - point.x);

    for (let i = 0; i < gun.pellets; i++)
    {
        const ang = angle + (run.rng() - 0.5) * gun.spread;
        run.shots.push({
            x:     point.x, y:     point.y, vx:    Math.cos(ang) * gun.speed, vy:    Math.sin(ang) * gun.speed,
            life:  gun.range / gun.speed, dmg:   gun.dmg * (boosted ? GARNISH_K : 1), taste: gun.taste,
        });
    }

    if (run.ammo === 0)
    {
        reload(run);
    }
}

export function step(run: Run, dt: number, input: Input)
{
    if (run.over)
    {
        return;
    }

    run.t += dt;
    const point = run.player;
    const gun   = GUNS[run.loadout.gun];

    // the chef: stands still while a code goes in, otherwise walks and fires (a dish in hand is thrown instead)
    applyShot();

    function applyShot()
    {
        applyRun();

        function applyRun()
        {
            if (!run.serving || run.serving.ready)
            {
                const distance = Math.hypot(input.move.x, input.move.y);

                if (distance > 0)
                {
                    point.x += input.move.x / distance * PLAYER_SPEED * dt;
                    point.y += input.move.y / distance * PLAYER_SPEED * dt;
                }

                point.x = Math.max(20, Math.min(fieldWidth - 20, point.x));
                point.y = Math.max(20, Math.min(height - 20, point.y));
            }

            if (run.serving)
            {
                run.serving.smudge = Math.max(0, run.serving.smudge - dt);
            }

            run.cooldown = Math.max(0, run.cooldown - dt);

            if (run.reloadT > 0)
            {
                run.reloadT -= dt;

                if (run.reloadT <= 0)
                {
                    run.reloadT = 0;
                    run.ammo = gun.mag;
                }
            }

            if (input.fire && !run.serving)
            {
                fire(run, input.aim);
            }
        }

        // the horde keeps coming, faster and tougher; now and then a special with a ticket
        run.spawnT -= dt;

        if (run.spawnT <= 0)
        {
            spawn({ run, special: false });
            run.spawnT = spawnGap(run.t);
        }

        run.specialT -= dt;

        if (run.specialT <= 0)
        {
            spawn({ run, special: true });
            run.specialT = 40;
        }

        for (const shot of run.shots)
        {
            const x0 = shot.x;
            const y0 = shot.y;
            shot.x += shot.vx * dt;
            shot.y += shot.vy * dt;
            shot.life -= dt;
            const z = run.zombies.find(zombie => !zombie.dead && toSegment({ point: zombie, x0, y0, x1: shot.x, y1: shot.y }) <= zombie.r + 4);

            if (z)
            {
                shot.life = 0;
                hit({ run, z, dmg: shot.dmg, taste: shot.taste });
            }
        }
    }

    run.shots = run.shots.filter(shot2 => shot2.life > 0);

    // dishes in the air land
    applyRun4();

    function applyRun4()
    {
        for (const th of run.thrown)
        {
            th.t -= dt;

            if (th.t <= 0)
            {
                land(run, th);
            }
        }

        run.thrown = run.thrown.filter(th => th.t > 0);

        // zones linger: a smoke cloud poisons, the burnt caramel burns, the pickle battery zaps, the syrup candies
        for (const zn of run.zones)
        {
            zn.t -= dt;
            zn.acc += dt;

            if (zn.acc < STEP_ZN_ACC_THRESHOLD)
            {
                continue;
            }

            const applyInside = () =>
            {
                zn.acc -= 0.5;
                const inside = near({ run, at: zn, radius: zn.r });

                if (zn.kind === 'smoke')
                {
                    for (const zombie of inside)
                    {
                        zombie.poison = Math.min(8, zombie.poison + 1);
                        zombie.poisonT = 5;
                    }
                }

                if (zn.kind === 'caramel')
                {
                    for (const zombie2 of inside)
                    {
                        zombie2.burnT = Math.max(zombie2.burnT, 1);
                    }
                }

                if (zn.kind === 'battery')
                {
                    for (const zombie3 of inside.sort((first, second) => dist(first, zn) - dist(second, zn)).slice(0, 2))
                    {
                        hurt(run, zombie3, 6);
                        zombie3.twitchT = Math.max(zombie3.twitchT, 0.3);
                    }
                }

                if (zn.kind === 'syrup')
                {
                    for (const zombie4 of inside)
                    {
                        hit({ run, z: zombie4, dmg: 0, taste: 'sweet', fill: 0.4 });
                    }
                }
            };

            applyInside();
        }
    }

    run.zones = run.zones.filter(zn => zn.t > 0);

    // the zombies: their tastes wear off and their burns and poisons tick; then they shamble at the chef, or at the bait
    const baits = run.zombies.filter(z => !z.dead && z.lureT > 0);

    applyRun3();

    function applyRun3()
    {
        for (const z of run.zombies)
        {
            if (z.dead)
            {
                continue;
            }

            z.coatT -= dt;

            const applyBurnT = () =>
            {
                if (z.coatT <= 0 && z.coat)
                {
                    z.coat = null;
                    z.meter = 0;
                }

                for (const factor of ['immuneT', 'hasteT', 'meltT', 'freezeT', 'twitchT', 'lureT', 'marinateT', 'poisonFast'] as const)
                {
                    z[factor] = Math.max(0, z[factor] - dt);
                }

                if (z.burnT > 0)
                {
                    z.burnT -= dt;
                    hurt(run, z, 4 * dt);

                    // a burn from a hit catches on whoever it touches (theirs doesn't spread further)
                    if (z.burnSpreads)
                    {
                        for (const zombie5 of near({ run, at: z, radius: z.r + 2, but: z }))
                        {
                            if (zombie5.burnT <= 0)
                            {
                                zombie5.burnT = 1;
                                zombie5.burnSpreads = false;
                            }
                        }
                    }
                }

                if (z.poisonT > 0)
                {
                    z.poisonT -= dt;
                    hurt(run, z, 2 * z.poison * (z.poisonFast > 0 ? 2 : 1) * dt);

                    if (z.poisonT <= 0)
                    {
                        z.poison = 0;
                    }
                }
            };

            applyBurnT();

            if (z.dead)
            {
                continue;
            }

            const applyBait = () =>
            {
                const bait   = z.lureT > 0 ? null : baits.find(second => !second.dead && second !== z && dist(second, z) < LURE_R);
                const target = bait ?? point;
                let speed    = z.speed * (z.hasteT > 0 ? 1.6 : 1) * (z.coat === 'sweet' ? 1 - 0.5 * z.meter : 1);

                if (z.freezeT > 0 || z.twitchT > 0)
                {
                    speed = 0;
                }

                // (a little past touching: they don't stand in each other, so they'd never quite get there)
                const distance2 = dist(z, target);
                const reach     = z.r + (bait ? bait.r : 18) + 2;

                if (distance2 > reach)
                {
                    z.x += (target.x - z.x) / distance2 * speed * dt;
                    z.y += (target.y - z.y) / distance2 * speed * dt;
                }
                else if (speed > 0)
                {
                    if (bait)
                    {
                        hurt(run, bait, BITE_DPS * (bait.marinateT > 0 ? 3 : 1) * dt);
                    }
                    else
                    {
                        point.hp -= CONTACT_DPS * dt;
                    }
                }
            };

            applyBait();
        }

        // (they don't stand in each other)
        const live = run.zombies.filter(z => !z.dead);

        applyRun2();

        function applyRun2()
        {
            for (let i = 0; i < live.length; i++)
            {
                for (let j = i + 1; j < live.length; j++)
                {
                    const first     = live[i];
                    const second    = live[j];
                    const distance3 = dist(first, second) || 0.01;
                    const overlap   = first.r + second.r - distance3;

                    if (overlap > 0)
                    {
                        const factor2 = overlap / distance3 / 2;
                        first.x -= (second.x - first.x) * factor2;
                        first.y -= (second.y - first.y) * factor2;
                        second.x += (second.x - first.x) * factor2;
                        second.y += (second.y - first.y) * factor2;
                    }
                }
            }

            run.zombies = run.zombies.filter(z => !z.dead);

            // garnishes wait to be picked up; stamps fade
            for (const garnishe of run.garnishes)
            {
                garnishe.t -= dt;

                if (dist(garnishe, point) < STEP_THRESHOLD_LIMIT)
                {
                    garnishe.t = 0;
                    run.boost = GARNISH_SHOTS;
                }
            }
        }

        run.garnishes = run.garnishes.filter(garnish => garnish.t > 0);

        for (const stamp of run.stamps)
        {
            stamp.t -= dt;
        }

        run.stamps = run.stamps.filter(stamp2 => stamp2.t > 0);

        if (point.hp <= 0)
        {
            point.hp = 0;
            run.over = true;
        }
    }
}

export { fieldWidth as W, height as H };
