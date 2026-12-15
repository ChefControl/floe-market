import { afterEach, describe, expect, it, vi } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

const key = (code: string, key2: string) =>
{
    window.dispatchEvent(new KeyboardEvent('keydown', { code, key: key2 }));
    window.dispatchEvent(new KeyboardEvent('keyup', { code, key: key2 }));
};

const compute = () => key('KeyE', 'e');

const DAY    = new Date(2026, 6, 15, 12);
const STAGE2 = bought(...MARKET, 'sushi', ...FLOE_SUSHI);

const WINTER  = 0;
const  SUMMER = 2;
const  AUTUMN = 3;

// Loads a game on `date` (in stage 2 in summer unless the save says otherwise), and runs it a moment.
async function loadOn(date: Date, save: Parameters<typeof loadGame>[0] = { tiles: STAGE2, season: SUMMER })
{
    vi.useFakeTimers({ toFake: ['Date'], now: date });
    const game  = await loadGame(save);
    const beach = await import('../src/beach');
    game.run(0.1);

    return { g: game, beach, layout: game.layout };
}

afterEach(() =>
{
    vi.useRealTimers();
});

describe('the paddle beach', () =>
{
    it('is there from stage 2, and walked onto through the gap in the dock\'s east fence', async () =>
    {
        const { g, beach, layout } = await loadOn(DAY);
        expect(beach.beachScene()!.g.visible).toBe(true);
        const { world } = g;
        expect(world.gapLogs.every(object => !object.visible)).toBe(true);

        // off the dock through the gap, onto the sand and up along the water to the pad
        const walk = (x: number, z: number) =>
        {
            const other = { x, z };
            layout.keepOnFloor(other, layout.walkable());

            return other;
        };

        expect(walk(7.9, -1.2)).toEqual({ x: 7.9, z: -1.2 });
        expect(walk(10, -3)).toEqual({ x: 10, z: -3 });
        expect(walk(beach.PAD.x, beach.PAD.z)).toEqual(beach.PAD);
        expect(layout.onBeach(beach.PAD)).toBe(true);
        // but not through the fence beside the gap, nor into the sea or onto the road
        expect(walk(7.9, -4)).not.toEqual({ x: 7.9, z: -4 });
        expect(walk(7.0, -10).x).toBeGreaterThan(7.45);
        expect(walk(13.5, -10).x).toBeLessThan(12.6);
    });

    it('is not there in stage 1 (the road runs by the water)', async () =>
    {
        const one = await loadOn(DAY, { tiles: bought(...MARKET), season: SUMMER });
        expect(one.beach.beachScene()).toBeNull(); // not even built
        expect(document.getElementById('matkot')).toBeNull();
        expect(one.layout.onBeach({ x: 10, z: -10 })).toBe(false);
    });

    it('looks the same every day: its card says Paddle, and a save from the election-day boat still loads', async () =>
    {
    // (the boat and its flags are gone: a save with anything of theirs in it loads as ever, the rest of it kept)
        const old                  = { tiles: STAGE2, season: SUMMER, matkot: 5, vote: 'on', voted: true, sticker: true, voteBoat: { open: true } };
        const { g, beach, layout } = await loadOn(new Date(2026, 9, 27, 12), old);
        expect(layout.beach.best).toBe(5);
        expect([beach.beachScene()!.g.visible, beach.beachScene()!.fair.visible]).toEqual([true, true]);
        expect(layout.onBeach(beach.PAD)).toBe(true);
        g.placePlayer(beach.PAD.x, beach.PAD.z);
        g.run(0.1);
        expect(elementById('matkot').hidden).toBe(false);
        expect(elementById('matkot').textContent).toContain('🏓 Paddle');
    });

    it('has the regular and his game in spring and summer only; the sand stays, under snow in winter', async () =>
    {
        for (const season of [WINTER, AUTUMN])
        {
            const { g, beach, layout } = await loadOn(DAY, { tiles: STAGE2, season });
            expect([beach.beachScene()!.g.visible, beach.beachScene()!.fair.visible, beach.beachScene()!.ball.visible]).toEqual([true, false, false]);
            // still there to walk on, through the gap in the fence, but no game on the pad
            expect(layout.onBeach(beach.PAD)).toBe(true);
            g.placePlayer(beach.PAD.x, beach.PAD.z);
            g.run(0.1);
            expect(elementById('matkot').hidden).toBe(true);
            compute();
            g.run(0.1);
            expect([beach.rally.state, g.player.held]).toEqual(['idle', false]);
            // the snow on the sand: in winter only
            expect(beach.beachScene()!.snow.visible).toBe(season === WINTER);
        }
    });

    it('lets a rally under way play out when autumn comes, then the regular goes', async () =>
    {
        const { g, beach }   = await loadOn(DAY);
        const { setSeason }  = await import('../src/season');
        const { rally, PAD } = beach;
        g.placePlayer(PAD.x, PAD.z);
        g.run(0.1);
        compute();
        g.run(1.0);
        expect(rally.state).toBe('toYou');
        setSeason({ index: AUTUMN });
        g.run(0.1);
        expect([beach.beachScene()!.fair.visible, elementById('matkot').hidden]).toEqual([true, false]);
        // let it go by: the rally's over, he has his word on it, and then he's gone and the player's free
        g.runUntil(() => rally.state === 'idle' && beach.beachScene()!.says.text === '', 10);
        g.run(0.1);
        expect([beach.beachScene()!.fair.visible, elementById('matkot').hidden, g.player.held]).toEqual([false, true, false]);
    }, 30_000);

    it('plays a rally with the regular: Hit as the ball comes counts, too soon misses, and the best is saved', async () =>
    {
        const { g, beach }   = await loadOn(DAY);
        const { rally, PAD } = beach;
        g.placePlayer(PAD.x, PAD.z + 0.4);
        g.run(0.1);
        // on the pad, the card asks; E plays
        expect(elementById('matkot').hidden).toBe(false);
        expect(elementById('matkot').textContent).toContain('🏓 Paddle');
        expect(elementById('matkot').textContent).toContain('Play');
        compute();
        expect(rally.state).toBe('serve');
        expect(g.player.held).toBe(true);
        // the camera comes in from the side, and he serves
        g.run(1.0);
        expect(beach.beachCam.k).toBe(1);
        expect(rally.state).toBe('toYou');

        // as it reaches the player, Hit sends it back, a little faster; it comes back again
        for (let i = 1; i <= 3; i++)
        {
            g.runUntil(() => rally.state === 'toYou' && rally.T - rally.t < beach.early() / 2, 5);
            const time = rally.T;
            compute();
            expect([rally.n, rally.state]).toEqual([i, 'toHim']);
            expect(rally.T).toBeLessThan(time);
        }

        g.run(0.02);
        expect(elementById('matkot').textContent).toContain('Rally 3');
        // too soon misses: the rally's over, his word on it, the best kept and saved
        g.runUntil(() => rally.state === 'toYou', 5);
        compute();
        expect(rally.state).toBe('missed');
        expect(g.layout.beach.best).toBe(3);
        expect(beach.beachScene()!.says.text).not.toBe('');
        g.saveMod.save();
        expect(JSON.parse(localStorage.getItem('floe-market-v1')!).matkot).toBe(3);
        // the ball lies in the sand a moment, then the player's free and it's Play again, with the best on the card
        g.run(1.6);
        expect([rally.state, g.player.held]).toEqual(['idle', false]);
        expect(elementById('matkot').textContent).toContain('Best rally 3');
        g.run(1);
        expect(beach.beachCam.k).toBe(0);
    }, 30_000);

    it('misses a ball let go by, ends the rally on Esc, and loads the best from the save', async () =>
    {
        const { g, beach }   = await loadOn(DAY, { tiles: STAGE2, season: SUMMER, matkot: 12 } as Parameters<typeof loadGame>[0]);
        const { rally, PAD } = beach;
        expect(g.layout.beach.best).toBe(12);
        g.placePlayer(PAD.x, PAD.z);
        g.run(0.1);
        expect(elementById('matkot').textContent).toContain('Best rally 12');
        compute();
        g.runUntil(() => rally.state === 'missed', 5);
        expect(rally.n).toBe(0);
        expect(g.layout.beach.best).toBe(12);
        g.run(2);
        // Esc mid-rally: over, and the player's let go
        compute();
        g.run(1);
        expect(rally.state).toBe('toYou');
        key('Escape', 'Escape');
        g.run(2);
        expect([rally.state, g.player.held, elementById('matkot').hidden]).toEqual(['idle', false, true]);
    }, 30_000);
});
