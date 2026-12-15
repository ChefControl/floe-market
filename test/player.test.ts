// Player movement and every station interaction.
import indexHtml from '../index.html?raw';
import { describe, expect, it, vi } from 'vitest';
import { bought, loadGame } from './helpers';

describe('movement', () =>
{
    it('walks away from the camera on W and stops on release', async () =>
    {
        const game  = await loadGame();
        const point = game.player.g.position;
        const start = point.clone();
        game.press('w');
        game.run(0.5);
        // camera sits at +x,+z, so "up" is toward -x,-z
        expect(point.x).toBeLessThan(start.x);
        expect(point.z).toBeLessThan(start.z);
        expect(point.distanceTo(start)).toBeCloseTo(game.player.speed * 0.5, 0);
        game.press('w', 'keyup');
        game.run(0.1);
        expect(game.player.moving).toBe(false);
    });

    it('stays on the deck', async () =>
    {
        const game = await loadGame();
        game.press('w');
        game.run(5);
        expect(game.player.g.position.x).toBeCloseTo(-7.4);
        expect(game.player.g.position.z).toBeCloseTo(-6.25);
    });

    it('is pushed out of the chopping block', async () =>
    {
        const game = await loadGame();
        game.placePlayer(0.5, -5.5);
        game.run(0.02);
        expect(game.player.g.position.z).toBeCloseTo(-4.8);
        game.placePlayer(-0.3, -5.5);
        game.run(0.02);
        expect(game.player.g.position.x).toBeCloseTo(-0.5);
    });
});

describe('stations', () =>
{
    it('fishes while standing on the pad', async () =>
    {
        const game = await loadGame();
        game.placePlayer(-4.5, -5.2);
        game.run(2.5);
        expect(game.stations.pile.items.length).toBeGreaterThanOrEqual(3);
    });

    it('picks fish slices up from the pile until its arms are full', async () =>
    {
        const game = await loadGame({ pile: 10 });
        game.placePlayer(2.7, -4.0);
        game.run(1);
        expect(game.player.back.items).toHaveLength(6);
        expect(game.stations.pile.items).toHaveLength(4);
    });

    it('stocks the fillet counter and collects its cash', async () =>
    {
        const game   = await loadGame({ back: 5, c1c: 20 });
        const { C1 } = game.counters;
        C1.maxQ = 0;
        game.placePlayer(C1.dropPos!.x, C1.dropPos!.z);
        game.run(1);
        expect(C1.stock.items).toHaveLength(5);
        expect(game.player.back.items).toHaveLength(0);
        game.placePlayer(C1.cashPos.x, C1.cashPos.z);
        game.run(1);
        expect(game.wallet.money).toBe(20);
        expect(C1.cash.items).toHaveLength(0);
    });

    it('drops fish and rice off at their own trays, and collects the register', async () =>
    {
        const game                                                                   = await loadGame({ tiles: bought('sushi'), back: 3, backRice: 2, cash: 20 });
        const { fishTray, ricePot, FISH_DROP, RICE_DROP, REGISTER, register, sushi } = game.restaurant;
        sushi.chefs[0].state = 'fetch'; // keep the chef from using them
        game.placePlayer(RICE_DROP.x - 0.9, RICE_DROP.z);
        game.run(1);
        expect(ricePot.items).toHaveLength(2);
        expect(game.player.back.items).toHaveLength(3); // the fish stays in the arms
        game.placePlayer(FISH_DROP.x, FISH_DROP.z);
        game.run(1);
        expect(fishTray.items).toHaveLength(3);
        expect(game.player.back.items).toHaveLength(0);
        game.placePlayer(REGISTER.x, REGISTER.z);
        game.run(1);
        expect(game.wallet.money).toBe(20);
        expect(register.items).toHaveLength(0);
    });

    it('harvests the rice patch the restaurant opens with, for free', async () =>
    {
        const game         = await loadGame({ tiles: bought('sushi') });
        const { PATCH_AT } = game.rice;
        game.run(15.1); // ripe
        game.placePlayer(PATCH_AT.x, PATCH_AT.z);
        game.run(1);
        expect(game.player.back.count('rice')).toBeGreaterThan(1);
        expect(game.wallet.money).toBe(0);
        expect(document.getElementById('tip')!.textContent).toContain('Wade through');
    });

    it('is kept out of the bar, the kitchen line and the register desk', async () =>
    {
        const game  = await loadGame({ tiles: bought('sushi') });
        const point = game.player.g.position;

        const at = (x: number, z: number) =>
        {
            game.placePlayer(x, z);
            game.run(0.02);

            return [point.x, point.z];
        };

        expect(at(0, 9.0)[1]).toBeCloseTo(11.25); // dead centre of the bar: out the front
        expect(at(-5.0, 9.0)[0]).toBeCloseTo(-6.45);
        expect(at(0, 2.4)[1]).toBeCloseTo(1.8); // kitchen line: out the shallow side
        expect(at(-6.1, 2.6)[0]).toBeCloseTo(-6.3);
        expect(at(6.5, 14.0)[1]).toBeCloseTo(13.7); // the register desk
    });

    it('walks out through the gate to the garden, but not through the walls', async () =>
    {
        const game  = await loadGame({ tiles: bought('sushi') });
        const point = game.player.g.position;
        game.placePlayer(0, 14.5);
        game.press('s');
        game.run(2);
        expect(point.z).toBeGreaterThan(16.2);
        expect(point.y).toBeCloseTo(0.02, 1);
        game.press('s', 'keyup');
        game.placePlayer(5, 14.5);
        game.press('s');
        game.run(1);
        expect(point.z).toBeCloseTo(15.1); // the front wall
    });

    it('walks into the takeout kiosk\'s booth once it\'s built, up to the counter, but not out of it', async () =>
    {
        const { HALL_BOX, KIOSK_BOOTH } = await import('../src/layout');
        const shut                      = await loadGame({ tiles: bought('sushi') });
        const position2                 = shut.player.g.position;
        shut.placePlayer(9.0, 3.2);
        shut.press('d');
        shut.run(1);
        expect(position2.x).toBeCloseTo(HALL_BOX.x1 - 0.4); // no booth yet: the east wall
        const game  = await loadGame({ tiles: bought('sushi', 'kiosk') });
        const point = game.player.g.position;
        game.placePlayer(9.0, 3.2);
        game.press('d');
        game.run(2);
        expect(point.x).toBeCloseTo(11.5); // the back of the counter
        expect(point.y).toBeCloseTo(0.15, 2);
        game.press('d', 'keyup');

        const at = (x: number, z: number) =>
        {
            game.placePlayer(x, z);
            game.run(0.02);

            return [point.x, point.z];
        };

        // its north wall, in line with the restaurant's (the beach's sand, beach.ts, starts a step beyond it)
        expect(at(11, 1.6)[1]).toBeCloseTo(KIOSK_BOOTH.z0 + 0.45);
        expect(at(11, 4.9)[1]).toBeCloseTo(KIOSK_BOOTH.z1 - 0.45); // and its south wall
    });

    it('steps up the terraces, and over the bridge through the farm door', async () =>
    {
        const game         = await loadGame({ tiles: bought('sushi') });
        const point        = game.player.g.position;
        const { TERRACES } = game.layout;
        game.placePlayer(-9.0, 3.2);
        game.press('a');
        game.runUntil(() => point.x < -16.6, 10);
        expect(point.z).toBeGreaterThan(2.6); // went straight out of the door
        game.press('a', 'keyup');
        game.run(1);
        expect(point.y).toBeCloseTo(TERRACES[1].top);
        game.placePlayer(-23, 1);
        game.run(1);
        expect(point.y).toBeCloseTo(TERRACES[2].top);
    });

    it("is kept out of Korki's statue in the garden", async () =>
    {
        const game       = await loadGame({ tiles: bought('korki', 'sushi') });
        const { STATUE } = game.korki;
        game.placePlayer(STATUE.x, STATUE.z + 0.2);
        game.run(0.02);
        expect(game.player.g.position.z).toBeCloseTo(STATUE.z + 0.8);
    });

    it('shows the upgrade tip, and pays into the tile while E is held on it', async () =>
    {
        const game = await loadGame({ money: 35 });
        const tip  = document.getElementById('tip')!;
        game.placePlayer(-1.5, 6.4);
        game.run(2);
        expect(tip.classList.contains('on')).toBe(true);
        expect(tip.textContent).toContain('Bigger arms');
        expect(game.wallet.money).toBe(35); // standing alone buys nothing
        game.press('e');
        game.run(0.3);
        game.press('e', 'keyup');
        const part = game.wallet.money;
        expect(part).toBeLessThan(35); // part paid
        game.run(1);
        expect(game.wallet.money).toBe(part); // let go: it stops
        game.press('e');
        game.run(1.5);
        expect(game.wallet.money).toBe(5);
        expect(game.player.back.cap).toBe(14);
        expect(tip.classList.contains('on')).toBe(false);
        expect(localStorage.getItem('floe-market-v1')).toContain('"done":true');
    });

    it("doesn't take money from someone just walking across a tile", async () =>
    {
        const game  = await loadGame({ money: 35 });
        const point = game.player.g.position;
        game.placePlayer(-2.4, 6.0);
        game.press('d');
        game.runUntil(() => point.x > -0.2, 2); // across the 2m tile at walking speed
        game.press('d', 'keyup');
        expect(game.wallet.money).toBe(35);
    });
});

describe('buying', () =>
{
    const elementById = (id: string) => document.getElementById(id)!;
    const PACK        = { x: -1.5, z: 6.4 };

    it("keeps the Buy button still when the reminder comes up over the tip (report 31's playtest)", async () =>
    {
        const game = await loadGame({ money: 35 });
        // (jsdom lays nothing out: the tip stands where it stands, and the prompts grow up by the reminder once it shows)
        const box = (top: number) => ({ top, bottom: top + 40, left: 0, right: 0, width: 0, height: 40, x: 0, y: top, toJSON()
        {} }) as DOMRect;
        elementById('tip').getBoundingClientRect = () => box(500);
        elementById('prompts').getBoundingClientRect = () => box(elementById('buyHint').hidden ? 500 : 444);
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.5);
        const before = elementById('buy').style.bottom;
        expect(elementById('buyHint').hidden).toBe(true);
        game.run(2);
        expect(elementById('buyHint').hidden).toBe(false);
        expect(elementById('buy').style.bottom).toBe(before);
    });

    it('puts the Hold button and its reminder away while a scene is on, as the tip is', () =>
    {
    // (jsdom doesn't apply the page's CSS, so the rule itself: each scene's body class hides both, as it hides the tip)
        const css  = indexHtml.split('<style>')[1].split('</style>')[0];
        const hide = [...css.matchAll(/([^{}]+)\{\s*opacity:0;\s*visibility:hidden;\s*\}/g)].map(regExpExecArray => regExpExecArray[1]).join(',');

        for (const scene of ['offer', 'way', 'meet'])
        {
            expect(hide, scene).toContain(`body.${scene} #tip`);
            expect(hide, scene).toContain(`body.${scene} #buy,`);
            expect(hide, scene).toContain(`body.${scene} #buyHint`);
        }
    });

    it('lays the tiles square with the world, not turned to the camera', async () =>
    {
        const game = await loadGame();
        expect(game.unlocks.tiles.every(tile => tile.d.mesh.rotation.z === 0 && tile.d.mesh.rotation.x === -Math.PI / 2)).toBe(true);
    });

    it('reminds the player how to buy after two seconds on a tile, until they do', async () =>
    {
        const game = await loadGame({ money: 35 });
        game.placePlayer(PACK.x, PACK.z);
        game.run(1.9);
        expect(elementById('buyHint').hidden).toBe(true);
        game.run(0.2);
        expect(elementById('buyHint').hidden).toBe(false);
        expect(elementById('buyHint').textContent).toBe('Hold E or 🛒 to buy this'); // a computer has E, and the Buy button too
        expect(elementById('buy').hidden).toBe(false);
        game.press('e');
        game.run(0.05);
        expect(elementById('buyHint').hidden).toBe(true);
        game.press('e', 'keyup');
        game.placePlayer(0, -3);
        game.run(5);
        expect(elementById('buyHint').hidden).toBe(true);
        expect(elementById('buy').hidden).toBe(true); // off the tile
    });

    it('says Hold on the button, and its ring fills with what the tile under you has been paid', async () =>
    {
        const game  = await loadGame({ money: 35 });
        const buy   = elementById('buy');
        const  ring = () => Number(buy.style.getPropertyValue('--paid'));
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        const tile = game.player.onTile!;
        expect(buy.textContent).toBe('🛒Hold');
        expect(buy.getAttribute('aria-label')).toBe('Hold to buy');
        expect(buy.style.getPropertyValue('--paid')).toBe('0');

        buy.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }));
        game.run(0.1);
        buy.dispatchEvent(new Event('pointerup'));
        game.run(0.1);
        expect(tile.paid).toBeGreaterThan(0);
        expect(ring()).toBeGreaterThan(0);
        expect(ring()).toBeLessThan(1);
        expect(ring()).toBeCloseTo(tile.paid / tile.cost, 2);
        // walking off and back, the ring still shows what was paid
        const part = ring();
        game.placePlayer(0, -3);
        game.run(0.1);
        expect(buy.hidden).toBe(true);
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        expect(ring()).toBe(part);
    });

    it('says Talk with no ring beside someone to speak to', async () =>
    {
        const game = await loadGame({ money: 35 });
        const buy  = elementById('buy');
        game.placePlayer(PACK.x, PACK.z);
        game.press('e');
        game.run(0.1); // (a little paid in, so there's a ring to hide)
        game.press('e', 'keyup');
        (await import('../src/buy')).offerTalk({ on: true, where: 'test' });
        game.placePlayer(0, -3);
        game.run(0.1);
        expect(buy.hidden).toBe(false);
        expect(buy.textContent).toBe('💬Talk');
        expect(buy.hasAttribute('aria-label')).toBe(false);
        expect(buy.classList.contains('talk')).toBe(true); // (the ring's hidden)
        expect(buy.style.getPropertyValue('--paid')).toBe('0');
        // back on the tile it's for buying again, ring and all
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        expect(buy.textContent).toBe('🛒Hold');
        expect(buy.classList.contains('talk')).toBe(false);
        expect(Number(buy.style.getPropertyValue('--paid'))).toBeGreaterThan(0);
    });

    it('leaves the Buy button out on a computer when it is turned off under Controls, and E alone buys', async () =>
    {
        const game = await loadGame({ money: 35 });
        (await import('../src/hint')).setBuyButton(false);
        await import('../src/settings');
        game.placePlayer(PACK.x, PACK.z);
        game.run(2.1);
        expect(elementById('buy').hidden).toBe(true);
        expect(elementById('buyHint').textContent).toBe('Hold E to buy this');
        elementById('gear').click();
        elementById('controlsCat').click();
        expect(elementById('buyBtnToggle').getAttribute('aria-checked')).toBe('false');
        elementById('buyBtnToggle').click(); // back on: the button comes up, and stays on for the next visit
        game.run(0.1);
        expect(elementById('buy').hidden).toBe(false);
        expect(elementById('buyHint').textContent).toBe('Hold E or 🛒 to buy this');
        expect(localStorage.getItem('floe-market-buy-button')).toBe('1');
        // clicked with the mouse, it buys like holding E
        elementById('buy').dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }));
        game.run(0.3);
        expect(game.wallet.money).toBeLessThan(35);
        elementById('buy').dispatchEvent(new Event('pointerup'));
    });

    it('says so when buy is held with no cash at all, and the cash shakes', async () =>
    {
        const game = await loadGame({ money: 0 });
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        expect(elementById('buyHint').hidden).toBe(true);
        game.press('e');
        game.run(0.05);
        expect(elementById('buyHint').hidden).toBe(false); // straight away, not after two seconds
        expect(elementById('buyHint').textContent).toBe('Out of cash: earn some first');
        expect(elementById('cash').classList.contains('broke')).toBe(true);
        game.press('e', 'keyup');
        game.run(0.05);
        expect(elementById('cash').classList.contains('broke')).toBe(false);
        expect(elementById('buyHint').hidden).toBe(true);
        game.wallet.money = 10; // with some, it pays in as usual
        game.press('e');
        game.run(0.1);
        expect(elementById('cash').classList.contains('broke')).toBe(false);
        expect(game.wallet.money).toBeLessThan(10);
    });

    it('buys with E wherever E is on the keyboard, and lets go of it when the window loses focus', async () =>
    {
        const game = await loadGame({ money: 35 });
        game.placePlayer(PACK.x, PACK.z);
        // a Hebrew keyboard types ק on the E key
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ק', code: 'KeyE' }));
        game.run(0.1);
        expect(game.wallet.money).toBeLessThan(35);
        window.dispatchEvent(new Event('blur')); // switched away with it held: no keyup ever comes
        const left = game.wallet.money;
        game.run(0.5);
        expect(game.wallet.money).toBe(left);
    });

    it('stops walking when the window loses focus mid-step', async () =>
    {
        const game = await loadGame();
        game.placePlayer(0, -3);
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ש', code: 'KeyA' })); // A, on a Hebrew keyboard
        game.run(0.2);
        const x = game.player.g.position.x;
        expect(x).toBeLessThan(0);
        document.dispatchEvent(new Event('visibilitychange')); // jsdom's page counts as shown: try a blur too
        window.dispatchEvent(new Event('blur'));
        game.run(0.5);
        expect(game.player.g.position.x).toBeCloseTo(x, 3);
    });

    it('brings up the Buy button on a laptop from its first touch, even with it turned off for the mouse', async () =>
    {
        const game = await loadGame({ money: 35 });
        (await import('../src/hint')).setBuyButton(false);
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        expect(elementById('buy').hidden).toBe(true); // a computer, so far
        window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }));
        game.run(0.1);
        expect(elementById('buy').hidden).toBe(true);
        window.dispatchEvent(Object.assign(new Event('pointerdown'), { pointerType: 'touch' }));
        game.run(0.1);
        expect(elementById('buy').hidden).toBe(false);
        game.run(2.1);
        expect(elementById('buyHint').textContent).toBe('Hold 🛒 to buy this');
    });

    it('gives a touch screen a Buy button to hold while on a tile', async () =>
    {
        vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148');
        const game = await loadGame({ money: 35 });
        const buy  = elementById('buy');
        expect(buy.hidden).toBe(true);
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.1);
        expect(buy.hidden).toBe(false);
        expect(elementById('buyHint').textContent).toBe('Hold 🛒 to buy this');
        buy.dispatchEvent(new Event('pointerdown'));
        expect(buy.classList.contains('down')).toBe(true);
        game.run(0.3);
        const part = game.wallet.money;
        expect(part).toBeLessThan(35);
        buy.dispatchEvent(new Event('pointerup'));
        game.run(0.5);
        expect(game.wallet.money).toBe(part);

        buy.dispatchEvent(new Event('pointerdown'));
        game.placePlayer(0, -3);
        game.run(0.1);
        expect(buy.hidden).toBe(true);
        expect(buy.classList.contains('down')).toBe(false);
        game.placePlayer(PACK.x, PACK.z);
        game.run(0.5);
        expect(game.wallet.money).toBe(part);
        const menu = new Event('contextmenu', { cancelable: true });
        buy.dispatchEvent(menu);
        expect(menu.defaultPrevented).toBe(true); // a long press doesn't bring up the browser's menu
    });
});
