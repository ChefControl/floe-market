// The casino boat: the boat and the way out to it, and each game as the player plays it. A roulette
// round's rules, money and result messages are in roulette.test.ts, a slots round's in slots.test.ts, and blackjack's
// (the shoe too) in blackjack.test.ts; these tests are about what the player sees at the table.
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';
import { $, click, button, greyed, rig, at, walkAway } from './casinoFixtures';

describe('the casino boat', () => {
  it('comes with the roulette tile: a quay through a gap in the fence, a gangway aboard and stairs up', async () => {
    const g = await loadGame();
    const p = g.player.position!, { SHIP, DECKS, UPPER } = g.layout, { FY } = g.util;
    g.placePlayer(-12, -5.5);
    g.run(0.05);
    expect(p.x).toBeCloseTo(-7.4); // the fence
    expect(g.world.quayLogs.every(l => l.visible)).toBe(true);
    g.unlocks.applyUnlock('roulette');
    expect(g.world.quayLogs.some(l => l.visible)).toBe(false);
    g.run(13); // (sailing in)
    const stairs = DECKS.stairs, mid = SHIP.x + (stairs.x0 + stairs.x1) / 2;
    // the quay, the gangway, the foredeck at the foot of the stairs, halfway up them, and the upper deck
    for (const [x, z, y] of [
      [-12, -5.8, FY], [SHIP.x + DECKS.gangway, -6.9, FY], [SHIP.x + stairs.x1 + 0.3, SHIP.z, FY],
      [mid, SHIP.z, (FY + UPPER) / 2], [SHIP.x - 2.1, SHIP.z + 1.9, UPPER],
    ]) {
      g.placePlayer(x, z);
      g.run(0.5);
      expect([p.x, p.z]).toEqual([x, z]);
      expect(p.y).toBeCloseTo(y, 2);
    }
    // the main deck under the upper deck is the cabin: nobody walks in there
    g.placePlayer(SHIP.x - 1, SHIP.z + SHIP.beam - 0.3);
    p.y = FY;
    g.run(0.05);
    expect(p.z).toBeLessThan(SHIP.z + SHIP.beam - 0.4);
  });

  it('has a ticket booth and crates on the quay that the player walks round', async () => {
    const g = await loadGame({ tiles: bought('roulette') });
    const p = g.player.position!;
    g.placePlayer(-12.6, -4.35);
    g.run(0.05);
    expect(Math.abs(p.x + 12.6) > 0.9 || Math.abs(p.z + 4.85) > 0.7).toBe(true);
  });

  it('puts its other games up for sale on its deck', async () => {
    const g = await loadGame({ tiles: bought('pack', 'turret') });
    const extras = () => g.unlocks.visibleTiles().map(t => t.id).filter(id => id === 'slots' || id === 'blackjack');
    expect(extras()).toEqual([]);
    g.unlocks.applyUnlock('roulette');
    expect(extras()).toEqual([]); // not while it's sailing in: their tiles are on its deck
    g.run(13);
    expect(extras()).toEqual(['slots', 'blackjack']);
    const tile = g.unlocks.tiles.find(t => t.id === 'blackjack')!;
    expect([tile.x, tile.z]).toEqual([g.layout.GAMES.blackjack.x, g.layout.GAMES.blackjack.z]);
    g.unlocks.applyUnlock('blackjack');
    g.unlocks.applyUnlock('slots');
    expect(extras()).toEqual([]);
  });

  it("doesn't let the player walk through the tables and machines", async () => {
    const g = await at('roulette', 0, 'blackjack', 'slots');
    const p = g.player.position!;
    // walking straight at each from its pad, the player stops at its front instead of reaching the back wall
    const { SHIP } = g.layout;
    for (const k of ['roulette', 'blackjack', 'slots'] as const) {
      g.placePlayer(g.layout.GAMES[k].x, g.layout.GAMES[k].z);
      for (let i = 0; i < 60; i++) { p.z -= 0.05; g.run(1 / 60); }
      expect(p.z).toBeGreaterThan(SHIP.z - SHIP.beam + 1.2);
    }
  });

  it('sails in from the open sea and moors at the quay, the camera following it in', async () => {
    const g = await loadGame({ tiles: bought('pack', 'turret') });
    const tile = g.unlocks.tiles.find(t => t.id === 'roulette')!;
    expect(tile.x).toBeLessThan(-6);
    const { view } = g.stage, { SHIP, casinoBoat, onHarbor } = g.layout, focus = view.focus.clone();
    g.placePlayer(tile.x, tile.z);
    g.unlocks.applyUnlock('roulette');
    const [quay, gangway, boat] = g.casino.casinoPieces();
    // the quay's there at once, the ship out at sea to the north-west, and no way aboard yet
    expect(quay.visible && boat.visible).toBe(true);
    expect(boat.position.x).toBeLessThan(SHIP.x - 10);
    expect(boat.position.z).toBeLessThan(SHIP.z - 10);
    expect(casinoBoat.docked).toBe(false);
    expect(onHarbor({ x: SHIP.x + 6.1, z: -6.9 })).toBe(false); // the gangway's foot
    g.run(1);
    expect(view.k).toBe(1);
    expect(view.close).toBeGreaterThan(1); // further out, to see the sea round it
    expect(Math.hypot(view.focus.x - boat.position.x, view.focus.z - boat.position.z)).toBeLessThan(2);
    g.run(10.5);
    // lined up off the quay, edging onto it, the camera still on it
    expect(boat.position.x).toBeCloseTo(SHIP.x);
    expect(boat.position.z).toBeLessThan(SHIP.z);
    expect(boat.rotation.y).toBe(0);
    expect(view.k).toBe(1);
    expect(casinoBoat.docked).toBe(false);
    g.run(1.5);
    expect([boat.position.x, boat.position.z]).toEqual([SHIP.x, SHIP.z]);
    expect(gangway.children.every(o => o.visible && o.scale.z === 1)).toBe(true);
    expect(casinoBoat.docked).toBe(true);
    expect(onHarbor({ x: SHIP.x + 6.1, z: -6.9 })).toBe(true);
    g.run(1);
    expect(view.k).toBe(0);
    expect(view.close).toBe(1);
    expect(view.focus.equals(focus)).toBe(true);
  });

  it('hands the camera back when the player walks, and sails in all the same', async () => {
    const g = await loadGame({ tiles: bought('pack', 'turret') });
    const { view } = g.stage, { SHIP, casinoBoat } = g.layout;
    g.unlocks.applyUnlock('roulette');
    g.run(2);
    expect(view.k).toBe(1);
    g.press('d'); g.run(1); g.press('d', 'keyup');
    expect(view.k).toBe(0);
    g.run(11);
    expect(casinoBoat.docked).toBe(true);
    expect(g.casino.casinoPieces()[2].position.x).toBe(SHIP.x);
    expect(view.k).toBe(0);
  });

  it('is moored when a game saved mid-arrival is loaded, and through the stage-up', async () => {
    const g = await loadGame({ tiles: bought('pack', 'turret') });
    g.unlocks.applyUnlock('roulette');
    g.run(3);
    g.saveMod.save();
    const back = await loadGame(localStorage.getItem('floe-market-v1')!);
    const { SHIP, casinoBoat } = back.layout, boat = back.casino.casinoPieces()[2];
    expect([boat.position.x, boat.position.z, boat.rotation.y]).toEqual([SHIP.x, SHIP.z, 0]);
    expect(casinoBoat.docked).toBe(true);
    back.run(0.1);
    expect(back.stage.view.k).toBe(0); // no show
    // bought just before the stage-up: the stage-up's show finds it moored
    const up = await loadGame({ tiles: bought('pack', 'turret', 'runner', 'boots', 'sled', 'runner2', 'net') });
    up.unlocks.applyUnlock('roulette');
    up.run(2);
    up.unlocks.applyUnlock('sushi');
    up.run(0.1);
    expect(up.layout.casinoBoat.docked).toBe(true);
    expect(up.casino.casinoPieces()[2].position.x).toBe(up.layout.SHIP.x);
  });

  it('comes in at once for players who prefer less motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const g = await loadGame();
    g.unlocks.applyUnlock('roulette');
    expect(g.casino.casinoPieces().every(o => o.visible)).toBe(true);
    expect(g.stage.view.k).toBe(0);
  });

  it('dresses everyone aboard for indoors all year: no winter scarf', async () => {
    const g = await loadGame({ tiles: bought('roulette', 'blackjack', 'slots'), season: 0 });
    const { Person } = await import('../src/characters'), { current } = await import('../src/season');
    expect(current()).toBe('winter');
    const aboard: InstanceType<typeof Person>[] = [];
    g.render.scene.traverse(o => { if (o instanceof Person && g.layout.aboard(o.getWorldPosition(o.position.clone()))) aboard.push(o); });
    // the croupier, the dealer, the bartenders, the waiter and the guests (at the bar, the slots and in the hot tub)
    expect(aboard.length).toBeGreaterThanOrEqual(10);
    expect(aboard.every(p => p.season === 'spring')).toBe(true);
  });

  it('draws everyone aboard who stays put merged with the yacht, not one by one: all but the waiter', async () => {
    const g = await loadGame({ tiles: bought('roulette', 'blackjack', 'slots') });
    const { Person } = await import('../src/characters');
    const aboard: InstanceType<typeof Person>[] = [];
    g.render.scene.traverse(o => { if (o instanceof Person && g.layout.aboard(o.getWorldPosition(o.position.clone()))) aboard.push(o); });
    const walking = aboard.filter(p => !p.still);
    expect(walking).toHaveLength(1); // the waiter, with his tray
    expect(walking[0].userData.noBatch).toBe(true);
    const still = aboard.filter(p => p.still);
    expect(still.length).toBeGreaterThanOrEqual(10);
    expect(still.every(p => !p.userData.noBatch)).toBe(true);
    // and they hold still while they stand: no breathing
    g.run(2);
    expect(still.every(p => p.body.scale.y === 1)).toBe(true);
  });

  it('walls its upper deck in as a salon, whose roof lifts and near walls fade while the player is inside', async () => {
    const g = await at('roulette', 100);
    const salon = await import('../src/casinoSalon');
    g.run(1);
    expect(salon.salonView().roof).toBeLessThan(0.05);
    walkAway(g); g.run(1);
    expect(salon.salonView().roof).toBe(1);
    // and everything stays up for the stage-up's show
    g.placePlayer(g.layout.GAMES.roulette.x, g.layout.GAMES.roulette.z); g.run(0.05);
    salon.updSalon(1, g.player.position!, true);
    expect(salon.salonView().roof).toBe(1);
  });

  it('is full of guests playing the machines; one by the tables cheers when the player wins', async () => {
    const g = await at('roulette', 100);
    const salon = await import('../src/casinoSalon');
    expect(salon.salonView().guests).toBeGreaterThan(5);
    rig(32);
    click('#spin');
    g.run(6);
    expect(salon.salonView().fan).toMatch(/Nice!|Wow!|Lucky!/);
    g.run(20); // the guests at the machines play away
  });

  it('keeps the player out of the bar along the stern and the row of machines by the door', async () => {
    const g = await at('roulette', 100);
    const { SHIP, SALON } = g.layout, p = g.player.position!;
    // walking aft from the roulette table's end, the player stops at the stools
    g.placePlayer(SHIP.x - 5.5, SHIP.z + 0.5); g.run(0.05);
    for (let i = 0; i < 60; i++) { p.x -= 0.05; g.run(1 / 60); }
    expect(p.x).toBeGreaterThan(SHIP.x + SALON.x0 + 1.4);
    // and walking from the door towards the back wall, at the guests playing the machines
    g.placePlayer(SHIP.x + SALON.x1 - 0.7, SHIP.z - 0.3); g.run(0.05);
    for (let i = 0; i < 60; i++) { p.z -= 0.05; g.run(1 / 60); }
    expect(p.z).toBeGreaterThan(SHIP.z - 1.2);
  });

  it('pours the player a glass of champagne from the waiter, close up', async () => {
    const g = await at('roulette', 1000);
    const salon = await import('../src/casinoSalon');
    const kit = await import('../src/casinoKit');
    const { SHIP } = g.layout, p = g.player.position!, panel = document.getElementById('bubbly')!;
    const waiter = () => salon.salonView().staff[1];
    g.run(0.5);
    expect(panel.hidden).toBe(true);
    // walking up to the waiter (he doesn't block the way) stops him and offers a glass
    const w = waiter().clone(), on = [SHIP.x + w.x, SHIP.z + w.z];
    g.placePlayer(on[0], on[1]); g.run(0.05);
    expect([p.x, p.z]).toEqual(on);
    g.placePlayer(SHIP.x + w.x + 0.6, SHIP.z + w.z - 0.5); g.run(0.5);
    expect(panel.hidden).toBe(false);
    expect(document.getElementById('sip')!.textContent).toBe('Champagne · $25');
    const was = waiter().x;
    g.run(1);
    expect(waiter().x).toBe(was);
    // buying it takes the price and brings the camera in; the waiter takes a glass too and they clink: a toast
    click('#sip');
    expect(g.wallet.money).toBe(975);
    expect(kit.atTable()).toBe(true);
    g.run(1.5);
    expect(salon.salonView()).toMatchObject({ drinking: true, waiter: 'To Lady Luck!', says: 'Cheers!' });
    click('#sip');
    expect(g.wallet.money).toBe(975);
    // then the player drinks it, the glass tipped at their lips, and it goes back on the tray
    const arm = g.player.g.arms[0];
    g.run(1);
    expect(arm.rotation.x).toBeLessThan(-1.5);
    g.run(3);
    expect(salon.salonView().drinking).toBe(false);
    expect(kit.atTable()).toBe(false);
    g.run(1.5);
    expect(salon.salonView().says).toBe('Hic!');
    // with no money left for one, the button's greyed out; walking off closes it and the waiter carries on
    g.wallet.money = 10; g.run(0.1);
    expect(greyed(document.getElementById('sip') as HTMLButtonElement)).toBe(true);
    walkAway(g); g.run(2);
    expect(panel.hidden).toBe(true);
    expect(waiter().x).not.toBe(was);
  });

  it('makes the player tipsy after one glass too many: they zigzag and the camera sways for a few seconds', async () => {
    const g = await at('roulette', 1000);
    const salon = await import('../src/casinoSalon');
    const { tipsy } = await import('../src/casinoKit');
    const { SHIP } = g.layout, p = g.player.position!, w = salon.salonView().staff[1];
    g.placePlayer(SHIP.x + w.x + 0.6, SHIP.z + w.z - 0.5); g.run(0.2);
    for (let i = 0; i < 2; i++) { click('#sip'); g.run(5.5); }
    expect(tipsy.t).toBe(0);
    expect(document.getElementById('bubblyMsg')!.textContent).toBe('Steady now… 🥂');
    click('#sip'); g.run(5.3);
    expect(tipsy.t).toBeGreaterThan(3);
    expect(salon.salonView().says).toBe('Hic!');
    // holding one way, they weave from side to side: how far their heading swings
    const walk = () => {
      g.placePlayer(SHIP.x - 2, SHIP.z + 1.2); g.run(0.05);
      const heads: number[] = [];
      g.press('d');
      for (let i = 0; i < 30; i++) {
        const x = p.x, z = p.z;
        g.run(1 / 30);
        heads.push(Math.atan2(p.z - z, p.x - x));
      }
      g.press('d', 'keyup');
      return Math.max(...heads) - Math.min(...heads);
    };
    expect(walk()).toBeGreaterThan(0.8);
    g.run(5);
    expect(tipsy.t).toBe(0);
    expect(walk()).toBeLessThan(0.01);
  });

  it('leaves the glass with the waiter if the player walks off mid-drink', async () => {
    const g = await at('roulette', 1000);
    const salon = await import('../src/casinoSalon');
    const kit = await import('../src/casinoKit');
    const { SHIP } = g.layout, w = salon.salonView().staff[1];
    g.placePlayer(SHIP.x + w.x + 0.6, SHIP.z + w.z - 0.5); g.run(0.2);
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' }));
    expect(salon.salonView().drinking).toBe(true);
    g.placePlayer(SHIP.x, SHIP.z); g.run(0.1);
    expect(salon.salonView().drinking).toBe(false);
    expect(kit.atTable()).toBe(false);
  });

  it('has a restroom in the corner by the door, where a player who lost at the games can go and cry', async () => {
    const g = await at('roulette', 100);
    const room = await import('../src/casinoRestroom');
    const kit = await import('../src/casinoKit');
    const { SHIP, GAMES } = g.layout, p = g.player.position!, { pad } = room.restroomView();
    const toPad = () => { g.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z); g.run(0.1); };
    // nothing lost, nothing to cry about
    toPad();
    expect($('tears').hidden).toBe(false);
    expect($('tearsMsg').textContent).toBe('Nothing to cry about… yet');
    expect(button('#cry').disabled).toBe(true);
    // a round lost at roulette
    g.placePlayer(GAMES.roulette.x, GAMES.roulette.z); g.run(0.05); g.play();
    expect($('tears').hidden).toBe(true);
    rig(0);
    click('#spin'); g.run(7);
    expect(g.wallet.money).toBe(75);
    toPad();
    expect($('tearsMsg').textContent).toBe('Down $25 😢');
    // in they go, the camera coming in after them, and they sit on the lid and sob as the door shuts
    click('#cry');
    expect(kit.atTable()).toBe(true);
    expect(button('#cry').disabled).toBe(true);
    g.run(1.6);
    expect(p.x).toBeGreaterThan(SHIP.x + room.STALL.x0);
    const said = new Set<string>();
    for (let i = 0; i < 40; i++) { g.run(0.1); said.add(room.restroomView().says); }
    expect(room.restroomView()).toMatchObject({ crying: true, door: 0 });
    expect(g.player.g.legs[0].rotation.x).toBeCloseTo(-1.45);
    expect(room.restroomView().tears).toBeGreaterThan(0);
    expect(room.restroomView().puddle).toBeGreaterThan(0.3);
    expect(said).toContain('My $25…');
    // pressing does nothing while they're in there, but moving would get them out early (another test)
    expect($('tearsMsg').textContent).toBe('Let it all out… 😢');
    // then they come out onto the pad feeling better, with nothing left to cry about
    g.run(5.5);
    expect(room.restroomView().crying).toBe(false);
    expect(kit.atTable()).toBe(false);
    expect([p.x, p.z]).toEqual([SHIP.x + pad.x, SHIP.z + pad.z]);
    expect(room.restroomView().says).toBe('Much better.');
    expect($('tearsMsg').textContent).toBe('Nothing to cry about… yet');
    expect(button('#cry').disabled).toBe(true);
    // and the puddle dries
    g.run(30);
    expect(room.restroomView().puddle).toBe(0);
    walkAway(g);
    expect($('tears').hidden).toBe(true);
  });

  it('counts what the player is down since their last cry, which a win takes back off, and moving cuts a cry short', async () => {
    const g = await at('roulette', 1000);
    const room = await import('../src/casinoRestroom');
    const { losses, tally } = await import('../src/casinoKit');
    tally({ take: 100 }); tally({ pay: 40 });
    expect(losses.down).toBe(60);
    tally({ take: 50, owed: 100 }); tally({ pay: 200 });
    expect(losses.down).toBe(0);
    tally({ take: 30 });
    const { SHIP } = g.layout, p = g.player.position!, { pad } = room.restroomView();
    g.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z); g.run(0.1);
    expect($('tearsMsg').textContent).toBe('Down $30 😢');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' }));
    expect(room.restroomView().crying).toBe(true);
    expect(losses.down).toBe(0);
    g.run(3);
    const x = p.x;
    g.press('a'); g.run(0.1);
    expect(p.x).toBeGreaterThan(x - 0.3); // held: getting up off the lid, not walking off
    g.run(2.2);
    expect(room.restroomView().crying).toBe(false);
    g.run(0.2);
    expect(p.x).toBeLessThan(SHIP.x + pad.x); // walking off
    g.press('a', 'keyup');
  });

  it("keeps the player out of the restroom stall, and the waiter's offer away from its door", async () => {
    const g = await at('roulette', 1000);
    const room = await import('../src/casinoRestroom');
    const salon = await import('../src/casinoSalon');
    const { SHIP } = g.layout, p = g.player.position!, { pad } = room.restroomView();
    g.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z); g.run(0.05);
    for (let i = 0; i < 60; i++) { p.x += 0.05; g.run(1 / 60); }
    expect(p.x).toBeLessThan(SHIP.x + room.STALL.x0 - 0.2);
    // standing on its pad, the waiter comes along to the end of his beat close by, but only the restroom's panel opens
    g.placePlayer(SHIP.x + pad.x, SHIP.z + pad.z);
    let closest = Infinity;
    for (let i = 0; i < 200; i++) {
      g.run(0.1);
      const w = salon.salonView().staff[1];
      closest = Math.min(closest, Math.hypot(SHIP.x + w.x - p.x, SHIP.z + w.z - p.z));
      expect($('bubbly').hidden).toBe(true);
      expect(w.x).toBeLessThan(room.STALL.x0 - 0.5);
    }
    expect(closest).toBeLessThan(1.2);
    expect($('tears').hidden).toBe(false);
  });

  it('turns its radar on the mast', async () => {
    const g = await loadGame({ tiles: bought('roulette') });
    const salon = await import('../src/casinoSalon');
    const was = salon.salonView().radar;
    g.run(1);
    expect(salon.salonView().radar).toBeGreaterThan(was);
  });

  it("keeps the guests and staff out of the player's way from the door to the games", async () => {
    const g = await at('roulette', 100, 'blackjack', 'slots');
    const salon = await import('../src/casinoSalon');
    const { SHIP, SALON, GAMES } = g.layout, p = g.player.position!;
    // walk in at the door and along the aisle past every pad, with time for the waiter to come and go
    g.placePlayer(SHIP.x + SALON.x1 - 0.4, SHIP.z); g.run(0.05);
    const pads = [GAMES.slots, GAMES.blackjack, GAMES.roulette];
    for (let lap = 0; lap < 3; lap++) {
      for (const pad of pads) {
        for (let i = 0; i < 120 && Math.hypot(p.x - pad.x, p.z - pad.z) > 0.05; i++) {
          const dx = pad.x - p.x, dz = pad.z - p.z, d = Math.hypot(dx, dz), k = Math.min(1, 0.05 / d);
          p.x += dx * k; p.z += dz * k; g.run(1 / 60);
        }
        expect(Math.hypot(p.x - pad.x, p.z - pad.z)).toBeLessThan(0.1);
      }
      g.placePlayer(SHIP.x + SALON.x1 - 0.4, SHIP.z); g.run(1.5);
    }
    // the fan and the waiter keep clear of the way along the pads, from the door to the roulette table
    for (const o of salon.salonView().staff) {
      expect(Math.abs(o.z - (GAMES.roulette.z - SHIP.z)) > 1.2 || o.x < GAMES.roulette.x - SHIP.x - 1.2).toBe(true);
    }
  });
});
