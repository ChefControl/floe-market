import { cellarRules } from './cellarRules';
import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { bought, FLOE_SUSHI, loadGame, MARKET } from './helpers';

const elementById = (id: string) => document.getElementById(id)!;

// A game down in the cellar (the first three bosses beaten, so the grow room's open), the player at the pot.
async function atPot()
{
    const game2                               = await loadGame({ tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), ring: { beaten: 3 } });
    const [plan, cellar, fight, show, render] = await Promise.all([
        import('../src/ecs/cellarPlan'), import('../src/cellar'), cellarRules(), import('../src/chanko'), import('../src/render'),
    ]);
    game2.standing.set(plan.POT_PAD.x, cellar.CY, plan.POT_PAD.z);

    fight.currentFight().pantry = { rice: 8, fish: 8, mush: 8 };
    fight.currentFight().cookT = 1e9;
    game2.run(0.1);

    const film = () =>
    {
        if (show.showCam.k <= 0)
        {
            return;
        }

        render.camera.position.copy(show.showCam.pos);
        render.camera.lookAt(show.showCam.look);
        render.camera.updateMatrixWorld();
    };

    const run = (scale2: number) =>
    {
        for (let time = 0; time < scale2 - 1e-9; time += 1 / 60)
        {
            game2.game.tick(1 / 60);
            film();
        }
    };

    const key = (type: 'keydown' | 'keyup') => window.dispatchEvent(new KeyboardEvent(type, { code: 'Space', cancelable: true }));
    const ptr = ({ type, x, y, on = 'showPlay' }: { type: string; x: number; y: number; on?: string }) => elementById(on).dispatchEvent(new PointerEvent(type, { pointerId: 5, clientX: x, clientY: y, bubbles: true }));

    const onScreen = (x: number, y: number, z: number) =>
    {
        const vector = new Vector3(x, y, z).project(render.camera);

        return { x: (vector.x + 1) / 2 * innerWidth, y: (1 - vector.y) / 2 * innerHeight };
    };

    // Runs on until the show is playing `step`.
    const until = (step: string) =>
    {
        for (let i = 0; i < 1200 && !(show.showState()?.step === step && show.showState()?.phase === 'play'); i++)
        {
            run(1 / 60);
        }
    };

    const pOT = plan.POT;
    const CY  = cellar.CY;

    const open = () =>
    {
        elementById('cook').click();
        run(0.6);
        elementById('showGo').click();
    };

    const cut = (skip: number[] = []) =>
    {
        until('Cut');
        let at = 0;
        show.cutTimes().forEach((when, j) =>
        {
            run(when - at);
            at = when;

            if (!skip.includes(j))
            {
                key('keydown');
                key('keyup');
            }
        });
    };

    const throwOne = () =>
    {
    // (the next piece hops up onto the board first)
        run(0.45);
        const from = onScreen(pOT.x, CY + 0.99, pOT.z + 1.38);
        const to   = onScreen(pOT.x, CY + 1.37, pOT.z);
        ptr({ type: 'pointerdown', x: from.x, y: from.y });
        ptr({ type: 'pointermove', x: from.x + (to.x - from.x) / 2.7, y: from.y + (to.y - from.y) / 2.7 });
        ptr({ type: 'pointerup', x: from.x + (to.x - from.x) / 2.7, y: from.y + (to.y - from.y) / 2.7 });
        run(1.1);
    };

    // Throws until the throw's done (and the basket's tipped in); how many throws it took.
    const throwAll = () =>
    {
        until('Throw');
        const was = show.showState()!.run.got[1].length;

        for (let index2 = 0; index2 < 16 && show.showState()?.step === 'Throw' && show.showState()?.phase === 'play'; index2++)
        {
            throwOne();
        }

        return show.showState()!.run.got[1].length - was;
    };

    // Three pours, held a while.
    const season = () =>
    {
        until('Season');

        for (let i = 0; i < 3; i++)
        {
            run(0.1);
            key('keydown');
            run(0.7);
            key('keyup');
            run(0.8);
        }
    };

    const stir = (scale2 = 6, at?: { x: number; y: number }) =>
    {
        until('Stir');
        const color2 = onScreen(pOT.x, CY + 1.37, pOT.z);
        const point  = at ?? { x: color2.x + 120, y: color2.y };
        ptr({ type: 'pointerdown', x: point.x, y: point.y });
        ptr({ type: 'pointerup', x: point.x, y: point.y });
        let angle = 0;

        for (let i = 0; i < 60 * scale2; i++)
        {
            angle += Math.PI * 2 * 0.8 / 60;
            ptr({ type: 'pointermove', x: color2.x + Math.cos(angle) * 120, y: color2.y + Math.sin(angle) * 120, on: i >= 60 ? 'showSteps' : 'showPlay' });
            run(1 / 60);
        }

        ptr({ type: 'pointerup', x: color2.x, y: color2.y });
    };

    return { g: game2, plan, cellar, fight, show, run, key, ptr, onScreen, until, open, cut, throwOne, throwAll, season, stir, F: () => fight.currentFight() };
}

describe('the cooking show at the pot', () =>
{
    it('a bonus makes the pot\'s batches bigger for a while (the cook\'s as well as the player\'s), and counts down', async () =>
    {
        const { fight, F } = await atPot();
        expect(fight.batchBowls()).toBe(20);
        expect(fight.canShow()).toBe(true);
        expect(fight.showResult(5).pct).toBe(0);
        expect(F().bonus.t).toBe(0);
        expect(fight.showResult(9)).toMatchObject({ pct: 35, name: 'Hearty' });
        expect(fight.batchBowls()).toBe(27);
        expect(fight.canShow()).toBe(false);
        expect(fight.showResult(12).pct).toBe(50);
        expect(fight.batchBowls()).toBe(30);
        // it's saved (a made-up one isn't), and it runs out
        expect(fight.fightFrom(fight.saveFight()).bonus).toEqual({ pct: 50, t: fight.BONUS_S });
        expect(fight.fightFrom({ bonus: { pct: 999, t: 40 } }).bonus).toEqual({ pct: 0, t: 0 });

        for (let time = 0; time < fight.BONUS_S + 0.5; time += 0.5)
        {
            fight.step(0.5);
        }

        expect(F().bonus).toEqual({ pct: 0, t: 0 });
        expect(fight.batchBowls()).toBe(20);
    });

    it('the gong can forecast as if a bonus started now (gong.ts\'s verdict)', async () =>
    {
        const { fight, F } = await atPot();

        for (const factor of ['rice', 'fish'] as const)
        {
            for (let i = 0; i < 3; i++)
            {
                fight.addMachine(factor);
            }
        }

        for (const radius of ['washer', 'salter', 'picker', 'cook', 'attendant'] as const)
        {
            fight.hire(radius);
        }

        for (let time = 0; time < 60; time += 0.05)
        {
            fight.step(0.05);
        }

        const base    = fight.forecast()!;
        const boosted = fight.forecast(0, { bonus: 50 })!;
        expect(boosted.turned).toBeGreaterThanOrEqual(base.turned);
        // (the real cellar's left as it was)
        expect(F().bonus).toEqual({ pct: 0, t: 0 });
        expect(fight.forecast()).toEqual(base);
    });

    it('the gong\'s verdict goes by what a cooking bonus could do: maybe if +35% wins, likely lost if only +50% does', async () =>
    {
        await atPot();
        const [fight, gong] = await Promise.all([cellarRules(), import('../src/gong')]);
        // a crowd of 220: 111 beat him (Hakkaku: more than half)
        const boss   = fight.BOSSES[0];
        const apply  = (turned: number) => ({ boss, turned, worst: null, at: 0 });
        const vector = (base: number, hearty: number, perfect: number) => gong.verdict({ boss, forecast2: apply(base), crowd2: 220, cooked: { hearty: apply(hearty), perfect: apply(perfect) } });
        expect(vector(134, 140, 150)).toBe('win');
        expect(vector(111, 130, 140)).toBe('likelywin');
        expect(vector(100, 111, 125)).toBe('maybe');
        expect(vector(100, 110, 111)).toBe('likelylose');
        expect(vector(100, 105, 110)).toBe('lose');
    });

    it('the player standing at the pot cooks the bigger batch while the bonus lasts', async () =>
    {
        const { g, fight, F } = await atPot();
        fight.showResult(12);
        F().pantry = { rice: 4, fish: 4, mush: 4 };
        F().cookT = 0;
        g.runUntil(() => F().cooked.length > 0, 3);
        expect(F().pot.length + F().counter.length).toBe(30);
    });

    it('the show is a bonus game alone: it starts with nothing on the ledge, and takes nothing and cooks nothing', async () =>
    {
        const { show, run, open, cut, throwAll, season, stir, F } = await atPot();
        F().pantry = { rice: 0, fish: 0, mush: 0 };
        run(0.1);
        expect((elementById('cook') as HTMLButtonElement).disabled).toBe(false);
        expect(elementById('cook').textContent).toContain('Cook');
        expect(elementById('showIntro').textContent).not.toContain('×4');
        open();
        cut();
        throwAll();
        season();
        stir();
        run(1.2);
        expect(show.showState()!.phase).toBe('result');
        expect(F().pantry).toEqual({ rice: 0, fish: 0, mush: 0 });
        expect(F().pot.length).toBe(0);
        expect(F().cooked.length).toBe(0);
    }, 60_000);

    it('the stew\'s cabbage, carrot and tofu are cut with the fish; a piece off each is thrown in, one by one: six throws', async () =>
    {
        const { show, open, cut, throwAll, until } = await atPot();
        open();
        cut();

        expect(show.showState()!.run.got[0]).toEqual([1, 1, 1, 1, 1]);
        expect(throwAll()).toBe(6);
        until('Season');
        const got = show.showState()!.run.got;
        expect(got[1]).toHaveLength(6);

        expect(show.showState()!.stew.in).toHaveLength(6 + 5);
        expect(show.showState()!.stars[1]).toBe(Math.round(got[1].reduce((first, second) => first + second, 0) / 6 * 3));
    }, 60_000);

    it('a missed line counts against the cut; before the grow room\'s open, no mushroom', async () =>
    {
        const { show, open, cut, throwAll, until, F } = await atPot();
        F().beaten = 0;
        open();
        cut([1]);
        until('Throw');
        expect(show.showState()!.run.got[0]).toEqual([1, 0, 1, 1, 1]);
        expect(show.showState()!.stars[0]).toBe(Math.round(4 / 5 * 3));
        // the pieces cut off one by one (the carrot whole, its line missed), and the rice
        expect(throwAll()).toBe(4 + 1);
        // (and then the rest of the three cut, tipped in: the cabbage's, the tofu's, two tuna slices)
        expect(show.showState()!.stew.in).toHaveLength(5 + 1 + 4);
    }, 60_000);

    it('aiming a throw draws a dotted arc to where it\'ll land: cream into the pot, red off it, gone once it\'s let go', async () =>
    {
        const { show, run, ptr, onScreen, plan, cellar, open, cut, until } = await atPot();
        open();
        cut();
        until('Throw');
        run(0.45);
        const pOT  = plan.POT;
        const CY   = cellar.CY;
        const from = onScreen(pOT.x, CY + 0.99, pOT.z + 1.38);
        const mid  = onScreen(pOT.x, CY + 1.37, pOT.z);
        ptr({ type: 'pointerdown', x: from.x, y: from.y });
        expect(show.showState()!.aim.dots).toBe(0);
        // aimed at the pot's middle
        ptr({ type: 'pointermove', x: from.x + (mid.x - from.x) / 2.7, y: from.y + (mid.y - from.y) / 2.7 });
        run(1 / 60);
        expect(show.showState()!.aim).toEqual({ dots: 22, red: 0 });
        // aimed well past the pot
        const far = onScreen(pOT.x + 2.5, CY + 1.37, pOT.z - 1.5);
        ptr({ type: 'pointermove', x: from.x + (far.x - from.x) / 2.7, y: from.y + (far.y - from.y) / 2.7 });
        run(1 / 60);
        expect(show.showState()!.aim).toEqual({ dots: 22, red: 22 });
        ptr({ type: 'pointerup', x: from.x + (far.x - from.x) / 2.7, y: from.y + (far.y - from.y) / 2.7 });
        run(1 / 60);
        expect(show.showState()!.aim.dots).toBe(0);
    }, 60_000);

    it('what\'s thrown in sinks into the stew, and the stir brings it back up', async () =>
    {
        const { show, run, open, cut, throwOne, throwAll, season, stir, until } = await atPot();
        open();
        cut();
        until('Throw');
        throwOne();
        run(1.5);
        // (the first piece of cabbage, down under the top)
        const sunk = show.showState()!.stew.in;
        expect(sunk).toHaveLength(1);

        for (const y of sunk)
        {
            expect(y).toBeLessThan(-0.08);
        }

        throwAll();
        season();
        stir();
        run(1.2);
        expect(show.showState()!.phase).toBe('result');
        // (all back up at the top but the rice)
        const up = show.showState()!.stew.in;
        expect(up.filter(y => y > -0.05)).toHaveLength(up.length - 1);
    }, 60_000);

    it('each seasoning turns the stew its colour, soy darkest', async () =>
    {
        const { show, run, key, open, cut, throwAll, until } = await atPot();
        open();
        cut();
        throwAll();
        until('Season');
        const lum   = (hex: number) => ((hex >> 16) & 255) * 0.3 + ((hex >> 8) & 255) * 0.59 + (hex & 255) * 0.11;
        const dashi = show.showState()!.stew.colour;

        const pour = () =>
        {
            run(0.1);
            key('keydown');
            run(1.1);
            key('keyup');
            run(0.8);
        };

        pour();
        const salted = show.showState()!.stew.colour;
        pour();
        const soy = show.showState()!.stew.colour;
        expect(lum(salted)).toBeGreaterThanOrEqual(lum(dashi));
        expect(lum(soy)).toBeLessThan(lum(salted) - 25);
        pour();
        expect(show.showState()!.stew.colour).not.toBe(soy);
    }, 60_000);

    it('the stew\'s drawn by hand: a flat matte top with a paler line of foam, chunky bubbles and flat fat, a ring where a piece goes under, streaks as it\'s stirred', async () =>
    {
        const { show, run, key, ptr, onScreen, open, cut, stir, until, plan, cellar } = await atPot();
        const graphics                                                                = await import('../src/graphics');
        open();
        cut();
        until('Throw');
        const state = show.stewParts()!;
        const pOT   = plan.POT;
        const CY    = cellar.CY;

        // no shine on any of it
        for (const mesh of [state.top, ...state.bubbles, ...state.fat])
        {
            expect('shininess' in (mesh.material as object)).toBe(false);
        }

        // the top: under 300 triangles, lit as one level face, out to the pot's own circle
        const geo  = state.top.geometry;
        const pos  = geo.attributes.position;
        const nor  = geo.attributes.normal;
        const col  = geo.attributes.color;
        const tris = pos.count / 3;
        expect(geo.index).toBeNull();
        expect(tris).toBeLessThan(300);
        let far = 0;

        for (let index2 = 0; index2 < pos.count; index2++)
        {
            expect([nor.getX(index2), nor.getY(index2), nor.getZ(index2)]).toEqual([0, 1, 0]);
            far = Math.max(far, Math.hypot(pos.getX(index2), pos.getZ(index2)));
        }

        expect(far).toBeCloseTo(0.8, 5);

        // cut unevenly: its triangles are of many sizes
        const area = (time: number) =>
        {
            const [first, second, color2] = [0, 1, 2].map(factor => [pos.getX(time * 3 + factor), pos.getZ(time * 3 + factor)]);

            return Math.abs((second[0] - first[0]) * (color2[1] - first[1]) - (color2[0] - first[0]) * (second[1] - first[1])) / 2;
        };

        const areas = Array.from({ length: state.foamFrom }, (_, time) => area(time));
        expect(Math.max(...areas) / Math.min(...areas)).toBeGreaterThan(2);
        // each triangle one flat colour: the stew's all one, and the foam round its rim paler
        const lum = (time: number) => col.getX(time * 3) * 0.3 + col.getY(time * 3) * 0.59 + col.getZ(time * 3) * 0.11;

        const flat = () =>
        {
            for (let time = 0; time < tris; time++)
            {
                for (const factor of [1, 2])
                {
                    expect(col.getX(time * 3 + factor)).toBe(col.getX(time * 3));
                }
            }
        };

        const shades = (from: number, to: number) => new Set(Array.from({ length: to - from }, (_, time) => lum(from + time).toFixed(4))).size;
        flat();
        expect(shades(0, state.foamFrom)).toBe(1);
        expect(shades(state.foamFrom, tris)).toBe(1);
        expect(lum(state.foamFrom)).toBeGreaterThan(lum(0) + 0.02);
        // chunky bubbles of twenty flat faces, and the fat in flat patches
        expect(state.bubbles[0].geometry.attributes.position.count).toBe(60);
        const patch = state.fat[0].geometry.attributes.position;

        for (let index3 = 0; index3 < patch.count; index3++)
        {
            expect(patch.getY(index3)).toBe(0);
        }

        const toss = (scale2: number) =>
        {
            run(0.45);
            const from = onScreen(pOT.x, CY + 0.99, pOT.z + 1.38);
            const to   = onScreen(pOT.x, CY + 1.37, pOT.z);
            ptr({ type: 'pointerdown', x: from.x, y: from.y });
            ptr({ type: 'pointermove', x: from.x + (to.x - from.x) / 2.7, y: from.y + (to.y - from.y) / 2.7 });
            ptr({ type: 'pointerup', x: from.x + (to.x - from.x) / 2.7, y: from.y + (to.y - from.y) / 2.7 });
            run(scale2);
        };

        const rings = () => state.rings.filter(mesh2 => mesh2.visible);
        // on High the landing has its splash, and the ring's drawn as the piece goes under, a moment later: it spreads, then goes
        expect(graphics.isHigh()).toBe(true);
        toss(0.7);
        expect(rings()).toHaveLength(0);
        run(0.5);
        expect(rings()).toHaveLength(1);
        const ring = rings()[0];
        const was  = ring.scale.x;
        expect(Math.hypot(ring.position.x - pOT.x, ring.position.z - pOT.z)).toBeLessThan(0.7);
        run(0.2);
        expect(ring.scale.x).toBeGreaterThan(was);
        run(1.5);
        expect(rings()).toHaveLength(0);
        // on Low nothing splashes: the landing draws the ring itself
        graphics.choose('low');
        toss(0.7);
        expect(rings()).toHaveLength(1);
        graphics.choose('high');
        run(2);

        for (let index4 = 0; index4 < 16 && show.showState()?.step === 'Throw' && show.showState()?.phase === 'play'; index4++)
        {
            toss(1.1);
        }

        // a seasoning spreads a triangle at a time: half way, some have turned and some haven't, each still one flat colour
        until('Season');
        run(0.1);
        key('keydown');
        run(0.7);
        key('keyup');
        run(0.8);
        run(0.1);
        key('keydown');
        run(0.9);
        flat();
        expect(shades(0, state.foamFrom)).toBeGreaterThan(3);
        key('keyup');
        run(4);
        expect(shades(0, state.foamFrom)).toBe(1);
        run(0.1);
        key('keydown');
        run(0.7);
        key('keyup');
        run(0.8);
        // the streaks show only while it's stirred, and go round with it
        until('Stir');
        expect(state.streaks.visible).toBe(false);
        stir(2);
        expect(state.streaks.visible).toBe(true);
        const turned = state.streaks.rotation.y;
        stir(1);
        expect(state.streaks.rotation.y).not.toBe(turned);
        stir(4);
        run(4);
        expect(state.streaks.visible).toBe(false);
    }, 60_000);

    it('left in the middle of the stir, the soup calms down while the camera pulls back', async () =>
    {
        const { run, until, open, cut, throwAll, season, stir } = await atPot();
        const { end2 }                                          = await import('../src/soupSurface');
        open();
        cut();
        throwAll();
        season();
        until('Stir');
        run(0.9);
        stir(3);
        const whirl = end2.whirl;
        expect(whirl).toBeGreaterThan(0.2);
        elementById('showShut').click();
        run(0.4);
        expect(end2.whirl).toBeLessThan(whirl * 0.7);
    }, 60_000);

    it('the stir starts with the first press on the soup, not anywhere on the screen', async () =>
    {
        const { show, run, until, open, cut, throwAll, season, stir } = await atPot();
        open();
        cut();
        throwAll();
        season();
        until('Stir');
        // a press down in the corner, and circling: the ladle's not taken up, and the clock doesn't start
        stir(7, { x: 4, y: innerHeight - 4 });
        expect(show.showState()).toMatchObject({ step: 'Stir', phase: 'play' });
        expect(show.showState()!.run.got[3]).toEqual([0, 0]);
        // then on the soup: it's on, and five seconds later it's done
        stir(6);
        run(1.2);
        expect(show.showState()!.phase).toBe('result');
        expect(show.showState()!.stars[3]).toBeGreaterThanOrEqual(2);
    }, 60_000);

    it('left half way, it carries on from the same step with its stars, nothing played again', async () =>
    {
        const { show, run, key, open, cut, throwOne, throwAll, until, F } = await atPot();
        open();
        cut([2]);
        until('Throw');
        const cutStars = show.showState()!.stars[0];
        throwOne();
        elementById('showShut').click();
        run(0.6);
        expect(show.showing()).toBe(false);
        const kept = structuredClone(F().show)!;
        expect(kept.step).toBe(1);
        expect(kept.got[0]).toEqual([1, 1, 0, 1, 1]);
        expect(kept.got[1]).toHaveLength(1);
        // no fresh show: Cook carries it on, at the throw, the cut's stars as they were
        run(0.1);
        expect((elementById('cook') as HTMLButtonElement).disabled).toBe(false);
        elementById('cook').click();
        run(0.6);
        expect(elementById('showGo').textContent).toBe('Carry on');
        expect(elementById('showIntro').textContent).toContain(`★ ${cutStars} so far · Throw next`);
        elementById('showGo').click();
        until('Throw');
        expect(show.showState()!.stars[0]).toBe(cutStars);
        expect(show.showState()!.run.got[1]).toEqual(kept.got[1]);
        // (the four cut off, the tofu whole, then the mushroom and the rice, less the one that's in already)
        expect(throwAll()).toBe(6 - 1);
        // ✕ half way through a pour: the pour stops where it is, and counts
        until('Season');
        run(0.1);
        key('keydown');
        run(0.3);
        elementById('showShut').click();
        key('keyup');
        run(0.6);
        expect(F().show!.step).toBe(2);
        expect(F().show!.got[2]).toHaveLength(1);
        const lines = [...F().show!.lines];
        expect(lines).toHaveLength(3);
        open();
        until('Season');
        // (the seasonings' lines are where they were)
        expect(show.showState()!.run.lines).toEqual(lines);
        expect(show.showState()!.run.got[2]).toHaveLength(1);
    }, 60_000);

    it('✕ with a throw in the air: it lands, and counts', async () =>
    {
        const { show, run, ptr, onScreen, plan, cellar, open, cut, until, F } = await atPot();
        open();
        cut();
        until('Throw');
        run(0.1);
        const from = onScreen(plan.POT.x, cellar.CY + 0.99, plan.POT.z + 1.38);
        const to   = onScreen(plan.POT.x, cellar.CY + 1.37, plan.POT.z);
        ptr({ type: 'pointerdown', x: from.x, y: from.y });
        ptr({ type: 'pointerup', x: from.x + (to.x - from.x) / 2.7, y: from.y + (to.y - from.y) / 2.7 });
        run(0.1);
        expect(show.showState()!.run.got[1]).toHaveLength(0);
        elementById('showShut').click();
        expect(F().show!.got[1]).toHaveLength(1);
    }, 60_000);

    it('a show left half way is saved with the game, and carries on after loading', async () =>
    {
        const { show, run, open, cut, throwAll, until, fight, F } = await atPot();
        open();
        cut();
        throwAll();
        until('Season');
        const throwStars = show.showState()!.stars[1];
        elementById('showShut').click();
        run(0.6);
        const saved = fight.saveFight();
        expect(saved.show).toMatchObject({ step: 2 });
        expect(fight.fightFrom(saved).show).toEqual(saved.show);
        // (what doesn't read back starts it fresh; numbers out of range are kept in it)
        expect(fight.fightFrom({ ...saved, show: 'junk' }).show).toBeNull();
        expect(fight.fightFrom({ ...saved, show: { step: 9, got: [[5], 'x'], lines: [2] } }).show).toEqual({ step: 4, got: [[5], [], [], []], lines: [1] });
        // loaded back in: Cook carries on at the seasoning, the stars as they were
        fight.resetFight(fight.fightFrom(JSON.parse(JSON.stringify(saved))));
        F().cookT = 1e9;
        run(0.1);
        open();
        until('Season');
        expect(show.showState()!.stars.slice(0, 2)).toEqual([3, throwStars]);
    }, 60_000);

    it('a bland pot buys nothing, and a new show can start at once', async () =>
    {
        const { show, run, open, until, F } = await atPot();
        // (a show with every step played, all misses)
        F().show = { step: 4, got: [[0, 0, 0, 0, 0], [0, 0], [0, 0, 0], [5.6, 0]], lines: [0.5, 0.5, 0.5] };
        open();
        run(0.1);
        expect(show.showState()!.phase).toBe('result');
        expect(elementById('showCard').textContent).toContain('Cook again any time');
        expect(F().show).toBeNull();
        expect(F().bonus.t).toBe(0);
        elementById('showBack').click();
        run(0.7);
        expect((elementById('cook') as HTMLButtonElement).disabled).toBe(false);
        elementById('cook').click();
        run(0.6);
        expect(elementById('showGo').textContent).toBe('Start');
        elementById('showGo').click();
        until('Cut');
        expect(show.showState()!.run).toMatchObject({ step: 0, got: [[-1, -1, -1, -1, -1], [], [], [0, 0]] });
    }, 60_000);

    it('whoever stands between the camera and the set is put away while it\'s on, and comes back after', async () =>
    {
        const { g, plan, fight, show, run, F } = await atPot();
        const [{ Person }, cellar]             = await Promise.all([import('../src/characters'), import('../src/cellar')]);
        fight.hire('picker');
        run(0.1);
        // the picker, straw hat and all, right in front of the prep board
        const worker = F().crew.find(worker2 => worker2.role === 'picker')!;
        Object.assign(worker, { x: plan.POT.x + 0.45, z: plan.POT.z + 2.05, path: [], steps: [], moving: false });
        g.game.tick(1 / 60);
        const him = cellar.cellar.children.find(object => object instanceof Person && object.visible && Math.hypot(object.position.x - worker.x, object.position.z - worker.z) < 0.3)!;
        expect(him).toBeTruthy();
        const before = cellar.cellar.children.filter(object => object.visible);
        elementById('cook').click();
        run(0.6);
        expect(him.visible).toBe(false);
        // (and not the room: the pot and the hearth stay; what's on the ledge behind the long board goes too)
        expect(show.showState()!.hidden).toBeGreaterThanOrEqual(1);
        expect(cellar.potMesh.visible).toBe(true);
        // (the show's own: the pot's pad, its steam and what's flying off it)
        const put = cellar.cellar.children.filter(object => before.includes(object) && !object.visible && !['potPad', 'potSteam', 'potFlight'].includes(object.name));
        expect(put).toHaveLength(show.showState()!.hidden);

        for (const object of put)
        {
            const box    = new Box3().setFromObject(object);
            const vector = box.getCenter(new Vector3());
            expect(Math.hypot(vector.x - plan.POT.x, vector.z - plan.POT.z)).toBeLessThan(4);
            expect(Math.max(...box.getSize(new Vector3()).toArray())).toBeLessThan(2.7);
        }

        elementById('showShut').click();
        run(0.6);
        expect(show.showing()).toBe(false);
        expect(him.visible).toBe(true);
    }, 60_000);

    it('what the player carries is put away with them while it\'s on, and comes back in their arms after', async () =>
    {
        const { g, run } = await atPot();
        // (twelve bowls in the player's arms, as with the bigger pack)
        const back = g.player.back;
        back.cap = 14;

        for (let i = 0; i < 12; i++)
        {
            back.put(g.items.newBowl({ mush: true }));
        }

        const held = back.all();
        expect(held).toHaveLength(12);
        elementById('cook').click();
        run(0.6);
        expect(held.every(mesh => !mesh.visible)).toBe(true);
        elementById('showShut').click();
        run(0.6);
        expect(held.every(mesh => mesh.visible)).toBe(true);
        expect(back.all()).toEqual(held);
    }, 60_000);

    it('Cook at the pot starts the show: the game holds still, and ✕ ends it with nothing', async () =>
    {
        const { g, show, run, F } = await atPot();
        expect(elementById('cook').hidden).toBe(false);
        elementById('cook').click();
        expect(show.showing()).toBe(true);
        expect(document.body.classList.contains('show')).toBe(true);
        expect(elementById('show').hidden).toBe(false);
        const time = F().t;
        run(2);
        expect(F().t).toBe(time);
        expect(show.showState()?.phase).toBe('intro');
        expect(show.showCam.k).toBe(1);
        elementById('showShut').click();
        expect(F().pantry).toEqual({ rice: 8, fish: 8, mush: 8 });
        run(0.6);
        expect(show.showing()).toBe(false);
        expect(show.showCam.k).toBe(0);
        expect(F().bonus.t).toBe(0);
        expect(g.player.g.visible).toBe(true);
        run(0.1);
        expect(F().t).toBeGreaterThan(time);
    });

    it('plays the four steps for stars, and the stars buy the bonus', async () =>
    {
        const { fight, show, run, until, open, cut, throwAll, season, stir, F } = await atPot();
        open();
        // cut: tap as each line meets the knife
        cut();
        until('Throw');
        expect(show.showState()!.stars[0]).toBe(3);
        // throw: drag each one up from the board and let go, aimed at the pot's middle
        throwAll();
        until('Season');
        expect(show.showState()!.stars[1]).toBeGreaterThanOrEqual(2);
        // season: three pours, held a while
        season();
        // stir: circles round the pot at a steady pace (the mouse up over the step bar above after the first second)
        stir();
        run(1.2);
        const st = show.showState()!;
        expect(st.phase).toBe('result');
        expect(st.stars[3]).toBeGreaterThanOrEqual(2);
        const total = st.stars.reduce((first, second) => first + second, 0);
        const tier  = fight.BONUS_TIERS.find(x => total >= x.min)!;
        expect(F().bonus.pct).toBe(tier.pct);
        // nothing off the ledge, nothing cooked: it's played for the bonus alone, and nothing's kept to carry on
        expect(F().pantry).toEqual({ rice: 8, fish: 8, mush: 8 });
        expect(F().pot.length).toBe(0);
        expect(F().show).toBeNull();
        expect(elementById('showCard').hidden).toBe(false);
        expect(elementById('showCard').textContent).toContain(`★ ${total} / 12`);
        elementById('showBack').click();
        run(0.6);
        expect(show.showing()).toBe(false);

        // no new show while the bonus lasts
        if (tier.pct)
        {
            run(0.1);
            expect((elementById('cook') as HTMLButtonElement).disabled).toBe(true);
            expect(elementById('potBonus').hidden).toBe(false);
            elementById('cook').click();
            expect(show.showing()).toBe(false);
        }
    }, 60_000);
});
