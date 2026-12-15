import { describe, expect, it, vi } from 'vitest';
import { $, click, button, greyed, saved, at, walkAway } from './casinoFixtures';

describe('the slot machine', () => {
  /** Makes the next pull stop the reels at these places on the strip. */
  const rigReels = (...stops: number[]) => {
    const m = vi.spyOn(Math, 'random');
    stops.forEach(s => m.mockReturnValueOnce((s + 0.5) / 20));
  };

  it('lists what pays, and opens when the player steps on its pad', async () => {
    const g = await at('slots', 100, 'slots');
    expect($('slots').hidden).toBe(false);
    expect($('slotsMsg').textContent).toBe('Pick a stake and pull');
    expect($('pull').textContent).toBe('Pull · $25');
    expect($('pays').textContent).toContain('777 ×100');
    expect($('pays').textContent).toContain('🍒🍒 ×2');
    walkAway(g);
    expect($('slots').hidden).toBe(true);
  });

  it('spins the reels, stops them left to right, and pays the jackpot', async () => {
    const g = await at('slots', 100, 'slots');
    rigReels(8, 8, 8);
    click('#pull');
    expect(g.wallet.money).toBe(75);
    expect($('pull').textContent).toBe('Spinning…');
    g.run(1.5);
    expect(g.wallet.money).toBe(75);
    g.run(0.5);
    expect(g.wallet.money).toBe(75 + 2500);
    expect($('slotsMsg').textContent).toBe('Jackpot! You win $2,500!');
    expect((await import('../src/slotMachine')).signSays()).toBe('JACKPOT!');
  });
  it('plays the spin out if the player walks away mid-spin, and saves a win still spinning', async () => {
    const g = await at('slots', 100, 'slots');
    rigReels(4, 11, 17); // three fish
    click('#pull');
    g.run(2);
    expect((await import('../src/slotMachine')).signSays()).toBe('🐟🐟🐟!');
    rigReels(4, 11, 17);
    click('#pull');
    g.saveMod.save();
    expect(saved()).toBe(700 - 25 + 625);
    walkAway(g);
    expect((await import('../src/slotMachine')).signSays()).toBe('Still spinning!');
    expect(g.wallet.money).toBe(675);
    g.run(2);
    expect(g.wallet.money).toBe(1300);
  });

  it('greets a broke player', async () => {
    await at('slots', 0, 'slots');
    expect($('slotsMsg').textContent).toBe('Come back with some cash to play');
    expect(greyed(button('#pull'))).toBe(true);
  });
});

it('ignores old table controls and settlements after session replacement',async()=>{
 await at('slots',100,'slots');
 const {gameSession}=await import('../src/ecs/session');
 const {Wallet}=await import('../src/ecs/progress');
 const {updSlots}=await import('../src/slotMachine');
 click('#pull');
 gameSession().stop();
 const fresh=gameSession(), wallet=fresh.world.get(Wallet)!;
 wallet.money=400;
 const prior={...wallet};
 updSlots(3);
 click('#pull');
 expect(wallet).toEqual(prior);
 fresh.stop();
});
