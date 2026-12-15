import { describe, expect, it, vi } from 'vitest';
import { GRACE } from '../src/casinoKit';
import { resizeTo } from './helpers';
import { $, click, button, greyed, saved, at, walkAway, rig } from './casinoFixtures';

describe('the roulette table', () => {
  it('opens when the player steps on its pad', async () => {
    const g = await at('roulette', 100);
    expect($('roulette').hidden).toBe(false);
    expect($('rouletteMsg').textContent).toBe('Pick a colour and spin');
    expect($('spin').textContent).toBe('Spin · $25 on Red');
    walkAway(g);
    expect($('roulette').hidden).toBe(true);
  });

  it('takes the stake, reveals the result after the spin, and pays winners', async () => {
    const g = await at('roulette', 100);
    rig(32); // red
    click('#spin');
    expect(g.wallet.money).toBe(75);
    expect($('spin').textContent).toBe('Spinning…');
    click('[data-bet="black"]'); // no changing the bet mid-spin
    expect(button('[data-bet="red"]').getAttribute('aria-pressed')).toBe('true');
    const t = await import('../src/rouletteTable');
    expect(t.chipsOnFelt()).toBe(1);
    g.run(4);
    expect(g.wallet.money).toBe(75); // not revealed yet
    g.run(2);
    expect(g.wallet.money).toBe(125);
    expect(g.wallet.inFlight).toBe(0);
    expect($('rouletteMsg').textContent).toBe('32 Red: you win $50!');
    expect($('history').textContent).toBe('32');
    expect(Math.abs(t.ballOff())).toBeLessThan(1e-9); // the ball's in pocket 32
    g.run(2);
    expect(t.chipsOnFelt()).toBe(0); // back to the player
  });

  it("won't take bets the player can't cover", async () => {
    const g = await at('roulette', 60);
    expect(greyed(button('#roulette [data-stake="2"]'))).toBe(true);
    click('#roulette [data-stake="all"]');
    expect($('spin').textContent).toContain('$60');
    rig(15); // black: lose it all
    click('#spin');
    g.run(6);
    expect(g.wallet.money).toBe(0);
    expect($('rouletteMsg').textContent).toBe('15 Black: the house wins.');
    expect(button('#spin').disabled).toBe(true);
  });

  it('plays the spin out if the player walks away mid-spin, the croupier calling after them', async () => {
    const g = await at('roulette', 100);
    rig(32);
    click('#spin');
    g.run(0.5);
    walkAway(g);
    expect($('roulette').hidden).toBe(true);
    expect((await import('../src/rouletteTable')).croupierSays()).toBe('Still rolling!');
    expect(g.wallet.money).toBe(75);
    g.run(GRACE);
    expect(g.wallet.money).toBe(125);
  });

  it('saves a win that is still spinning', async () => {
    const g = await at('roulette', 100);
    rig(32);
    click('#spin');
    g.saveMod.save();
    expect(saved()).toBe(125);
  });

  it('the croupier welcomes the player aboard and calls a win on green', async () => {
    const g = await at('roulette', 100);
    const { croupierSays } = await import('../src/rouletteTable');
    expect(croupierSays()).toBe('Welcome aboard!');
    click('[data-bet="green"]');
    rig(0);
    click('#spin');
    g.run(6);
    expect(croupierSays()).toBe('Green!');
  });

  it('adds up the chips the player puts down, for any stake', async () => {
    const g = await at('roulette', 700);
    const chip = (v: string) => button(`#roulette [data-stake="${v}"]`);
    expect($('spin').textContent).toBe('Spin · $25 on Red'); // one $25 chip to start with
    expect(chip('1').dataset.n).toBe('×1');
    click('#roulette [data-stake="undo"]'); // takes the starting chip back
    expect(button('#spin').disabled).toBe(true);
    expect(chip('undo').disabled).toBe(true);
    for (let i = 0; i < 3; i++) click('#roulette [data-stake="2"]');
    click('#roulette [data-stake="1"]');
    expect($('spin').textContent).toBe('Spin · $325 on Red');
    expect([chip('1').dataset.n, chip('2').dataset.n, chip('3').dataset.n]).toEqual(['×1', '×3', undefined]);
    expect(chip('2').getAttribute('aria-pressed')).toBe('true');
    expect(greyed(chip('3'))).toBe(true); // another $500 would be more than the player has
    rig(32); // red
    click('#spin');
    expect(g.wallet.money).toBe(375);
    expect(chip('2').disabled).toBe(true); // no changing it mid-spin
    g.run(6);
    expect(g.wallet.money).toBe(1025);
    expect($('spin').textContent).toBe('Spin · $325 on Red'); // it stays down for the next spin
    // all in, then a chip starts again from that chip
    click('#roulette [data-stake="all"]');
    expect($('spin').textContent).toBe('Spin · $1,025 on Red');
    expect(chip('2').dataset.n).toBeUndefined();
    click('#roulette [data-stake="3"]');
    expect($('spin').textContent).toBe('Spin · $500 on Red');
    expect(chip('all').getAttribute('aria-pressed')).toBe('false');
  });

  it('takes back one change at a time: a chip, or all in, back to what was down before it', async () => {
    await at('roulette', 700);
    const undo = () => click('#roulette [data-stake="undo"]');
    click('#roulette [data-stake="2"]'); click('#roulette [data-stake="2"]');
    expect($('spin').textContent).toBe('Spin · $225 on Red');
    undo();
    expect($('spin').textContent).toBe('Spin · $125 on Red');
    expect(button('#roulette [data-stake="2"]').dataset.n).toBe('×1');
    click('#roulette [data-stake="all"]');
    click('#roulette [data-stake="0"]');
    expect($('spin').textContent).toBe('Spin · $5 on Red');
    undo();
    expect($('spin').textContent).toBe('Spin · $700 on Red'); // back to all in
    undo();
    expect($('spin').textContent).toBe('Spin · $125 on Red'); // and to the chips under it
    undo(); undo();
    expect(button('#spin').disabled).toBe(true);
    expect(button('#roulette [data-stake="undo"]').disabled).toBe(true);
  });

  it('keeps putting chips down while one is held, faster and faster, till it lets go or the cash runs out', async () => {
    await at('roulette', 2000);
    const { HOLD } = await import('../src/casinoKit');
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const chip = button('#roulette [data-stake="2"]'), undo = button('#roulette [data-stake="undo"]');
      const press = (b: HTMLElement, ev: string) => b.dispatchEvent(new Event(ev, { bubbles: true }));
      // the click a finger or the mouse makes (a keyboard's has detail 0)
      const tap = (b: HTMLElement) => b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      // a tap: down, up and the click that comes with it make one chip
      press(chip, 'pointerdown'); press(chip, 'pointerup'); tap(chip); vi.runAllTimers();
      expect(chip.dataset.n).toBe('×1');
      // on an iPhone the click can come after the game's next timers have run: still one chip (reports#9)
      press(chip, 'pointerdown'); press(chip, 'pointerup'); vi.runAllTimers(); tap(chip);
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
      press(chip, 'pointerup'); tap(chip); vi.advanceTimersByTime(5000);
      expect(chip.dataset.n).toBe('×5');
      // held till there's no cash for another: $25 + 19 × $100 is all $2,000
      press(chip, 'pointerdown'); vi.advanceTimersByTime(10_000);
      expect($('spin').textContent).toBe('Spin · $1,925 on Red');
      expect(greyed(chip)).toBe(true);
      press(chip, 'pointerup');
      // a tap on Undo takes back one chip; held, it takes the whole stake back at once (reports#19). Till the player's
      // done that once, a HOLD tag on it says they can.
      expect(undo.dataset.hold).toBe('Hold');
      press(undo, 'pointerdown'); press(undo, 'pointerup'); tap(undo); vi.advanceTimersByTime(5000);
      expect(undo.dataset.hold).toBe('Hold');
      expect($('spin').textContent).toBe('Spin · $1,825 on Red');
      press(undo, 'pointerdown');
      expect($('spin').textContent).toBe('Spin · $1,725 on Red');
      vi.advanceTimersByTime(HOLD.wait - 1);
      expect($('spin').textContent).toBe('Spin · $1,725 on Red');
      vi.advanceTimersByTime(1);
      expect(button('#spin').disabled).toBe(true);
      expect(chip.dataset.n).toBeUndefined();
      expect(undo.disabled).toBe(true); // nothing left to take back
      vi.advanceTimersByTime(5000); press(undo, 'pointerup'); tap(undo);
      expect(button('#spin').disabled).toBe(true);
      // learnt: the tag's gone for good, kept on the device
      click('#roulette [data-stake="1"]');
      expect(undo.disabled).toBe(false);
      expect(undo.dataset.hold).toBeUndefined();
      expect(localStorage.getItem('floe-market-hold-undo')).toBe('1');
    } finally { vi.useRealTimers(); }
  });

  it("clears the whole stake when Undo's key is held down", async () => {
    await at('roulette', 2000);
    // Undo is the roulette panel's 9th numbered button, after red, black, green, the four chips and All in
    const key = (repeat: boolean) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '9', code: 'Digit9', repeat, cancelable: true }));
    click('#roulette [data-stake="3"]'); click('#roulette [data-stake="3"]');
    expect($('spin').textContent).toBe('Spin · $1,025 on Red');
    expect(button('#roulette .k-keys > [data-stake="undo"]')).toBeTruthy();
    key(false); // a press: one chip back
    expect($('spin').textContent).toBe('Spin · $525 on Red');
    key(true); // and the key's held: the lot
    expect(button('#spin').disabled).toBe(true);
    expect(button('#roulette [data-stake="undo"]').disabled).toBe(true);
  });

  it('has bigger chips in stage 2, and keeps the chips down through the stage-up', async () => {
    const g = await at('roulette', 100_000);
    click('#roulette [data-stake="undo"]');
    click('#roulette [data-stake="0"]'); click('#roulette [data-stake="3"]'); click('#roulette [data-stake="3"]');
    expect($('spin').textContent).toBe('Spin · $1,005 on Red');
    walkAway(g);
    g.unlocks.applyUnlock('sushi', true);
    g.placePlayer(g.layout.GAMES.roulette.x, g.layout.GAMES.roulette.z); g.run(0.05); g.play();
    expect([...document.querySelectorAll('#roulette [data-stake]')].map(b => b.textContent)).toEqual(['$50', '$250', '$1k', '$5k', 'All in', 'Undo']);
    expect($('spin').textContent).toBe('Spin · $10,050 on Red');
  });

  it('keeps its board of last numbers in view, between the HUD and the controls, on a computer or a phone', async () => {
    const g = await at('roulette', 100);
    const { Box3, Vector3 } = await import('three');
    const { camera, scene, slideView } = await import('../src/render'), { tableRoom, topOfView } = await import('../src/ui');
    const t = await import('../src/rouletteTable'), kit = await import('../src/casinoKit');
    for (const [w, h, panel] of [[1024, 768, 200], [390, 844, 250]]) {
      await resizeTo(w, h);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const controls = h - panel - 10, pw = Math.min(w * 0.94, 440);
      vi.spyOn($('roulette'), 'getBoundingClientRect').mockReturnValue({ left: (w - pw) / 2, top: controls, width: pw, height: panel } as DOMRect);
      g.run(0.05);
      // the camera where the game puts it, sat at the table
      let v = kit.tableView(0.1);
      for (let i = 0; i < 40; i++) v = kit.tableView(0.1);
      camera.position.copy(v.eye); camera.lookAt(v.at);
      slideView(tableRoom.x, tableRoom.y);
      scene.updateMatrixWorld(); camera.updateMatrixWorld();
      const box = new Box3().setFromObject(t.lastNumbers()!);
      for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
        const p = new Vector3(x, y, z).project(camera);
        const sx = (p.x + 1) / 2 * w, sy = (1 - p.y) / 2 * h;
        expect(sy).toBeGreaterThan(topOfView(h));
        expect(sy).toBeLessThan(controls);
        expect(sx).toBeGreaterThan(0);
        expect(sx).toBeLessThan(w);
      }
    }
  });

  it('greets a broke player', async () => {
    await at('roulette', 0);
    expect($('rouletteMsg').textContent).toBe('Come back with some cash to play');
  });
});
