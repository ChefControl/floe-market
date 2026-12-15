import { describe, expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;
const SUSHI       = [...MARKET, 'sushi', ...FLOE_SUSHI];

async function wonBy(count: number)
{
    const game                               = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5) });
    const [cellar, plan, fight, gong, dohyo] = await Promise.all([
        import('../src/cellar'), import('../src/cellarPlan'), import('../src/fight'), import('../src/gong'), import('../src/dohyo'),
    ]);
    game.player.g.position.set(plan.BAR_PAD.x, cellar.CY, plan.BAR_PAD.z);
    const compute = () => fight.currentFight();
    expect(fight.ringGong()).toBe(true);
    game.runUntil(() =>
    {
        while (compute().rush!.turned + compute().stall.length < count && fight.toStall(false))
        {
            ;
        }

        return compute().rush!.done;
    }, 31 + fight.WALK_IN);
    expect(compute().rush).toMatchObject({ turned: count, win: true });
    game.runUntil(() => compute().bout.phase === 'fight', 10);

    const key = (key2: string) =>
    {
        game.press(key2);
        game.run(1 / 60);
        game.press(key2, 'keyup');
    };

    const mash = (count2: number, rate: number) =>
    {
        for (let i = 0; i < count2; i++)
        {
            key(' ');
            game.run(1 / rate - 1 / 60);
        }
    };

    return { g: game, fight, gong, dohyo, F: compute, key, mash };
}

async function lostBy(count: number)
{
    const game                  = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5) });
    const [cellar, plan, fight] = await Promise.all([import('../src/cellar'), import('../src/cellarPlan'), import('../src/fight')]);
    game.player.g.position.set(plan.BAR_PAD.x, cellar.CY, plan.BAR_PAD.z);
    const compute = () => fight.currentFight();
    expect(fight.ringGong()).toBe(true);
    game.runUntil(() =>
    {
        while (compute().rush!.turned + compute().stall.length < count && fight.toStall(false))
        {
            ;
        }

        return compute().rush!.done;
    }, 31 + fight.WALK_IN);
    expect(compute().rush).toMatchObject({ turned: count, win: false });

    return { g: game, fight, F: compute };
}

describe('the finish', () =>
{
    it("is every win's, whatever the fans gave it; the push picks the finisher; and a loss has none", async () =>
    {
    // (a push-out by the fans: pushed half way, the champion's grand move)
        const { g, fight, F, mash } = await wonBy(70);
        expect(F().bout.finish).toBe('push');
        g.runUntil(() => !!fight.finish(), fight.FINISH.at + 1);
        mash(10, 3);
        g.runUntil(() => F().bout.phase === 'pay', 2);
        expect([F().rush!.fin!.pushed, F().bout.finish, fight.epic()]).toEqual([1, 'grand', false]);
        // (a tight one, just over his 💪: not pushed, the reversal the fans gave it)
        const radius = await wonBy(53);
        expect(radius.F().bout.finish).toBe('tight');
        radius.g.runUntil(() => radius.F().bout.phase === 'pay', radius.fight.FINISH.at + radius.fight.FINISH.settle + radius.fight.FINISH.push + 1);
        expect([radius.F().rush!.fin!.pushed, radius.F().bout.finish]).toEqual([0, 'tight']);
        // (a loss: no finish of the player's)
        const r2 = await lostBy(40);
        r2.g.runUntil(() => r2.F().bout.phase === 'pay', 40);
        expect(r2.F().rush!.fin).toBe(null);
    }, 60_000);

    it('a grand win ends in a scene: mash to drive him over, slam his finisher down as it holds: a little more, and the epic', async () =>
    {
        const { g, fight, gong, dohyo, F, key, mash } = await wonBy(90);
        const fINISH                                  = fight.FINISH;
        // (not before its moment, near the fight's end)
        expect(fight.finish()).toBe(null);
        g.runUntil(() => !!fight.finish(), fINISH.at + 1);
        const fin2 = fight.finish()!;
        // the ring holds while it's on; the scene's bars close in and its camera cuts in
        const t0 = F().bout.t;
        g.run(0.3);
        expect(F().bout.t).toBe(t0);
        expect(elementById('finish').classList.contains('on')).toBe(true);
        expect(dohyo.finishCam.k).toBeGreaterThan(0.9);
        expect(gong.finishSaid()).toBe('Push him out!');
        expect(elementById('finIcon').textContent).toBe('SPACE');
        expect(elementById('finMeter').hidden).toBe(false);
        // (↓ in the push: nothing)
        key('ArrowDown');
        expect(fin2.step).toBe('push');

        const money = g.wallet.money;
        mash(17, 5);
        g.runUntil(() => fin2.step !== 'push', 1);
        expect([fin2.step, fin2.pushed, F().bout.phase]).toEqual(['move', 2, 'pay']);
        expect(fight.epic()).toBe(true);
        expect(gong.finishSaid()).toBe('');
        // (too early, before the slow motion: nothing)
        key('ArrowDown');
        expect(fin2.step).toBe('move');
        // it slows to a crawl just before he lands, then holds there
        g.runUntil(() => fight.slamOn(), 6);
        expect(fight.ringRate()).toBe(fINISH.slow);
        expect(gong.finishSaid()).toBe('Slam him down!');
        expect(elementById('finIcon').textContent).toBe('↓');
        g.runUntil(() => fight.ringRate() === 0, 2);
        const held = F().bout.t;
        g.run(0.05);
        expect(F().bout.t).toBe(held);
        key('ArrowDown');
        expect([fin2.step, fin2.slam, F().rush!.slam]).toEqual(['slammed', 2, 2]);
        // (on its way down, quick: the words, the boom and the word over the ring as he hits)
        expect(fight.ringRate()).toBe(fINISH.fast);
        expect([fight.slamLanded(), gong.finishSaid()]).toEqual([false, '']);
        g.runUntil(() => fight.slamLanded(), 1);
        expect(F().bout.t).toBeCloseTo(fin2.holdAt + fINISH.before, 1);
        g.run(1 / 30);
        expect(gong.finishSaid()).toBe('PERFECT SLAM!');
        expect(g.wallet.money - money).toBe(Math.round(100 * 1.06 * fight.CHIP));
        // once he's down the bars open again, and the card says the slam
        g.run(1.5);
        expect(elementById('finish').classList.contains('on')).toBe(false);
        g.run(3);
        expect(elementById('fightCard').textContent).toContain('💥 Slam +🐡 6');
    }, 30_000);

    it('a slow push only gets him half way; then a slam held too long is a little less, and none at all is no bonus', async () =>
    {
        const { g, fight, F, mash, key } = await wonBy(90);
        const fINISH                     = fight.FINISH;
        g.runUntil(() => !!fight.finish(), fINISH.at + 1);
        const fin2 = fight.finish()!;
        // (three a second: he pushes back, and the push runs out half way: the plain grand finisher)
        const money = g.wallet.money;
        mash(10, 3);
        g.runUntil(() => fin2.step === 'move', 2);
        expect(fin2.pushed).toBe(1);
        expect(fight.epic()).toBe(false);
        g.runUntil(() => fin2.held > fINISH.perfect + 0.2, 6);
        key('s');
        expect([fin2.slam, F().rush!.slam]).toEqual([1, 1]);
        expect(g.wallet.money - money).toBe(Math.round(100 * 1.03 * fight.CHIP));
        // the next: no push and no slam, and he falls on his own once it's held long enough
        const radius = await wonBy(90);
        radius.g.runUntil(() => !!radius.fight.finish(), fINISH.at + 1);
        const f2 = radius.fight.finish()!;
        radius.g.runUntil(() => f2.step === 'slammed', fINISH.settle + fINISH.push + 8);
        expect([f2.pushed, f2.slam, radius.F().rush!.slam]).toEqual([0, 0, 0]);
        expect(f2.held).toBeGreaterThan(fINISH.holdFor);
        radius.g.runUntil(() => !radius.fight.finish(), 3);
        expect(radius.F().bout.phase).toBe('pay');

        const { animOf, hitsOf, landsOf, EPIC } = await import('../src/finishers');
        expect(hitsOf(null, 'push')).toBe(landsOf(null, 'push'));
        expect(EPIC.catfish.hits).toBeLessThan(EPIC.catfish.lands - 0.5);
        expect(animOf(radius.F().rush, 'grand').hits).toBeUndefined();

    }, 60_000);

    it("on a phone: taps push and a swipe down slams, and a finger shows how; a tap on a button is the button's", async () =>
    {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148');
        const { g, fight, gong } = await wonBy(90);
        g.runUntil(() => !!fight.finish(), fight.FINISH.at + 1);
        const fin2 = fight.finish()!;
        const ev   = (type: string, y: number, on: EventTarget = window) =>
            on.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { pointerType: 'touch', button: 0, clientX: 200, clientY: y }));
        expect(gong.finishSaid()).toBe('Push him out!');
        expect(elementById('finIcon').className).toBe('push finger');
        ev('pointerdown', 500, elementById('watchGo'));
        expect(fin2.n).toBe(0);
        ev('pointerdown', 500);
        ev('pointerup', 500);
        expect(fin2.n).toBeGreaterThan(0.9);
        g.runUntil(() => fight.slamOn(), fight.FINISH.settle + fight.FINISH.push + 6);
        expect(elementById('finIcon').className).toBe('slam finger');
        // (a swipe up: nothing)
        ev('pointerdown', 500);
        ev('pointermove', 420);
        ev('pointerup', 420);
        expect(fin2.step).toBe('move');
        g.runUntil(() => fin2.held >= 0, 2);
        ev('pointerdown', 400);
        ev('pointermove', 480);
        expect(fin2.slam).toBe(2);
    }, 30_000);
});
