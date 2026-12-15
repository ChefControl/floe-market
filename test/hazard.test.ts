// Cooking Hazard's greybox (?arcade=on): the fight's rules (hazard.ts), and the screen that plays them (hazardPlay.ts).
import { describe, expect, it, vi } from 'vitest';
import {
    COAT_TIME, DISHES, GUNS, H, LEVEL_TIME, TASTE_LIST, TECHNIQUES, W, hit, hordeHp, letGo, level, newRun, pair, press,
    reload, ringNeed, shove, startServe, step, stripPos, technique, throwDish,
    type Input, type Loadout, type Run, type Taste, type Zombie,
} from '../src/hazard';

const still: Input = { move: { x: 0, y: 0 }, aim: { x: W, y: H / 2 }, fire: false };

// A run with nothing coming for a while: the horde and the specials are held off.
function quiet(loadout: Loadout = { gun: 'spud', dishes: ['chiliPot', 'syrup'] })
{
    const run = newRun(loadout, () => 0.5);
    run.spawnT = 1e9;
    run.specialT = 1e9;

    return run;
}

function zombie({ run, x, y, more = {} }: { run: Run; x: number; y: number; more?: Partial<Zombie> }): Zombie
{
    const z: Zombie = {
        id:          run.nextId++, x, y, r:           16, hp:          100, maxHp:       100, speed:       0,
        coat:        null, coatT:       0, meter:       0, burnT:       0, burnSpreads: false, poison:      0, poisonT:     0, poisonFast:  0,
        meltT:       0, freezeT:     0, twitchT:     0, lureT:       0, marinateT:   0, immuneT:     0, hasteT:      0, ticket:      null, step:        0, dead:        false,
        ...more,
    };
    run.zombies.push(z);

    return z;
}

const far = (run: Run) => zombie({ run, x: 100, y: 100 });

describe('tastes and techniques', () =>
{
    it('has a technique for every pair of tastes, the same either way round', () =>
    {
        const names = new Set<string>();

        for (const taste of TASTE_LIST)
        {
            for (const second of TASTE_LIST)
            {
                if (taste === second)
                {
                    continue;
                }

                expect(technique(taste, second)).toBe(technique(second, taste));
                names.add(technique(taste, second).name);
            }
        }

        expect(Object.keys(TECHNIQUES)).toHaveLength(15);
        expect(names.size).toBe(15);
        expect(technique('sweet', 'spicy').name).toBe('BRÛLÉED!');
        expect(pair('umami', 'spicy')).toBe('spicy+umami');
    });

    it('sticks Fire, Poison and Acid on the first hit', () =>
    {
        const run = quiet();
        const  z  = far(run);
        hit({ run, z, dmg: 1, taste: 'spicy' });
        expect([z.coat, z.burnT > 0]).toEqual(['spicy', true]);
        const y = far(run);
        hit({ run, z: y, dmg: 1, taste: 'bitter' });
        hit({ run, z: y, dmg: 1, taste: 'bitter' });
        expect([y.coat, y.poison]).toEqual(['bitter', 2]);
        const x = far(run);
        hit({ run, z: x, dmg: 1, taste: 'sour' });
        expect(x.meltT).toBeGreaterThan(0);
        // melted armour: hits do more
        const hp = x.hp;
        hit({ run, z: x, dmg: 10, taste: null });
        expect(hp - x.hp).toBeCloseTo(13.5);
    });

    it('fills a ring for Freeze, Electric and Lure, which go off once full', () =>
    {
        const run   = quiet();
        const  z    = far(run);
        const  half = ringNeed(z) / 2;
        hit({ run, z, dmg: half, taste: 'sweet' });
        expect([z.coat, z.meter]).toEqual(['sweet', 0.5]);
        expect(z.freezeT).toBe(0);
        hit({ run, z, dmg: half, taste: 'sweet' });
        expect(z.freezeT).toBeGreaterThan(0);
        expect(z.meter).toBe(0);

        const y   = zombie({ run, x: 600, y: 600 });
        const  n1 = zombie({ run, x: 630, y: 600 });
        const  n2 = zombie({ run, x: 570, y: 600 });
        const  n3 = zombie({ run, x: 900, y: 300 });
        hit({ run, z: y, dmg: 1, taste: 'salty', fill: 1 });
        expect(y.twitchT).toBeGreaterThan(0);
        expect([n1.twitchT > 0, n2.twitchT > 0, n3.twitchT > 0]).toEqual([true, true, false]);

        const second = far(run);
        hit({ run, z: second, dmg: 1, taste: 'umami', fill: 1 });
        expect(second.lureT).toBeGreaterThan(0);
    });

    it('shatters a candied zombie with a big hit', () =>
    {
        const run = quiet();
        const  z  = far(run);
        z.freezeT = 2;
        hit({ run, z, dmg: 20, taste: null });
        expect(z.hp).toBe(70);
        expect(z.freezeT).toBe(0);
    });

    it('cooks a coated zombie with a second taste: stamped, garnished, coat spent, briefly immune', () =>
    {
        const run = quiet();
        const  z  = far(run);
        hit({ run, z, dmg: 1, taste: 'sweet', fill: 0.5 });
        expect(hit({ run, z, dmg: 1, taste: 'spicy' })).toBe('BRÛLÉED!');
        expect(z.coat).toBeNull();
        expect(z.immuneT).toBeGreaterThan(0);
        expect(run.cooked).toBe(1);
        expect(run.stamps[0].text).toBe('BRÛLÉED!');
        expect(run.garnishes).toHaveLength(1);
        // straight after, a third taste can't cook it again
        hit({ run, z, dmg: 1, taste: 'sour' });
        hit({ run, z, dmg: 1, taste: 'bitter' });
        expect(run.cooked).toBe(1);
        // the same taste only tops its coat up
        const y = far(run);
        hit({ run, z: y, dmg: 1, taste: 'spicy' });
        hit({ run, z: y, dmg: 1, taste: 'spicy' });
        expect(run.cooked).toBe(1);
    });

    it('jumps once to the zombies close by wearing the same coat', () =>
    {
        const run    = quiet();
        const  z     = zombie({ run, x: 300, y: 300 });
        const  same  = zombie({ run, x: 360, y: 300 });
        const  other = zombie({ run, x: 300, y: 360 });
        const  away  = zombie({ run, x: 900, y: 300 });

        for (const zombie2 of [z, same, away])
        {
            hit({ run, z: zombie2, dmg: 1, taste: 'sour' });
        }

        hit({ run, z: other, dmg: 1, taste: 'bitter' });
        hit({ run, z, dmg: 1, taste: 'salty' });
        expect(run.cooked).toBe(2);
        expect([same.coat, other.coat, away.coat]).toEqual([null, 'bitter', 'sour']);
        // one stamp and one garnish: the jump doesn't stamp again
        expect(run.stamps).toHaveLength(1);
    });

    it('does what each technique says', () =>
    {
        const cookOn = (taste: Taste, second: Taste) =>
        {
            const run      = quiet();
            const  z       = zombie({ run, x: 300, y: 300 });
            const  zombie2 = zombie({ run, x: 340, y: 300 });
            hit({ run, z, dmg: 1, taste, fill: 1 });
            hit({ run, z, dmg: 1, taste: second, fill: 1 });

            return { run, z, n: zombie2 };
        };

        expect(cookOn('spicy', 'bitter').run.zones[0].kind).toBe('smoke');
        expect(cookOn('sour', 'spicy').n.burnT).toBeGreaterThan(0);
        expect(cookOn('spicy', 'salty').n.hp).toBeLessThan(100);
        expect(cookOn('sweet', 'spicy').run.zones[0].kind).toBe('caramel');
        expect(cookOn('umami', 'spicy').n.burnT).toBeGreaterThan(0);
        expect(cookOn('sour', 'bitter').z.poisonFast).toBeGreaterThan(0);
        expect(cookOn('bitter', 'salty').n.poison).toBe(3);
        expect(cookOn('sweet', 'bitter').n.poison).toBe(3);
        expect(cookOn('umami', 'bitter').n.poison).toBe(2);
        expect(cookOn('salty', 'sour').run.zones[0].kind).toBe('battery');
        expect(cookOn('sweet', 'sour').n.meltT).toBeGreaterThan(0);
        expect(cookOn('umami', 'sour').z.marinateT).toBeGreaterThan(0);
        expect(cookOn('sweet', 'salty').n.freezeT).toBeGreaterThan(0);
        expect(cookOn('umami', 'salty').n.twitchT).toBeGreaterThan(0);
        const glazed = cookOn('umami', 'sweet');
        expect(glazed.n.freezeT).toBeGreaterThan(0);
        expect(Math.hypot(glazed.n.x - glazed.z.x, glazed.n.y - glazed.z.y)).toBeCloseTo(32);
    });

    it('wears a coat off after a while', () =>
    {
        const run = quiet();
        const  z  = far(run);
        hit({ run, z, dmg: 1, taste: 'sweet', fill: 0.5 });
        step(run, COAT_TIME + 0.1, still);
        expect([z.coat, z.meter]).toEqual([null, 0]);
    });
});

describe('special zombies', () =>
{
    it('take damage from any shot, hurry at a wrong taste, and go down at once to their ticket in order', () =>
    {
        const run = quiet();
        const  z  = zombie({ run, x: 300, y: 300, more: { ticket: ['umami', 'spicy'], hp: 400, maxHp: 400 } });
        hit({ run, z, dmg: 50, taste: null });
        expect(z.hp).toBe(350);
        hit({ run, z, dmg: 10, taste: 'spicy' });
        expect([z.step, z.hasteT > 0, z.hp]).toEqual([0, true, 340]);
        hit({ run, z, dmg: 10, taste: 'umami' });
        expect(z.step).toBe(1);
        expect(hit({ run, z, dmg: 10, taste: 'spicy' })).toBe('BARBECUED!');
        expect(z.dead).toBe(true);
        expect(run.kills).toBe(1);
    });

    it('can be shot down without their ticket, too', () =>
    {
        const run = quiet();
        const  z  = zombie({ run, x: 300, y: 300, more: { ticket: ['umami', 'spicy'], hp: 40, maxHp: 40 } });

        for (let i = 0; i < 4; i++)
        {
            hit({ run, z, dmg: 10, taste: null });
        }

        expect(z.dead).toBe(true);
        expect([run.kills, run.cooked]).toEqual([1, 0]);
    });

    it('turn up now and then with a ticket of two different tastes', () =>
    {
        const run = newRun({ gun: 'spud', dishes: ['chiliPot', 'syrup'] });
        run.spawnT = 1e9;
        run.specialT = 0.01;
        step(run, 0.02, still);
        const z = run.zombies[0];
        expect(z.ticket).toHaveLength(2);
        expect(z.ticket![0]).not.toBe(z.ticket![1]);
    });
});

describe('serving a dish', () =>
{
    it('takes its code, a slip starts it over, and a dish half typed in is put back', () =>
    {
        const run   = quiet();
        const  code = DISHES.chiliPot.code;
        expect(startServe(run, 0)).toBe(true);
        expect(press(run, code[0])).toBe('step');
        expect(press(run, 'down')).toBe('slip');
        expect(run.serving!.typed).toBe(0);
        letGo(run);
        expect(run.serving).toBeNull();
        startServe(run, 0);
        const got = code.map(dir => press(run, dir));
        expect(got[got.length - 1]).toBe('done');
        expect(press(run, 'up')).toBeNull();
        letGo(run);
        expect(run.serving!.ready).toBe(true);
        // with one in hand, no other is started
        expect(startServe(run, 1)).toBe(false);
    });

    it('keeps the chef still while a code goes in', () =>
    {
        const run = quiet();
        startServe(run, 0);
        step(run, 0.5, { ...still, move: { x: 1, y: 0 } });
        expect(run.player.x).toBe(W / 2);
    });

    it('throws as far as an arm reaches, uses a serving, and hits where it lands', () =>
    {
        const run    = quiet();
        const  point = run.player;
        const  z     = zombie({ run, x: point.x + 200, y: point.y, more: { coat: 'sweet', coatT: 4, meter: 0.2 } });
        expect(throwDish(run, z)).toBe(false);
        startServe(run, 0);

        for (const dir of DISHES.chiliPot.code)
        {
            press(run, dir);
        }

        expect(throwDish(run, { x: point.x + 2000, y: point.y })).toBe(true);
        expect(run.thrown[0].x).toBeCloseTo(point.x + 420);
        expect(run.servings[0]).toBe(2);
        // and one on the zombie: Chili Pot on a sweet coat is Brûléed
        startServe(run, 0);

        for (const dir2 of DISHES.chiliPot.code)
        {
            press(run, dir2);
        }

        throwDish(run, z);
        step(run, 0.6, still);
        expect(run.stamps.map(stamp => stamp.text)).toContain('BRÛLÉED!');
    });

    it('runs out, and leaves a syrup that candies whatever stands in it', () =>
    {
        const run = quiet();
        const  z  = zombie({ run, x: W / 2 + 100, y: H / 2 });
        run.servings[1] = 1;
        startServe(run, 1);

        for (const dir of DISHES.syrup.code)
        {
            press(run, dir);
        }

        throwDish(run, z);
        expect(startServe(run, 1)).toBe(false);

        for (let i = 0; i < 12; i++)
        {
            step(run, 0.25, still);
        }

        expect(z.freezeT > 0 || z.coat === 'sweet').toBe(true);
    });

    it('lures the horde onto the bait, which they bite', () =>
    {
        const run     = quiet({ gun: 'spud', dishes: ['bait', 'lemon'] });
        const bait    = zombie({ run, x: 300, y: 300 });
        const  hungry = zombie({ run, x: 400, y: 300, more: { speed: 100 } });
        startServe(run, 0);

        for (const dir of DISHES.bait.code)
        {
            press(run, dir);
        }

        throwDish(run, bait);

        for (let i = 0; i < 20; i++)
        {
            step(run, 0.1, still);
        }

        expect(Math.hypot(hungry.x - bait.x, hungry.y - bait.y)).toBeLessThan(40);
        expect(bait.hp).toBeLessThan(100 - DISHES.bait.dmg);
    });
});

describe('the gun, the shove and the run', () =>
{
    it('fires, runs dry and reloads', () =>
    {
        const run  = quiet();
        const  gun = GUNS.spud;
        run.ammo = 1;
        step(run, 0.01, { ...still, fire: true });
        expect(run.shots).toHaveLength(1);
        expect(run.reloadT).toBeGreaterThan(0);
        step(run, gun.reload + 0.1, still);
        expect(run.ammo).toBe(gun.mag);
        reload(run);
        expect(run.reloadT).toBe(0);
    });

    it('seasons what it hits with its taste, and a garnish boosts the next shots', () =>
    {
        const run = quiet({ gun: 'chili', dishes: ['chiliPot', 'syrup'] });
        const  z  = zombie({ run, x: W / 2 + 60, y: H / 2 });
        step(run, 0.2, { ...still, aim: { x: z.x, y: z.y }, fire: true });
        expect(z.coat).toBe('spicy');
        run.garnishes.push({ x: run.player.x, y: run.player.y, t: 5 });
        step(run, 0.01, still);
        expect(run.boost).toBe(5);
        run.cooldown = 0;
        step(run, 0.001, { ...still, aim: { x: z.x, y: z.y }, fire: true });
        expect(run.shots[run.shots.length - 1].dmg).toBeCloseTo(GUNS.chili.dmg * 1.5);
    });

    it('shoves zombies off', () =>
    {
        const run = quiet();
        const  z  = zombie({ run, x: W / 2 + 30, y: H / 2 });
        shove(run);
        expect(z.x).toBeGreaterThan(W / 2 + 100);
    });

    it('gets harder by the clock: tougher zombies, four words, stuck on BIOHAZARD', () =>
    {
        expect(hordeHp(LEVEL_TIME * 2)).toBeGreaterThan(hordeHp(0));
        expect([0, LEVEL_TIME, LEVEL_TIME * 2, LEVEL_TIME * 3, LEVEL_TIME * 9].map(level)).toEqual([0, 1, 2, 3, 3]);
        expect(stripPos(LEVEL_TIME * 1.5)).toBe(1.5);
        expect(stripPos(LEVEL_TIME * 9)).toBe(3);
    });

    it('ends when the horde gets the chef', () =>
    {
        const run = newRun({ gun: 'spud', dishes: ['chiliPot', 'syrup'] });

        for (let i = 0; i < 4000 && !run.over; i++)
        {
            step(run, 0.05, still);
        }

        expect(run.over).toBe(true);
        expect(run.player.hp).toBe(0);
        expect(run.kills).toBeGreaterThanOrEqual(0);
        // a run that's over stays where it is
        const time = run.t;
        step(run, 1, still);
        expect(run.t).toBe(time);
    });

    it('burns spread by touch, poison ticks faster fermented, and burns and poisons can finish a zombie', () =>
    {
        const run      = quiet();
        const  z       = zombie({ run, x: 300, y: 300, more: { hp: 3 } });
        const  zombie2 = zombie({ run, x: 333, y: 300 });
        hit({ run, z, dmg: 1, taste: 'spicy' });
        step(run, 0.1, still);
        expect(zombie2.burnT).toBeGreaterThan(0);
        expect(zombie2.burnSpreads).toBe(false);

        for (let i = 0; i < 10; i++)
        {
            step(run, 0.1, still);
        }

        expect(run.zombies).not.toContain(z);
    });
});

describe('the screen (?arcade=on)', () =>
{
    const key = (type: 'keydown' | 'keyup', code: string, more: KeyboardEventInit = {}) =>
        window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, ...more }));

    it('picks a loadout, plays a run on the keys and mouse, ends it, and closes on Esc', async () =>
    {
        const play = await import('../src/hazardPlay');
        const root = document.getElementById('hazard')!;
        play.openHazard();
        expect(root.hidden).toBe(false);
        expect(root.dataset.mode).toBe('pick');
        // a third dish replaces the older pick; the gun's choice is its own
        root.querySelector<HTMLButtonElement>('[data-dish="lemon"]')!.click();
        root.querySelector<HTMLButtonElement>('[data-gun="salt"]')!.click();
        expect(root.querySelector('[data-dish="chiliPot"]')!.getAttribute('aria-pressed')).toBe('false');
        root.querySelector<HTMLButtonElement>('[data-dish="lemon"]')!.click();
        expect(root.querySelector<HTMLButtonElement>('.hz-start')!.disabled).toBe(true);
        root.querySelector<HTMLButtonElement>('[data-dish="bait"]')!.click();
        root.querySelector<HTMLButtonElement>('.hz-start')!.click();
        expect(root.dataset.mode).toBe('play');
        const run = play.hazardRun()!;
        expect(run.loadout).toEqual({ gun: 'salt', dishes: ['syrup', 'bait'] });
        run.spawnT = 1e9;
        run.specialT = 1e9;

        // walk right
        key('keydown', 'KeyD');
        play.advance(0.5);
        key('keyup', 'KeyD');
        expect(run.player.x).toBeGreaterThan(W / 2);

        // serve the syrup: hold 1, type its code, let go, click to throw
        key('keydown', 'Digit1');

        for (const dir of DISHES.syrup.code)
        {
            key('keydown', { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir]);
        }

        key('keyup', 'Digit1');
        play.advance(0.016);
        expect(run.serving?.ready).toBe(true);
        const canvas = root.querySelector('canvas')!;
        canvas.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 600, clientY: 300, bubbles: true }));
        expect(run.servings[0]).toBe(2);

        // fire at a zombie, shove, reload
        zombie({ run, x: run.player.x + 80, y: run.player.y });
        canvas.dispatchEvent(new MouseEvent('pointermove', { clientX: 900, clientY: 360, bubbles: true }));
        canvas.dispatchEvent(new MouseEvent('pointerdown', { button: 0, clientX: 900, clientY: 360, bubbles: true }));

        for (let i = 0; i < 30; i++)
        {
            play.advance(0.05);
        }

        window.dispatchEvent(new MouseEvent('pointerup'));
        key('keydown', 'KeyF');
        key('keydown', 'KeyR');
        play.advance(0.05);
        expect(root.querySelector('.hz-time')!.textContent).toMatch(/^0:0\d$/);
        expect(root.querySelectorAll('.hz-slot')).toHaveLength(4);

        // the horde gets the chef: the result, with a best kept
        run.player.hp = 0.001;
        zombie({ run, x: run.player.x, y: run.player.y, more: { speed: 50 } });
        play.advance(0.05);
        expect(root.dataset.mode).toBe('over');
        expect(localStorage.getItem('floe-market-hazard-best')).not.toBeNull();
        root.querySelector<HTMLButtonElement>('.hz-again')!.click();
        expect(root.dataset.mode).toBe('play');
        root.querySelector<HTMLButtonElement>('.hz-change')!.click();
        expect(root.dataset.mode).toBe('pick');

        key('keydown', 'Escape');
        expect(root.hidden).toBe(true);
    });

    it('runs on animation frames and draws everything a busy street has', async () =>
    {
        const frames: FrameRequestCallback[] = [];
        vi.stubGlobal('requestAnimationFrame', (frameRequestCallback: FrameRequestCallback) =>
        {
            frames.push(frameRequestCallback);

            return frames.length;
        });
        vi.stubGlobal('cancelAnimationFrame', () =>
        {});
        const play = await import('../src/hazardPlay');
        const root = document.getElementById('hazard')!;
        play.openHazard();
        // (nothing to move on the loadout screen)
        play.advance(0.1);
        expect(play.hazardRun()).toBeNull();
        root.querySelector<HTMLButtonElement>('.hz-start')!.click();
        const run = play.hazardRun()!;
        run.spawnT = 1e9;
        run.specialT = 1e9;

        // a cooked zombie (a stamp, a garnish, a pop), a special with its ticket, burns, poison, melt and zones
        const z = zombie({ run, x: 300, y: 200, more: { hp: 1000, maxHp: 1000 } });
        hit({ run, z, dmg: 1, taste: 'sweet', fill: 0.5 });
        hit({ run, z, dmg: 1, taste: 'spicy' });
        const zombie2 = zombie({ run, x: 900, y: 200, more: { ticket: ['umami', 'spicy'], hp: 1000, maxHp: 1000 } });
        hit({ run, z: zombie2, dmg: 1, taste: 'umami' });
        zombie({ run, x: 500, y: 500, more: { burnT: 5, poison: 3, poisonT: 5, meltT: 5, coat: 'salty', coatT: 3, meter: 0.5, hp: 1000, maxHp: 1000 } });

        for (const kind of ['smoke', 'battery', 'syrup'] as const)
        {
            run.zones.push({ x: 600, y: 600, r: 50, t: 5, kind, acc: 0 });
        }

        run.thrown.push({ x: 700, y: 300, fromX: 640, fromY: 360, t: 0.3, dish: 'chiliPot' });
        // a code half in, smudged by a slip
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2' }));
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit2', key: '2', repeat: true }));
        press(run, 'down');
        // (a right click doesn't fire, and leaving the window lets go of everything)
        root.querySelector('canvas')!.dispatchEvent(new MouseEvent('pointerdown', { button: 2, bubbles: true }));
        window.dispatchEvent(new Event('blur'));

        // (each frame asks for the next)
        for (let i = 0; i < 5; i++)
        {
            frames.shift()!(performance.now() + 16);
        }

        expect(run.t).toBeGreaterThan(0);
        expect(root.querySelector('.hz-slot.on')).not.toBeNull();
        play.closeHazard();
        // (a frame already asked for does nothing once it's shut)
        frames.length = 0;
        play.openHazard();
        play.closeHazard();
        frames.shift()?.(performance.now());
        expect(root.hidden).toBe(true);
    });
});
