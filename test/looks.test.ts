// What the repeatable upgrades look like: every level bought shows somewhere in the world.
import { buyMod } from './atTheShop';
import { Box3, Mesh, MeshBasicMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PUFF } from '../src/characterMeshes';
import { bought, loadGame, MARKET } from './helpers';

type Game = Awaited<ReturnType<typeof loadGame>>;
const shown     = (os: { visible: boolean }[]) => os.filter(object => object.visible).length;
const beltColor = (game: Game) => game.player.g.bandOn;
const hatTop    = (game: Game) => new Box3().setFromObject(game.chefs.chefs[0].g).max.y;
const hatPuff   = (game: Game) => game.chefs.chefs[0].g.bones[PUFF]!.position.clone();

const offFrom = (game: Game, os: Object3D[]) =>
{
    const mid = os.reduce((vector, object) => vector.add(new Box3().setFromObject(object).getCenter(new Vector3())), new Vector3()).divideScalar(os.length);

    return game.stage.view.focus.distanceTo(mid);
};

describe('upgrade looks', () =>
{
    it('puts up each marketing campaign south of the market, popping it in', async () =>
    {
        const game     = await loadGame({ money: 1e9 });
        const adBoards = game.looks.marketAds.map(ad => ad.g);
        game.run(0.05);
        expect(shown(adBoards)).toBe(0);
        buyMod(game, 'marketing');
        buyMod(game, 'marketing');
        game.run(0.05);
        expect(shown(adBoards)).toBe(2);
        expect(adBoards[1].scale.x).toBeLessThan(1); // still popping in
        game.run(0.5);
        expect(adBoards[1].scale.x).toBe(1);
    });

    it("plays the market's commercial on the TV ad, and only while it's up", async () =>
    {
        const game     = await loadGame({ money: 1e9 });
        const tv       = game.looks.marketAds[7].g;
        const screen   = tv.getObjectByProperty('type', 'Mesh') as Mesh;
        const { map }  = screen.material as MeshBasicMaterial;
        const version2 = map!.version;
        game.run(1);
        expect(map!.version).toBe(version2); // not bought yet

        for (let i = 0; i < 8; i++)
        {
            buyMod(game, 'marketing');
        }

        game.run(3);
        expect(tv.visible).toBe(true);
        expect(map!.version).toBeGreaterThan(version2 + 10); // a few frames a second, across slides
    });

    it('redraws the price board over the walk-up counter when fish sells for more', async () =>
    {
        const game    = await loadGame({ money: 1e9 });
        const { tex } = game.looks.priceBoard.t;
        game.run(0.05);
        const version2 = tex.version;
        game.run(0.05);
        expect(tex.version).toBe(version2); // nothing changed, so no redraw
        buyMod(game, 'fillets');
        game.run(0.05);
        expect(tex.version).toBeGreaterThan(version2);
    });

    it('ties a headband on the player for crew training, a belt colour a level, white to black', async () =>
    {
        const game = await loadGame({ tiles: bought('runner'), money: 1e9 });
        game.run(0.05);
        expect(game.player.g.band).toBeUndefined();
        buyMod(game, 'training');
        game.run(0.05);
        expect(beltColor(game)).toBe(game.looks.BELTS[0]);

        for (let i = 0; i < 7; i++)
        {
            buyMod(game, 'training');
        }

        game.run(0.05);
        expect(beltColor(game)).toBe(0x1E1E1E);
    });

    it('takes the headband off when the restaurant opens', async () =>
    {
        const game = await loadGame({ money: 1e9, mods: { training: 3 } });
        game.run(0.05);
        expect(game.player.g.band?.visible).toBe(true);
        game.simulation.places.stage.n = 2;
        game.run(0.05);
        expect(game.player.g.band?.visible).toBe(false);
    });

    it('has no headband in a stage 2 game, whatever crew training was bought', async () =>
    {
        const game = await loadGame({ tiles: bought('sushi'), mods: { training: 8 } });
        game.run(0.05);
        expect(game.player.g.band?.visible ?? false).toBe(false);
    });

    it("hangs a menu tag over the kitchen line for each of the chef's specials", async () =>
    {
        const game = await loadGame({ tiles: bought('sushi'), money: 1e9 });
        game.run(0.05);
        expect(game.looks.rail.visible).toBe(false);

        for (let i = 0; i < 3; i++)
        {
            buyMod(game, 'specials');
        }

        game.run(0.05);
        expect(game.looks.rail.visible).toBe(true);
        expect(shown(game.looks.tags)).toBe(3);
    });

    it("puts the restaurant's campaigns up along its west aisle", async () =>
    {
        const game = await loadGame({ tiles: bought('sushi'), money: 1e9 });
        buyMod(game, 'promo');
        buyMod(game, 'promo');
        game.run(0.05);
        expect(shown(game.looks.restaurantAds.map(ad => ad.g))).toBe(2);
    });

    it("grows the chefs' toques with the kitchen crew, a little at a time", async () =>
    {
        const game = await loadGame({ tiles: bought('sushi'), money: 1e9 });
        game.run(0.05);
        const before = hatTop(game);
        const puff   = hatPuff(game);
        buyMod(game, 'crew');
        buyMod(game, 'crew');
        game.run(0.3);
        const growing = hatTop(game);
        game.run(1);
        expect(growing).toBeGreaterThan(before);
        expect(growing).toBeLessThan(hatTop(game));
        expect(hatPuff(game).distanceTo(puff)).toBeCloseTo(2 * 0.06); // along its lean
    });

    it('puts a new marketing campaign in the spotlight: the camera goes over and in close, then back', async () =>
    {
        const game                      = await loadGame({ money: 1e9 });
        const { view }                  = game.stage;
        const focus                     = view.focus.clone();
        const { SPOT_WAIT: SPOT_WAIT2 } = await import('../src/spotlight');
        game.run(0.05);
        buyMod(game, 'marketing');
        game.run(SPOT_WAIT2 + 0.8);
        expect(view.k).toBeCloseTo(1);
        expect(view.close).toBeCloseTo(0.6);
        expect(offFrom(game, [game.looks.marketAds[0].g])).toBeLessThan(0.1); // the posters on the fence
        buyMod(game, 'marketing');
        game.run(SPOT_WAIT2 + 1);
        expect(offFrom(game, [game.looks.marketAds[1].g])).toBeLessThan(0.1); // on to the promoter with the flyers
        game.run(3);
        expect(view.close).toBe(1);
        expect(view.focus.equals(focus)).toBe(true);
    });

    it("puts every other level's look in the spotlight too", async () =>
    {
        const game                      = await loadGame({ tiles: bought(...MARKET), money: 1e9 });
        const { SPOT_WAIT: SPOT_WAIT2 } = await import('../src/spotlight');

        const looked = (id: Parameters<Game['shop']['buyMod']>[0], at: () => Object3D[]) =>
        {
            game.run(4); // the last one's over
            buyMod(game, id);
            game.run(SPOT_WAIT2 + 0.8);
            expect(game.stage.view.close, id).toBeCloseTo(0.6);
            expect(offFrom(game, at()), id).toBeLessThan(0.1);
        };

        looked('fillets', () => [game.looks.priceBoard.mesh]);
        looked('training', () => [game.player.g]);
        game.unlocks.applyUnlock({ id: 'sushi', silent: true });
        looked('specials', () => [game.looks.tags[0]]);
        looked('promo', () => [game.looks.restaurantAds[0].g]);
        const { chefs, cooks } = game.chefs;
        looked('crew', () => [...chefs, ...cooks].map(cook => cook.g));
    });

    it('loads straight into the looks a save had, without popping them in', async () =>
    {
        const game = await loadGame({ tiles: bought(...MARKET, 'sushi'), mods: { marketing: 8, training: 3, specials: 5, promo: 4, crew: 8 } });
        game.run(0.05);
        expect(game.stage.view.close).toBe(1); // nor any spotlight
        const ads = game.looks.restaurantAds.map(ad => ad.g);
        expect(shown(ads)).toBe(4);
        expect(ads[3].scale.x).toBe(1);
        expect(shown(game.looks.tags)).toBe(5);
        expect(game.player.g.band?.visible ?? false).toBe(false); // the market's headband stays with the market
        const top = hatTop(game);
        game.run(0.5);
        expect(hatTop(game)).toBe(top);

        expect(game.looks.marketLooks.visible).toBe(false);
    });

    it("takes the market's looks down with the market at the stage-up", async () =>
    {
        const game = await loadGame({ tiles: bought(...MARKET), money: 1e9, mods: { marketing: 3, fillets: 2 } });
        game.run(0.05);
        expect(game.looks.marketLooks.visible).toBe(true);
        game.unlocks.applyUnlock({ id: 'sushi' });
        game.runUntil(() => !game.looks.marketLooks.visible, 3);
    });
});
