// The paddle game on the beach, the seasons it goes by, and her house, with nothing to draw them.
import { beforeEach, describe, expect, it } from 'vitest';
import { createGame, type Game } from '../../src/ecs/game';
import { HER_DOOR, RAIN_PAD } from '../../src/ecs/home';
import { canHit, earlyFor, hitBall, isHeOut, leaveRally, PAD, startRally, T0, T_MIN } from '../../src/ecs/rally';
import { BLEND, currentSeason, SEASON_LEN, setSeason } from '../../src/ecs/season';
import { IDLE } from './idle';

const TICK   = 1 / 60;
const SUMMER = 2;
const AUTUMN = 3;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    game.places.stage.n = 2;
    setSeason(game.season, { index: SUMMER, silent: true });
    run(0.1); // the beach opens
    Object.assign(game.player, { x: PAD.x, y: 0, z: PAD.z });
    run(0.1);
});

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

function runUntil(isDone: () => boolean)
{
    for (let i = 0; i < 20 / TICK && !isDone(); i++)
    {
        game.tick(TICK, IDLE);
    }

    expect(isDone()).toBe(true);
}

function hitBack(times: number)
{
    for (let i = 0; i < times; i++)
    {
        runUntil(() => canHit(game.rally));
        hitBall(game);
    }
}

describe('a rally', () =>
{
    it('starts only for somebody on the court', () =>
    {
        Object.assign(game.player, HER_DOOR);
        startRally(game);
        expect([game.rally.state, game.player.x]).toEqual(['idle', HER_DOOR.x]);
    });

    it('opens with his serve, a moment after they ask', () =>
    {
        startRally(game);
        run(0.7);
        expect(game.rally.state).toBe('serve');
        run(0.2);
        expect(game.rally.state).toBe('toYou');
    });

    it('is kept up by hitting the ball as it comes, a little faster each time, never past a limit', () =>
    {
        startRally(game);
        expect(game.player.holds.size).toBe(1);
        expect(game.rally.T).toBe(T0);
        hitBack(1);
        expect(game.rally.T).toBeLessThan(T0);
        hitBack(29);
        expect(game.rally.n).toBe(30);
        expect(game.rally.T).toBe(T_MIN);
    });

    it('ends on a hit too soon, keeps the best, and lets them go a moment later', () =>
    {
        startRally(game);
        hitBack(3);
        runUntil(() => game.rally.state === 'toYou');
        hitBall(game);
        expect(game.rally.state).toBe('missed');
        expect(game.places.beach.best).toBe(3);
        expect(game.player.holds.size).toBe(1);
        run(1.5);
        expect(game.rally.state).toBe('idle');
        expect(game.player.holds.size).toBe(0);

        // a worse one leaves the best as it was
        startRally(game);
        expect(game.rally.n).toBe(0);
        runUntil(() => game.rally.state === 'missed');
        expect(game.places.beach.best).toBe(3);
    });

    it('is over at once when they leave it', () =>
    {
        startRally(game);
        hitBack(1);
        leaveRally(game);
        run(0.1);
        expect(game.rally.state).toBe('idle');
        expect(game.player.holds.size).toBe(0);
        expect(game.places.beach.best).toBe(1);
    });

    it('takes no hit while the ball is on its way to him, and gives less time the faster it goes', () =>
    {
        startRally(game);
        hitBall(game);
        expect(game.rally.state).toBe('serve');
        hitBack(1);
        hitBall(game);
        expect([game.rally.state, game.rally.n]).toEqual(['toHim', 1]);
        expect(earlyFor(T_MIN)).toBeLessThan(earlyFor(T0));
    });

    it('is only to be had on the beach in spring and summer, from stage 2 on', () =>
    {
        setSeason(game.season, { index: AUTUMN, silent: true });
        startRally(game);
        expect(game.rally.state).toBe('idle');
        setSeason(game.season, { index: SUMMER, silent: true });
        game.places.stage.n = 1;
        startRally(game);
        expect(game.rally.state).toBe('idle');
        run(0.1);
        expect(game.places.beach.open).toBe(false);
    });

    it('plays out when autumn comes in the middle of it, and so does what he says about it', () =>
    {
        startRally(game);
        hitBack(2);
        setSeason(game.season, { index: AUTUMN });
        hitBack(2);
        expect(game.rally.n).toBe(4);
        runUntil(() => game.rally.state === 'idle');
        expect(isHeOut(game)).toBe(true);
        run(5);
        expect(isHeOut(game)).toBe(false);
    });
});

describe('the seasons', () =>
{
    it('follow one another and turn over a few seconds, without losing a moment', () =>
    {
        let turns = 0;
        game.season.watch.turned = () => turns++;
        game.season.t = SEASON_LEN - 0.5;
        run(1);
        expect(currentSeason(game.season)).toBe('fall');
        expect(turns).toBe(1);
        expect(game.season.t).toBeCloseTo(0.5);
        expect(game.season.k).toBeLessThan(1);
        run(BLEND);
        expect(game.season.k).toBe(1);
        game.season.t = SEASON_LEN;
        run(0.1);
        expect(currentSeason(game.season)).toBe('winter');
    });

    it('stand still while a scene is playing', () =>
    {
        const { t: before } = game.season;
        game.offer.isPlaying = true;
        run(2);
        expect(game.season.t).toBe(before);
    });
});

describe('her house', () =>
{
    it('has them crying on the spot in front of it, turned to her window', () =>
    {
        Object.assign(game.player, { x: RAIN_PAD.x, z: RAIN_PAD.z, h: 0 });
        run(3);
        expect(game.home.isCrying).toBe(true);
        expect(game.player.h).toBeCloseTo(Math.atan2(HER_DOOR.x - RAIN_PAD.x, 0), 2);
        game.player.x -= 2;
        run(0.1);
        expect(game.home.isCrying).toBe(false);
    });
});
