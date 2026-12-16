import { cellarRules } from './cellarRules';
import { describe, expect, it } from 'vitest';
import { FACE } from '../src/icons/bosses';
import { fillStall, bought, FLOE_SUSHI, loadGame, MARKET, overHall, type SaveFixture } from './helpers';
import { clearBelow } from './standing';

const elementById = (id: string) => document.getElementById(id)!;
const SUSHI       = [...MARKET, 'sushi', ...FLOE_SUSHI];

async function ring(save: SaveFixture = {})
{
    const game                                    = await loadGame({ tiles: bought(...SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), ...save });
    const [cellar, plan, fight, undertow, office] = await Promise.all([
        import('../src/cellar'), import('../src/ecs/cellarPlan'), cellarRules(), import('../src/undertow'), import('../src/office'),
    ]);
    const at = (point: { x: number; z: number }) => game.standing.set(point.x, cellar.CY, point.z);

    return { g: game, cellar, plan, fight, undertow, office, at, F: () => fight.currentFight() };
}

const standable = (game: Awaited<ReturnType<typeof loadGame>>, cellar: typeof import('../src/cellar'), point: { x: number; z: number }) =>
{
    const other = { ...point };
    game.layout.keepOnFloor(other, game.layout.walkable());
    clearBelow(other, { cellar, layout: game.layout });

    return Math.hypot(other.x - point.x, other.z - point.z) < 1e-6;
};

const middle = (radius: { x0: number; x1: number; z0: number; z1: number }) => ({ x: (radius.x0 + radius.x1) / 2, z: (radius.z0 + radius.z1) / 2 });

const doorAt = (plan: typeof import('../src/ecs/cellarPlan')) => ({ x: plan.CLUB_DOOR.x, z: (plan.CLUB_DOOR.z0 + plan.CLUB_DOOR.z1) / 2 });
const front  = (plan: typeof import('../src/ecs/cellarPlan')) => ({ x: plan.STALLS.x + 0.25, z: doorAt(plan).z });
const inside = (plan: typeof import('../src/ecs/cellarPlan')) => ({ x: plan.STALLS.x - 0.5, z: doorAt(plan).z });

describe('the Undertow', () =>
{
    it("is a secret until the second boss is beaten: the out-of-order stall in Mama Moray's restroom, out of order, and nobody can walk in", async () =>
    {
        const { g, cellar, plan, at } = await ring({ ring: { beaten: 1, lines: { mush: { n: 1 } } } });
        const southDoor               = await import('../src/southDoor');
        const layout2                 = g.layout;
        expect(layout2.found.den).toBe(false);
        expect(cellar.parts.den.visible).toBe(false);
        expect(cellar.parts.denHidden.visible).toBe(true);
        expect(cellar.lights[9].intensity).toBe(0);

        for (const distance of layout2.DOORS.filter(time => time.b === 'den'))
        {
            expect(standable(g, cellar, middle(distance))).toBe(false);
        }

        expect(standable(g, cellar, middle(layout2.DEN))).toBe(false);
        // the restroom's open to anyone, through the dining wing, but the stall's taped across
        expect(standable(g, cellar, { x: layout2.LOO.x1 - 0.5, z: layout2.LOO.z0 + 1 })).toBe(true);
        g.run(0.1);
        expect(standable(g, cellar, { x: plan.STALLS.x, z: doorAt(plan).z })).toBe(false);
        // try it: out of order, really, and its back stays shut
        at(front(plan));
        g.runUntil(() => southDoor.wayState().says === southDoor.LINES.nobody, 3);
        expect(southDoor.wayState().scene).toBeNull();
        expect(g.player.held).toBe(false);
        g.run(3);
        expect(southDoor.wayState().open).toBe(0);
        expect(layout2.found.den).toBe(false);
    });

    it("opens when Yokobashiri's beaten: Mr. Fugu hands over his matchbook, the doorman asks for the password, and the stall's back swings in on the club", async () =>
    {
        const { g, plan, fight, cellar, at, F } = await ring({ ring: { beaten: 1, lines: { mush: { n: 1 } } } });
        const southDoor                         = await import('../src/southDoor');
        const { DESK_PAD }                      = await import('../src/office');
        const { fogLeft }                       = await import('../src/clubFog');
        at(plan.GONG_PAD);
        g.run(0.1);
        expect(fight.ringGong()).toBe(true);
        const need = fight.toBeat(fight.BOSSES[1]);
        g.runUntil(() =>
        {
            fillStall(fight, need);

            return F().rush!.done;
        }, 31 + fight.WALK_IN);
        expect(F().rush!.win).toBe(true);
        g.run(fight.BOUT.sit + fight.BOUT.fight + 0.5);
        expect(F().beaten).toBe(2);
        // the card says there's a way in now; the room's not there yet
        expect(elementById('fightCard').hidden).toBe(false);
        expect(elementById('fightCard').textContent).toContain('🔓 New: Back-Alley Ring, bowl slide, steam baskets, a way');
        expect(g.layout.found.den).toBe(false);
        // the card goes, his crowd goes home, the next bout begins: Mr. Fugu wants a word, a "!" over him
        elementById('fightCard').click();
        g.runUntil(() => southDoor.wayState().calling, fight.EPIC_PAY + 1);
        expect(F().rush).toBeNull();
        expect(g.layout.found.den).toBe(false);
        // trying the stall before he's had his word: "Password?" through a slot in its back, and nobody's let in
        at(front(plan));
        g.runUntil(() => southDoor.wayState().says === southDoor.LINES.ask, 3);
        g.runUntil(() => southDoor.wayState().says === southDoor.LINES.no, 3);
        expect(southDoor.wayState().scene).toBeNull();
        // (his bubble left to fade)
        g.runUntil(() => southDoor.wayState().says === '', 8);
        expect(g.layout.found.den).toBe(false);
        // at his desk: the camera on him, the cellar holding still, his lines a tap at a time, and his matchbook
        at(DESK_PAD);
        g.run(0.1);
        expect(southDoor.wayState().scene).toBe('fugu');
        expect(g.player.held).toBe(true);
        const time = F().t;

        for (const line of southDoor.LINES.fugu)
        {
            g.runUntil(() => southDoor.wayState().says === line, 6);
            // (a tap while he's still saying it shows the rest of it at once)
            g.run(0.4);
            expect(elementById('wayLine').textContent).not.toBe(line);
            g.press(' ');
            expect(elementById('wayLine').textContent).toBe(line);
            g.run(0.5);
            expect(southDoor.wayState().says).toBe(line);
            g.press(' ');
        }

        // then his matchbook's up close, to turn about and pocket
        g.run(0.8);
        expect(elementById('wayLook').hidden).toBe(false);
        expect(F().den.book).toBe(false);
        // (the room behind it dimmed, but lightly: 20%, not 70%)
        expect(southDoor.wayState().dim).toBeCloseTo(0.2, 2);
        g.press('ArrowLeft');
        g.run(0.5);
        g.press('ArrowLeft', 'keyup');
        elementById('wayPocket').click();
        g.runUntil(() => southDoor.wayState().scene === null, 2);
        expect(elementById('wayLook').hidden).toBe(true);
        expect(F().t).toBe(time);
        expect(F().den.book).toBe(true);
        expect(southDoor.wayState().scene).toBeNull();
        expect(g.player.held).toBe(false);

        at(front(plan));
        g.run(0.1);
        expect(southDoor.wayState().scene).toBe('door');
        expect(g.player.held).toBe(true);
        g.runUntil(() => southDoor.wayState().says === southDoor.LINES.ask, 4);
        expect(g.standing.x).toBeLessThan(plan.STALLS.x);
        g.runUntil(() => southDoor.wayState().says === southDoor.LINES.ok, 3);
        g.runUntil(() => g.layout.found.den, 3);
        expect(F().den.way).toBe(true);
        expect(F().den.door).toBe(true);
        g.runUntil(() => southDoor.wayState().scene === null, 4);
        expect(g.player.held).toBe(false);
        expect(southDoor.wayState().open).toBeGreaterThan(0.9);
        expect(cellar.parts.den.visible).toBe(true);
        expect(cellar.parts.denHidden.visible).toBe(false);
        expect(cellar.lights[9].intensity).toBeGreaterThan(0);
        g.run(0.5);
        expect(fogLeft()).toBeLessThan(1);
        // through it and into the club; the stall's front open now
        const layout2 = g.layout;
        expect(standable(g, cellar, doorAt(plan))).toBe(true);
        expect(standable(g, cellar, middle(plan.CLUB_WAY))).toBe(true);
        expect(standable(g, cellar, { x: plan.STALLS.x, z: doorAt(plan).z })).toBe(true);
        expect(cellar.roomAt(middle(layout2.DEN))).toBe('den');
        // the door shuts behind you, and opens as you come up to it again: from the restroom, a good evening through the slot
        at(middle(layout2.DEN));
        g.run(0.5);
        at({ x: layout2.ARENA.x0 + 3, z: 0 });
        g.run(3);
        expect(southDoor.wayState().open).toBeLessThan(0.1);
        expect(standable(g, cellar, doorAt(plan))).toBe(false);
        at(inside(plan));
        g.run(0.2);
        expect(southDoor.wayState().says).toBe(southDoor.LINES.evening);
        g.runUntil(() => southDoor.wayState().open > 0.9, 3);
    // (a whole bout, and the club built: longer than most)
    }, 40_000);

    it('the way in: the band through the out-of-order stall, louder nearer it; the first time it opens on the club, its smoke rolls back', async () =>
    {
        const { g, plan, cellar, at, F } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } }, den: { door: false } } });
        const doorway                    = await import('../src/doorway');
        const southDoor                  = await import('../src/southDoor');
        const { club }                   = await import('../src/noir');
        const { fogLeft }                = await import('../src/clubFog');
        const layout2                    = g.layout;
        const door                       = doorAt(plan);
        expect(F().den.door).toBe(false);
        // in the restroom: the band, muffled, louder nearer the stall; and the view in a little closer
        at({ x: layout2.LOO.x1 - 0.3, z: layout2.LOO.z0 + 0.5 });
        g.run(0.2);
        const far = club.k;
        expect(far).toBeGreaterThan(0);
        at(front(plan));
        g.run(0.2);
        expect(club.k).toBeGreaterThan(far);
        expect(club.muffle).toBe(1);
        expect(standable(g, cellar, door)).toBe(false);
        g.run(3);
        expect(g.stage.view.close).toBeCloseTo(doorway.CLOSE.loo, 2);
        // till it's open, the club behind it is under a bank of smoke
        expect(fogLeft()).toBe(1);
        // into the stall: a good evening through the slot, and its back swings open, the band coming through clear
        at(inside(plan));
        g.runUntil(() => southDoor.wayState().open > 0.9, 3);
        g.run(0.5);
        expect(F().den.door).toBe(true);
        expect(g.player.held).toBe(false);
        expect(southDoor.wayState().open).toBeGreaterThan(0.9);
        expect(standable(g, cellar, door)).toBe(true);
        expect(club.muffle).toBeLessThan(0.1);
        // the smoke rolls back off the room
        expect(fogLeft()).toBeGreaterThan(0);
        g.runUntil(() => fogLeft() === 0, 6);
        // in the club, the band at full
        at(middle(layout2.DEN));
        g.run(0.2);
        expect(club).toEqual({ k: 1, muffle: 0, vol: 1 });

        for (const radius of [layout2.LOANS, layout2.CARDS, layout2.VIP])
        {
            for (const [px, pz] of [[radius.x0 + 0.25, radius.z0 + 0.25], [radius.x1 - 0.25, radius.z0 + 0.25], [radius.x0 + 0.25, radius.z1 - 0.25], [radius.x1 - 0.25, radius.z1 - 0.25], [(radius.x0 + radius.x1) / 2, (radius.z0 + radius.z1) / 2]])
            {
                at({ x: px, z: pz });
                g.run(0.1);
                expect(club.k, `${px}, ${pz}`).toBe(1);
                expect(club.vol, `${px}, ${pz}`).toBeLessThan(1);
                expect(club.muffle, `${px}, ${pz}`).toBeGreaterThan(0);
            }
        }

        // and in the club the camera's in closer than in the rest of the cellar (closer than in the restroom)
        at(middle(layout2.DEN));
        g.run(3);
        expect(g.stage.view.close).toBeCloseTo(doorway.CLOSE.club, 2);
        expect(doorway.CLOSE.club).toBeLessThan(doorway.CLOSE.loo);
        // and the player's stride as much shorter, so the club's as big on foot as it looks
        expect(g.simulation.player.stride).toBeCloseTo(doorway.CLOSE.club, 2);
        // (back to full out in the cellar)
        at(middle(layout2.ARENA));
        g.run(3);
        expect(g.simulation.player.stride).toBe(1);
        // the stall's back shuts behind you, and opens as you come up to it again
        at({ x: layout2.LOO.x1 - 0.3, z: layout2.LOO.z0 + 0.5 });
        g.run(2);
        expect(southDoor.wayState().open).toBeLessThan(0.1);
        expect(standable(g, cellar, door)).toBe(false);
        at(inside(plan));
        g.runUntil(() => southDoor.wayState().open > 0.9, 2);
        // (and it's open for a game loaded later, the smoke long gone)
        expect(fogLeft()).toBe(0);
    });

    it("is still behind the door, on loading a game that's beaten two but not been let in", async () =>
    {
        const { g, cellar, F } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } }, den: { book: false, way: false } } });
        const southDoor        = await import('../src/southDoor');
        expect(F().den.way).toBe(false);
        expect(g.layout.found.den).toBe(false);
        expect(southDoor.wayState().calling).toBe(true);
        expect(cellar.parts.den.visible).toBe(false);
    });

    it("leaves no marking of the Family's pads up top, on the world over the cellar", async () =>
    {
        await loadGame({ tiles: bought(...MARKET, 'sushi') });
        const [{ scene }, { BOOTH_PADS }, { CY }] = await Promise.all([import('../src/render'), import('../src/ecs/cellarPlan'), import('../src/cellar')]);
        const { Mesh, Vector3 }                   = await import('three');

        const shown = (object: import('three').Object3D) =>
        {
            for (let index: typeof object | null = object; index; index = index.parent)
            {
                if (!index.visible)
                {
                    return false;
                }
            }

            return true;
        };

        const at = new Vector3();

        for (const factor of ['eddie', 'harry', 'tommy'] as const)
        {
            const pad          = BOOTH_PADS[factor];
            const up: string[] = [];
            scene.traverse(object =>
            {
                if (!(object instanceof Mesh) || !shown(object))
                {
                    return;
                }

                object.getWorldPosition(at);

                if (at.y > CY + 3 && Math.hypot(at.x - pad.x, at.z - pad.z) < 0.01)
                {
                    up.push(object.name || object.uuid);
                }
            });
            expect(up, factor).toEqual([]);
        }
    });

    it("is there on loading a game that's beaten two, with each of the Family's pads clear to stand on and his table in the way", async () =>
    {
        const { g, cellar, plan } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        expect(g.layout.found.den).toBe(true);

        for (const factor of ['eddie', 'harry', 'tommy'] as const)
        {
            expect(standable(g, cellar, plan.BOOTH_PADS[factor]), factor).toBe(true);
            expect(standable(g, cellar, plan.DESKS[factor]), factor).toBe(false);
        }

        // Harry's in his office, through the club's west wall, his bookkeeper's desk in the corner
        const layout2 = g.layout;
        const door    = layout2.DOORS.find(distance => distance.b === 'loans')!;
        expect(cellar.roomAt(plan.BOOTH_PADS.harry)).toBe('loans');
        expect(standable(g, cellar, middle(door))).toBe(true);
        expect(standable(g, cellar, plan.LEDGER.desk)).toBe(false);
        expect(cellar.cellarWay(plan.DRINK_PAD, plan.BOOTH_PADS.harry).length).toBeGreaterThan(1);
    });

    it("can't hear the fans in the arena from in the club: none of their bubbles show while you're in the Undertow", async () =>
    {
        const { g, plan, cellar, at } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const swarm                   = await import('../src/swarm');
        const fight2                  = (await import('../src/fight')).currentFight();
        const layout2                 = g.layout;
        fight2.stall.length = 0;

        // in the club and in Eddie's room, all through the bout's preparation, while the fans go hungry
        for (const point of [{ x: (layout2.DEN.x0 + layout2.DEN.x1) / 2, z: (layout2.DEN.z0 + layout2.DEN.z1) / 2 }, plan.BOOTH_PADS.eddie])
        {
            at(point);

            for (let i = 0; i < 40; i++)
            {
                g.run(0.1);
                expect(swarm.said()).toEqual([]);
            }
        }

        // back in the arena, they're heard again
        at({ x: cellar.RING.x + 4, z: cellar.RING.z + 3 });
        await overHall();
        const heard = new Set<string>();

        for (let i = 0; i < 80 && !heard.size; i++)
        {
            g.run(0.1);
            swarm.said().forEach(text => heard.add(text));
        }

        expect(heard.size).toBeGreaterThan(0);
    });

    it('the Family each have a word for whoever steps up to his pad: who he is first, then his business', async () =>
    {
        const { g, plan, undertow, cellar, at } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const { family }                        = await import('../src/family');
        expect(undertow.undertowSays('harry')).toBe('');
        at(plan.BOOTH_PADS.harry);
        g.run(0.2);
        expect(undertow.undertowSays('harry')).toBe(undertow.LINES.harry[0]);
        expect(undertow.undertowSays('harry')).toContain('Samehada');
        expect(family.harry.talking).toBe(true);
        // he's watching; his head bobs to his words as he talks, smoothly, never jumping from one frame to the next
        expect(family.harry.watch).not.toBeNull();
        let jump   = 0;
        let nodded = 0;
        let last   = family.harry.head.rotation.x;

        for (let i = 0; i < 60; i++)
        {
            g.run(1 / 60);
            const x = family.harry.head.rotation.x;
            jump = Math.max(jump, Math.abs(x - last));
            nodded = Math.max(nodded, Math.abs(x));
            last = x;
        }

        expect(nodded).toBeGreaterThan(0.04);
        expect(jump).toBeLessThan(0.03);
        // and he's done talking (still and quiet) well before his bubble goes, so it can be read
        g.runUntil(() => !family.harry.talking, 8);
        expect(undertow.undertowSays('harry')).toBe(undertow.LINES.harry[0]);
        // standing there, he doesn't repeat himself; off and back on, the next line
        expect(undertow.undertowSays('harry')).toBe(undertow.LINES.harry[0]);
        at({ x: plan.BOOTH_PADS.harry.x, z: plan.BOOTH_PADS.harry.z + 0.9 });
        g.run(0.2);
        at(plan.BOOTH_PADS.harry);
        g.run(0.2);
        expect(undertow.undertowSays('harry')).toBe(undertow.LINES.harry[1]);
        g.run(10);
        expect(undertow.undertowSays('harry')).toBe('');
        expect(family.harry.talking).toBe(false);
        // the others too, each his own
        at(plan.BOOTH_PADS.tommy);
        g.run(0.2);
        expect(undertow.undertowSays('tommy')).toContain('Three-Card Tommy');
        at(plan.BOOTH_PADS.eddie);
        g.run(0.2);
        expect(undertow.undertowSays('eddie')).toContain('Slick Eddie');
        // out of the room, nobody's watching
        at(cellar.RING);
        g.run(0.2);
        expect(family.eddie.watch).toBeNull();
    });

    it('the first time, each of the Family introduces himself, staged like Mr. Fugu, once a game; then his table opens', async () =>
    {
    // (a game from before the introductions, with nothing to show it's used any of them)
        const { g, plan, undertow, fight, at, F } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } }, den: { met: undefined } } });
        const meet                                = await import('../src/meet');
        const { family }                          = await import('../src/family');
        expect(F().den.met).toEqual({ eddie: false, harry: false, tommy: false });
        at(plan.BOOTH_PADS.eddie);
        g.run(0.1);
        // the cellar holds still, the camera comes in on him, his panel waits, and nobody else has a word
        expect(meet.meetPlaying()).toBe(true);
        expect(g.player.held).toBe(true);
        expect(elementById('meet').hidden).toBe(false);
        expect(elementById('eddie').hidden).toBe(true);
        expect(undertow.undertowSays('eddie')).toBe('');
        const time = F().t;
        g.run(1);
        expect(F().t).toBe(time);
        expect(meet.meetCam.k).toBeGreaterThan(0.9);
        // his lines, one at a time in his bubble, his name on it, his head bobbing as he says them; a tap for the next
        expect(meet.meetState()).toMatchObject({ who: 'eddie', says: meet.INTRO.eddie[0], line: 0 });
        expect(elementById('meetWho').textContent).toBe('Slick Eddie');
        expect(family.eddie.talking).toBe(true);
        const said: string[] = [];

        for (let i = 0; i < 20 && meet.meetPlaying(); i++)
        {
            g.run(1.5);
            said.push(meet.meetState().says);
            window.dispatchEvent(new PointerEvent('pointerdown'));
            g.run(0.1);
        }

        expect([...new Set(said)]).toEqual(meet.INTRO.eddie);

        // every line 8 words or fewer, all three of them
        for (const label of Object.values(meet.INTRO).flat())
        {
            expect(label.split(' ').length, label).toBeLessThanOrEqual(8);
        }

        // then back to the game: his panel opens as ever, and it's kept
        g.run(0.1);
        expect(meet.meetPlaying()).toBe(false);
        expect(g.player.held).toBe(false);
        expect(elementById('eddie').hidden).toBe(false);
        expect(F().den.met.eddie).toBe(true);
        g.saveMod.save();
        expect(JSON.parse(localStorage.getItem('floe-market-v1')!).ring.den.met).toEqual({ eddie: true, harry: false, tommy: false });
        // off and back on: no introduction again, his word as before
        at({ x: plan.BOOTH_PADS.eddie.x + 1.5, z: plan.BOOTH_PADS.eddie.z });
        g.run(0.3);
        at(plan.BOOTH_PADS.eddie);
        g.run(0.2);
        expect(meet.meetPlaying()).toBe(false);
        expect(undertow.undertowSays('eddie')).toContain('Slick Eddie');
        // the next one has his own
        at(plan.BOOTH_PADS.tommy);
        g.run(1);
        expect(meet.meetState()).toMatchObject({ who: 'tommy', says: meet.INTRO.tommy[0] });
        expect(elementById('meetWho').textContent).toBe('Three-Card Tommy');
        expect(elementById('monte').hidden).toBe(true);
        // (and a reload keeps who's been met)
        const again = await ring(JSON.parse(localStorage.getItem('floe-market-v1')!));
        expect(again.fight.currentFight().den.met.eddie).toBe(true);
        void fight;
    }, 30_000);

    it('a save from before the introductions counts a vendor met when it shows he was used', async () =>
    {
        const { F } = await ring({ ring: { beaten: 3, lines: { mush: { n: 1 } }, den: { met: undefined, monte: { bout: 4, played: 2 }, loan: { owed: 18, total: 24 } } } });
        expect(F().den.met).toEqual({ eddie: false, harry: true, tommy: true });
        const fixed = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } }, den: { met: undefined, eddie: { boss: 2, cut: 2, caught: false } } } });
        expect(fixed.F().den.met).toEqual({ eddie: true, harry: false, tommy: false });
    }, 30_000);

    it('Tommy deals monte at his crate: the stake in Fugu Chips up to his limit, half again for the queen, 3 rounds a fight', async () =>
    {
        const { g, plan, fight, at, F } = await ring({ money: 100 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const monteTable                = await import('../src/monteTable');
        const { wallet }                = g;
        at(plan.BOOTH_PADS.tommy);
        g.run(0.2);
        expect(elementById('monteAsk').hidden).toBe(false); // his table asks first
        g.play();
        expect(elementById('monte').hidden).toBe(false);
        // his limit's the next boss's stake (Dobu's 🐡 70), and he'll play 3 rounds; the chips over it aren't on his table
        expect((await import('../src/stake')).heldStake()).toBe(70);
        expect(monteTable.monteMsg()).toContain('limit 🐡 70');
        expect(monteTable.monteMsg()).toContain('3 rounds left');
        const chip = (i: number) => elementById('monte').querySelector<HTMLButtonElement>(`[data-stake="${i}"]`)!;
        expect([0, 1, 2, 3].map(i => chip(i).hidden)).toEqual([false, false, false, true]);
        // over his limit, he won't deal
        monteTable.stakeMonte(75);
        expect(monteTable.dealMonte()).toBe(false);
        // 5 chips: taken as he deals; he shows her, swaps (4 to 12 times), and waits for a pick
        monteTable.stakeMonte(5);
        expect(monteTable.dealMonte(() => 0.5)).toBe(true);
        expect(wallet.money).toBe(95_000);
        expect(F().den.monte).toEqual({ bout: F().bout.n, played: 1 });
        g.runUntil(() => monteTable.monteNow()?.phase === 'pick', 20);
        const round2 = monteTable.monteNow()!.round;
        expect(round2.swaps.length).toBeGreaterThanOrEqual(4);
        // find her: paid at once, half again, and the cards turn over
        expect(monteTable.pickMonte(round2.queen)).toBe(true);
        expect(wallet.money).toBe(102_500);
        g.runUntil(() => monteTable.monteNow() === null, 5);
        expect(monteTable.monteMsg()).toContain('Sharp eyes');
        // a wrong card loses the stake
        monteTable.dealMonte();
        g.runUntil(() => monteTable.monteNow()?.phase === 'pick', 20);
        monteTable.pickMonte((monteTable.monteNow()!.round.queen + 1) % 3);
        g.runUntil(() => monteTable.monteNow() === null, 5);
        expect(wallet.money).toBe(97_500);
        expect(monteTable.monteMsg()).toContain('She was on the');
        // walking off before picking leaves the stake on his crate (he waits a little first)
        monteTable.dealMonte();
        g.run(0.5);
        at({ x: plan.BOOTH_PADS.tommy.x + 1.5, z: plan.BOOTH_PADS.tommy.z });
        g.run(0.2);
        expect(elementById('monte').hidden).toBe(true);
        expect(monteTable.monteNow()).not.toBeNull();
        g.run(11);
        expect(monteTable.monteNow()).toBeNull();
        expect(wallet.money).toBe(92_500);
        // that's three: no more this bout, even after a reload, and three more the next
        at(plan.BOOTH_PADS.tommy);
        g.run(0.2);
        expect(monteTable.roundsLeft()).toBe(0);
        expect(monteTable.dealMonte()).toBe(false);
        expect(monteTable.monteMsg()).toContain("That's three");
        expect(fight.fightFrom(fight.saveFight()).den.monte).toEqual({ bout: F().bout.n, played: 3 });
        F().bout.n++;
        expect(monteTable.roundsLeft()).toBe(3);
    });

    it('is a club: the bar and its stools, the tables and the bandstand in the way, the bar\'s pad clear', async () =>
    {
        const { g, cellar, plan } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        expect(standable(g, cellar, plan.DRINK_PAD)).toBe(true);
        const dEN_BAR = plan.DEN_BAR;
        expect(standable(g, cellar, { x: (dEN_BAR.x0 + dEN_BAR.x1) / 2, z: dEN_BAR.front - 0.2 })).toBe(false);

        for (const point of [...Object.values(plan.DEN_TABLES), plan.STAGE, ...Object.values(plan.BAND), plan.BAR_STOOLS[0]])
        {
            expect(standable(g, cellar, point)).toBe(false);
        }

        // and there's room to walk in from the stall's back, between the tables, to the bar and down to the far end of the room
        const layout2 = g.layout;
        const z       = doorAt(plan).z;

        for (const point2 of [{ x: layout2.DEN.x1 - 0.5, z }, { x: layout2.DEN.x1 - 1.0, z }, { x: layout2.DEN.x1 - 1.3, z: plan.LOUNGE.z - 0.5 }, { x: layout2.DEN.x1 - 2.6, z: layout2.DEN.z0 + 3.4 }, { x: (plan.ARCHES[0] + plan.ARCHES[1]) / 2, z: layout2.DEN.z0 + 2.8 }, { x: (layout2.DEN.x0 + layout2.DEN.x1) / 2, z: layout2.DEN.z1 - 0.3 }])
        {
            expect(standable(g, cellar, point2), JSON.stringify(point2)).toBe(true);
        }
    });

    it("lets you walk along the bandstand's front past Velvet's stage, never thrown to its far end (report 29)", async () =>
    {
        const { g, cellar } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const layout2       = g.layout;

        for (const dz of [-0.1, 0.3])
        {
            const point    = { x: -5.1, z: 12.9 };
            const distance = Math.hypot(1, dz);
            layout2.keepOnFloor(point, layout2.walkable());
            clearBelow(point, { cellar, layout: layout2 });
            let jump = 0;

            for (let i = 0; i < 20; i++)
            {
                const was = { ...point };
                point.x -= 0.06 / distance;
                point.z += 0.06 * dz / distance;
                layout2.keepOnFloor(point, layout2.walkable());
                clearBelow(point, { cellar, layout: layout2 });
                jump = Math.max(jump, Math.hypot(point.x - was.x, point.z - was.z));
            }

            expect(jump, `drifting ${dz}`).toBeLessThanOrEqual(0.2);
            expect(point.x, `drifting ${dz}`).toBeGreaterThan(-6);
        }
    });

    it('has a band on the bandstand playing along with the music: the sax up for the last A, two of the drummer\'s arms on the vibes for the bridge', async () =>
    {
        const { g, plan }         = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const { band, bandState } = await import('../src/band');
        const { eighth }          = await import('../src/noir');

        // all five up on the stand
        for (const hood of Object.values(band))
        {
            expect(hood.position.y).toBeCloseTo(g.layout.CELLAR_Y + plan.BANDSTAND.h, 2);
        }

        const at = (bar: number) =>
        {
            g.runUntil(() => bandState().bar === bar, 60);
            g.run(eighth() * 6);

            return bandState();
        };

        expect(at(2).sax).toBeLessThan(0.1);
        expect(at(2).vibes).toBeLessThan(0.1);
        expect(at(9).vibes).toBeGreaterThan(0.9);
        expect(at(9).sax).toBeLessThan(0.1);
        expect(at(13).sax).toBeGreaterThan(0.9);
        expect(at(13).vibes).toBeLessThan(0.1);
    });

    it('Angler Al pours a drink at the bar: a kelp tonic clears your head, the house special leaves you tipsy', async () =>
    {
        const { g, plan, at } = await ring({ money: 100 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const club            = await import('../src/club');
        const { tipsy }       = g.simulation.player;
        at(plan.DRINK_PAD);
        g.run(0.2);
        expect(elementById('denBar').hidden).toBe(false);
        expect(club.clubSays('al')).toContain('Angler Al');
        expect(club.buyDrink('house')).toBe(true);
        expect(g.wallet.money).toBe(90_000);
        // one at a time
        expect(club.buyDrink('tonic')).toBe(false);
        g.run(2);
        expect(tipsy.left).toBeGreaterThan(9);
        expect(club.buyDrink('tonic')).toBe(true);
        g.run(2);
        expect(tipsy.left).toBe(0);
        expect(g.wallet.money).toBe(88_000);
        // not without the chips
        g.wallet.money = 1000;
        g.run(0.1);
        expect(club.buyDrink('tonic')).toBe(false);
    });

    it("Harry lends up to five of the next boss's stakes, held from when you walk in, and takes 30% of the stall's sales till it's paid", async () =>
    {
        const { g, plan, at, fight } = await ring({ money: 50 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const loanDesk               = await import('../src/loanDesk');
        const Lo                     = await import('../src/loan');
        const layout2                = g.layout;
        // his limit's worked out as you walk in: five of the next boss's stakes (Dobu's 🐡 70)
        at({ x: (layout2.DEN.x0 + layout2.DEN.x1) / 2, z: (layout2.DEN.z0 + layout2.DEN.z1) / 2 });
        g.run(0.1);
        const max = Lo.maxLoan();
        expect(max).toBe(350);
        // ...and held while you're in, whatever happens in the arena meanwhile
        fight.currentFight().beaten++;
        expect((await import('../src/stake')).stakeNow()).toBe(300);
        at(plan.BOOTH_PADS.harry);
        g.run(0.2);
        expect(Lo.maxLoan()).toBe(max);
        expect(elementById('loans').hidden).toBe(false);
        // the slider ends at his limit; the button says what's borrowed and returned; one caption for his cut
        expect(elementById('loansBorrow').textContent).toBe(`Borrow 🐡 ${max} · Return 🐡 ${Math.ceil(max * 1.25)}`);
        expect(loanDesk.loansMsg()).toBe("30% of your sales till it's paid");
        expect((elementById('loansAmount') as HTMLInputElement).max).toBe(String(max));
        // not more than that
        expect(loanDesk.takeLoan(max + 5)).toBe(false);
        const money = g.wallet.money;
        const count = Math.max(10, Math.floor(max / 2 / 5) * 5);
        expect(loanDesk.takeLoan(count)).toBe(true);
        expect(g.wallet.money).toBe(money + count * 1000);
        expect(Lo.owed()).toBe(Math.ceil(count * 1.25));
        expect(loanDesk.takeLoan(10)).toBe(false); // one at a time
        g.run(0.1);
        expect(elementById('loansPick').hidden).toBe(true);
        expect(elementById('iou').hidden).toBe(false);
        expect(elementById('iouLeft').textContent).toBe('30% of sales');
        // he takes three chips in ten of what the stall sells, not of a prize
        const due    = Lo.owed();
        const before = fight.currentFight().piles.bar;
        fight.takeIn(10, 'bowls');
        expect(fight.currentFight().piles.bar).toBeCloseTo(before + 7);
        expect(Lo.owed()).toBeCloseTo(due - 3);
        fight.takeIn(10, 'prize');
        expect(Lo.owed()).toBeCloseTo(due - 3);
        // it's still owed after a reload
        expect(fight.fightFrom(fight.saveFight()).den.loan).toEqual(fight.currentFight().den.loan);
        // pay off the rest at his desk
        expect(loanDesk.payLoan()).toBe(true);
        expect(Lo.owed()).toBe(0);
        g.run(0.1);
        expect(elementById('iou').hidden).toBe(true);
        // or let the sales pay it: he never takes more than's owed
        expect(loanDesk.takeLoan(10)).toBe(true);
        const owing = Lo.owed();
        const had   = fight.currentFight().piles.bar;
        fight.takeIn(100, 'bowls');
        expect(Lo.owed()).toBe(0);
        expect(fight.currentFight().piles.bar).toBeCloseTo(had + 100 - owing);
    });

    it("Gus, the blobfish at the bar, tells you what he's heard about the next boss for a drink", async () =>
    {
        const { g, plan, at, F } = await ring({ money: 100 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const club               = await import('../src/club');
        const fight              = await cellarRules();
        // no pad: his panel opens when you speak to him
        const gusAt = { x: plan.BAR_STOOLS[3].x + 0.5, z: plan.DEN_BAR.front + 1.2 };
        at(gusAt);
        g.run(0.2);
        expect(elementById('denGus').hidden).toBe(true);
        g.press('e');
        g.run(0.1);
        g.press('e', 'keyup');
        expect(elementById('denGus').hidden).toBe(false);
        expect(club.buyGus()).toBe(true);
        expect(g.wallet.money).toBe(95_000);
        expect(club.clubSays('gus')).toContain(club.RUMOURS[2]);
        expect(club.clubSays('gus')).toContain(fight.BOSSES[2].face);
        F().beaten = 5;
        club.buyGus();
        expect(club.clubSays('gus')).toContain('You beat the lot');
        // and it shuts the moment you move off
        at({ x: gusAt.x, z: gusAt.z + 0.2 });
        g.run(0.1);
        expect(elementById('denGus').hidden).toBe(true);
    });

    it('the regulars have a word as you come up to them (Doc and Gus only when you speak to them), and Velvet sings while you\'re in the room', async () =>
    {
        const { g, at, plan } = await ring({ ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const club            = await import('../src/club');
        const right           = await import('../src/regulars');
        const layout2         = g.layout;
        const mid             = { x: (layout2.DEN.x0 + layout2.DEN.x1) / 2, z: (layout2.DEN.z0 + layout2.DEN.z1) / 2 };

        const beside = (factor: 'inky' | 'coat' | 'doc' | 'gus') =>
        {
            const vector   = right.where(factor);
            const distance = Math.hypot(mid.x - vector.x, mid.z - vector.z);

            return { x: vector.x + (mid.x - vector.x) / distance * 1.1, z: vector.z + (mid.z - vector.z) / distance * 1.1 };
        };

        for (const factor of ['inky', 'coat'] as const)
        {
            at(beside(factor));
            g.run(0.2);
            expect(club.clubSays(factor)).toBe(club.CLUB_LINES[factor][0]);
        }

        // Doc and Gus keep to themselves till you speak to them, and only close up (a step off, there's no Talk)
        const cellar = await import('../src/cellar');
        const vector = right.where('doc');
        let docAt    = { x: 0, z: 0 };
        let best     = Infinity;

        for (let x = -1.1; x <= 1.1; x += 0.1)
        {
            for (let z = -1.1; z <= 1.1; z += 0.1)
            {
                const other    = { x: vector.x + x, z: vector.z + z };
                const distance = Math.hypot(x, z);

                if (distance < best && distance > 0.5 && standable(g, cellar, other))
                {
                    best = distance;
                    docAt = other;
                }
            }
        }

        expect(best).toBeLessThan(1.0);
        const off = beside('doc');
        at({ x: vector.x + (off.x - vector.x) * 1.4, z: vector.z + (off.z - vector.z) * 1.4 });
        g.run(0.3);
        expect(document.getElementById('buy')!.textContent).not.toContain('Talk');

        for (const [factor2, point] of [['doc', docAt], ['gus', { x: plan.BAR_STOOLS[3].x + 0.5, z: plan.DEN_BAR.front + 1.2 }]] as const)
        {
            at(point);
            g.run(0.5);
            expect(club.clubSays(factor2), factor2).toBe('');
            expect(document.getElementById('buy')!.textContent, factor2).toContain('Talk');
            g.press('e');
            g.run(0.1);
            g.press('e', 'keyup');
            expect(club.clubSays(factor2), factor2).toBe(club.CLUB_LINES[factor2][0]);

            // (and he's watching you)
            if (factor2 === 'doc')
            {
                expect(right.regulars.doc.watch).not.toBeNull();
            }
        }

        g.runUntil(() => club.SONG.includes(club.clubSays('velvet')), 12);
    });

    it("Slick Eddie fixes the next boss: his fans kept home for the boss's stake a tenth, up front; the gong shows both ways it could go", async () =>
    {
        const { g, plan, fight, at, F } = await ring({ money: 5000 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const eddie2                    = await import('../src/eddie');
        at(plan.BOOTH_PADS.eddie);
        g.run(0.2);
        expect(elementById('eddie').hidden).toBe(false);
        // 30% of Dobu's 498 fans: 149 kept home, at his stake (🐡 70) a tenth; a 30% chance it gets out
        eddie2.pickCut(3);
        expect(elementById('eddieFix').textContent).toBe(`Fix ${FACE.catfish} −149 fans · 30% caught`);
        // (each size says what it costs)
        expect(elementById('eddie').querySelector('[data-cut="3"]')!.textContent).toBe('🐡210');
        expect(eddie2.payEddie(3, () => 0.99)).toBe(true);
        expect(g.wallet.money).toBe(5000 * 1000 - 210 * 1000);
        expect(F().den.eddie).toEqual({ boss: 2, cut: 3, caught: false });
        // one fix a boss
        expect(eddie2.payEddie(1, () => 0.99)).toBe(false);
        expect(eddie2.eddieMsg()).toContain("You'll know at the gong");
        // saved as it's paid for: a reload doesn't undo it, or roll it again
        expect(fight.fightFrom(fight.saveFight()).den.eddie).toEqual({ boss: 2, cut: 3, caught: false });
        // the gong: your chances if the fix holds (349 fans) and if it's caught (all 498), a word for each face of his coin
        at(plan.GONG_PAD);
        g.run(0.7);
        // (each as the forecasts have it, a cooking bonus bought at the gong included)
        const gong = await import('../src/gong');
        const dobu = fight.BOSSES[2];
        const says = (kept: number) => gong.VERDICT[gong.verdict({ boss: dobu, forecast2: fight.forecast(kept)!, crowd2: dobu.crowd - kept, cooked: { at35: fight.forecast(kept, { bonus: 35 })!, at50: fight.forecast(kept, { bonus: 50 })! } })];
        expect([...elementById('gongCast').children].map(element => element.textContent)).toEqual([`Fix holds${says(149)}`, `Caught${says(0)}`]);
        expect(elementById('gongCast').querySelectorAll('svg.mini use[href="#coinGrin"], svg.mini use[href="#coinGrimace"]')).toHaveLength(2);
        // rung: it held, and he walks in with 149 fewer; the fix is spent
        expect(fight.ringGong()).toBe(true);
        expect(F().rush).toMatchObject({ n: 349, kept: 149, fix: { cut: 3, caught: false } });
        expect(fight.fixOn()).toBeNull();
        expect(F().den.scandal.bouts).toBe(0);
        // (and a reload in the middle of it calls the rush off, but keeps the fix for next time: it was paid for)
        expect(fight.saveFight().den.eddie).toEqual({ boss: 2, cut: 3, caught: false });
    });

    it("rung with a fix on, Eddie's coin is tossed, and the world waits on it till it's tapped away; then the boss walks in", async () =>
    {
        const { g, plan, fight, at, F } = await ring({ money: 5000 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const eddie2                    = await import('../src/eddie');
        const gong                      = await import('../src/gong');
        expect(eddie2.payEddie(3, () => 0.99)).toBe(true);
        at(plan.GONG_PAD);
        g.run(0.2);
        const time = F().t;
        expect(gong.ring()).toBe(true);
        // up: smiling Eddie, the gong's panel away, and nothing moves: his crowd's at the door, the bell's not started
        expect(elementById('coin').hidden).toBe(false);
        expect(elementById('coin').className).toBe('hold');
        expect(elementById('gong').hidden).toBe(true);
        expect(elementById('fightBanner').hidden).toBe(true);
        expect(elementById('rush').hidden).toBe(true);
        g.run(3);
        expect(F().rush).toMatchObject({ n: 349, walk: fight.WALK_IN, t: 0 });
        expect(F().t).toBe(time);
        expect(g.player.held).toBe(true);
        // (a tap before it's said its piece does nothing)
        elementById('coin').click();
        expect(elementById('coin').hidden).toBe(false);
        g.run(2.5);
        expect(elementById('coin').className).toBe('hold ready');
        expect(elementById('coinHead').textContent).toBe('THE FIX HOLDS');
        expect(elementById('coinSub').textContent).toBe('Dobu brings 349, not 498');
        // tapped: he walks in
        elementById('coin').click();
        expect(elementById('coin').hidden).toBe(true);
        expect(g.player.held).toBe(false);
        expect(elementById('fightBanner').textContent).toBe(`入場${FACE.catfish}BOSS 3Dobu · 349\u00a0fans💪 280 TO WIN`);
        g.run(1);
        expect(F().rush!.walk).toBeLessThan(fight.WALK_IN);
        expect(elementById('rush').hidden).toBe(false);
        // caught, the next time: frowning Eddie, and he brings them all
        g.runUntil(() => !F().rush, 120);
        expect(eddie2.payEddie(2, () => 0.01)).toBe(true);
        expect(gong.ring()).toBe(true);
        expect(elementById('coin').className).toBe('caught');
        g.run(6);
        expect(elementById('coinHead').textContent).toBe('🗞️ CAUGHT!');
        expect(elementById('coinSub').textContent).toBe('He brings all 498');
        // (E does it too)
        g.press('e');
        g.run(0.1);
        g.press('e', 'keyup');
        expect(elementById('coin').hidden).toBe(true);
    }, 60_000);

    it("if the papers get Eddie's fix, the boss brings them all, and the player's own fans stay away for a bout or more", async () =>
    {
        const { g, plan, fight, at, F } = await ring({ money: 5000 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const eddie2                    = await import('../src/eddie');
        at(plan.BOOTH_PADS.eddie);
        g.run(0.2);
        expect(eddie2.payEddie(4, () => 0.2)).toBe(true); // (under 50%: caught)
        const fans = fight.crowdNow();
        expect(fight.ringGong()).toBe(true);
        expect(F().rush).toMatchObject({ n: 498, kept: 0, fix: { cut: 4, caught: true } });
        // 40% of your own fans stay away, for the next 2 local bouts
        expect(F().den.scandal).toEqual({ cut: 4, bouts: 2 });
        expect(fight.crowdNow()).toBe(Math.round(fans * 0.6));
        g.runUntil(() => !F().rush && F().bout.crowd >= 0, 120);
        expect(F().bout.crowd).toBe(Math.round(fans * 0.6));
        g.runUntil(() => F().den.scandal.bouts === 1, 60);
        // (and it's saved as it stands)
        expect(fight.fightFrom(fight.saveFight()).den.scandal).toEqual({ cut: 4, bouts: 1 });
        g.runUntil(() => F().den.scandal.bouts === 0, 60);
        expect(fight.crowdNow()).toBe(fans);
    }, 60_000);

    it("the gong's forecast of a fixed rush is what the rush does, and junk in a saved fix reads back as none", async () =>
    {
        const { fight: fight2 } = await ring({ level: 0 });
        fight2.resetFight();

        for (const factor of ['rice', 'fish'] as const)
        {
            for (let i = 0; i < 2; i++)
            {
                fight2.addMachine(factor);
            }
        }

        for (const radius of ['washer', 'salter', 'cook', 'attendant'] as const)
        {
            fight2.hire(radius);
        }

        for (let time = 0; time < 90; time += 0.05)
        {
            fight2.step(0.05);
        }

        const boss = fight2.BOSSES[0];
        const kept = fight2.keptHome(boss, 5);
        expect(fight2.setFix({ cut: 5, caught: false })).toBe(true);
        const fc  = fight2.forecast(kept)!;
        const all = fight2.forecast()!;
        expect(fc.turned).toBeGreaterThan(0);
        expect(fight2.ringGong()).toBe(true);
        // (a local fight on: he walks in once it's over, and the forecast knew)
        expect(fight2.currentFight().called).toBe(true);

        while (fight2.currentFight().called)
        {
            fight2.step(0.05);
        }

        expect(fight2.currentFight().rush!.n).toBe(boss.crowd - kept);

        for (let index = 0; index < 4000 && !fight2.currentFight().rush!.done; index++)
        {
            fight2.step(0.05);
        }

        expect(fight2.currentFight().rush!.turned).toBe(fc.turned);
        expect(fight2.currentFight().rush!.win).toBe(fc.turned >= fight2.toBeat(boss, boss.crowd - kept));
        expect(all.turned).toBeGreaterThanOrEqual(fc.turned);

        for (const den of [{ eddie: { boss: 9, cut: 'x' } }, { eddie: { cut: 99, boss: 1 }, scandal: { cut: -3, bouts: 40 } }])
        {
            const back = fight2.fightFrom({ ...fight2.saveFight(), den }).den;
            expect(back.eddie.cut === 0 || (back.eddie.cut >= 1 && back.eddie.cut <= 5)).toBe(true);
            expect(back.scandal.bouts).toBeLessThanOrEqual(3);
            expect(back.scandal.cut).toBeGreaterThanOrEqual(0);
        }
    });

    it('each of the Family has a small i on his panel: a tap says what he does, in three short lines (report 33)', async () =>
    {
        const { g, plan, at } = await ring({ money: 100 * 1000, ring: { beaten: 2, lines: { mush: { n: 1 } } } });
        const esc             = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', cancelable: true }));
        const vendors         = [
            { id:    'eddie', pad:   plan.BOOTH_PADS.eddie, lines: [
                "Pay him: fewer of the boss's fans come.",
                "Bigger fix, bigger chance he's caught.",
                'Caught? No fix, boss fans arrive as usual.',
            ] },
            { id:    'loans', pad:   plan.BOOTH_PADS.harry, lines: [
                'Borrow chips, pay back 25% more.',
                'He takes 30% of your sales till paid.',
                'No deadline. Pay it off any time.',
            ] },
            { id:    'monte', pad:   plan.BOOTH_PADS.tommy, lines: [
                'Find the queen after he swaps the cards.',
                'Find her: you win 1.5× your stake.',
                '3 rounds, then wait for the next fight.',
            ] },
        ];

        for (const vendor of vendors)
        {
            at(vendor.pad);
            g.run(0.2);
            g.play();
            const panel = elementById(vendor.id);
            expect(panel.hidden, vendor.id).toBe(false);
            // the i, in the panel's corner, its box shut till it's tapped
            const i   = panel.querySelector<HTMLButtonElement>('.k-info')!;
            const box = panel.querySelector<HTMLElement>('.k-info-box')!;
            expect(i, vendor.id).not.toBeNull();
            expect(i.closest('[hidden]')).toBeNull();
            expect(box.hidden).toBe(true);
            expect(i.getAttribute('aria-expanded')).toBe('false');
            // a tap: his three lines, each 8 words or fewer, plain words
            i.click();
            expect(box.hidden).toBe(false);
            expect(i.getAttribute('aria-expanded')).toBe('true');
            const said = [...box.querySelectorAll('p')].map(hTMLParagraphElement => hTMLParagraphElement.textContent);
            expect(said).toEqual(vendor.lines);

            for (const label of said)
            {
                expect(label.split(/\s+/).length, label).toBeLessThanOrEqual(8);
                expect(label).not.toMatch(/\bbout/i);
            }

            // the i again shuts it; so does its ✕
            i.click();
            expect(box.hidden).toBe(true);
            i.click();
            box.querySelector<HTMLButtonElement>('.k-x')!.click();
            expect(box.hidden).toBe(true);
            expect(i.getAttribute('aria-expanded')).toBe('false');
            // Esc shuts the box first, and leaves the panel open
            i.click();
            esc();
            g.run(0.05);
            expect(box.hidden).toBe(true);
            expect(panel.hidden).toBe(false);
            // and it's shut with the panel: walking off, and back on, it's not still open
            i.click();
            at({ x: vendor.pad.x + 1.5, z: vendor.pad.z });
            g.run(0.2);
            expect(panel.hidden).toBe(true);
            expect(box.hidden).toBe(true);
            at(vendor.pad);
            g.run(0.2);
            g.play();
            expect(panel.hidden).toBe(false);
            expect(box.hidden).toBe(true);
            at({ x: vendor.pad.x + 1.5, z: vendor.pad.z });
            g.run(0.2);
        }
    });

    it("Mr. Fugu, once you've met the Family, wants you to know who he pays", async () =>
    {
        const { office, F } = await ring({ ring: { beaten: 1, lines: { mush: { n: 1 } } } });
        expect(office.fuguLines().join(' ')).not.toContain('the Family');
        F().beaten = 2;
        expect(office.fuguLines()[0]).toContain('the Family');
    });
});
