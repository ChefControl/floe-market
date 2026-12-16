import { BufferGeometry, ExtrudeGeometry, ShapeGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, loadGame, RING_DONE } from './helpers';
import { $, offered, ring, SUSHI } from './stage3Ring';

const INCLUDE_CHILDREN = true;
const WITH_MUSHROOMS   = true;

describe('buying into the ring', () =>
{
    it('the gold tile by the hatch takes the player down to the cellar, with a show', async () =>
    {
    // (with fish and rice from upstairs in the player's arms)
        const game                    = await loadGame({ tiles: bought(...SUSHI), fugu: 2, money: 1_100_000, back: 3, backRice: 2 });
        const [cellar, fight, layout] = [await import('../src/cellar'), await import('../src/fight'), game.layout];
        const carried                 = game.player.back.all();
        expect(carried).toHaveLength(5);
        const gold = game.unlocks.tiles.find(tile => tile.id === 'dohyo')!;
        expect(game.unlocks.visibleTiles()).toContain(gold);
        game.placePlayer(gold.x, gold.z);
        game.press('e');
        game.runUntil(() => layout.stage.n === 3, 10);
        game.press('e', 'keyup');
        // what stage 2 made stays upstairs in the restaurant's till: the cellar starts from no chips
        expect(game.wallet.money).toBe(0);
        expect((await import('../src/front')).front.till).toBe(1_100_000 - gold.cost);
        expect($('banner').textContent).toBe('Stage 2 completeFloe Sushi');
        expect(game.player.held).toBe(true);
        expect(offered(game)).toEqual([]); // the cellar's tiles wait for the show
        game.run(1.8);
        // dark, and down the hatch
        expect($('fade').classList.contains('on')).toBe(true);
        expect(layout.level.down).toBe(true);
        expect(game.player.g.position.y).toBe(cellar.CY);
        // the cellar starts with empty hands: what they carried went back up on the dock (the pile and the rice stack)
        expect(game.player.back.totalCount).toBe(0);
        expect(carried.every(mesh => mesh.parent && mesh.position.y > cellar.CY + 10)).toBe(true);
        expect(cellar.cellar.visible).toBe(true);
        expect(game.hall.lamps.every(pointLight => !pointLight.visible)).toBe(true);
        // every light's in place from the start (no recompile mid-bout), the grow room's dark: it hasn't been found
        expect(cellar.lights.every(pointLight => pointLight.visible)).toBe(true);
        expect(cellar.lights[7].intensity).toBe(0);
        game.run(1);
        expect($('banner').textContent).toBe('Stage 3The Dohyo Below');
        game.run(3.5);
        expect(game.player.held).toBe(false);
        expect(game.stage.staging()).toBe(false);
        // a fresh cellar: a rack and a barrel, nothing on the ledge
        expect(fight.currentFight().lines.rice.n).toBe(1);
        expect(fight.currentFight().lines.fish.n).toBe(1);
        expect(fight.currentFight().lines.mush.n).toBe(0);
        expect(fight.currentFight().beaten).toBe(0);
        // the doors shut till the first soup's out, and a practice fight before the first boss (the cellar's tutorial)
        expect(fight.currentFight().quiet).toBe(true);
        expect(fight.currentFight().practice).toBe(true);
        expect(fight.nextBoss()).toBe(fight.PRACTICE);
        // the HUD: bosses beaten on the stage chip, 💪 in the season's place, and the wallet in chips
        game.ui.hud(0);
        expect($('stageName').textContent).toBe('The Dohyo Below');
        expect($('stageCount').textContent).toBe('0/5');
        expect($('power').hidden).toBe(false);
        expect($('season').hidden).toBe(true);
        expect($('cash').classList.contains('chips')).toBe(true);
        expect($('cash').textContent).toBe('🐡0');
        // (the two lines' hands wait for the practice fight: its prize hires them)
        expect(offered(game).sort()).toEqual(['barrel', 'rack']);
    });

    it("however much stage 2 made, it waits in the till: it doesn't buy the cellar, and it's saved", async () =>
    {
        const game = await loadGame({ tiles: bought(...SUSHI), fugu: 2, money: 500_000_000 });
        const gold = game.unlocks.tiles.find(tile => tile.id === 'dohyo')!;
        game.placePlayer(gold.x, gold.z);
        game.press('e');
        game.runUntil(() => game.layout.stage.n === 3, 60);
        game.press('e', 'keyup');
        game.run(6);
        const { front } = await import('../src/front');
        expect(game.wallet.money).toBe(0);
        expect(front.till).toBe(500_000_000 - gold.cost);
        game.saveMod.save();
        const g2 = await loadGame(localStorage.getItem('floe-market-v1')!);
        expect(g2.wallet.money).toBe(0);
        expect((await import('../src/front')).front.till).toBe(500_000_000 - gold.cost);
        // (a stage 2 and a stage 3 game loaded: about 15 s on CI under coverage)
    }, 30_000);

    it('a stage 3 save from before the till keeps what the cellar can have paid it, and the rest goes in the till', async () =>
    {
    // (two bosses beaten: the practice, Hakkaku and Yokobashiri paid 35 + 100 + 250 chips, and Dobu's 300 is next)
        const { front, F } = await ring({ money: 499_000_000, till: null, ring: { beaten: 2 } });
        expect(F().beaten).toBe(2);
        const keep = (35 + 100 + 250 + 300) * 1000;
        expect(front.front.till).toBe(499_000_000 - keep);
        expect((await import('../src/wallet')).wallet.money).toBe(keep);
    });

    it("a stage 3 save from before the till that's in the cellar's budget keeps its chips", async () =>
    {
        const { front } = await ring({ money: 400_000, till: null, ring: { beaten: 2 } });
        expect(front.front.till).toBe(0);
        expect((await import('../src/wallet')).wallet.money).toBe(400_000);
    });

    it("the stage chip says when all five bosses are beaten, and the buyout and Mama's dining hall are what's new on offer", async () =>
    {
        const { g } = await ring({ ring: RING_DONE });
        expect($('stageCount').textContent).toBe('Buyout ready');
        expect(offered(g).filter(id => !['rack', 'barrel', 'bed'].includes(id)).sort()).toEqual(['buyout', 'hall', 'shelves', 'smoke', 'steam']);
    });
});

describe('the ladder', () =>
{
    it("down in the cellar, the player's under the road: the drivers up top wait where they are, and don't stop for them", async () =>
    {
        const { g, cellar }    = await ring({ level: 0 });
        const { TAKEOUT }      = g.counters;
        const { HOUSE_PATH_Z } = await import('../src/layout');
        const { setLevel }     = await import('../src/stage');

        for (let i = 0; i < 12; i++)
        {
            TAKEOUT.stock.put(g.items.newBox({ value: 30, premium: false }));
        }

        g.runUntil(() => TAKEOUT.queue[0]?.got > 0, 40);

        setLevel(true);
        const customer = TAKEOUT.queue[0];
        const at       = customer.g.position.clone();
        g.player.g.position.set(g.world.ROAD2_X, cellar.CY, HOUSE_PATH_Z + 0.4);
        g.run(10);
        expect(customer.g.position.equals(at)).toBe(true);
        expect([customer.held, g.player.booped]).toEqual([0, null]);
    });

    it("doesn't draw the world up top while the player's down in the cellar, and puts it all back after", async () =>
    {
        const { g, cellar }          = await ring({ level: 1 });
        const { hideAbove, leftOut } = await import('../src/levelCull');
        const { Box3 }               = await import('three');
        const { scene }              = g.render;
        const before                 = scene.children.map(object => object.visible);
        const show                   = hideAbove();
        const off                    = scene.children.filter((object, i) => before[i] && !object.visible);
        expect(off.length).toBe(leftOut());
        expect(off.length).toBeGreaterThan(100);

        // (only what's wholly up top: never the cellar, the player or the fans)
        for (const object of off)
        {
            expect(new Box3().setFromObject(object).min.y).toBeGreaterThan(cellar.CY + 15);
        }

        expect(off).not.toContain(g.player.g);
        show();
        expect(scene.children.map(object2 => object2.visible)).toEqual(before);
        // (something that comes down shows straight away)
        const tray = off[0];
        const y    = tray.position.y;
        tray.position.y = cellar.CY;
        hideAbove()();
        const again = hideAbove();
        expect(tray.visible).toBe(true);
        again();
        tray.position.y = y;
        // up on the dock, everything's drawn
        g.stage.setLevel(false);
        hideAbove()();
        expect(leftOut()).toBe(0);
    });

    it('climbs up through the hatch to the dock, and back down, with the light changing', async () =>
    {
    // (with bowls, cured fish and raw rice in the player's arms)
        const { g, cellar, stage, F } = await ring({ level: 1, hands: { bowl: 2, cfish: 3, rice: 1 } });
        const { level }               = g.layout;
        expect(level.down).toBe(true);
        expect(g.player.back.totalCount).toBe(6);
        const [bowls, cured] = [F().counter.length, F().pantry.fish];
        expect(g.render.scene.background).toMatchObject({ r: cellar.CELLAR_SKY.bg.r });
        // (just down from a save, standing by the ladder: off it first, then on)
        g.run(0.1);
        g.player.g.position.set(cellar.LADDER_PAD.x, cellar.CY, cellar.LADDER_PAD.z);
        g.run(1.2);
        expect(level.down).toBe(false);
        expect(g.player.g.position.y).toBeGreaterThan(0);
        // what they carried stays below: bowls back on the counter, cured fish on the ledge, raw rice back in its bin
        expect(g.player.back.totalCount).toBe(0);
        expect([F().counter.length, F().pantry.fish]).toEqual([bowls + 2, cured + 3]);
        expect(stage.view.zoom).toBe(stage.STAGE2_ZOOM);
        expect(g.hall.lamps.every(pointLight => pointLight.visible)).toBe(true);
        // up top, the wallet's in dollars and 💪 is put away
        g.ui.hud(0);
        expect($('cash').classList.contains('chips')).toBe(false);
        expect($('power').hidden).toBe(true);
        // standing on, it doesn't bounce straight back: step off and on again
        g.run(1);
        expect(level.down).toBe(false);
        g.placePlayer(g.layout.HATCH_AT.x + 2, g.layout.HATCH_AT.z);
        g.run(0.2);
        // ...and going down, what's carried up top stays there
        const { newFillet } = await import('../src/items');
        g.player.back.put(newFillet());
        g.placePlayer(g.layout.HATCH_AT.x, g.layout.HATCH_AT.z);
        g.run(1.2);
        expect(level.down).toBe(true);
        expect(g.player.back.totalCount).toBe(0);
        expect(stage.view.zoom).toBe(stage.CELLAR_ZOOM);
        // it's hot down there: the player's in summer clothes, whatever the season up top
        const { setSeason, current } = await import('../src/season');

        const dressedFor = (text: string) => g.player.g.worn().every(piece => !piece.seasons || piece.seasons.includes(text as never));
        expect(dressedFor('summer')).toBe(true);
        // a season's turn doesn't bring the sky into the cellar, or change anyone's clothes down there
        g.saveMod.save();
        const wearing = g.player.g.worn();
        setSeason({ index: (['winter', 'spring', 'summer', 'fall'].indexOf(current()) + 2) % 4 });
        g.run(7);
        expect(g.render.scene.background).toMatchObject({ r: cellar.CELLAR_SKY.bg.r });
        expect(g.player.g.worn()).toEqual(wearing);
        // ...until they're back up top
        g.player.g.position.set(cellar.LADDER_PAD.x, cellar.CY, cellar.LADDER_PAD.z);
        g.run(1.2);
        expect(level.down).toBe(false);
        expect(dressedFor(current())).toBe(true);

        if (current() !== 'summer')
        {
            expect(g.player.g.worn()).not.toEqual(wearing);
        }
    });

    it("keeps the world above out of the cellar: the fish pile, the restaurant's walls and the casino", async () =>
    {
        const { g, cellar } = await ring({ pile: 6 });
        // right under the fish pile, nothing gets picked up
        const pile = g.stations.PILE;
        g.player.g.position.set(pile.x, cellar.CY, pile.z);
        g.run(1);
        expect(g.player.back.totalCount).toBe(0);
        // and the kitchen line upstairs doesn't push anyone around down here
        g.player.g.position.set(0, cellar.CY, 2.6);
        g.run(0.1);
        expect(g.player.g.position.z).toBeCloseTo(2.6);
        // nor do the casino yacht's games open, under its tables
        const { GAMES } = await import('../src/layout');
        g.player.g.position.set(GAMES.roulette.x, cellar.CY, GAMES.roulette.z);
        g.run(0.1);

        for (const id of ['roulette', 'blackjack', 'slots'])
        {
            expect($(id).hidden).toBe(true);
        }
    });

    it("leaves the restaurant's staff up in the world, and brings no news of the seasons down", async () =>
    {
        const { g, cellar } = await ring();
        // the farm's and the garden's people stand on the ground up there, wherever the player is
        expect(g.layout.groundY({ point: { x: -14, z: 0 } })).toBe(g.layout.TERRACES[0].top);
        expect(g.layout.groundY({ point: { x: 0, z: 18 } })).toBeGreaterThan(cellar.CY + 20);
        const season = await import('../src/season');
        g.run(season.SEASON_LEN + 0.1, 0.25);
        expect(season.current()).toBe('spring');
        expect($('toast').textContent).not.toContain('Spring');
    }, 30_000);
});

describe('the rooms', () =>
{
    it('keeps the arena, the hearth room, the prep hall and the office apart, through doorways', async () =>
    {
        const { g, cellar, plan } = await ring();
        const layout2             = g.layout;

        const floorAt = (x: number, z: number) =>
        {
            const other2 = { x, z };
            layout2.keepOnFloor(other2, layout2.walkable());

            return Math.hypot(other2.x - x, other2.z - z) < 1e-6;
        };

        expect(floorAt((layout2.ARENA.x1 + layout2.KITCHEN.x0) / 2, 2)).toBe(false);
        expect(floorAt((layout2.KITCHEN.x1 + layout2.PREP.x0) / 2, 2)).toBe(false);

        for (const distance2 of layout2.DOORS)
        {
            expect(floorAt((distance2.x0 + distance2.x1) / 2, (distance2.z0 + distance2.z1) / 2)).toBe(distance2.b !== 'grow' && distance2.b !== 'den' && distance2.b !== 'loans' && distance2.b !== 'vip' && distance2.b !== 'cards');
        }

        expect(floorAt(16, -4)).toBe(false);
        // where everything is
        expect(cellar.roomAt(cellar.RING)).toBe('arena');
        expect(cellar.roomAt(plan.BAR_PAD)).toBe('arena');
        expect(cellar.roomAt(plan.GONG_PAD)).toBe('arena');
        expect(cellar.roomAt(plan.WATCH)).toBe('arena');
        expect(cellar.roomAt(plan.POT_PAD)).toBe('kitchen');
        expect(cellar.roomAt(plan.COUNTER_PAD)).toBe('kitchen');
        expect(cellar.roomAt(plan.BIN_PADS.rice)).toBe('prep');

        const { LIFT_ROOM, PREP } = g.layout;

        for (const factor of ['rice', 'fish'] as const)
        {
            for (const at of [plan.LIFTS[factor], plan.STORES[factor]])
            {
                expect(at.x).toBeGreaterThan(LIFT_ROOM.x0);
                const other2 = { ...at };
                g.layout.keepOnFloor(other2, g.layout.walkable());
                expect(other2.x).toBeLessThan(PREP.x1);
            }

            expect(plan.CHUTE.to).toBeGreaterThan(LIFT_ROOM.x0);
            expect(plan.CHUTE.from).toBeLessThan(plan.LIFTS[factor].x);
            expect(plan.BINS[factor].x).toBeGreaterThan(LIFT_ROOM.x0);
            // (the circle to take from it is against the wall, on the hall's side: reached only right up at the wall)
            const pad  = plan.BIN_PADS[factor];
            const edge = { x: PREP.x1, z: pad.z };
            g.layout.keepOnFloor(edge, g.layout.walkable());
            expect(Math.hypot(edge.x - pad.x, edge.z - pad.z)).toBeLessThan(pad.r);
            expect(pad.x - pad.r).toBeGreaterThan(PREP.x1 - 0.8);
        }

        // (each chute runs downhill, from under its dumbwaiter's hatch to its lip over the store's mouth)
        expect(cellar.LIFT_LOOP.bottom).toBeGreaterThan(plan.CHUTE.y0);
        expect(plan.CHUTE.y0).toBeGreaterThan(plan.CHUTE.y1);
        expect(Math.abs(plan.CHUTE.to - plan.STORES.rice.x)).toBeLessThan(0.3);
        expect(cellar.roomAt(plan.machinePad('rice', 5))).toBe('prep');
        expect(cellar.roomAt(plan.machinePad('fish', 5))).toBe('prep');
        expect(cellar.roomAt(plan.machinePad('mush', 5))).toBe('grow');
        expect(cellar.roomAt(cellar.OFFICE)).toBe('office');
        expect(cellar.roomAt(cellar.LADDER_PAD)).toBe('landing');
        // from the bins to the soup bar: the prep hall, the hearth room, then the arena, without the landing
        const way = cellar.cellarWay(plan.BIN_PADS.rice, plan.BAR_PAD).map(point2 => cellar.roomAt(point2));
        expect(new Set(way)).toEqual(new Set(['prep', 'kitchen', 'arena']));
        // walking into the earth stops at the wall
        g.player.g.position.set(layout2.ARENA.x1 - 0.2, cellar.CY, 2);

        for (let i = 0; i < 60; i++)
        {
            g.player.g.position.x += 0.05;
            g.run(1 / 60);
        }

        expect(g.player.g.position.x).toBeLessThanOrEqual(layout2.ARENA.x1 + 1e-6);
    });

    it("stops the player at a wall's face, and pushes them out of the prep hall's corners without a jitter", async () =>
    {
        const { g, cellar } = await ring();
        const layout2       = g.layout;
        // walking north into the prep hall's back wall: they stop a body's width short of the floor's edge
        g.player.g.position.set(16, cellar.CY, 3);

        for (let i = 0; i < 90; i++)
        {
            g.player.g.position.z -= 0.05;
            g.run(1 / 60);
        }

        expect(g.player.g.position.z).toBeCloseTo(layout2.PREP.z0 + 0.2, 5);

        // wedged between the dumbwaiter and the sacks, or between it and the bins: out to one clear spot, and kept there
        for (const at of [{ x: 20.2, z: 2.25 }, { x: 20.2, z: 7.7 }, { x: 20.5, z: 8.8 }])
        {
            g.player.g.position.set(at.x, cellar.CY, at.z);
            g.run(1 / 30);
            const was = g.player.g.position.clone();
            g.run(0.3);
            expect(g.player.g.position.distanceTo(was), `from ${at.x}, ${at.z}`).toBeLessThan(1e-6);
            const boxes    = cellar.cellarBoxes({ machines: { rice: 1, fish: 1, mush: 0 } });
            const { x, z } = was;
            expect(boxes.some(([cx, cz, hx, hz]) => Math.abs(x - cx) < hx - 1e-6 && Math.abs(z - cz) < hz - 1e-6)).toBe(false);
            expect(cellar.roomAt({ x, z })).toBe('prep');
        }
    });

    it("keeps the bowl counter's circle out of the way: going through the hearth room takes no bowls, walking up to the counter does", async () =>
    {
        const { g, cellar, plan, F, at } = await ring();
        const { cellarRoute }            = await import('./bot');
        const cOUNTER_PAD                = plan.COUNTER_PAD;
        const boxes                      = cellar.cellarBoxes();
        const back                       = g.player.back;

        const ends = [cellar.LADDER_FOOT, plan.BAR_PAD, plan.BIN_PADS.rice, plan.BENCH_PAD, plan.POT_PAD];

        for (const end of ends)
        {
            for (const second of ends)
            {
                if (end === second)
                {
                    continue;
                }

                let here = { x: end.x, z: end.z };

                checkRoute();

                function checkRoute()
                {
                    for (const point2 of cellar.cellarWay(here, second))
                    {
                        for (const point3 of cellarRoute({ boxes, first: here, second: point2, walls: g.layout.ROOMS[cellar.roomAt(point2)] }))
                        {
                            for (let index2 = 0; index2 <= 40; index2++)
                            {
                                const x = here.x + (point3.x - here.x) * index2 / 40;
                                const z = here.z + (point3.z - here.z) * index2 / 40;
                                expect(Math.hypot(x - cOUNTER_PAD.x, z - cOUNTER_PAD.z), `from ${end.x}, ${end.z} to ${second.x}, ${second.z}, at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeGreaterThan(cOUNTER_PAD.r + 0.3);
                            }

                            here = point3;
                        }
                    }
                }

            }
        }

        // walking past it, from the prep hall's doorway to the workshop's, with bowls on the counter: none taken
        F().counter.push(...Array<boolean>(20).fill(false));
        const layout2 = g.layout;
        const prep    = layout2.DOORS.find(distance2 => distance2.b === 'prep')!;
        const craft   = layout2.DOORS.find(distance2 => distance2.b === 'craft')!;
        const from    = { x: layout2.KITCHEN.x1 - 0.3, z: (prep.z0 + prep.z1) / 2 };
        const to      = { x: (craft.x0 + craft.x1) / 2, z: layout2.KITCHEN.z1 - 0.3 };

        for (let index3 = 0; index3 <= 80; index3++)
        {
            at({ x: from.x + (to.x - from.x) * index3 / 80, z: from.z + (to.z - from.z) * index3 / 80 });
            g.run(1 / 60);
        }

        expect(back.count('bowl')).toBe(0);
        // but walking up to it, the player stops at its side, still on the circle, and their arms fill
        at({ x: cOUNTER_PAD.x - 0.8, z: cOUNTER_PAD.z });

        for (let i = 0; i < 60; i++)
        {
            g.player.g.position.x += 0.05;
            g.run(1 / 60);
        }

        expect(g.player.g.position.x).toBeLessThan(plan.COUNTER.x - 0.5);
        expect(Math.hypot(g.player.g.position.x - cOUNTER_PAD.x, g.player.g.position.z - cOUNTER_PAD.z)).toBeLessThan(cOUNTER_PAD.r);
        expect(back.count('bowl')).toBeGreaterThan(0);
        // (and the circle's on the hearth room's floor, against the counter, and clear of it)
        expect(cellar.roomAt(cOUNTER_PAD)).toBe('kitchen');
        expect(boxes.some(([cx, cz, hx, hz]) => Math.abs(cOUNTER_PAD.x - cx) < hx && Math.abs(cOUNTER_PAD.z - cz) < hz)).toBe(false);
    });

    it("is dug into the earth: every wall's top one height in front and one at the back, the earth level with them, and every room, doorway and tunnel open", async () =>
    {
        const { g, cellar, plan }    = await ring();
        const layout2                = g.layout;
        const { CY, GROUND, ground } = cellar;
        const { Raycaster, Vector3 } = await import('three');
        type SceneObject = import('three').Object3D;
        type Mesh = import('three').Mesh;
        type V3 = import('three').Vector3;
        type P3 = { x: number; y: number; z: number };

        const shown = (object2: SceneObject) =>
        {
            for (let index2: SceneObject | null = object2; index2; index2 = index2.parent)
            {
                if (!index2.visible)
                {
                    return false;
                }
            }

            return true;
        };

        const CELL = 2;
        type Grid = { tri: Float32Array; cells: Map<string, number[]>; lo: V3; hi: V3; cull: boolean };
        const grids = new Map<Mesh, { key: string; grid: Grid }>();

        const gridOf = (mesh: Mesh): Grid =>
        {
            const geometry2 = mesh.geometry;
            const pos       = geometry2.attributes.position;
            const idx       = geometry2.index;
            mesh.updateWorldMatrix(true, false);
            const key = `${geometry2.uuid} ${geometry2.drawRange.start} ${geometry2.drawRange.count} ${(pos as import('three').BufferAttribute).version} ${idx?.version} ${mesh.matrixWorld.elements.join()}`;
            const had = grids.get(mesh);

            if (had?.key === key)
            {
                return had.grid;
            }

            const count2 = idx ? idx.count : pos.count;
            const scale  = Math.max(0, geometry2.drawRange.start);
            const entry  = Math.min(count2, scale + geometry2.drawRange.count);
            // (three.js tests a back side by flipping each triangle; a mirroring matrix flips them too)
            const side   = (mesh.material as import('three').Material).side;
            const flip   = (side === 2 ? false : side === 1) !== mesh.matrixWorld.determinant() < 0;
            const tri    = new Float32Array(Math.max(0, Math.floor((entry - scale) / 3)) * 9);
            const cells  = new Map<string, number[]>();
            const lo     = new Vector3(Infinity, Infinity, Infinity);
            const hi     = new Vector3(-Infinity, -Infinity, -Infinity);
            const vector = new Vector3();

            { let i = scale;

                for (let  time2 = 0; i + 2 < entry; i += 3, time2++)
                {
                    let x0 = Infinity;
                    let x1 = -Infinity;
                    let z0 = Infinity;
                    let z1 = -Infinity;

                    for (let j = 0; j < 3; j++)
                    {
                        const factor = flip ? 2 - j : j;
                        const at     = idx ? idx.getX(i + factor) : i + factor;
                        vector.fromBufferAttribute(pos, at).applyMatrix4(mesh.matrixWorld);
                        tri[time2 * 9 + j * 3] = vector.x;
                        tri[time2 * 9 + j * 3 + 1] = vector.y;
                        tri[time2 * 9 + j * 3 + 2] = vector.z;
                        lo.min(vector);
                        hi.max(vector);
                        x0 = Math.min(x0, vector.x);
                        x1 = Math.max(x1, vector.x);
                        z0 = Math.min(z0, vector.z);
                        z1 = Math.max(z1, vector.z);
                    }

                    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++)
                    {
                        for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++)
                        {
                            const character = `${cx},${cz}`;
                            const list      = cells.get(character);

                            if (list)
                            {
                                list.push(time2);
                            }
                            else
                            {
                                cells.set(character, [time2]);
                            }
                        }
                    }
                }
            }

            const grid = { tri, cells, lo, hi, cull: side !== 2 };
            grids.set(mesh, { key, grid });

            return grid;
        };

        const cast = ({ mesh, from, dir, far }: { mesh: Mesh; from: P3; dir: P3; far: number }) =>
        {
            const { tri, cells, lo, hi, cull } = gridOf(mesh);
            // (only where the ray's inside the mesh's box)
            let t0 = 0;
            let t1 = far;

            for (const first2 of ['x', 'y', 'z'] as const)
            {
                if (Math.abs(dir[first2]) < 1e-12)
                {
                    if (from[first2] < lo[first2] - 1e-6 || from[first2] > hi[first2] + 1e-6)
                    {
                        return null;
                    }

                    continue;
                }

                let ta = (lo[first2] - from[first2]) / dir[first2];
                let tb = (hi[first2] - from[first2]) / dir[first2];

                if (ta > tb)
                {
                    [ta, tb] = [tb, ta];
                }

                t0 = Math.max(t0, ta - 1e-6);
                t1 = Math.min(t1, tb + 1e-6);

                if (t0 > t1)
                {
                    return null;
                }
            }

            const xs   = [from.x + dir.x * t0, from.x + dir.x * t1];
            const zs   = [from.z + dir.z * t0, from.z + dir.z * t1];
            const seen = new Set<number>();
            let best   = Infinity;

            for (let cx = Math.floor(Math.min(...xs) / CELL); cx <= Math.floor(Math.max(...xs) / CELL); cx++)
            {
                for (let cz = Math.floor(Math.min(...zs) / CELL); cz <= Math.floor(Math.max(...zs) / CELL); cz++)
                {
                    for (const time2 of cells.get(`${cx},${cz}`) ?? [])
                    {
                        if (seen.has(time2))
                        {
                            continue;
                        }

                        seen.add(time2);
                        // (Ray.intersectTriangle)
                        const object2 = time2 * 9;
                        const ax      = tri[object2];
                        const ay      = tri[object2 + 1];
                        const az      = tri[object2 + 2];
                        const e1x     = tri[object2 + 3] - ax;
                        const e1y     = tri[object2 + 4] - ay;
                        const e1z     = tri[object2 + 5] - az;
                        const e2x     = tri[object2 + 6] - ax;
                        const e2y     = tri[object2 + 7] - ay;
                        const e2z     = tri[object2 + 8] - az;
                        const nx      = e1y * e2z - e1z * e2y;
                        const ny      = e1z * e2x - e1x * e2z;
                        const nz      = e1x * e2y - e1y * e2x;
                        let DdN       = dir.x * nx + dir.y * ny + dir.z * nz;
                        let sign: number;

                        if (DdN > 0 && cull)
                        {
                            continue;
                        }

                        if (DdN > 0)
                        {

                            sign = 1;
                        }
                        else if (DdN < 0)
                        {
                            sign = -1;
                            DdN = -DdN;
                        }
                        else
                        {
                            continue;
                        }

                        const dx = from.x - ax;
                        const dy = from.y - ay;
                        const dz = from.z - az;
                        // diff × edge2, edge1 × diff
                        const c2x    = dy * e2z - dz * e2y;
                        const c2y    = dz * e2x - dx * e2z;
                        const c2z    = dx * e2y - dy * e2x;
                        const DdQxE2 = sign * (dir.x * c2x + dir.y * c2y + dir.z * c2z);

                        if (DdQxE2 < 0)
                        {
                            continue;
                        }

                        const c1x    = e1y * dz - e1z * dy;
                        const c1y    = e1z * dx - e1x * dz;
                        const c1z    = e1x * dy - e1y * dx;
                        const DdE1xQ = sign * (dir.x * c1x + dir.y * c1y + dir.z * c1z);

                        if (DdE1xQ < 0 || DdQxE2 + DdE1xQ > DdN)
                        {
                            continue;
                        }

                        const QdN = -sign * (dx * nx + dy * ny + dz * nz);

                        if (QdN < 0)
                        {
                            continue;
                        }

                        const distance2 = QdN / DdN;

                        if (distance2 <= far && distance2 < best)
                        {
                            best = distance2;
                        }
                    }
                }
            }

            return best < Infinity ? { distance: best, point: new Vector3(from.x + dir.x * best, from.y + dir.y * best, from.z + dir.z * best) } : null;
        };

        const plain = (object2: SceneObject): object2 is Mesh => object2.type === 'Mesh' && !Array.isArray((object2 as Mesh).material);

        const first = ({ from, dir, object: object2, far = Infinity }: { from: P3; dir: P3; object: SceneObject; far?: number }) =>
        {
            const vector                                  = new Vector3(dir.x, dir.y, dir.z).normalize();
            const meshes: SceneObject[]                   = [];
            const hits: { distance: number; point: V3 }[] = [];
            object2.traverse(object3 =>
            {
                if (!(object3 as Mesh).isMesh || !shown(object3))
                {
                    return;
                }

                if (!plain(object3))
                {
                    meshes.push(object3);

                    return;
                }

                const hit = cast({ mesh: object3, from, dir: vector, far });

                if (hit)
                {
                    hits.push(hit);
                }
            });
            const best  = hits.sort((first2, second) => first2.distance - second.distance)[0] ?? null;
            const other = meshes.length ? new Raycaster(new Vector3(from.x, from.y, from.z), vector, 0, far).intersectObjects(meshes, !INCLUDE_CHILDREN)[0] : undefined;

            return other && (!best || other.distance < best.distance) ? other : best;
        };

        const down = (x: number, z: number, cellar2: SceneObject = cellar.cellar) =>
        {
            const hit = first({ from: { x, y: CY + 20, z }, dir: { x: 0, y: -1, z: 0 }, object: cellar2 });

            return hit ? hit.point.y - CY : null;
        };

        const low = [[-5, layout2.ARENA.z1 + 0.1], [layout2.ARENA.x1 + 0.3, 2], [layout2.KITCHEN.x1 + 0.3, 2], [layout2.CRAFT.x0 + 0.5, layout2.WING.z1 + 0.1], [16, layout2.PREP.z1 + 0.1],
            [layout2.LIFT_ROOM.x1 + 0.1, 4.9], [13, layout2.PREP.z0 - 0.3], [layout2.OFFICE_ROOM.x1 + 0.3, -6]].map(([x, z]) => down(x, z)!);
        const tall   = [[-5, layout2.ARENA.z0 - 0.75], [layout2.ARENA.x0 - 0.75, 0], [7, layout2.OFFICE_ROOM.z0 - 0.25]].map(([x, z]) => down(x, z)!);
        const secret = (distance2: (typeof layout2.DOORS)[number]) => distance2.b === 'grow' || distance2.b === 'den' || distance2.b === 'loans' || distance2.b === 'vip' || distance2.b === 'cards';

        const collectMap = () =>
        {
            const result = [];

            for (const distance2 of layout2.DOORS.filter(distance2 => !secret(distance2) && !(distance2.a === 'resto' && distance2.b === 'wing')))
            {
                result.push(down((distance2.x0 + distance2.x1) / 2, (distance2.z0 + distance2.z1) / 2)!);
            }

            return result;
        };

        const lintels = [...collectMap(), ...plan.TUNNELS.map(time2 =>
            time2.side === 'w' ? down(layout2.ARENA.x0 - 0.08, time2.at + 0.5)! : down(time2.at + 0.5, layout2.ARENA.z0 - 0.08)!)];

        for (const height of low)
        {
            expect(height).toBeCloseTo(low[0], 5);
        }

        for (const height2 of tall)
        {
            expect(height2).toBeCloseTo(tall[0], 5);
        }

        for (const lintel of lintels)
        {
            expect(lintel).toBeCloseTo(lintels[0], 5);
        }

        expect(low[0] - GROUND.cut).toBeGreaterThan(0);
        expect(low[0] - GROUND.cut).toBeLessThan(0.05);
        expect(tall[0] - GROUND.bank).toBeGreaterThan(0);
        expect(tall[0] - GROUND.bank).toBeLessThan(0.05);
        expect(lintels[0]).toBeGreaterThan(low[0] + 0.5);
        expect(lintels[0]).toBeLessThan(tall[0] - 3);

        const earthAt = (x: number, z: number) => down(x, z, ground.open) ?? down(x, z, ground.nearDenShut);

        const open = (radius: { x0: number; x1: number; z0: number; z1: number }) =>
        {
            const out: [number, number][] = [];

            for (let x = radius.x0 + 0.05; x < radius.x1; x += 0.5)
            {
                for (let z = radius.z0 + 0.05; z < radius.z1; z += 0.5)
                {
                    out.push([x, z]);
                }
            }

            return out;
        };

        const collectMap2 = (): ConcatArray<[number, number]> =>
        {
            const result = [];

            for (const distance2 of layout2.DOORS.filter(distance2 => distance2.b !== 'grow'))
            {
                result.push([(distance2.x0 + distance2.x1) / 2, (distance2.z0 + distance2.z1) / 2] as [number, number]);
            }

            return result;
        };

        const floors = [...Object.values(layout2.ROOMS).filter(radius => radius !== layout2.GROW), layout2.LIFT_ROOM].flatMap(open)
            .concat(collectMap2());

        for (const [x, z] of floors)
        {
            expect(earthAt(x, z), `${x}, ${z}`).toBeNull();
            expect(down(x, z, ground.hidden), `${x}, ${z}`).toBeNull();
        }

        // (broken ground like the rest, level with the walls round it at its edges)
        const collectMap3 = () =>
        {
            const result = [];

            for (const [x, z] of [layout2.DEN].flatMap(open))
            {
                result.push([x, z, ground.denHidden] as const);
            }

            return result;
        };

        for (const [x, z, mesh] of [...open(layout2.GROW).map(([x, z]) => [x, z, ground.hidden] as const), ...collectMap3()])
        {
            const height3 = down(x, z, mesh)!;
            expect(height3, `${x}, ${z}`).toBeGreaterThan(GROUND.cut - 0.45);
            expect(height3, `${x}, ${z}`).toBeLessThan(GROUND.cut + 0.85);
        }

        for (const [x, z] of [[-5, layout2.ARENA.z1 + 0.35], [7.5, layout2.WING.z1 + 0.35], [16, layout2.PREP.z1 + 0.35]])
        {
            expect(earthAt(x, z), `${x}, ${z}`).toBeCloseTo(GROUND.cut, 2);
        }

        for (const [x, z] of [[-5, layout2.ARENA.z1 + 1], [7.5, layout2.WING.z1 + 1], [16, layout2.PREP.z1 + 1], [layout2.LIFT_ROOM.x1 + 1, 5], [layout2.GROW.x1 + 1, -5], [layout2.LOANS.x0 - 1, layout2.ARENA.z1 + 3]])
        {
            const height4 = earthAt(x, z)!;
            expect(height4, `${x}, ${z}`).toBeGreaterThan(GROUND.cut - 0.45);
            expect(height4, `${x}, ${z}`).toBeLessThan(GROUND.cut + 0.85);
        }

        for (const [x, z] of [[-5, layout2.ARENA.z0 - 2], [layout2.ARENA.x0 - 2, 0], [7, layout2.OFFICE_ROOM.z0 - 0.5], [16, layout2.GROW.z0 - 2]])
        {
            expect(down(x, z, ground.open), `${x}, ${z}`).toBeCloseTo(GROUND.bank, 5);
        }

        for (const [x, z] of [[-50, 0], [60, 0], [0, 45], [0, -45], [-50, 45], [60, -45]])
        {
            expect(down(x, z, ground.open)).not.toBeNull();
        }

        // the fans' tunnels run under the bank, and nothing of it is in their way from the arena to their far ends
        for (const time2 of plan.TUNNELS)
        {
            const from = { x: time2.mouth.x, y: CY + 1, z: time2.mouth.z };
            const to   = { x: time2.deep.x - from.x, y: 0, z: time2.deep.z - from.z };
            expect(first({ from, dir: to, object: ground.open })?.distance ?? Infinity).toBeGreaterThan(Math.hypot(to.x, to.z) + 0.5);
            // (the west one's far end is near enough Harry's office for its earth to be drawn with the Undertow's)
            expect(earthAt(time2.deep.x, time2.deep.z)).toBeCloseTo(GROUND.bank, 5);
        }

        for (const mesh2 of [ground.open, ground.hidden, ground.denHidden, ground.nearDen, ground.nearDenShut, ground.rocks, ground.kerb, ground.growKerb, ground.denKerb, ground.shutKerb])
        {
            expect((mesh2.material as import('three').Material).type).toBe('MeshBasicMaterial');
        }

        for (const [x, z] of [[-5, layout2.ARENA.z1 + 0.35], [7.5, layout2.WING.z1 + 0.35], [16, layout2.PREP.z1 + 0.35], [layout2.LIFT_ROOM.x1 + 0.35, 5]])
        {
            const height5 = down(x, z, ground.kerb)!;
            expect(height5, `${x}, ${z}`).toBeGreaterThan(low[0]);
            expect(height5, `${x}, ${z}`).toBeLessThan(low[0] + 0.1);
        }

        expect(down(layout2.GROW.x1 + 0.35, -5, ground.growKerb)).toBeNull();
        // in front of the rooms, toward the camera, the rock rises a few metres out, with crags on it ...
        expect(down(-7, layout2.VIP.z1 + 6, ground.open)! - GROUND.cut).toBeGreaterThan(2);
        expect(down(16, layout2.PREP.z1 + 6, ground.open)! - GROUND.cut).toBeGreaterThan(2);

        const { OFF }                                 = await import('../src/render');
        const { CELLAR_ZOOM }                         = await import('../src/stage');
        const { Frustum, Matrix4, PerspectiveCamera } = await import('three');
        const floorsOf                                = [...Object.values(layout2.ROOMS), layout2.LIFT_ROOM].flatMap(radius => open(radius).filter(([x, z]) => Math.round((x - radius.x0) / 0.5) % 2 === 0 && Math.round((z - radius.z0) / 0.5) % 2 === 0));

        for (const [aspect, fov, factor] of [[21 / 9, 40, 1], [9 / 19, 46, 1.28]])
        {
            const cam = new PerspectiveCamera(fov, aspect, 0.1, 200);

            for (const radius of [...Object.values(layout2.ROOMS), layout2.LIFT_ROOM])
            {
                for (const [px, pz] of [[radius.x0 + 0.5, radius.z1 - 0.5], [(radius.x0 + radius.x1) / 2, (radius.z0 + radius.z1) / 2], [radius.x1 - 0.5, radius.z1 - 0.5]])
                {
                    cam.position.set(px + OFF.x * factor * CELLAR_ZOOM, CY + OFF.y * factor * CELLAR_ZOOM, pz + OFF.z * factor * CELLAR_ZOOM);
                    cam.lookAt(px, CY + 0.4, pz);
                    cam.updateMatrixWorld();
                    const sees = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));

                    checkFloorVisibility();

                    function checkFloorVisibility()
                    {
                        for (const [x, z] of floorsOf)
                        {
                            const spot = new Vector3(x, CY + low[0] + 0.02, z);

                            if (!sees.containsPoint(spot))
                            {
                                continue;
                            }

                            const to  = spot.clone().sub(cam.position);
                            const far = to.length();

                            for (const mesh3 of [ground.open, ground.nearDen, ground.rocks])
                            {
                                const hit = plain(mesh3) ? cast({ mesh: mesh3, from: cam.position, dir: to.normalize(), far: far - 0.05 }) : new Raycaster(cam.position, to.normalize(), 0, far - 0.05).intersectObject(mesh3, !INCLUDE_CHILDREN)[0];
                                expect(hit ?? undefined, `from ${px}, ${pz} (${aspect.toFixed(2)}), to ${x}, ${z}: ${mesh3 === ground.rocks ? 'a crag' : 'the rise'}`).toBeUndefined();
                            }
                        }
                    }

                }
            }
        }

        // when the grow room's found, its place opens up, under the tall wall at its back and the low ones round it
        cellar.showGrowRoom();

        for (const [x, z] of open(layout2.GROW))
        {
            expect(down(x, z, ground.open)).toBeNull();
            expect(down(x, z, ground.hidden)).toBeNull();
        }

        expect(down(16, layout2.GROW.z0 - 0.75)).toBeCloseTo(tall[0], 5);
        expect(down(layout2.GROW.x1 + 0.1, -5)).toBeCloseTo(low[0], 5);
        expect(down(13, layout2.PREP.z0 - 0.3)).toBeCloseTo(low[0], 5);
        expect(down(layout2.GROW.x1 + 0.35, -5, ground.growKerb)! - low[0]).toBeGreaterThan(0);

        const stall = { x: plan.CLUB_DOOR.x, z: (plan.CLUB_DOOR.z0 + plan.CLUB_DOOR.z1) / 2 };
        expect(down(stall.x, stall.z)).toBeGreaterThan(low[0] + 0.6);
        cellar.showDen();

        for (const [x, z] of [layout2.DEN, layout2.VIP].flatMap(open))
        {
            expect(earthAt(x, z), `${x}, ${z}`).toBeNull();
            expect(down(x, z, ground.nearDen), `${x}, ${z}`).toBeNull();
        }

        // (along the club's front west of Eddie's room, and along his room's own)
        expect(down(layout2.VIP.x0 - 1.5, layout2.DEN.z1 + 0.5, ground.denKerb)! - low[0]).toBeGreaterThan(0);
        expect(down(layout2.VIP.x0 - 1.5, layout2.DEN.z1 + 1, ground.nearDen)! - GROUND.cut).toBeLessThan(0.85);
        expect(down(-7, layout2.VIP.z1 + 0.35, ground.denKerb)! - low[0]).toBeGreaterThan(0);
        expect(down(-7, layout2.VIP.z1 + 1, ground.nearDen)! - GROUND.cut).toBeLessThan(0.85);
        cellar.showDen(false);
    }, 180_000);

    it("copies its shapes without building a spare one first (render.ts's copyGeo): its lanterns, labels and baked furniture", async () =>
    {
    // three.js' own clone() builds a whole new shape of the same kind at its default size, only to copy over it
        const clone           = BufferGeometry.prototype.clone;
        const spare: string[] = [];

        BufferGeometry.prototype.clone = function (this: BufferGeometry)
        {
            const shape = this instanceof ShapeGeometry || this instanceof ExtrudeGeometry; // (copyGeo clones these, for the luck)

            if (!shape && this.constructor !== BufferGeometry && new Error().stack?.includes('/src/cellar.ts'))
            {
                spare.push(this.type);
            }

            return clone.call(this);
        };

        try
        {
            await ring();
        }
        finally
        {
            BufferGeometry.prototype.clone = clone;
        }

        expect(spare).toEqual([]);
    });

    it('keeps a metre clear in front of every doorway, both sides: nothing stands in the way of going through', async () =>
    {
        const { g, cellar } = await ring({ ring: RING_DONE });
        g.layout.found.grow = true;
        g.layout.found.den = true;
        const six             = { rice: 6, fish: 6, mush: 6 };
        const inWay: string[] = [];

        for (const distance2 of g.layout.DOORS)
        {
            const across = distance2.x1 - distance2.x0 < distance2.z1 - distance2.z0; // (a doorway in a wall along z: going through it is along x)

            for (let angle = 0.15; angle <= 0.85; angle += 0.1)
            {
                for (const out of [-1, -0.5, 0.5, 1])
                {
                    const other2 = across
                        ? { x: out < 0 ? distance2.x0 + out : distance2.x1 + out, z: distance2.z0 + (distance2.z1 - distance2.z0) * angle }
                        : { x: distance2.x0 + (distance2.x1 - distance2.x0) * angle, z: out < 0 ? distance2.z0 + out : distance2.z1 + out };
                    const was = { ...other2 };
                    cellar.collideCellar(other2, six);

                    if (Math.hypot(other2.x - was.x, other2.z - was.z) > 1e-6)
                    {
                        inWay.push(`${distance2.a}-${distance2.b} at ${was.x.toFixed(1)},${was.z.toFixed(1)}`);
                    }
                }
            }
        }

        expect(inWay).toEqual([]);
    });

    it('has a clear way, round all the furniture and six of every machine, on every leg of the work', async () =>
    {
        const { g, cellar, plan } = await ring({ ring: RING_DONE });
        const { cellarRoute }     = await import('./bot');
        const six                 = { rice: 6, fish: 6, mush: 6 };
        const boxes               = cellar.cellarBoxes({ machines: six });
        const inside              = (x: number, z: number) => boxes.some(([cx, cz, hx, hz]) => Math.abs(x - cx) < hx - 0.01 && Math.abs(z - cz) < hz - 0.01);
        const stops               = [cellar.LADDER_FOOT, plan.BIN_PADS.rice, plan.machinePad('rice', 5), plan.BIN_PADS.fish, plan.machinePad('fish', 5),
            plan.machinePad('mush', 5), plan.POT_PAD, plan.COUNTER_PAD, plan.BAR_PAD, plan.GONG_PAD, plan.WATCH, plan.BENCH_PAD, plan.BIN_PADS.rice];

        for (const stop of stops)
        {
            expect(inside(stop.x, stop.z), `stop at ${stop.x}, ${stop.z}`).toBe(false);
        }

        for (let i = 1; i < stops.length; i++)
        {
            let here = { x: stops[i - 1].x, z: stops[i - 1].z };

            for (const point2 of cellar.cellarWay(here, stops[i]))
            {
                for (const point3 of cellarRoute({ boxes, first: here, second: point2, walls: g.layout.ROOMS[cellar.roomAt(point2)] }))
                {
                    for (let index2 = 0; index2 <= 40; index2++)
                    {
                        const x = here.x + (point3.x - here.x) * index2 / 40;
                        const z = here.z + (point3.z - here.z) * index2 / 40;
                        expect(inside(x, z), `from stop ${i - 1} to ${i}, at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
                    }

                    here = point3;
                }
            }
        }
    });

    it('slides what the dumbwaiters bring down their wooden chutes, faster as it goes, and off the lip into the store', async () =>
    {
        const { g, cellar, plan } = await ring();
        const cHUTE               = plan.CHUTE;
        const z                   = plan.LIFTS.fish.z;

        const onChute = () => cellar.cellar.children.filter(object => object.userData.cargo?.kind === 'fish' && Math.abs(object.position.z - z) < 1e-6
      && object.position.x > cHUTE.to && object.position.x < cHUTE.from && Math.abs(object.position.y - (cellar.CY + plan.chuteY(object.position.x) + 0.045)) < 1e-6);
        let fish = onChute()[0];

        for (let i = 0; i < 600 && !fish; i++)
        {
            g.run(1 / 60);
            fish = onChute()[0];
        }

        expect(fish).toBeDefined();
        // down the slope, every step longer than the last, then off the end and gone into the crate
        const xs = [fish.position.x];
        const ys = [fish.position.y];

        while (onChute().includes(fish))
        {
            g.run(1 / 60);
            xs.push(fish.position.x);
            ys.push(fish.position.y);
        }

        expect(xs.length).toBeGreaterThan(20);

        for (let i = 2; i < xs.length - 1; i++)
        {
            expect(ys[i]).toBeLessThan(ys[i - 1]);
            expect(xs[i - 1] - xs[i]).toBeGreaterThanOrEqual(xs[i - 2] - xs[i - 1] - 1e-9);
        }

        g.run(0.5);
        expect(fish.parent).toBe(null);
    });
});

describe('the kitchen, by hand', () =>
{
    it('rice and fish from the bins, ready in the rack and the barrel, cooked into bowls, and sold to the fans for chips', async () =>
    {
        const { g, plan, fight, at, F } = await ring();
        const back                      = g.player.back;
        const cap                       = fight.MACH.rice[0].cap;
        // the dumbwaiter: only as much rice as the drying rack has room for (not an armful it can't take)
        at(plan.BIN_PADS.rice);
        g.run(0.3);
        expect(back.count('rice')).toBe(2);
        g.run(2);
        expect(back.count('rice')).toBe(cap);
        expect(back.hasRoom()).toBe(true);
        // the drying rack takes them all; they're ready after its time
        at(plan.machinePad('rice', 0));
        g.run(1);
        expect(F().lines.rice.m[0].items).toHaveLength(cap);
        expect(back.count('rice')).toBe(0);
        // with the rack full, the dumbwaiter hands out no more
        at(plan.BIN_PADS.rice);
        g.run(1);
        expect(back.count('rice')).toBe(0);
        at(plan.machinePad('rice', 0));
        g.run(fight.MACH.rice[0].time);
        // ready ones come out into the player's arms
        expect(back.count('rrice')).toBe(cap);
        expect(F().lines.rice.m[0].items).toHaveLength(0);
        // at the pot, the ready rice onto the ledge...
        at(plan.POT_PAD);
        g.run(1);
        expect(F().pantry.rice).toBe(cap);
        expect(back.count('rrice')).toBe(0);
        // ...and with no fish, the pot waits on it
        expect(fight.potWaits()).toBe('fish');
        expect(F().counter).toHaveLength(0);
        at(plan.BIN_PADS.fish);
        g.run(2);
        expect(back.count('fish')).toBe(fight.MACH.fish[0].cap);
        at(plan.machinePad('fish', 0));
        g.run(1 + fight.MACH.fish[0].time);
        expect(back.count('cfish')).toBe(fight.MACH.fish[0].cap);

        at(plan.POT_PAD);
        g.runUntil(() => F().pot.length > 0, 5);
        g.run(0.2);
        expect(F().pantry).toMatchObject({ rice: cap - fight.PER_BATCH, fish: cap - fight.PER_BATCH });
        expect(F().pot.length).toBeGreaterThan(0);
        expect(F().pot.length + F().counter.length).toBe(fight.BATCH);
        g.run(3);
        expect(F().pot).toHaveLength(0);
        expect(F().counter).toHaveLength(fight.BATCH);
        expect(fight.potWaits()).toBe('rice');

        for (const mesh of back.all())
        {
            back.takeKind(g.items.kindOf(mesh));
            g.render.scene.remove(mesh);
        }

        at(plan.COUNTER_PAD);
        g.run(2);
        const count2 = Math.min(back.cap, fight.BATCH);
        expect(back.count('bowl')).toBe(count2);
        const money = g.wallet.money;
        at(plan.BAR_PAD);
        g.run(2);
        expect(back.count('bowl')).toBe(0);

        g.runUntil(() => F().stall.length === 0, 200);
        g.run(0.1);
        expect(g.wallet.money).toBe(money);
        expect(F().piles.bar).toBeCloseTo(count2 * fight.PRICE * fight.CUT, 5);
        at(plan.CHIP_SPOT);
        g.run(1);
        expect(F().piles.bar).toBe(0);
        expect(g.wallet.money - money).toBeCloseTo(count2 * fight.PRICE * fight.CUT * fight.CHIP, -1);
        // (💪: the fans fed in this bout's preparation, which may not be all of them: the first came in an earlier bout)
        expect(fight.strength()).toBe(F().bout.fed);
        expect(fight.strength()).toBeGreaterThan(0);
        g.ui.hud(0);
        expect($('powerN').textContent).toBe(String(fight.strength()));
    }, 30_000);

    it('at a machine with full arms, swaps ready ones for raw ones, one for one', async () =>
    {
        const { g, plan, fight, at, F } = await ring();
        const back                      = g.player.back;
        const cap                       = fight.MACH.rice[0].cap;
        // a rack of ready rice counts as room: the dumbwaiter hands out a rackful
        F().lines.rice.m[0].items = Array(cap).fill(1);
        at(plan.BIN_PADS.rice);
        g.run(3);
        expect(back.count('rice')).toBe(cap);
        // arms full (with bowls besides)
        const { newBowl } = await import('../src/items');

        while (back.hasRoom())
        {
            back.put(newBowl({ mush: false }));
        }

        at(plan.machinePad('rice', 0));
        g.run(1);
        expect(back.count('rrice')).toBe(cap);
        expect(back.count('rice')).toBe(0);
        expect(F().lines.rice.m[0].items).toHaveLength(cap);
        expect(F().lines.rice.m[0].items.every(item => item < 0.2)).toBe(true);
    });

    it('one spot works every rack, moving along to the middle of the row as more are built', async () =>
    {
        const { g, plan, fight, at, F } = await ring();
        const back                      = g.player.back;
        const cap                       = fight.MACH.rice[0].cap;
        const first                     = plan.machineAt('rice', 0);
        // (one rack: the spot's in front of it)
        expect(plan.machinePad('rice', 0, 1)).toMatchObject({ x: first.x });

        for (let i = 1; i < plan.MAX_MACHINES; i++)
        {
            fight.addMachine('rice');
        }

        const count2 = F().lines.rice.n;
        const spot   = plan.machinePad('rice', 0, count2);
        // (six: one spot for all of them, in the middle of the row)
        expect(count2).toBe(plan.MAX_MACHINES);

        for (let i = 0; i < count2; i++)
        {
            expect(plan.machinePad('rice', i, count2)).toEqual(spot);
        }

        expect(spot.x).toBeCloseTo((first.x + plan.machineAt('rice', count2 - 1).x) / 2);

        // from it, the racks are filled the nearest first, an armful at a time, right out to the ends of the row
        const trip = () =>
        {
            at(plan.BIN_PADS.rice);
            g.run(3);
            expect(back.count('rice')).toBeGreaterThan(0);
            at(spot);
            g.run(2);
            expect(back.count('rice')).toBe(0);
        };

        trip();
        const after1 = F().lines.rice.m.map(machine => machine.items.length);
        expect(after1[2] + after1[3]).toBe(2 * cap);
        expect(after1[0] + after1[5]).toBe(0);
        trip();
        expect(F().lines.rice.m[0].items.length).toBeGreaterThan(0);
        // and once they're ready, they come out from there too, from the far ends as well
        g.run(fight.MACH.rice[0].time + 0.5);
        at(plan.BIN_PADS.rice);
        g.run(0.5);
        at(spot);
        g.run(3);
        expect(back.count('rrice')).toBe(back.cap);
        expect(fight.doneCount('rice', F().lines.rice.m[0]) + fight.doneCount('rice', F().lines.rice.m[2])).toBeLessThan(2 * cap);
    });

    it('the pot, the counter and the soup bar are each their own: a batch fills the pot, ladled out onto the counter', async () =>
    {
        const { g, F, fight } = await ring();
        const { potShows }    = await import('../src/ringKitchen');
        F().pot.length = 0;
        F().counter.length = 0;
        g.run(0.1);
        expect(potShows()).toEqual({ stew: 0, tag: 0, landed: 0 });

        // a batch in the pot: the stew up, the tag saying how many bowls
        for (let i = 0; i < fight.BATCH; i++)
        {
            F().pot.push(false);
        }

        g.run(1 / 60);
        expect(potShows().stew).toBeCloseTo(fight.BATCH / fight.POT_CAP, 1);
        expect(potShows().tag).toBeGreaterThan(fight.BATCH - 2);
        // out a bowl at a time onto the counter, the stew going down with each, the bowls flying over
        g.run(0.5);
        expect(potShows().stew).toBeGreaterThan(0);
        expect(potShows().stew).toBeLessThan(fight.BATCH / fight.POT_CAP - 0.05);
        expect(F().counter.length).toBeGreaterThan(0);
        expect(F().pot.length + F().counter.length).toBe(fight.BATCH);
        // (going down smoothly, the last bowl's worth too: it sinks to the pot's floor rather than vanishing)
        let last = potShows().stew;
        let drop = 0;

        for (let i = 0; i < 180; i++)
        {
            g.run(1 / 60);
            drop = Math.max(drop, last - potShows().stew);
            last = potShows().stew;
        }

        expect(drop).toBeLessThan(0.3 / 60 + 1e-6);
        expect(potShows()).toEqual({ stew: 0, tag: 0, landed: fight.BATCH });
        expect(F().counter).toHaveLength(fight.BATCH);
        // carrying bowls from the counter to the soup bar leaves the pot as it is
        F().counter.splice(0, 3);
        g.run(0.5);
        expect(potShows()).toEqual({ stew: 0, tag: 0, landed: fight.BATCH - 3 });

        // and a full counter stops the ladle: what's left waits in the pot
        while (F().counter.length < fight.COUNTER_CAP)
        {
            F().counter.push(false);
        }

        F().pot.push(WITH_MUSHROOMS, WITH_MUSHROOMS);
        g.run(1);
        expect(F().pot).toHaveLength(2);
        F().counter.splice(0, 5);
        g.run(1);
        expect(F().pot).toHaveLength(0);
    });

    it('says what it wants over the pot and the soup bar, and what each place does at it', async () =>
    {
        const { g, plan, fight, at, F } = await ring();
        const { bubbles }               = await import('../src/ringKitchen');
        g.run(5);
        expect(F().queue.length).toBeGreaterThan(0);
        expect(fight.potWaits()).toBe('rice');
        expect(bubbles().pot).toBe('rice'); // 🌾?
        expect(bubbles().bar).toBe(true);
        F().pantry.rice = fight.PER_BATCH;
        g.run(0.2);
        expect(bubbles().pot).toBe('fish');
        // the tips
        at(plan.POT_PAD);
        g.run(0.1);
        expect($('tip').textContent).toContain('The pot');
        at(plan.machinePad('rice', 0));
        g.run(0.1);
        expect($('tip').textContent).toContain('Drying rack 1');
        at(plan.BAR_PAD);
        g.run(0.1);
        expect($('tip').textContent).toContain('The soup bar');
        expect($('tip').textContent).toContain(`a bowl pays 🐡 ${+(fight.PRICE * fight.CUT).toFixed(2)}`);
    });

});
