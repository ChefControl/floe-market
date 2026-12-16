import { STALL } from '../src/ecs/yachtPlan';
import { describe, expect, it, vi } from 'vitest';
import { rankName, Shoe, type Card, type Suit } from '../src/ecs/blackjack';
import { moveMoney, type Moves } from '../src/ecs/rounds';
import { GRACE } from '../src/ecs/seats';
import { WHEEL } from '../src/ecs/roulette';
import { bought, loadGame, resizeTo } from './helpers';

const UPDATE_ALL = true;

const elementById = (id: string) => document.getElementById(id)!;
const click       = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!.click();
const button      = (sel: string) => document.querySelector<HTMLButtonElement>(sel)!;
// Whether a button's greyed: the player can't afford it (a tap only shakes the cash, uiKit.ts).
const greyed = (second: HTMLButtonElement) => second.dataset.state === 'broke' && !second.disabled;

const makeColor = (rank: number, suit: Suit = '♠'): Card => ({ rank, suit });
const saved     = () => JSON.parse(localStorage.getItem('floe-market-v1')!).money;

type Game = Awaited<ReturnType<typeof loadGame>>;

async function at(game: 'roulette' | 'blackjack' | 'slots', money: number, ...more: string[])
{
    const game2 = await loadGame({ money, tiles: bought('roulette', ...more) });
    const point = game2.layout.GAMES[game];
    game2.placePlayer(point.x, point.z);
    game2.run(0.05);
    game2.play();

    return game2;
}

const walkAway = (game2: Game) =>
{
    game2.placePlayer(-15.7, -4.4);
    game2.run(0.05);
};

describe('the casino boat', () =>
{
    it('comes with the roulette tile: a quay through a gap in the fence, a gangway aboard and stairs up', async () =>
    {
        const game2                  = await loadGame();
        const point                  = game2.standing;
        const { SHIP, DECKS, UPPER } = game2.layout;
        const { FY }                 = game2.util;
        game2.placePlayer(-12, -5.5);
        game2.run(0.05);
        expect(point.x).toBeCloseTo(-7.4); // the fence
        expect(game2.world.quayLogs.every(object => object.visible)).toBe(true);
        game2.unlocks.applyUnlock({ id: 'roulette' });
        expect(game2.world.quayLogs.some(object => object.visible)).toBe(false);
        game2.run(13); // (sailing in)
        const stairs = DECKS.stairs;
        const mid    = SHIP.x + (stairs.x0 + stairs.x1) / 2;

        // the quay, the gangway, the foredeck at the foot of the stairs, halfway up them, and the upper deck
        for (const [x, z, y] of [
            [-12, -5.8, FY], [SHIP.x + DECKS.gangway, -6.9, FY], [SHIP.x + stairs.x1 + 0.3, SHIP.z, FY],
            [mid, SHIP.z, (FY + UPPER) / 2], [SHIP.x - 2.1, SHIP.z + 1.9, UPPER],
        ])
        {
            game2.placePlayer(x, z);
            game2.run(0.5);
            expect([point.x, point.z]).toEqual([x, z]);
            expect(point.y).toBeCloseTo(y, 2);
        }

        // the main deck under the upper deck is the cabin: nobody walks in there
        game2.placePlayer(SHIP.x - 1, SHIP.z + SHIP.beam - 0.3);
        point.y = FY;
        game2.run(0.05);
        expect(point.z).toBeLessThan(SHIP.z + SHIP.beam - 0.4);
    });

    it('has a ticket booth and crates on the quay that the player walks round', async () =>
    {
        const game2 = await loadGame({ tiles: bought('roulette') });
        const point = game2.standing;
        game2.placePlayer(-12.6, -4.35);
        game2.run(0.05);
        expect(Math.abs(point.x + 12.6) > 0.9 || Math.abs(point.z + 4.85) > 0.7).toBe(true);
    });

    it('puts its other games up for sale on its deck', async () =>
    {
        const game2 = await loadGame({ tiles: bought('pack', 'turret') });

        const extras = () =>
        {
            const result = [];

            for (const id of game2.unlocks.visibleTiles().map(tile2 => tile2.id))
            {
                if (id === 'slots' || id === 'blackjack')
                {
                    result.push(id);
                }
            }

            return result;
        };

        expect(extras()).toEqual([]);
        game2.unlocks.applyUnlock({ id: 'roulette' });
        expect(extras()).toEqual([]); // not while it's sailing in: their tiles are on its deck
        game2.run(13);
        expect(extras()).toEqual(['slots', 'blackjack']);
        const tile = game2.unlocks.tiles.find(tile2 => tile2.id === 'blackjack')!;
        expect([tile.x, tile.z]).toEqual([game2.layout.GAMES.blackjack.x, game2.layout.GAMES.blackjack.z]);
        game2.unlocks.applyUnlock({ id: 'blackjack' });
        game2.unlocks.applyUnlock({ id: 'slots' });
        expect(extras()).toEqual([]);
    });

    it("doesn't let the player walk through the tables and machines", async () =>
    {
        const game2 = await at('roulette', 0, 'blackjack', 'slots');
        const point = game2.standing;
        // walking straight at each from its pad, the player stops at its front instead of reaching the back wall
        const { SHIP } = game2.layout;

        for (const factor of ['roulette', 'blackjack', 'slots'] as const)
        {
            game2.placePlayer(game2.layout.GAMES[factor].x, game2.layout.GAMES[factor].z);

            for (let i = 0; i < 60; i++)
            {
                point.z -= 0.05;
                game2.run(1 / 60);
            }

            expect(point.z).toBeGreaterThan(SHIP.z - SHIP.beam + 1.2);
        }
    });

    it('sails in from the open sea and moors at the quay, the camera following it in', async () =>
    {
        const game2 = await loadGame({ tiles: bought('pack', 'turret') });
        const tile  = game2.unlocks.tiles.find(tile2 => tile2.id === 'roulette')!;
        expect(tile.x).toBeLessThan(-6);
        const { view }                       = game2.stage;
        const { SHIP, casinoBoat, onHarbor } = game2.layout;
        const focus                          = view.focus.clone();
        game2.placePlayer(tile.x, tile.z);
        game2.unlocks.applyUnlock({ id: 'roulette' });
        const [quay, gangway, boat] = game2.casino.casinoPieces();
        // the quay's there at once, the ship out at sea to the north-west, and no way aboard yet
        expect(quay.visible && boat.visible).toBe(true);
        expect(boat.position.x).toBeLessThan(SHIP.x - 10);
        expect(boat.position.z).toBeLessThan(SHIP.z - 10);
        expect(casinoBoat.docked).toBe(false);
        expect(onHarbor({ x: SHIP.x + 6.1, z: -6.9 })).toBe(false); // the gangway's foot
        game2.run(1);
        expect(view.k).toBe(1);
        expect(view.close).toBeGreaterThan(1); // further out, to see the sea round it
        expect(Math.hypot(view.focus.x - boat.position.x, view.focus.z - boat.position.z)).toBeLessThan(2);
        game2.run(10.5);
        // lined up off the quay, edging onto it, the camera still on it
        expect(boat.position.x).toBeCloseTo(SHIP.x);
        expect(boat.position.z).toBeLessThan(SHIP.z);
        expect(boat.rotation.y).toBe(0);
        expect(view.k).toBe(1);
        expect(casinoBoat.docked).toBe(false);
        game2.run(1.5);
        expect([boat.position.x, boat.position.z]).toEqual([SHIP.x, SHIP.z]);
        expect(gangway.children.every(object => object.visible && object.scale.z === 1)).toBe(true);
        expect(casinoBoat.docked).toBe(true);
        expect(onHarbor({ x: SHIP.x + 6.1, z: -6.9 })).toBe(true);
        game2.run(1);
        expect(view.k).toBe(0);
        expect(view.close).toBe(1);
        expect(view.focus.equals(focus)).toBe(true);
    });

    it('hands the camera back when the player walks, and sails in all the same', async () =>
    {
        const game2                = await loadGame({ tiles: bought('pack', 'turret') });
        const { view }             = game2.stage;
        const { SHIP, casinoBoat } = game2.layout;
        game2.unlocks.applyUnlock({ id: 'roulette' });
        game2.run(2);
        expect(view.k).toBe(1);
        game2.press('d');
        game2.run(1);
        game2.press('d', 'keyup');
        expect(view.k).toBe(0);
        game2.run(11);
        expect(casinoBoat.docked).toBe(true);
        expect(game2.casino.casinoPieces()[2].position.x).toBe(SHIP.x);
        expect(view.k).toBe(0);
    });

    it('is moored when a game saved mid-arrival is loaded, and through the stage-up', async () =>
    {
        const game2 = await loadGame({ tiles: bought('pack', 'turret') });
        game2.unlocks.applyUnlock({ id: 'roulette' });
        game2.run(3);
        game2.saveMod.save();
        const back                 = await loadGame(localStorage.getItem('floe-market-v1')!);
        const { SHIP, casinoBoat } = back.layout;
        const boat                 = back.casino.casinoPieces()[2];
        expect([boat.position.x, boat.position.z, boat.rotation.y]).toEqual([SHIP.x, SHIP.z, 0]);
        expect(casinoBoat.docked).toBe(true);
        back.run(0.1);
        expect(back.stage.view.k).toBe(0);

        const up = await loadGame({ tiles: bought('pack', 'turret', 'runner', 'boots', 'sled', 'runner2', 'net') });
        up.unlocks.applyUnlock({ id: 'roulette' });
        up.run(2);
        up.unlocks.applyUnlock({ id: 'sushi' });
        up.run(0.1);
        expect(up.layout.casinoBoat.docked).toBe(true);
        expect(up.casino.casinoPieces()[2].position.x).toBe(up.layout.SHIP.x);
    });

    it('comes in at once for players who prefer less motion', async () =>
    {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        const game2 = await loadGame();
        game2.unlocks.applyUnlock({ id: 'roulette' });
        expect(game2.casino.casinoPieces().every(object => object.visible)).toBe(true);
        expect(game2.stage.view.k).toBe(0);
    });

    it('dresses everyone aboard for indoors all year: no winter scarf', async () =>
    {
        const game2       = await loadGame({ tiles: bought('roulette', 'blackjack', 'slots'), season: 0 });
        const { Person }  = await import('../src/characters');
        const { current } = await import('../src/season');
        expect(current()).toBe('winter');
        const aboard: InstanceType<typeof Person>[] = [];
        game2.render.scene.traverse(object =>
        {
            if (object instanceof Person && game2.layout.aboard(object.getWorldPosition(object.position.clone())))
            {
                aboard.push(object);
            }
        });
        // the croupier, the dealer, the bartenders, the waiter and the guests (at the bar, the slots and in the hot tub)
        expect(aboard.length).toBeGreaterThanOrEqual(10);
        expect(aboard.every(person => person.season === 'spring')).toBe(true);
    });

    it('draws everyone aboard who stays put merged with the yacht, not one by one: all but the waiter', async () =>
    {
        const game2                                 = await loadGame({ tiles: bought('roulette', 'blackjack', 'slots') });
        const { Person }                            = await import('../src/characters');
        const aboard: InstanceType<typeof Person>[] = [];
        game2.render.scene.traverse(object =>
        {
            if (object instanceof Person && game2.layout.aboard(object.getWorldPosition(object.position.clone())))
            {
                aboard.push(object);
            }
        });
        const walking = aboard.filter(person => !person.still);
        expect(walking).toHaveLength(1); // the waiter, with his tray
        expect(walking[0].userData.noBatch).toBe(true);
        const still = aboard.filter(person => person.still);
        expect(still.length).toBeGreaterThanOrEqual(10);
        expect(still.every(person => !person.userData.noBatch)).toBe(true);
        // and they hold still while they stand: no breathing
        game2.run(2);
        expect(still.every(person => person.body.scale.y === 1)).toBe(true);
    });

    it('walls its upper deck in as a salon, whose roof lifts and near walls fade while the player is inside', async () =>
    {
        const game2 = await at('roulette', 100);
        const salon = await import('../src/casinoSalon');
        game2.run(1);
        expect(salon.salonView().roof).toBeLessThan(0.05);
        walkAway(game2);
        game2.run(1);
        expect(salon.salonView().roof).toBe(1);
        // and everything stays up for the stage-up's show
        game2.placePlayer(game2.layout.GAMES.roulette.x, game2.layout.GAMES.roulette.z);
        game2.run(0.05);
        salon.updSalon(1, game2.standing, UPDATE_ALL);
        expect(salon.salonView().roof).toBe(1);
    });

    it('is full of guests playing the machines; one by the tables cheers when the player wins', async () =>
    {
        const game2 = await at('roulette', 100);
        const salon = await import('../src/casinoSalon');
        expect(salon.salonView().guests).toBeGreaterThan(5);
        rig(32);
        click('#spin');
        game2.run(6);
        expect(salon.salonView().fan).toMatch(/Nice!|Wow!|Lucky!/);
        game2.run(20); // the guests at the machines play away
    });

    it('keeps the player out of the bar along the stern and the row of machines by the door', async () =>
    {
        const game2           = await at('roulette', 100);
        const { SHIP, SALON } = game2.layout;
        const point           = game2.standing;
        // walking aft from the roulette table's end, the player stops at the stools
        game2.placePlayer(SHIP.x - 5.5, SHIP.z + 0.5);
        game2.run(0.05);

        for (let i = 0; i < 60; i++)
        {
            point.x -= 0.05;
            game2.run(1 / 60);
        }

        expect(point.x).toBeGreaterThan(SHIP.x + SALON.x0 + 1.4);
        // and walking from the door towards the back wall, at the guests playing the machines
        game2.placePlayer(SHIP.x + SALON.x1 - 0.7, SHIP.z - 0.3);
        game2.run(0.05);

        for (let i = 0; i < 60; i++)
        {
            point.z -= 0.05;
            game2.run(1 / 60);
        }

        expect(point.z).toBeGreaterThan(SHIP.z - 1.2);
    });

    it('pours the player a glass of champagne from the waiter, close up', async () =>
    {
        const game2    = await at('roulette', 1000);
        const salon    = await import('../src/casinoSalon');
        const kit      = await import('../src/casinoKit');
        const { SHIP } = game2.layout;
        const point    = game2.standing;
        const panel    = document.getElementById('bubbly')!;
        const waiter   = () => salon.salonView().staff[1];
        game2.run(0.5);
        expect(panel.hidden).toBe(true);
        // walking up to the waiter (he doesn't block the way) stops him and offers a glass
        const vector = waiter().clone();
        const on     = [SHIP.x + vector.x, SHIP.z + vector.z];
        game2.placePlayer(on[0], on[1]);
        game2.run(0.05);
        expect([point.x, point.z]).toEqual(on);
        game2.placePlayer(SHIP.x + vector.x + 0.6, SHIP.z + vector.z - 0.5);
        game2.run(0.5);
        expect(panel.hidden).toBe(false);
        expect(document.getElementById('sip')!.textContent).toBe('Champagne · $25');
        const was = waiter().x;
        game2.run(1);
        expect(waiter().x).toBe(was);
        // buying it takes the price and brings the camera in; the waiter takes a glass too and they clink: a toast
        click('#sip');
        expect(game2.wallet.money).toBe(975);
        expect(kit.atTable()).toBe(true);
        game2.run(1.5);
        expect(salon.salonView()).toMatchObject({ drinking: true, waiter: 'To Lady Luck!', says: 'Cheers!' });
        click('#sip');
        expect(game2.wallet.money).toBe(975);
        // then the player drinks it, the glass tipped at their lips, and it goes back on the tray
        const arm = game2.player.g.arms[0];
        game2.run(1);
        expect(arm.rotation.x).toBeLessThan(-1.5);
        game2.run(3);
        expect(salon.salonView().drinking).toBe(false);
        expect(kit.atTable()).toBe(false);
        game2.run(1.5);
        expect(salon.salonView().says).toBe('Hic!');
        // with no money left for one, the button's greyed out; walking off closes it and the waiter carries on
        game2.wallet.money = 10;
        game2.run(0.1);
        expect(greyed(document.getElementById('sip') as HTMLButtonElement)).toBe(true);
        walkAway(game2);
        game2.run(2);
        expect(panel.hidden).toBe(true);
        expect(waiter().x).not.toBe(was);
    });

    it('makes the player tipsy after one glass too many: they zigzag and the camera sways for a few seconds', async () =>
    {
        const game2     = await at('roulette', 1000);
        const salon     = await import('../src/casinoSalon');
        const { tipsy } = game2.simulation.player;
        const { SHIP }  = game2.layout;
        const point     = game2.standing;
        const vector    = salon.salonView().staff[1];
        game2.placePlayer(SHIP.x + vector.x + 0.6, SHIP.z + vector.z - 0.5);
        game2.run(0.2);

        for (let i = 0; i < 2; i++)
        {
            click('#sip');
            game2.run(5.5);
        }

        expect(tipsy.left).toBe(0);
        expect(document.getElementById('bubblyMsg')!.textContent).toBe('Steady now… 🥂');
        click('#sip');
        game2.run(5.3);
        expect(tipsy.left).toBeGreaterThan(3);
        expect(salon.salonView().says).toBe('Hic!');

        // holding one way, they weave from side to side: how far their heading swings
        const walk = () =>
        {
            game2.placePlayer(SHIP.x - 2, SHIP.z + 1.2);
            game2.run(0.05);
            const heads: number[] = [];
            game2.press('d');

            for (let i = 0; i < 30; i++)
            {
                const x = point.x;
                const z = point.z;
                game2.run(1 / 30);
                heads.push(Math.atan2(point.z - z, point.x - x));
            }

            game2.press('d', 'keyup');

            return Math.max(...heads) - Math.min(...heads);
        };

        expect(walk()).toBeGreaterThan(0.8);
        game2.run(5);
        expect(tipsy.left).toBe(0);
        expect(walk()).toBeLessThan(0.01);
    });

    it('leaves the glass with the waiter if the player walks off mid-drink', async () =>
    {
        const game2    = await at('roulette', 1000);
        const salon    = await import('../src/casinoSalon');
        const kit      = await import('../src/casinoKit');
        const { SHIP } = game2.layout;
        const vector   = salon.salonView().staff[1];
        game2.placePlayer(SHIP.x + vector.x + 0.6, SHIP.z + vector.z - 0.5);
        game2.run(0.2);
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' }));
        expect(salon.salonView().drinking).toBe(true);
        game2.placePlayer(SHIP.x, SHIP.z);
        game2.run(0.1);
        expect(salon.salonView().drinking).toBe(false);
        expect(kit.atTable()).toBe(false);
    });

    it('has a restroom in the corner by the door, where a player who lost at the games can go and cry', async () =>
    {
        const game2           = await at('roulette', 100);
        const room            = await import('../src/casinoRestroom');
        const kit             = await import('../src/casinoKit');
        const { SHIP, GAMES } = game2.layout;
        const point           = game2.standing;
        const { pad }         = room.restroomView();

        const toPad = () =>
        {
            game2.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
            game2.run(0.1);
        };

        // nothing lost, nothing to cry about
        toPad();
        expect(elementById('tears').hidden).toBe(false);
        expect(elementById('tearsMsg').textContent).toBe('Nothing to cry about… yet');
        expect(button('#cry').disabled).toBe(true);
        // a round lost at roulette
        game2.placePlayer(GAMES.roulette.x, GAMES.roulette.z);
        game2.run(0.05);
        game2.play();
        expect(elementById('tears').hidden).toBe(true);
        rig(0);
        click('#spin');
        game2.run(7);
        expect(game2.wallet.money).toBe(75);
        toPad();
        expect(elementById('tearsMsg').textContent).toBe('Down $25 😢');
        // in they go, the camera coming in after them, and they sit on the lid and sob as the door shuts
        click('#cry');
        expect(kit.atTable()).toBe(true);
        expect(button('#cry').disabled).toBe(true);
        game2.run(1.6);
        expect(point.x).toBeGreaterThan(SHIP.x + STALL.x0);
        const said = new Set<string>();

        for (let i = 0; i < 40; i++)
        {
            game2.run(0.1);
            said.add(room.restroomView().says);
        }

        expect(room.restroomView()).toMatchObject({ crying: true, door: 0 });
        expect(game2.player.g.legs[0].rotation.x).toBeCloseTo(-1.45);
        expect(room.restroomView().tears).toBeGreaterThan(0);
        expect(room.restroomView().puddle).toBeGreaterThan(0.3);
        expect(said).toContain('My $25…');
        // pressing does nothing while they're in there, but moving would get them out early (another test)
        expect(elementById('tearsMsg').textContent).toBe('Let it all out… 😢');
        // then they come out onto the pad feeling better, with nothing left to cry about
        game2.run(5.5);
        expect(room.restroomView().crying).toBe(false);
        expect(kit.atTable()).toBe(false);
        expect([point.x, point.z]).toEqual([SHIP.x + pad.x, SHIP.z + pad.z]);
        expect(room.restroomView().says).toBe('Much better.');
        expect(elementById('tearsMsg').textContent).toBe('Nothing to cry about… yet');
        expect(button('#cry').disabled).toBe(true);
        // and the puddle dries
        game2.run(30);
        expect(room.restroomView().puddle).toBe(0);
        walkAway(game2);
        expect(elementById('tears').hidden).toBe(true);
    });

    it('counts what the player is down since their last cry, which a win takes back off, and moving cuts a cry short', async () =>
    {
        const game2       = await at('roulette', 1000);
        const room        = await import('../src/casinoRestroom');
        const { account } = game2.simulation.casino;
        const { losses }  = account;
        const tally       = (moves: Moves) => moveMoney(account, { owed: 0 }, moves);
        tally({ take: 100 });
        tally({ pay: 40 });
        expect(losses.down).toBe(60);
        tally({ take: 50, owed: 100 });
        tally({ pay: 200 });
        expect(losses.down).toBe(0);
        tally({ take: 30 });
        const { SHIP } = game2.layout;
        const point    = game2.standing;
        const { pad }  = room.restroomView();
        game2.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
        game2.run(0.1);
        expect(elementById('tearsMsg').textContent).toBe('Down $30 😢');
        window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' }));
        expect(room.restroomView().crying).toBe(true);
        expect(losses.down).toBe(0);
        game2.run(3);
        const x = point.x;
        game2.press('a');
        game2.run(0.1);
        expect(point.x).toBeGreaterThan(x - 0.3); // held: getting up off the lid, not walking off
        game2.run(2.2);
        expect(room.restroomView().crying).toBe(false);
        game2.run(0.2);
        expect(point.x).toBeLessThan(SHIP.x + pad.x); // walking off
        game2.press('a', 'keyup');
    });

    it("keeps the player out of the restroom stall, and the waiter's offer away from its door", async () =>
    {
        const game2    = await at('roulette', 1000);
        const room     = await import('../src/casinoRestroom');
        const salon    = await import('../src/casinoSalon');
        const { SHIP } = game2.layout;
        const point    = game2.standing;
        const { pad }  = room.restroomView();
        game2.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
        game2.run(0.05);

        for (let i = 0; i < 60; i++)
        {
            point.x += 0.05;
            game2.run(1 / 60);
        }

        expect(point.x).toBeLessThan(SHIP.x + STALL.x0 - 0.2);
        // standing on its pad, the waiter comes along to the end of his beat close by, but only the restroom's panel opens
        game2.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
        let closest = Infinity;

        for (let i = 0; i < 200; i++)
        {
            game2.run(0.1);
            const vector = salon.salonView().staff[1];
            closest = Math.min(closest, Math.hypot(SHIP.x + vector.x - point.x, SHIP.z + vector.z - point.z));
            expect(elementById('bubbly').hidden).toBe(true);
            expect(vector.x).toBeLessThan(STALL.x0 - 0.5);
        }

        expect(closest).toBeLessThan(1.2);
        expect(elementById('tears').hidden).toBe(false);
    });

    it('turns its radar on the mast', async () =>
    {
        const game2 = await loadGame({ tiles: bought('roulette') });
        const salon = await import('../src/casinoSalon');
        const was   = salon.salonView().radar;
        game2.run(1);
        expect(salon.salonView().radar).toBeGreaterThan(was);
    });

    it("keeps the guests and staff out of the player's way from the door to the games", async () =>
    {
        const game2                  = await at('roulette', 100, 'blackjack', 'slots');
        const salon                  = await import('../src/casinoSalon');
        const { SHIP, SALON, GAMES } = game2.layout;
        const point                  = game2.standing;
        // walk in at the door and along the aisle past every pad, with time for the waiter to come and go
        game2.placePlayer(SHIP.x + SALON.x1 - 0.4, SHIP.z);
        game2.run(0.05);
        const pads = [GAMES.slots, GAMES.blackjack, GAMES.roulette];

        for (let lap = 0; lap < 3; lap++)
        {
            for (const pad of pads)
            {
                for (let i = 0; i < 120 && Math.hypot(point.x - pad.x, point.z - pad.z) > 0.05; i++)
                {
                    const dx       = pad.x - point.x;
                    const dz       = pad.z - point.z;
                    const distance = Math.hypot(dx, dz);
                    const factor   = Math.min(1, 0.05 / distance);
                    point.x += dx * factor;
                    point.z += dz * factor;
                    game2.run(1 / 60);
                }

                expect(Math.hypot(point.x - pad.x, point.z - pad.z)).toBeLessThan(0.1);
            }

            game2.placePlayer(SHIP.x + SALON.x1 - 0.4, SHIP.z);
            game2.run(1.5);
        }

        // the fan and the waiter keep clear of the way along the pads, from the door to the roulette table
        for (const vector of salon.salonView().staff)
        {
            expect(Math.abs(vector.z - (GAMES.roulette.z - SHIP.z)) > 1.2 || vector.x < GAMES.roulette.x - SHIP.x - 1.2).toBe(true);
        }
    });
});

const rig = (count: number) => vi.spyOn(Math, 'random').mockReturnValue((WHEEL.indexOf(count as typeof WHEEL[number]) + 0.5) / 37);

describe('the roulette table', () =>
{
    it('opens when the player steps on its pad', async () =>
    {
        const game2 = await at('roulette', 100);
        expect(elementById('roulette').hidden).toBe(false);
        expect(elementById('rouletteMsg').textContent).toBe('Pick a colour and spin');
        expect(elementById('spin').textContent).toBe('Spin · $25 on Red');
        walkAway(game2);
        expect(elementById('roulette').hidden).toBe(true);
    });

    it('takes the stake, reveals the result after the spin, and pays winners', async () =>
    {
        const game2 = await at('roulette', 100);
        rig(32); // red
        click('#spin');
        expect(game2.wallet.money).toBe(75);
        expect(elementById('spin').textContent).toBe('Spinning…');
        click('[data-bet="black"]'); // no changing the bet mid-spin
        expect(button('[data-bet="red"]').getAttribute('aria-pressed')).toBe('true');
        const rouletteTable = await import('../src/rouletteTable');
        expect(rouletteTable.chipsOnFelt()).toBe(1);
        game2.run(4);
        expect(game2.wallet.money).toBe(75); // not revealed yet
        game2.run(2);
        expect(game2.wallet.money).toBe(125);
        expect(game2.wallet.inFlight).toBe(0);
        expect(elementById('rouletteMsg').textContent).toBe('32 Red: you win $50!');
        expect(elementById('history').textContent).toBe('32');
        expect(Math.abs(rouletteTable.ballOff())).toBeLessThan(1e-9); // the ball's in pocket 32
        game2.run(2);
        expect(rouletteTable.chipsOnFelt()).toBe(0); // back to the player
    });

    it("won't take bets the player can't cover", async () =>
    {
        const game2 = await at('roulette', 60);
        expect(greyed(button('#roulette [data-stake="2"]'))).toBe(true);
        click('#roulette [data-stake="all"]');
        expect(elementById('spin').textContent).toContain('$60');
        rig(15); // black: lose it all
        click('#spin');
        game2.run(6);
        expect(game2.wallet.money).toBe(0);
        expect(elementById('rouletteMsg').textContent).toBe('15 Black: the house wins.');
        expect(button('#spin').disabled).toBe(true);
    });

    it('plays the spin out if the player walks away mid-spin, the croupier calling after them', async () =>
    {
        const game2 = await at('roulette', 100);
        rig(32);
        click('#spin');
        game2.run(0.5);
        walkAway(game2);
        expect(elementById('roulette').hidden).toBe(true);
        expect((await import('../src/rouletteTable')).croupierSays()).toBe('Still rolling!');
        expect(game2.wallet.money).toBe(75);
        game2.run(GRACE);
        expect(game2.wallet.money).toBe(125);
    });

    it('saves a win that is still spinning', async () =>
    {
        const game2 = await at('roulette', 100);
        rig(32);
        click('#spin');
        game2.saveMod.save();
        expect(saved()).toBe(125);
    });

    it('the croupier welcomes the player aboard and calls a win on green', async () =>
    {
        const game2            = await at('roulette', 100);
        const { croupierSays } = await import('../src/rouletteTable');
        expect(croupierSays()).toBe('Welcome aboard!');
        click('[data-bet="green"]');
        rig(0);
        click('#spin');
        game2.run(6);
        expect(croupierSays()).toBe('Green!');
    });

    it('adds up the chips the player puts down, for any stake', async () =>
    {
        const game2 = await at('roulette', 700);
        const chip  = (value2: string) => button(`#roulette [data-stake="${value2}"]`);
        expect(elementById('spin').textContent).toBe('Spin · $25 on Red'); // one $25 chip to start with
        expect(chip('1').dataset.n).toBe('×1');
        click('#roulette [data-stake="undo"]'); // takes the starting chip back
        expect(button('#spin').disabled).toBe(true);
        expect(chip('undo').disabled).toBe(true);

        for (let i = 0; i < 3; i++)
        {
            click('#roulette [data-stake="2"]');
        }

        click('#roulette [data-stake="1"]');
        expect(elementById('spin').textContent).toBe('Spin · $325 on Red');
        expect([chip('1').dataset.n, chip('2').dataset.n, chip('3').dataset.n]).toEqual(['×1', '×3', undefined]);
        expect(chip('2').getAttribute('aria-pressed')).toBe('true');
        expect(greyed(chip('3'))).toBe(true); // another $500 would be more than the player has
        rig(32);
        click('#spin');
        expect(game2.wallet.money).toBe(375);
        expect(chip('2').disabled).toBe(true); // no changing it mid-spin
        game2.run(6);
        expect(game2.wallet.money).toBe(1025);
        expect(elementById('spin').textContent).toBe('Spin · $325 on Red');

        click('#roulette [data-stake="all"]');
        expect(elementById('spin').textContent).toBe('Spin · $1,025 on Red');
        expect(chip('2').dataset.n).toBeUndefined();
        click('#roulette [data-stake="3"]');
        expect(elementById('spin').textContent).toBe('Spin · $500 on Red');
        expect(chip('all').getAttribute('aria-pressed')).toBe('false');
    });

    it('takes back one change at a time: a chip, or all in, back to what was down before it', async () =>
    {
        await at('roulette', 700);
        const undo = () => click('#roulette [data-stake="undo"]');
        click('#roulette [data-stake="2"]');
        click('#roulette [data-stake="2"]');
        expect(elementById('spin').textContent).toBe('Spin · $225 on Red');
        undo();
        expect(elementById('spin').textContent).toBe('Spin · $125 on Red');
        expect(button('#roulette [data-stake="2"]').dataset.n).toBe('×1');
        click('#roulette [data-stake="all"]');
        click('#roulette [data-stake="0"]');
        expect(elementById('spin').textContent).toBe('Spin · $5 on Red');
        undo();
        expect(elementById('spin').textContent).toBe('Spin · $700 on Red'); // back to all in
        undo();
        expect(elementById('spin').textContent).toBe('Spin · $125 on Red'); // and to the chips under it
        undo();
        undo();
        expect(button('#spin').disabled).toBe(true);
        expect(button('#roulette [data-stake="undo"]').disabled).toBe(true);
    });

    it('keeps putting chips down while one is held, faster and faster, till it lets go or the cash runs out', async () =>
    {
        await at('roulette', 2000);
        const { HOLD } = await import('../src/casinoKit');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        try
        {
            const chip  = button('#roulette [data-stake="2"]');
            const undo  = button('#roulette [data-stake="undo"]');
            const press = (element: HTMLElement, ev: string) => element.dispatchEvent(new Event(ev, { bubbles: true }));
            // the click a finger or the mouse makes (a keyboard's has detail 0)
            const tap = (element: HTMLElement) => element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
            // a tap: down, up and the click that comes with it make one chip
            press(chip, 'pointerdown');
            press(chip, 'pointerup');
            tap(chip);
            vi.runAllTimers();
            expect(chip.dataset.n).toBe('×1');
            // on an iPhone the click can come after the game's next timers have run: still one chip (reports#9)
            press(chip, 'pointerdown');
            press(chip, 'pointerup');
            vi.runAllTimers();
            tap(chip);
            expect(chip.dataset.n).toBe('×2');
            click('#roulette [data-stake="undo"]');
            expect(chip.dataset.n).toBe('×1');
            // held: one at once, then on its own after a moment, coming quicker
            press(chip, 'pointerdown');
            expect(chip.dataset.n).toBe('×2');
            vi.advanceTimersByTime(HOLD.wait - 1);
            expect(chip.dataset.n).toBe('×2');
            vi.advanceTimersByTime(1);
            expect(chip.dataset.n).toBe('×3');
            vi.advanceTimersByTime(HOLD.first + HOLD.first * 0.85);
            expect(chip.dataset.n).toBe('×5');
            press(chip, 'pointerup');
            tap(chip);
            vi.advanceTimersByTime(5000);
            expect(chip.dataset.n).toBe('×5');
            // held till there's no cash for another: $25 + 19 × $100 is all $2,000
            press(chip, 'pointerdown');
            vi.advanceTimersByTime(10_000);
            expect(elementById('spin').textContent).toBe('Spin · $1,925 on Red');
            expect(greyed(chip)).toBe(true);
            press(chip, 'pointerup');

            expect(undo.dataset.hold).toBe('Hold');
            press(undo, 'pointerdown');
            press(undo, 'pointerup');
            tap(undo);
            vi.advanceTimersByTime(5000);
            expect(undo.dataset.hold).toBe('Hold');
            expect(elementById('spin').textContent).toBe('Spin · $1,825 on Red');
            press(undo, 'pointerdown');
            expect(elementById('spin').textContent).toBe('Spin · $1,725 on Red');
            vi.advanceTimersByTime(HOLD.wait - 1);
            expect(elementById('spin').textContent).toBe('Spin · $1,725 on Red');
            vi.advanceTimersByTime(1);
            expect(button('#spin').disabled).toBe(true);
            expect(chip.dataset.n).toBeUndefined();
            expect(undo.disabled).toBe(true); // nothing left to take back
            vi.advanceTimersByTime(5000);
            press(undo, 'pointerup');
            tap(undo);
            expect(button('#spin').disabled).toBe(true);
            // learnt: the tag's gone for good, kept on the device
            click('#roulette [data-stake="1"]');
            expect(undo.disabled).toBe(false);
            expect(undo.dataset.hold).toBeUndefined();
            expect(localStorage.getItem('floe-market-hold-undo')).toBe('1');
        }
        finally
        {
            vi.useRealTimers();
        }
    });

    it("clears the whole stake when Undo's key is held down", async () =>
    {
        await at('roulette', 2000);
        // Undo is the roulette panel's 9th numbered button, after red, black, green, the four chips and All in
        const key = (repeat: boolean) =>
            window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', code: 'Digit9', repeat, cancelable: true }));
        click('#roulette [data-stake="3"]');
        click('#roulette [data-stake="3"]');
        expect(elementById('spin').textContent).toBe('Spin · $1,025 on Red');
        expect(button('#roulette .k-keys > [data-stake="undo"]')).toBeTruthy();
        key(false); // a press: one chip back
        expect(elementById('spin').textContent).toBe('Spin · $525 on Red');
        key(true); // and the key's held: the lot
        expect(button('#spin').disabled).toBe(true);
        expect(button('#roulette [data-stake="undo"]').disabled).toBe(true);
    });

    it('has bigger chips in stage 2, and keeps the chips down through the stage-up', async () =>
    {
        const game2 = await at('roulette', 100_000);
        click('#roulette [data-stake="undo"]');
        click('#roulette [data-stake="0"]');
        click('#roulette [data-stake="3"]');
        click('#roulette [data-stake="3"]');
        expect(elementById('spin').textContent).toBe('Spin · $1,005 on Red');
        walkAway(game2);
        game2.unlocks.applyUnlock({ id: 'sushi', silent: true });
        game2.placePlayer(game2.layout.GAMES.roulette.x, game2.layout.GAMES.roulette.z);
        game2.run(0.05);
        game2.play();
        expect([...document.querySelectorAll('#roulette [data-stake]')].map(element => element.textContent)).toEqual(['$50', '$250', '$1k', '$5k', 'All in', 'Undo']);
        expect(elementById('spin').textContent).toBe('Spin · $10,050 on Red');
    });

    it('keeps its board of last numbers in view, between the HUD and the controls, on a computer or a phone', async () =>
    {
        const game2                        = await at('roulette', 100);
        const { Box3, Vector3 }            = await import('three');
        const { camera, scene, slideView } = await import('../src/render');
        const { tableRoom, topOfView }     = await import('../src/ui');
        const rouletteTable                = await import('../src/rouletteTable');
        const kit                          = await import('../src/casinoKit');

        for (const [width2, height2, panel] of [[1024, 768, 200], [390, 844, 250]])
        {
            await resizeTo(width2, height2);
            camera.aspect = width2 / height2;
            camera.updateProjectionMatrix();
            const controls = height2 - panel - 10;
            const pw       = Math.min(width2 * 0.94, 440);
            vi.spyOn(elementById('roulette'), 'getBoundingClientRect').mockReturnValue({ left: (width2 - pw) / 2, top: controls, width: pw, height: panel } as DOMRect);
            game2.run(0.05);
            // the camera where the game puts it, sat at the table
            let value2 = kit.tableView(0.1);

            for (let i = 0; i < 40; i++)
            {
                value2 = kit.tableView(0.1);
            }

            camera.position.copy(value2.eye);
            camera.lookAt(value2.at);
            slideView(tableRoom.x, tableRoom.y);
            scene.updateMatrixWorld();
            camera.updateMatrixWorld();
            const box = new Box3().setFromObject(rouletteTable.lastNumbers()!);

            for (const x of [box.min.x, box.max.x])
            {
                for (const y of [box.min.y, box.max.y])
                {
                    for (const z of [box.min.z, box.max.z])
                    {
                        const point = new Vector3(x, y, z).project(camera);
                        const sx    = (point.x + 1) / 2 * width2;
                        const sy    = (1 - point.y) / 2 * height2;
                        expect(sy).toBeGreaterThan(topOfView(height2));
                        expect(sy).toBeLessThan(controls);
                        expect(sx).toBeGreaterThan(0);
                        expect(sx).toBeLessThan(width2);
                    }
                }
            }
        }
    });

    it('greets a broke player', async () =>
    {
        await at('roulette', 0);
        expect(elementById('rouletteMsg').textContent).toBe('Come back with some cash to play');
    });
});

describe('the blackjack table', () =>
{

    async function table({ money, player, dealer, rest = [] }: { money: number; player: Card[]; dealer: Card[]; rest?: Card[] })
    {
        const game2         = await at('blackjack', money, 'blackjack');
        const { stackShoe } = await import('../src/blackjackTable');
        stackShoe([player[0], dealer[0], player[1], dealer[1], ...rest]);

        return game2;
    }

    const felt   = async () => (await import('../src/blackjackTable')).onFelt();
    const inShoe = async () => (await import('../src/blackjackTable')).inShoe();
    const name   = (x: Card) => rankName(x) + x.suit;
    const says   = async () => (await import('../src/blackjackTable')).dealerSays();

    const DEALT = 3.5;

    const dealt = (game2: Game) => game2.runUntil(() => !elementById('bjActs').hidden || !elementById('bjAsk').hidden, DEALT + 1);

    const STOOD = 2;
    const DRAW  = 1.4;

    const SHUFFLE = 6;
    const LOAD    = 3.5;

    const cutShoe = (cards: Card[], factor: number) =>
    {
        const shoe = Shoe.of([...cards].reverse(), Math.random);
        shoe.cut(factor);

        return shoe.left;
    };

    const slideCut = (factor: number) =>
    {
        const hTMLInputElement = elementById('cutAt') as HTMLInputElement;
        hTMLInputElement.value = String(factor);
        hTMLInputElement.dispatchEvent(new Event('input'));
    };

    it('brings the camera in over the table while the player plays, fitting it above the controls', async () =>
    {
        const game2 = await at('blackjack', 100, 'blackjack');
        const kit   = await import('../src/casinoKit');
        const ui    = await import('../src/ui');
        const rect  = (partial: Partial<DOMRect>) => vi.spyOn(elementById('blackjack'), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 0, height: 0, ...partial } as DOMRect);
        expect(kit.atTable()).toBe(true);
        // along the bottom: the table goes in the middle of the screen above the controls
        rect({ left: 200, top: 568, width: 400, height: 200 });
        let value2 = kit.tableView(0.1);
        expect(value2.k).toBeGreaterThan(0);

        for (let i = 0; i < 40; i++)
        {
            value2 = kit.tableView(0.1);
        }

        expect(value2.k).toBeCloseTo(1, 3);
        expect(value2.eye.y).toBeGreaterThan(value2.at.y + 1);
        expect(value2.eye.z).toBeGreaterThan(value2.at.z); // from the player's side
        expect(ui.tableRoom).toMatchObject({ on: true, x: 0 });
        expect(ui.tableRoom.y).toBeGreaterThan(0);
        const near = value2.eye.distanceTo(value2.at);
        // down the side of a phone held sideways: the table goes to the left, with the camera refitted
        rect({ left: 600, top: 100, width: 400, height: 600 });
        window.dispatchEvent(new Event('resize'));
        await resizeTo(1000, innerHeight);
        value2 = kit.tableView(0.1);
        expect(ui.tableRoom.x).toBeGreaterThan(0);
        expect(value2.eye.distanceTo(value2.at)).not.toBeCloseTo(near, 3);
        walkAway(game2);
        expect(kit.atTable()).toBe(false);

        for (let i = 0; i < 40; i++)
        {
            value2 = kit.tableView(0.1);
        }

        expect(value2.k).toBe(0);
        expect(ui.tableRoom.on).toBe(false);
        // and straight there, for players who prefer less motion
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        game2.placePlayer(game2.layout.GAMES.blackjack.x, game2.layout.GAMES.blackjack.z);
        game2.run(0.05);
        game2.play();
        expect(kit.tableView(0.01).k).toBe(1);
    });

    it('deals a card at a time out of the shoe, turning each over, the dealer\'s second face down', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(7, '♥')], dealer: [makeColor(9), makeColor(8)] });
        expect(elementById('blackjack').hidden).toBe(false);
        expect(elementById('bjMsg').textContent).toBe('Put a stake down and deal');
        expect(elementById('deal').textContent).toBe('Deal · $25');
        click('#deal');
        expect(game2.wallet.money).toBe(75);
        expect((await felt()).chips).toBe(1);
        expect((await felt()).hands).toEqual([[]]);
        game2.run(0.6);
        expect((await felt()).hands).toEqual([['?']]); // on its way, face down
        game2.run(0.5);
        expect((await felt()).hands).toEqual([['10♠']]);
        expect((await felt()).totals).toEqual(['10']);
        expect(elementById('bjActs').hidden).toBe(true);
        game2.run(DEALT - 1.1);
        const item = await felt();
        expect(item.hands).toEqual([['10♠', '7♥']]);
        expect(item.dealer).toEqual(['9♠', '?']);
        expect(item.dealerTotal).toBe('9');
        expect(item.totals).toEqual(['17']);
        expect(elementById('bjMsg').textContent).toBe('You have 17. Hit or stand?');
        expect(elementById('bjActs').hidden).toBe(false);
        expect(elementById('deal').hidden).toBe(true);
    });

    it('pays a win when the player stands on the better hand, turning the hidden card over slowly', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(10), makeColor(7)] });
        click('#deal');
        dealt(game2);
        click('#stand');
        game2.run(0.9);
        expect((await felt()).dealer).toEqual(['10♠', '?']); // still turning
        game2.run(0.5);
        expect((await felt()).dealer).toEqual(['10♠', '7♠']);
        expect(game2.wallet.money).toBe(75);
        game2.run(STOOD - 1.4);
        expect(game2.wallet.money).toBe(125);
        expect(game2.wallet.inFlight).toBe(0);
        expect(elementById('bjMsg').textContent).toBe('19 beats 17: you win $50!');
        expect(elementById('deal').hidden).toBe(false);
        game2.run(1.5);
        expect((await felt()).chips).toBe(0); // paid back to the player
    });

    it('the dealer draws straight off the shoe, burning nothing, and can bust', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(8)], dealer: [makeColor(10), makeColor(6)], rest: [makeColor(9)] });
        click('#deal');
        dealt(game2);
        click('#stand');
        game2.run(1.4);
        expect((await felt()).dealer).toEqual(['10♠', '6♠']);
        game2.run(0.5);
        expect(elementById('bjMsg').textContent).toBe('Dealer draws…');
        expect((await felt()).dealer).toEqual(['10♠', '6♠', '?']);
        game2.run(1);
        expect((await felt()).dealer).toEqual(['10♠', '6♠', '9♠']);
        expect((await felt()).discards).toBe(0);
        game2.run(0.4);
        expect(elementById('bjMsg').textContent).toBe('Dealer busts with 25: you win $50!');
        expect(game2.wallet.money).toBe(125);
    });

    it('sweeps the last hand into the tray at the next deal', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(10), makeColor(7)], rest: [makeColor(5), makeColor(6), makeColor(5), makeColor(6)] });
        click('#deal');
        dealt(game2);
        click('#stand');
        game2.run(STOOD);
        expect((await felt()).discards).toBe(0);
        click('#deal');
        expect(elementById('bjMsg').textContent).toBe('Dealing…');
        game2.run(1);
        expect((await felt()).discards).toBe(4);
    });

    it("keeps the dealer's speech bubble in view over their top hat, on a computer or a phone", async () =>
    {
        const game2 = await at('blackjack', 100, 'blackjack');
        expect(await says()).toBe('Good luck!');
        const { Sprite, Vector3 }          = await import('three');
        const { camera, scene, slideView } = await import('../src/render');
        const { tableRoom }                = await import('../src/ui');
        const kit                          = await import('../src/casinoKit');

        for (const [width2, height2, panel] of [[1024, 768, 200], [800, 600, 200], [844, 390, 170], [390, 844, 250]])
        {
            await resizeTo(width2, height2);
            camera.aspect = width2 / height2;
            camera.updateProjectionMatrix();
            const pw = Math.min(width2 * 0.94, 440);
            vi.spyOn(elementById('blackjack'), 'getBoundingClientRect').mockReturnValue({ left: (width2 - pw) / 2, top: height2 - panel - 10, width: pw, height: panel } as DOMRect);
            let value2 = kit.tableView(0.1);

            for (let i = 0; i < 40; i++)
            {
                value2 = kit.tableView(0.1);
            }

            // the camera where the game puts it, sat at the table, and the bubble sized and placed for it
            const view = () =>
            {
                camera.position.copy(value2.eye);
                camera.lookAt(value2.at);
                slideView(tableRoom.x, tableRoom.y);
                scene.updateMatrixWorld();
                camera.updateMatrixWorld();
            };

            view();
            game2.run(0.02);
            view();
            // the bubble faces the camera: its corners are out along the camera's up and right
            let bubble = null as InstanceType<typeof Sprite> | null;
            scene.traverse(object =>
            {
                if (object instanceof Sprite && object.visible && object.renderOrder === 5)
                {
                    bubble = object;
                }
            });
            const at0   = bubble!.getWorldPosition(new Vector3());
            const up    = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
            const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);

            for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]])
            {
                const vector = at0.clone().addScaledVector(right, x * bubble!.scale.x / 2).addScaledVector(up, y * bubble!.scale.y / 2).project(camera);
                expect(Math.abs(vector.x)).toBeLessThan(1);
                expect(Math.abs(vector.y)).toBeLessThan(1);
            }
        }

        vi.unstubAllGlobals();
    });

    it('shuffles a fresh shoe in front of the player, riffling it three times, then offers them the cut', async () =>
    {
        const game2 = await at('blackjack', 100, 'blackjack');
        expect(elementById('bjMsg').textContent).toBe('A fresh shoe: the dealer shuffles…');
        expect(elementById('deal').hidden).toBe(true);
        expect((await felt()).shuffle).toBe('due');
        game2.run(1.2);
        expect(await felt()).toMatchObject({ shuffle: 'shuffle', stack: 312 }); // the shoe, gathered on the felt
        game2.run(0.5);
        expect(elementById('bjMsg').textContent).toBe('The dealer riffles the cards… (1 of 3)');
        game2.run(1.2);
        expect(elementById('bjMsg').textContent).toBe('The dealer riffles the cards… (2 of 3)');
        expect(elementById('bjCut').hidden).toBe(true);
        game2.run(SHUFFLE - 2.9);
        expect(await felt()).toMatchObject({ shuffle: 'cut', stack: 312, cutCard: true });
        expect(elementById('bjCut').hidden).toBe(false);
        expect([elementById('cutAt').getAttribute('min'), elementById('cutAt').getAttribute('max')]).toEqual(['52', '260']); // a deck in from either end
        expect(elementById('bjMsg').textContent).toBe('Your cut: slide the yellow card into the stack, then cut.');
        expect(await says()).toBe('Your cut!');
        expect(elementById('deal').hidden).toBe(true);
        click('#deal');
        expect(game2.wallet.money).toBe(100); // no dealing till it's cut
    });

    it('cuts where the player puts the cut card, burns the top card, and deals from the one under it', async () =>
    {
        const game2 = await at('blackjack', 100, 'blackjack');
        game2.run(SHUFFLE);
        const before = await inShoe();
        slideCut(100);
        click('#cutBtn');
        expect(await inShoe()).toEqual(cutShoe(before, 100));
        expect(elementById('bjCut').hidden).toBe(true);
        game2.run(LOAD - 0.7);
        expect(elementById('bjMsg').textContent).toBe('The dealer burns the top card…');
        game2.run(0.7);
        expect(await felt()).toMatchObject({ shuffle: '', cutCard: false, discards: 1 });
        expect(await inShoe()).toEqual(cutShoe(before, 100).slice(0, -1));
        expect(elementById('bjMsg').textContent).toBe('Put a stake down and deal');
        expect(elementById('deal').hidden).toBe(false);
        // the card right under the cut card was burned; the deal starts with the one under that, and burns nothing more
        const next = (await inShoe()).slice(-4).reverse();
        expect(next[0]).toEqual(before[before.length - 1 - 101]);
        click('#deal');
        // (the deal itself, not the player's turn after it: a natural has no turn)
        game2.run(DEALT);
        const item = await felt();
        expect(item.hands).toEqual([[name(next[0]), name(next[2])]]);
        expect(item.dealer[0]).toBe(name(next[1]));
        expect(item.discards).toBe(1);
    });
    it('lets the dealer cut if the player walks off mid-shuffle; one that has not started waits for them', async () =>
    {
        let game2 = await at('blackjack', 100, 'blackjack');
        walkAway(game2);
        expect((await felt()).shuffle).toBe('due');
        game2.placePlayer(game2.layout.GAMES.blackjack.x, game2.layout.GAMES.blackjack.z);
        game2.run(0.05);
        game2.play();
        expect(elementById('bjMsg').textContent).toBe('A fresh shoe: the dealer shuffles…');
        game2.run(3);
        walkAway(game2);
        game2.run(GRACE);
        expect(await felt()).toMatchObject({ shuffle: '', stack: 0, cutCard: false, discards: 1 });
        expect(await inShoe()).toHaveLength(311);
        game2.placePlayer(game2.layout.GAMES.blackjack.x, game2.layout.GAMES.blackjack.z);
        game2.run(0.05);
        game2.play();
        expect(elementById('deal').hidden).toBe(false);
        game2 = await at('blackjack', 0, 'blackjack'); // a broke player isn't shuffled for
        game2.run(SHUFFLE);
        expect((await felt()).shuffle).toBe('due');
    });

    it('finishes the round when the cut card comes out, the dealer slides it across to the player, then shuffles again', async () =>
    {
        const game2 = await at('blackjack', 100, 'blackjack');
        (await import('../src/blackjackTable')).stackShoe([makeColor(10), makeColor(10), makeColor(9), makeColor(7)], 50);
        click('#deal');
        dealt(game2);
        click('#stand');
        game2.run(STOOD);
        expect(elementById('bjMsg').textContent).toBe('19 beats 17: you win $50!');
        expect(await felt()).toMatchObject({ cutCard: true, presenting: true, shuffle: 'due' });
        expect(elementById('deal').hidden).toBe(true);
        game2.run(1.6);
        expect(await says()).toBe('Cut card!'); // across the felt, by the player
        expect(await felt()).toMatchObject({ cutCard: true, presenting: true, shuffle: 'due' });
        game2.run(1.8);
        expect(elementById('bjMsg').textContent).toBe("The cut card's out: the dealer shuffles…");
        game2.run(1);
        expect(await felt()).toMatchObject({ hands: [[]], dealer: [], discards: 0, cutCard: false });
        game2.run(SHUFFLE);
        expect((await felt()).shuffle).toBe('cut');
        click('#cutBtn');
        game2.run(LOAD);
        expect(await inShoe()).toHaveLength(311);
        expect(elementById('deal').hidden).toBe(false);
    });
    it('doubles on 10 or 11 with the card face down, turned over once the dealer is done', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(5), makeColor(6)], dealer: [makeColor(10), makeColor(6)], rest: [makeColor(10), makeColor(2)] });
        click('#deal');
        dealt(game2);
        click('#double');
        expect(game2.wallet.money).toBe(50);
        expect(elementById('bjActs').hidden).toBe(true);
        game2.run(0.8);
        expect(await felt()).toMatchObject({ hands: [['5♠', '6♠', '?']], totals: ['11 + ?'] });
        game2.run(STOOD + DRAW - 0.1);
        expect((await felt()).dealer).toEqual(['10♠', '6♠', '2♠']); // the dealer plays first
        expect(elementById('bjMsg').textContent).toBe('Your double card…');
        expect((await felt()).hands).toEqual([['5♠', '6♠', '?']]);
        game2.run(0.6);
        expect(await felt()).toMatchObject({ hands: [['5♠', '6♠', '10♠']], totals: ['21'] });
        game2.run(0.4);
        expect(elementById('bjMsg').textContent).toBe('21 beats 18: you win $100!');
        expect(game2.wallet.money).toBe(150);
    });
    it('hits, stands by itself on 21, and shows soft totals', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(1), makeColor(6)], dealer: [makeColor(10), makeColor(8)], rest: [makeColor(4)] });
        click('#deal');
        dealt(game2);
        expect(elementById('bjMsg').textContent).toBe('You have soft 17. Hit or stand?');
        expect((await felt()).totals).toEqual(['soft 17']);
        click('#hit');
        expect(elementById('bjActs').hidden).toBe(true);
        game2.run(0.8 + STOOD);
        expect(elementById('bjMsg').textContent).toBe('21 beats 18: you win $50!');
    });
    it('holds the hand for a player who walks away mid-hand, then stands and settles if they stay away', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(10), makeColor(7)] });
        click('#deal');
        game2.run(0.5);
        walkAway(game2);
        expect(elementById('blackjack').hidden).toBe(true);
        expect(await says()).toBe("I'll wait!");
        game2.run(GRACE - 0.5);
        expect(game2.wallet.money).toBe(75);
        expect((await felt()).dealer).toEqual(['10♠', '?']);
        game2.run(0.5);
        expect(game2.wallet.money).toBe(125);
        expect((await felt()).dealer).toEqual(['10♠', '7♠']);
    });

    it('lets a player who stepped off by mistake come back and play on', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(6)], dealer: [makeColor(10), makeColor(7)], rest: [makeColor(4)] });
        click('#deal');
        dealt(game2);
        const pad = game2.layout.GAMES.blackjack;
        game2.placePlayer(pad.x, pad.z + 1.2);
        game2.run(0.05); // a step back off the pad, still aboard
        expect(elementById('blackjack').hidden).toBe(true);
        game2.run(GRACE - 1);
        game2.placePlayer(pad.x, pad.z);
        game2.run(0.05);
        expect(await says()).toBe('Welcome back!');
        expect(elementById('bjMsg').textContent).toBe('You have 16. Hit or stand?');
        game2.run(GRACE); // nobody's waiting any more: the hand's still theirs
        click('#hit');
        game2.run(0.8);
        click('#stand');
        game2.run(STOOD);
        expect(elementById('bjMsg').textContent).toBe('20 beats 17: you win $50!');
    });

    it('saves what standing would win, mid-hand', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(10), makeColor(7)] });
        click('#deal');
        game2.saveMod.save();
        expect(saved()).toBe(125);
        dealt(game2);
        click('#stand');
        game2.saveMod.save();
        expect(saved()).toBe(125);
    });

    it('splits a pair into two hands, played in turn, with doubling after the split', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(8), makeColor(8, '♥')], dealer: [makeColor(10), makeColor(7)], rest: [makeColor(3), makeColor(10), makeColor(10)] });
        click('#deal');
        dealt(game2);
        expect(button('#split').hidden).toBe(false);
        click('#split');
        expect(game2.wallet.money).toBe(50);
        expect((await felt()).chips).toBe(2);
        game2.run(2);
        let item = await felt();
        expect(item.hands).toEqual([['8♠', '3♠'], ['8♥', '10♠']]);
        expect(item.totals).toEqual(['11', '18']);
        expect(item.active).toBe(0);
        expect(elementById('bjMsg').textContent).toBe('Hand 1: 11. Hit or stand?');
        expect(button('#split').hidden).toBe(true);
        click('#double'); // 21 on the first hand, face down
        expect(game2.wallet.money).toBe(25);
        game2.run(0.8);
        item = await felt();
        expect(item.active).toBe(1);
        expect(item.hands[0]).toEqual(['8♠', '3♠', '?']);
        click('#stand');
        game2.run(STOOD);
        expect(elementById('bjMsg').textContent).toBe('Your double card…');
        game2.run(1);
        expect((await felt()).hands[0]).toEqual(['8♠', '3♠', '10♠']);
        expect(elementById('bjMsg').textContent).toBe('Dealer has 17: hand 1 wins, hand 2 wins. $150 back.');
        expect(game2.wallet.money).toBe(175);
    });
    it("won't double or split what the player can't cover", async () =>
    {
        const game2 = await table({ money: 40, player: [makeColor(8), makeColor(8)], dealer: [makeColor(10), makeColor(7)] });
        click('#deal');
        dealt(game2);
        expect(button('#split').hidden).toBe(true);
        expect(greyed(button('#double'))).toBe(true);
        click('#double');
        expect(game2.wallet.money).toBe(15);
    });

    it('offers insurance on an ace, which pays 2 to 1 when the dealer has blackjack', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(1), makeColor(13)] });
        click('#deal');
        dealt(game2);
        expect(elementById('bjMsg').textContent).toBe('Dealer shows an ace. Insurance for $12?');
        expect(elementById('insureYes').textContent).toBe('Insure · $12');
        expect(await says()).toBe('Insurance?');
        expect(elementById('bjAsk').hidden).toBe(false);
        expect(elementById('bjActs').hidden).toBe(true);
        click('#insureYes');
        expect(game2.wallet.money).toBe(63);
        expect((await felt()).insurance).toBe(true);
        game2.run(STOOD);
        expect(elementById('bjMsg').textContent).toBe('Dealer has blackjack: insurance pays $36.');
        expect(game2.wallet.money).toBe(99);
    });
    it('offers even money on a blackjack against an ace', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(1), makeColor(13)], dealer: [makeColor(1), makeColor(9)] });
        click('#deal');
        dealt(game2);
        expect(elementById('bjMsg').textContent).toBe('Blackjack! Take even money?');
        expect(elementById('insureYes').textContent).toBe('Even money');
        expect(await says()).toBe('Even money?');
        click('#insureYes');
        game2.run(STOOD);
        expect(elementById('bjMsg').textContent).toBe('Even money: you win $50!');
        expect(await says()).toBe('Blackjack!');
        expect(game2.wallet.money).toBe(125);
    });
    it('walking off at the insurance offer turns it down and stands', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(9)], dealer: [makeColor(1), makeColor(7)] });
        click('#deal');
        dealt(game2);
        walkAway(game2);
        game2.run(GRACE);
        expect(game2.wallet.money).toBe(125);
    });

    it('the dealer greets the player once a visit, and calls a bust', async () =>
    {
        const game2 = await table({ money: 100, player: [makeColor(10), makeColor(6)], dealer: [makeColor(10), makeColor(5)], rest: [makeColor(13)] });
        expect(await says()).toBe('Good luck!');
        game2.run(3);
        expect(await says()).toBe('');
        const { GAMES } = game2.layout;
        game2.placePlayer(GAMES.slots.x, GAMES.slots.z);
        game2.run(0.05); // still aboard
        game2.placePlayer(GAMES.blackjack.x, GAMES.blackjack.z);
        game2.run(0.05);
        game2.play();
        expect(await says()).toBe('');
        click('#deal');
        dealt(game2);
        click('#hit');
        game2.run(0.8);
        expect(await says()).toBe('Bust!');
        walkAway(game2);
        game2.run(3); // off the boat: a new visit
        game2.placePlayer(GAMES.blackjack.x, GAMES.blackjack.z);
        game2.run(0.05);
        game2.play();
        expect(await says()).toBe('Good luck!');
    });

    it('greets a broke player', async () =>
    {
        await at('blackjack', 0, 'blackjack');
        expect(elementById('bjMsg').textContent).toBe('Come back with some cash to play');
        expect(greyed(button('#deal'))).toBe(true);
    });
});

describe('the slot machine', () =>
{

    const rigReels = (...stops: number[]) =>
    {
        const mock = vi.spyOn(Math, 'random');
        stops.forEach(stop => mock.mockReturnValueOnce((stop + 0.5) / 20));
    };

    it('lists what pays, and opens when the player steps on its pad', async () =>
    {
        const game2 = await at('slots', 100, 'slots');
        expect(elementById('slots').hidden).toBe(false);
        expect(elementById('slotsMsg').textContent).toBe('Pick a stake and pull');
        expect(elementById('pull').textContent).toBe('Pull · $25');
        expect(elementById('pays').textContent).toContain('777 ×100');
        expect(elementById('pays').textContent).toContain('🍒🍒 ×2');
        walkAway(game2);
        expect(elementById('slots').hidden).toBe(true);
    });

    it('spins the reels, stops them left to right, and pays the jackpot', async () =>
    {
        const game2 = await at('slots', 100, 'slots');
        rigReels(8, 8, 8);
        click('#pull');
        expect(game2.wallet.money).toBe(75);
        expect(elementById('pull').textContent).toBe('Spinning…');
        game2.run(1.5);
        expect(game2.wallet.money).toBe(75);
        game2.run(0.5);
        expect(game2.wallet.money).toBe(75 + 2500);
        expect(elementById('slotsMsg').textContent).toBe('Jackpot! You win $2,500!');
        expect((await import('../src/slotMachine')).signSays()).toBe('JACKPOT!');
    });
    it('plays the spin out if the player walks away mid-spin, and saves a win still spinning', async () =>
    {
        const game2 = await at('slots', 100, 'slots');
        rigReels(4, 11, 17); // three fish
        click('#pull');
        game2.run(2);
        expect((await import('../src/slotMachine')).signSays()).toBe('🐟🐟🐟!');
        rigReels(4, 11, 17);
        click('#pull');
        game2.saveMod.save();
        expect(saved()).toBe(700 - 25 + 625);
        walkAway(game2);
        expect((await import('../src/slotMachine')).signSays()).toBe('Still spinning!');
        expect(game2.wallet.money).toBe(675);
        game2.run(2);
        expect(game2.wallet.money).toBe(1300);
    });

    it('greets a broke player', async () =>
    {
        await at('slots', 0, 'slots');
        expect(elementById('slotsMsg').textContent).toBe('Come back with some cash to play');
        expect(greyed(button('#pull'))).toBe(true);
    });
});
