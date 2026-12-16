// The way into the Undertow in the simulation alone, saved and loaded at every step of it.
import { beforeEach, describe, expect, it } from 'vitest';
import { setFight } from '../../src/ecs/cellar';
import { BOOTH_PADS, CLUB_DOOR, DESK_PAD, LADDER_FOOT, STALL, type Booth } from '../../src/ecs/cellarPlan';
import { fightFrom, saveFight } from '../../src/ecs/cellarSave';
import { endMeeting, isInScene, isShut, resetClubWay, pocketBook, POCKET_S } from '../../src/ecs/clubWay';
import { blank, type Rush } from '../../src/ecs/fightRecord';
import { createGame, type Game } from '../../src/ecs/game';
import { IDLE } from './idle';

const TICK  = 1 / 60;
const FRONT = { x: STALL.x1 + 0.25, z: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 };
const NEAR  = { x: CLUB_DOOR.x + 1, z: FRONT.z };
const INTO  = { x: CLUB_DOOR.x - 1, z: FRONT.z };

let game: Game;
let told: string[];

function open(fight = blank())
{
    game = createGame(() => 0.5);
    told = [];
    game.places.stage.n = 3;
    game.places.level.down = true;
    fight.quiet = true;
    setFight(game.cellar, fight);
    resetClubWay(game);
    Object.assign(game.player, LADDER_FOOT);
    game.clubWay.watch = {
        calls:    () => told.push('calls'), scene:    kind => told.push(kind), knocked:  () => told.push('knocked'), greeted:  () => told.push('greeted'),
        unlocked: () => told.push('unlocked'), shuts:    () => told.push('shuts'), found:    () => told.push('found'), letGo:    () => told.push('let go'), meets:    booth => told.push(booth),
    };
}

beforeEach(() =>
{
    open({ ...blank(), beaten: 2, practice: false });
});

const den = () => game.cellar.fight.den;

function run(seconds: number)
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, IDLE);
    }
}

function standAt({ x, z }: { x: number; z: number }, seconds = 0.1)
{
    Object.assign(game.player, { x, z });
    run(seconds);
}

// Closes the game and comes back to it from its save.
function reload()
{
    const saved = JSON.stringify(saveFight(game.cellar.fight));
    open(fightFrom(JSON.parse(saved)));
}

function getBook()
{
    standAt(DESK_PAD);
    pocketBook(game);
    run(POCKET_S + 0.02);
}

function getIn()
{
    getBook();
    standAt(FRONT, 10);
}

describe('the way into the Undertow', () =>
{
    it('is only a stall out of order till Mr. Fugu has friends for them to meet', () =>
    {
        open();
        standAt(DESK_PAD);
        standAt(FRONT, 5);
        expect(told).toEqual(['knocked']);
        expect(isInScene(game.clubWay)).toBe(false);
        expect(isShut(game.clubWay)).toBe(true);
    });

    it('asks for a password they do not have yet, and knocks again only once they have walked off', () =>
    {
        standAt(FRONT);
        expect(game.clubWay.knock!.asks).toBe(true);
        run(5);
        expect(told).toEqual(['knocked']);
        standAt(LADDER_FOOT);
        standAt(FRONT);
        expect(told).toEqual(['knocked', 'knocked']);
    });

    it('has Mr. Fugu call for them once, as soon as the second boss is beaten and the fight is over', () =>
    {
        open({ ...blank(), beaten: 1, practice: false });
        run(0.5);
        expect(told).toEqual([]);
        game.cellar.fight.beaten = 2;
        run(0.5);
        expect(told).toEqual(['calls']);
        expect(game.clubWay.isCalling).toBe(true);
    });

    it('gives no matchbook to somebody he has not handed it to', () =>
    {
        pocketBook(game);
        run(1);
        expect(den().book).toBe(false);
    });

    it('goes from the matchbook to the open door, and holds them only while each scene is on', () =>
    {
        standAt(DESK_PAD);
        expect(told).toEqual(['fugu']);
        expect(game.player.holds.size).toBe(1);
        run(20);
        expect(den().book).toBe(false);
        pocketBook(game);
        run(POCKET_S + 0.02);
        expect(game.player.holds.size).toBe(0);
        expect(den().book).toBe(true);
        standAt(FRONT, 5);
        expect(den().way).toBe(false);
        expect(game.places.found.den).toBe(false);
        run(5);
        expect(told).toEqual(['fugu', 'door', 'found', 'let go']);
        expect(den()).toMatchObject({ book: true, way: true, door: true });
        expect(game.places.found.den).toBe(true);
        expect(isShut(game.clubWay)).toBe(false);
        expect(game.player.holds.size).toBe(0);
    });

    it('is not started while they have a card up to read', () =>
    {
        Object.assign(game.player, DESK_PAD);
        game.cellar.result = { rush: {} as Rush, waits: 0, left: 10 };
        run(9);
        expect(told).toEqual([]);
        run(1.5);
        expect(told).toEqual(['fugu']);
    });

    it('opens for them as they come back, with a word the first time, and shuts behind them', () =>
    {
        getIn();
        standAt(LADDER_FOOT, 3);
        expect(isShut(game.clubWay)).toBe(true);
        told.length = 0;
        standAt(NEAR, 2);
        expect(told).toEqual(['greeted', 'unlocked']);
        expect(isShut(game.clubWay)).toBe(false);
    });
});

describe('closing the game on the way in', () =>
{
    it('at his desk, before the matchbook is taken: he says it all again', () =>
    {
        standAt(DESK_PAD, 2);
        reload();
        expect(den().book).toBe(false);
        expect(game.clubWay.isCalling).toBe(true);
        expect(game.player.holds.size).toBe(0);
        standAt(DESK_PAD);
        expect(told).toEqual(['fugu']);
    });

    it('with the matchbook in their pocket: the doorman still asks', () =>
    {
        getBook();
        reload();
        expect(game.clubWay.isCalling).toBe(false);
        standAt(FRONT);
        expect(told).toEqual(['door']);
    });

    it('while the doorman looks them over: they start again in front of his door', () =>
    {
        getBook();
        standAt(FRONT, 5);
        expect(game.clubWay.scene!.kind).toBe('door');
        reload();
        expect(den()).toMatchObject({ book: true, way: false });
        expect(isShut(game.clubWay)).toBe(true);
        standAt(FRONT, 10);
        expect(den().way).toBe(true);
    });

    it('once let in, even before the scene is over: the club stays found', () =>
    {
        getBook();
        standAt(FRONT, 8);
        expect(game.clubWay.scene).not.toBe(null);
        reload();
        expect(den().way).toBe(true);
        expect(game.places.found.den).toBe(true);
        standAt(NEAR, 2);
        expect(told).not.toContain('door');
        expect(isShut(game.clubWay)).toBe(false);
    });

    it.each(['eddie', 'harry', 'tommy'] satisfies Booth[])('in the middle of meeting %s: he introduces himself again, and only till he has finished', booth =>
    {
        getIn();
        standAt(INTO);
        standAt(LADDER_FOOT);
        told.length = 0;
        standAt(BOOTH_PADS[booth], 1);
        expect(told).toEqual([booth]);
        expect(game.player.holds.size).toBe(1);
        reload();
        expect(den().met[booth]).toBe(false);
        standAt(BOOTH_PADS[booth]);
        expect(told).toEqual([booth]);
        endMeeting(game);
        expect(game.player.holds.size).toBe(0);
        reload();
        standAt(BOOTH_PADS[booth], 1);
        expect(told).toEqual([]);
        expect(den().met[booth]).toBe(true);
    });
});
