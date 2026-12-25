import { STALL } from '../src/ecs/yachtPlan';
import { describe, expect, it, vi } from 'vitest';
import { moveMoney, type Moves } from '../src/ecs/rounds';
import { at, button, click, elementById, rig, walkAway } from './aboardCasino';
import { bought, loadGame, MARKET } from './helpers';

const UPDATE_ALL = true;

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

    it('has the fish dive out of sight under it, smoothly at its edge, and only while it is there', async () =>
    {
        const game2            = await loadGame({ tiles: bought('pack') });
        const { viewOf }       = await import('../src/fishing');
        const { SHIP }         = game2.layout;
        const { fish: [fish] } = game2.simulation.fishing;

        const heightAt = (x: number, z: number) =>
        {
            Object.assign(fish, { x, z, state: 'swim' });
            game2.run(0.02);

            const { g: group, body } = viewOf(fish);

            return group.position.y + body.position.y;
        };

        const onDeck  = [SHIP.x + 6, SHIP.z] as const;
        const backFin = 0.42;
        expect(heightAt(...onDeck)).toBeGreaterThan(0);
        game2.unlocks.applyUnlock({ id: 'roulette' });
        expect(heightAt(...onDeck)).toBeGreaterThan(0); // still far out at sea
        game2.run(13);
        expect(heightAt(...onDeck) + backFin).toBeLessThan(0);
        expect(heightAt(SHIP.x + SHIP.bow, SHIP.z) + backFin).toBeLessThan(0);
        let before = heightAt(SHIP.x + SHIP.bow + 4, SHIP.z);
        expect(before).toBeGreaterThan(0);

        for (let away = 4; away > 0; away -= 0.05)
        {
            const height = heightAt(SHIP.x + SHIP.bow + away, SHIP.z);
            expect(Math.abs(height - before)).toBeLessThan(0.06);
            before = height;
        }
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

    it('is moored when a game saved mid-arrival is loaded', async () =>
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

    });

    it('is at the quay at once when the restaurant opens while it sails in', async () =>
    {
        const game2    = await loadGame({ tiles: bought(...MARKET) });
        const { SHIP } = game2.layout;
        game2.unlocks.applyUnlock({ id: 'roulette' });
        game2.run(3);
        const boat = game2.casino.casinoPieces()[2];
        expect(boat.position.x).not.toBeCloseTo(SHIP.x);
        game2.unlocks.applyUnlock({ id: 'sushi' });
        game2.run(0.1);
        expect([boat.position.x, boat.position.z]).toEqual([SHIP.x, SHIP.z]);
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
        // and stays inside the walls
        const WALL = 0.07;
        expect(room.restroomView().puddle).toBeLessThan(room.PUDDLE.x - STALL.x0 - WALL);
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

    it('says what the player is down since their last cry, and moving cuts a cry short', async () =>
    {
        const game2       = await at('roulette', 1000);
        const room        = await import('../src/casinoRestroom');
        const { account } = game2.simulation.casino;
        const { losses }  = account;
        const tally       = (moves: Moves) => moveMoney(account, { owed: 0 }, moves);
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

    it("keeps the waiter's card shut for a player at the restroom's door", async () =>
    {
        const game2    = await at('roulette', 1000);
        const room     = await import('../src/casinoRestroom');
        const salon    = await import('../src/casinoSalon');
        const { SHIP } = game2.layout;
        const point    = game2.standing;
        const { pad }  = room.restroomView();
        game2.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
        game2.run(0.05);

        // the waiter comes along to the end of his beat close by, but only the restroom's panel opens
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
});
