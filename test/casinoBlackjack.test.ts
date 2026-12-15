import { describe, expect, it, vi } from 'vitest';
import { rankName, Shoe, type Card } from '../src/blackjack';
import { GRACE } from '../src/casinoKit';
import { resizeTo } from './helpers';
import { $, click, button, greyed, c, saved, type Game, at, walkAway } from './casinoFixtures';

describe('the blackjack table', () => {
  /** At the table with the next cards stacked: the player's two, then the dealer's two, then any to draw. */
  async function table(money: number, player: Card[], dealer: Card[], ...rest: Card[]) {
    const g = await at('blackjack', money, 'blackjack');
    const { stackShoe } = await import('../src/blackjackTable');
    stackShoe([player[0], dealer[0], player[1], dealer[1], ...rest]);
    return g;
  }
  /** What's on the felt: the cards ('?' face down), the totals over them, the hand being played. */
  const felt = async () => (await import('../src/blackjackTable')).onFelt();
  const inShoe = async () => (await import('../src/blackjackTable')).inShoe();
  const name = (x: Card) => rankName(x) + x.suit;
  const says = async () => (await import('../src/blackjackTable')).dealerSays();
  /** Seconds for the four cards of the deal to come out and turn over. */
  const DEALT = 3.5;
  /** Plays the deal out, till the player's to act or the dealer's offering insurance. */
  const dealt = (g: Game) => g.runUntil(() => !$('bjActs').hidden || !$('bjAsk').hidden, DEALT + 1);
  /** Seconds for the dealer to turn over their card and settle up, with no cards to draw; and for each card they draw. */
  const STOOD = 2, DRAW = 1.4;
  /** Seconds from stepping up to a fresh shoe to the stack being down for the player's cut, and from the cut to the
   *  stack being in the shoe with its top card burned. */
  const SHUFFLE = 6, LOAD = 3.5;
  /** `cards` (the next one out last) cut `k` from the top, as the shoe cuts them. */
  const cutShoe = (cards: Card[], k: number) => { const s = Shoe.of([...cards].reverse()); s.cut(k); return s.left; };
  /** Moves the cut card in the stack, `k` cards from the top. */
  const slideCut = (k: number) => {
    const s = $('cutAt') as HTMLInputElement;
    s.value = String(k);
    s.dispatchEvent(new Event('input'));
  };

  it('brings the camera in over the table while the player plays, fitting it above the controls', async () => {
    const g = await at('blackjack', 100, 'blackjack');
    const kit = await import('../src/casinoKit'), ui = await import('../src/ui');
    const rect = (r: Partial<DOMRect>) => vi.spyOn($('blackjack'), 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 0, height: 0, ...r } as DOMRect);
    expect(kit.atTable()).toBe(true);
    // along the bottom: the table goes in the middle of the screen above the controls
    rect({ left: 200, top: 568, width: 400, height: 200 });
    let v = kit.tableView(0.1);
    expect(v.k).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) v = kit.tableView(0.1);
    expect(v.k).toBeCloseTo(1, 3);
    expect(v.eye.y).toBeGreaterThan(v.at.y + 1);
    expect(v.eye.z).toBeGreaterThan(v.at.z); // from the player's side
    expect(ui.tableRoom).toMatchObject({ on: true, x: 0 });
    expect(ui.tableRoom.y).toBeGreaterThan(0);
    const near = v.eye.distanceTo(v.at);
    // down the side of a phone held sideways: the table goes to the left, with the camera refitted
    rect({ left: 600, top: 100, width: 400, height: 600 });
    window.dispatchEvent(new Event('resize'));
    await resizeTo(1000, innerHeight);
    v = kit.tableView(0.1);
    expect(ui.tableRoom.x).toBeGreaterThan(0);
    expect(v.eye.distanceTo(v.at)).not.toBeCloseTo(near, 3);
    walkAway(g);
    expect(kit.atTable()).toBe(false);
    for (let i = 0; i < 40; i++) v = kit.tableView(0.1);
    expect(v.k).toBe(0);
    expect(ui.tableRoom.on).toBe(false);
    // and straight there, for players who prefer less motion
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    g.placePlayer(g.layout.GAMES.blackjack.x, g.layout.GAMES.blackjack.z); g.run(0.05); g.play();
    expect(kit.tableView(0.01).k).toBe(1);
  });

  it('deals a card at a time out of the shoe, turning each over, the dealer\'s second face down', async () => {
    const g = await table(100, [c(10), c(7, '♥')], [c(9), c(8)]);
    expect($('blackjack').hidden).toBe(false);
    expect($('bjMsg').textContent).toBe('Put a stake down and deal');
    expect($('deal').textContent).toBe('Deal · $25');
    click('#deal');
    expect(g.wallet.money).toBe(75);
    expect((await felt()).chips).toBe(1);
    expect((await felt()).hands).toEqual([[]]);
    g.run(0.6);
    expect((await felt()).hands).toEqual([['?']]); // on its way, face down
    g.run(0.5);
    expect((await felt()).hands).toEqual([['10♠']]);
    expect((await felt()).totals).toEqual(['10']);
    expect($('bjActs').hidden).toBe(true);
    g.run(DEALT - 1.1);
    const f = await felt();
    expect(f.hands).toEqual([['10♠', '7♥']]);
    expect(f.dealer).toEqual(['9♠', '?']);
    expect(f.dealerTotal).toBe('9');
    expect(f.totals).toEqual(['17']);
    expect($('bjMsg').textContent).toBe('You have 17. Hit or stand?');
    expect($('bjActs').hidden).toBe(false);
    expect($('deal').hidden).toBe(true);
  });

  it('pays a win when the player stands on the better hand, turning the hidden card over slowly', async () => {
    const g = await table(100, [c(10), c(9)], [c(10), c(7)]);
    click('#deal');
    dealt(g);
    click('#stand');
    g.run(0.9);
    expect((await felt()).dealer).toEqual(['10♠', '?']); // still turning
    g.run(0.5);
    expect((await felt()).dealer).toEqual(['10♠', '7♠']);
    expect(g.wallet.money).toBe(75);
    g.run(STOOD - 1.4);
    expect(g.wallet.money).toBe(125);
    expect(g.wallet.inFlight).toBe(0);
    expect($('bjMsg').textContent).toBe('19 beats 17: you win $50!');
    expect($('deal').hidden).toBe(false);
    g.run(1.5);
    expect((await felt()).chips).toBe(0); // paid back to the player
  });

  it('the dealer draws straight off the shoe, burning nothing, and can bust', async () => {
    const g = await table(100, [c(10), c(8)], [c(10), c(6)], c(9));
    click('#deal');
    dealt(g);
    click('#stand');
    g.run(1.4);
    expect((await felt()).dealer).toEqual(['10♠', '6♠']);
    g.run(0.5);
    expect($('bjMsg').textContent).toBe('Dealer draws…');
    expect((await felt()).dealer).toEqual(['10♠', '6♠', '?']);
    g.run(1);
    expect((await felt()).dealer).toEqual(['10♠', '6♠', '9♠']);
    expect((await felt()).discards).toBe(0);
    g.run(0.4);
    expect($('bjMsg').textContent).toBe('Dealer busts with 25: you win $50!');
    expect(g.wallet.money).toBe(125);
  });

  it('sweeps the last hand into the tray at the next deal', async () => {
    const g = await table(100, [c(10), c(9)], [c(10), c(7)], c(5), c(6), c(5), c(6));
    click('#deal');
    dealt(g);
    click('#stand');
    g.run(STOOD);
    expect((await felt()).discards).toBe(0);
    click('#deal');
    expect($('bjMsg').textContent).toBe('Dealing…');
    g.run(1);
    expect((await felt()).discards).toBe(4);
  });

  it("keeps the dealer's speech bubble in view over their top hat, on a computer or a phone", async () => {
    const g = await at('blackjack', 100, 'blackjack');
    expect(await says()).toBe('Good luck!');
    const { Sprite, Vector3 } = await import('three');
    const { camera, scene, slideView } = await import('../src/render'), { tableRoom } = await import('../src/ui');
    const kit = await import('../src/casinoKit');
    for (const [w, h, panel] of [[1024, 768, 200], [800, 600, 200], [844, 390, 170], [390, 844, 250]]) {
      await resizeTo(w, h);
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const pw = Math.min(w * 0.94, 440);
      vi.spyOn($('blackjack'), 'getBoundingClientRect').mockReturnValue({ left: (w - pw) / 2, top: h - panel - 10, width: pw, height: panel } as DOMRect);
      let v = kit.tableView(0.1);
      for (let i = 0; i < 40; i++) v = kit.tableView(0.1);
      // the camera where the game puts it, sat at the table, and the bubble sized and placed for it
      const view = () => {
        camera.position.copy(v.eye); camera.lookAt(v.at); slideView(tableRoom.x, tableRoom.y);
        scene.updateMatrixWorld(); camera.updateMatrixWorld();
      };
      view(); g.run(0.02); view();
      // the bubble faces the camera: its corners are out along the camera's up and right
      let bubble = null as InstanceType<typeof Sprite> | null;
      scene.traverse(o => { if (o instanceof Sprite && o.visible && o.renderOrder === 5) bubble = o; });
      const at0 = bubble!.getWorldPosition(new Vector3());
      const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion), right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const p = at0.clone().addScaledVector(right, x * bubble!.scale.x / 2).addScaledVector(up, y * bubble!.scale.y / 2).project(camera);
        expect(Math.abs(p.x)).toBeLessThan(1);
        expect(Math.abs(p.y)).toBeLessThan(1);
      }
    }
    vi.unstubAllGlobals();
  });

  it('shuffles a fresh shoe in front of the player, riffling it three times, then offers them the cut', async () => {
    const g = await at('blackjack', 100, 'blackjack');
    expect($('bjMsg').textContent).toBe('A fresh shoe: the dealer shuffles…');
    expect($('deal').hidden).toBe(true);
    expect((await felt()).shuffle).toBe('due');
    g.run(1.2);
    expect(await felt()).toMatchObject({ shuffle: 'shuffle', stack: 312 }); // the shoe, gathered on the felt
    g.run(0.5);
    expect($('bjMsg').textContent).toBe('The dealer riffles the cards… (1 of 3)');
    g.run(1.2);
    expect($('bjMsg').textContent).toBe('The dealer riffles the cards… (2 of 3)');
    expect($('bjCut').hidden).toBe(true);
    g.run(SHUFFLE - 2.9);
    expect(await felt()).toMatchObject({ shuffle: 'cut', stack: 312, cutCard: true });
    expect($('bjCut').hidden).toBe(false);
    expect([$('cutAt').getAttribute('min'), $('cutAt').getAttribute('max')]).toEqual(['52', '260']); // a deck in from either end
    expect($('bjMsg').textContent).toBe('Your cut: slide the yellow card into the stack, then cut.');
    expect(await says()).toBe('Your cut!');
    expect($('deal').hidden).toBe(true);
    click('#deal');
    expect(g.wallet.money).toBe(100); // no dealing till it's cut
  });

  it('cuts where the player puts the cut card, burns the top card, and deals from the one under it', async () => {
    const g = await at('blackjack', 100, 'blackjack');
    g.run(SHUFFLE);
    const before = await inShoe();
    slideCut(100);
    click('#cutBtn');
    expect(await inShoe()).toEqual(cutShoe(before, 100));
    expect($('bjCut').hidden).toBe(true);
    g.run(LOAD - 0.7);
    expect($('bjMsg').textContent).toBe('The dealer burns the top card…');
    g.run(0.7);
    expect(await felt()).toMatchObject({ shuffle: '', cutCard: false, discards: 1 });
    expect(await inShoe()).toEqual(cutShoe(before, 100).slice(0, -1));
    expect($('bjMsg').textContent).toBe('Put a stake down and deal');
    expect($('deal').hidden).toBe(false);
    // the card right under the cut card was burned; the deal starts with the one under that, and burns nothing more
    const next = (await inShoe()).slice(-4).reverse();
    expect(next[0]).toEqual(before[before.length - 1 - 101]);
    click('#deal');
    // (the deal itself, not the player's turn after it: a natural has no turn)
    g.run(DEALT);
    const f = await felt();
    expect(f.hands).toEqual([[name(next[0]), name(next[2])]]);
    expect(f.dealer[0]).toBe(name(next[1]));
    expect(f.discards).toBe(1);
  });
  it('lets the dealer cut if the player walks off mid-shuffle; one that has not started waits for them', async () => {
    let g = await at('blackjack', 100, 'blackjack');
    walkAway(g);
    expect((await felt()).shuffle).toBe('due');
    g.placePlayer(g.layout.GAMES.blackjack.x, g.layout.GAMES.blackjack.z); g.run(0.05); g.play();
    expect($('bjMsg').textContent).toBe('A fresh shoe: the dealer shuffles…');
    g.run(3);
    walkAway(g);
    g.run(GRACE);
    expect(await felt()).toMatchObject({ shuffle: '', stack: 0, cutCard: false, discards: 1 });
    expect(await inShoe()).toHaveLength(311);
    g.placePlayer(g.layout.GAMES.blackjack.x, g.layout.GAMES.blackjack.z); g.run(0.05); g.play();
    expect($('deal').hidden).toBe(false);
    g = await at('blackjack', 0, 'blackjack'); // a broke player isn't shuffled for
    g.run(SHUFFLE);
    expect((await felt()).shuffle).toBe('due');
  });

  it('finishes the round when the cut card comes out, the dealer slides it across to the player, then shuffles again', async () => {
    const g = await at('blackjack', 100, 'blackjack');
    (await import('../src/blackjackTable')).stackShoe([c(10), c(10), c(9), c(7)], 50);
    click('#deal');
    dealt(g);
    click('#stand');
    g.run(STOOD);
    expect($('bjMsg').textContent).toBe('19 beats 17: you win $50!');
    expect(await felt()).toMatchObject({ cutCard: true, presenting: true, shuffle: 'due' });
    expect($('deal').hidden).toBe(true);
    g.run(1.6);
    expect(await says()).toBe('Cut card!'); // across the felt, by the player
    expect(await felt()).toMatchObject({ cutCard: true, presenting: true, shuffle: 'due' });
    g.run(1.8);
    expect($('bjMsg').textContent).toBe("The cut card's out: the dealer shuffles…");
    g.run(1);
    expect(await felt()).toMatchObject({ hands: [[]], dealer: [], discards: 0, cutCard: false });
    g.run(SHUFFLE);
    expect((await felt()).shuffle).toBe('cut');
    click('#cutBtn');
    g.run(LOAD);
    expect(await inShoe()).toHaveLength(311);
    expect($('deal').hidden).toBe(false);
  });
  it('doubles on 10 or 11 with the card face down, turned over once the dealer is done', async () => {
    const g = await table(100, [c(5), c(6)], [c(10), c(6)], c(10), c(2));
    click('#deal');
    dealt(g);
    click('#double');
    expect(g.wallet.money).toBe(50);
    expect($('bjActs').hidden).toBe(true);
    g.run(0.8);
    expect(await felt()).toMatchObject({ hands: [['5♠', '6♠', '?']], totals: ['11 + ?'] });
    g.run(STOOD + DRAW - 0.1);
    expect((await felt()).dealer).toEqual(['10♠', '6♠', '2♠']); // the dealer plays first
    expect($('bjMsg').textContent).toBe('Your double card…');
    expect((await felt()).hands).toEqual([['5♠', '6♠', '?']]);
    g.run(0.6);
    expect(await felt()).toMatchObject({ hands: [['5♠', '6♠', '10♠']], totals: ['21'] });
    g.run(0.4);
    expect($('bjMsg').textContent).toBe('21 beats 18: you win $100!');
    expect(g.wallet.money).toBe(150);
  });
  it('hits, stands by itself on 21, and shows soft totals', async () => {
    const g = await table(100, [c(1), c(6)], [c(10), c(8)], c(4));
    click('#deal');
    dealt(g);
    expect($('bjMsg').textContent).toBe('You have soft 17. Hit or stand?');
    expect((await felt()).totals).toEqual(['soft 17']);
    click('#hit');
    expect($('bjActs').hidden).toBe(true);
    g.run(0.8 + STOOD);
    expect($('bjMsg').textContent).toBe('21 beats 18: you win $50!');
  });
  it('keeps the live hand and pays once even when the panel is hidden or replaced', async () => {
    const g = await table(100, [c(10), c(9)], [c(10), c(7)]);
    const { gameWorld } = await import('../src/ecs/session');
    const { Casino } = await import('../src/ecs/casino');
    const state = gameWorld().get(Casino)!.blackjack;
    click('#deal');
    const panel = $('blackjack');
    panel.hidden = true;
    g.run(DEALT);
    expect(state.seat.open).toBe(true);
    expect(state.round!.phase).toBe('player');
    const replacement = panel.cloneNode(true) as HTMLElement;
    replacement.hidden = true;
    panel.replaceWith(replacement);
    g.run(GRACE + 1);
    expect(state.round!.phase).toBe('player');
    expect(g.wallet.money).toBe(75);
    walkAway(g);
    g.run(GRACE + 1);
    expect(state.round!.phase).toBe('done');
    expect(g.wallet.money).toBe(125);
    replacement.replaceWith(panel);
    g.run(1);
    expect(g.wallet.money).toBe(125);
  });

  it('holds the hand for a player who walks away mid-hand, then stands and settles if they stay away', async () => {
    const g = await table(100, [c(10), c(9)], [c(10), c(7)]);
    click('#deal');
    g.run(0.5);
    walkAway(g);
    expect($('blackjack').hidden).toBe(true);
    expect(await says()).toBe("I'll wait!");
    g.run(GRACE - 0.5);
    expect(g.wallet.money).toBe(75);
    expect((await felt()).dealer).toEqual(['10♠', '?']);
    g.run(0.5);
    expect(g.wallet.money).toBe(125);
    expect((await felt()).dealer).toEqual(['10♠', '7♠']);
  });

  it('lets a player who stepped off by mistake come back and play on', async () => {
    const g = await table(100, [c(10), c(6)], [c(10), c(7)], c(4));
    click('#deal');
    dealt(g);
    const pad = g.layout.GAMES.blackjack;
    g.placePlayer(pad.x, pad.z + 1.2); g.run(0.05); // a step back off the pad, still aboard
    expect($('blackjack').hidden).toBe(true);
    g.run(GRACE - 1);
    g.placePlayer(pad.x, pad.z); g.run(0.05);
    expect(await says()).toBe('Welcome back!');
    expect($('bjMsg').textContent).toBe('You have 16. Hit or stand?');
    g.run(GRACE); // nobody's waiting any more: the hand's still theirs
    click('#hit');
    g.run(0.8);
    click('#stand');
    g.run(STOOD);
    expect($('bjMsg').textContent).toBe('20 beats 17: you win $50!');
  });

  it('saves what standing would win, mid-hand', async () => {
    const g = await table(100, [c(10), c(9)], [c(10), c(7)]);
    click('#deal');
    g.saveMod.save();
    expect(saved()).toBe(125);
    dealt(g);
    click('#stand');
    g.saveMod.save();
    expect(saved()).toBe(125);
  });

  it('splits a pair into two hands, played in turn, with doubling after the split', async () => {
    const g = await table(100, [c(8), c(8, '♥')], [c(10), c(7)], c(3), c(10), c(10));
    click('#deal');
    dealt(g);
    expect(button('#split').hidden).toBe(false);
    click('#split');
    expect(g.wallet.money).toBe(50);
    expect((await felt()).chips).toBe(2);
    g.run(2);
    let f = await felt();
    expect(f.hands).toEqual([['8♠', '3♠'], ['8♥', '10♠']]);
    expect(f.totals).toEqual(['11', '18']);
    expect(f.active).toBe(0);
    expect($('bjMsg').textContent).toBe('Hand 1: 11. Hit or stand?');
    expect(button('#split').hidden).toBe(true);
    click('#double'); // 21 on the first hand, face down
    expect(g.wallet.money).toBe(25);
    g.run(0.8);
    f = await felt();
    expect(f.active).toBe(1);
    expect(f.hands[0]).toEqual(['8♠', '3♠', '?']);
    click('#stand');
    g.run(STOOD);
    expect($('bjMsg').textContent).toBe('Your double card…');
    g.run(1);
    expect((await felt()).hands[0]).toEqual(['8♠', '3♠', '10♠']);
    expect($('bjMsg').textContent).toBe('Dealer has 17: hand 1 wins, hand 2 wins. $150 back.');
    expect(g.wallet.money).toBe(175);
  });
  it("won't double or split what the player can't cover", async () => {
    const g = await table(40, [c(8), c(8)], [c(10), c(7)]);
    click('#deal');
    dealt(g);
    expect(button('#split').hidden).toBe(true);
    expect(greyed(button('#double'))).toBe(true);
    click('#double');
    expect(g.wallet.money).toBe(15);
  });

  it('offers insurance on an ace, which pays 2 to 1 when the dealer has blackjack', async () => {
    const g = await table(100, [c(10), c(9)], [c(1), c(13)]);
    click('#deal');
    dealt(g);
    expect($('bjMsg').textContent).toBe('Dealer shows an ace. Insurance for $12?');
    expect($('insureYes').textContent).toBe('Insure · $12');
    expect(await says()).toBe('Insurance?');
    expect($('bjAsk').hidden).toBe(false);
    expect($('bjActs').hidden).toBe(true);
    click('#insureYes');
    expect(g.wallet.money).toBe(63);
    expect((await felt()).insurance).toBe(true);
    g.run(STOOD);
    expect($('bjMsg').textContent).toBe('Dealer has blackjack: insurance pays $36.');
    expect(g.wallet.money).toBe(99);
  });
  it('offers even money on a blackjack against an ace', async () => {
    const g = await table(100, [c(1), c(13)], [c(1), c(9)]);
    click('#deal');
    dealt(g);
    expect($('bjMsg').textContent).toBe('Blackjack! Take even money?');
    expect($('insureYes').textContent).toBe('Even money');
    expect(await says()).toBe('Even money?');
    click('#insureYes');
    g.run(STOOD);
    expect($('bjMsg').textContent).toBe('Even money: you win $50!');
    expect(await says()).toBe('Blackjack!');
    expect(g.wallet.money).toBe(125);
  });
  it('walking off at the insurance offer turns it down and stands', async () => {
    const g = await table(100, [c(10), c(9)], [c(1), c(7)]);
    click('#deal');
    dealt(g);
    walkAway(g);
    g.run(GRACE);
    expect(g.wallet.money).toBe(125);
  });

  it('the dealer greets the player once a visit, and calls a bust', async () => {
    const g = await table(100, [c(10), c(6)], [c(10), c(5)], c(13));
    expect(await says()).toBe('Good luck!');
    g.run(3);
    expect(await says()).toBe('');
    const { GAMES } = g.layout;
    g.placePlayer(GAMES.slots.x, GAMES.slots.z); g.run(0.05); // still aboard
    g.placePlayer(GAMES.blackjack.x, GAMES.blackjack.z); g.run(0.05); g.play();
    expect(await says()).toBe('');
    click('#deal');
    dealt(g);
    click('#hit');
    g.run(0.8);
    expect(await says()).toBe('Bust!');
    walkAway(g); g.run(3); // off the boat: a new visit
    g.placePlayer(GAMES.blackjack.x, GAMES.blackjack.z); g.run(0.05); g.play();
    expect(await says()).toBe('Good luck!');
  });

  it('greets a broke player', async () => {
    await at('blackjack', 0, 'blackjack');
    expect($('bjMsg').textContent).toBe('Come back with some cash to play');
    expect(greyed(button('#deal'))).toBe(true);
  });
});
