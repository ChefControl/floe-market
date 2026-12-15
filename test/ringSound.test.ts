import { describe, expect, it } from 'vitest';
import { fake, type FakeNode, type FakeParam, installFakeAudio, level, nameBuses, type Played } from './fakeAudio';
import { bought, FLOE_SUSHI, loadGame, MARKET, RING_DONE } from './helpers';

const hz   = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
const near = (item: number, want: number) => Math.abs(item - want) < 1;

async function ringWithSound({ down = true, ring = {} }: { down?: boolean; ring?: Record<string, unknown> } = {})
{
    installFakeAudio();
    const game2                            = await loadGame({ tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: down ? 1 : 0, reviews: Array(20).fill(5), ring });
    const [audio, dohyo, music, ringSound] = await Promise.all([import('../src/audio'), import('../src/dohyo'), import('../src/music'), import('../src/ringSound')]);
    game2.press('x');
    game2.press('x', 'keyup');
    nameBuses(audio.buses);

    const play = (seconds: number) =>
    {
        for (let time = 0; time < seconds; time += 1 / 60)
        {
            fake.now += 1 / 60;
            game2.game.tick(1 / 60);
        }
    };

    const since = (fn: () => void) =>
    {
        const count = fake.played.length;
        fn();

        return fake.played.slice(count);
    };

    return { g: game2, audio, dohyo, music, ringSound, play, since };
}

const tunes = (ps: Played[]) => ps.filter(point => point.bus === 'music');

describe('the gloop ring', () =>
{
    it('plays down in the cellar as it was made: the soft, sagging bass round C2 to start, then more as the bosses fall', async () =>
    {
        const early = await ringWithSound();
        const start = tunes(early.since(() => early.play(24)));
        expect(early.audio.key.root).toBe(63); // the game's sounds in E-flat major: C minor's pentatonic
        expect(start.some(point => point.type === 'custom' && near(point.f, hz(36)))).toBe(true);
        expect(start.some(point => point.type === 'sine' && near(point.f, hz(36)))).toBe(true); // and the sine under it
        expect(start.some(point => point.f === 66)).toBe(false);
        expect(start.some(point => point.type === 'custom' && point.f > hz(57) && point.f < hz(76))).toBe(false); // and so does the tune

        const half = await ringWithSound({ down: true, ring: { beaten: 2 } });
        const mid  = tunes(half.since(() => half.play(24)));
        expect(mid.some(point => point.f === 66)).toBe(true); // taiko
        expect(mid.some(point => point.kind === 'noise' && point.f === 1500)).toBe(true);
        expect(mid.some(point => point.type === 'custom' && point.f > hz(57) && point.f < hz(76))).toBe(false); // not the tune yet

        const built = await ringWithSound({ down: true, ring: RING_DONE });
        const full  = tunes(built.since(() => built.play(24)));
        expect(full.some(point => point.f === 66)).toBe(true); // taiko
        expect(full.some(point => point.f === 784)).toBe(true);
        expect(full.some(point => point.type === 'custom' && point.f > hz(57) && point.f < hz(76))).toBe(true); // the shamisen
        expect(full.some(point => point.type === 'triangle' && point.f < 110)).toBe(true);

    }, 60_000);

    it("plays in the cellar's damp room: a reverb and an echo on the drums, the tune and the bubbles, but not on the bass", async () =>
    {
        const scale = await ringWithSound({ down: true, ring: RING_DONE });
        // (the voices kept wired up after they end, to follow where each one goes)
        fake.hold = true;
        const played2 = tunes(scale.since(() => scale.play(12)));

        const wet = (point: Played) =>
        {
            const seen = new Set<FakeNode>();

            const go = (fakeNode: FakeNode): boolean =>
            {
                if (seen.has(fakeNode))
                {
                    return false;
                }

                seen.add(fakeNode);

                return ('buffer' in fakeNode && !('loop' in fakeNode)) || fakeNode.outs.some(go);
            };

            return go(point.src);
        };

        const taiko  = played2.filter(point => point.f === 66);
        const  shami = played2.filter(point => point.type === 'custom' && point.f > hz(57) && point.f < hz(76));
        const bass   = played2.filter(point => point.type === 'custom' && near(point.f, hz(36)));
        expect(taiko.length && shami.length && bass.length).toBeTruthy();
        expect(taiko.every(wet)).toBe(true);
        expect(shami.every(wet)).toBe(true);
        expect(bass.some(wet)).toBe(false);
    // (it renders the music offline, boss by boss: 29.5 s on main's CI already, so more than 30 s on a slow runner)
    }, 60_000);

    it('gives way to the café band up on the dock, and comes back down the ladder', async () =>
    {
        const scale = await ringWithSound({ down: false });
        const up    = tunes(scale.since(() => scale.play(8)));
        expect(up.some(point => point.type === 'custom')).toBe(false);
        expect(up.some(point => point.type === 'sine' && point.f > 180 && point.f < 380)).toBe(true); // the electric piano
        scale.g.stage.setLevel(true);
        const down = tunes(scale.since(() => scale.play(6)));
        expect(down.some(point => point.type === 'custom')).toBe(true);
    });

    it('has no pops: every note starts from silence, and nothing is high-pitched', async () =>
    {
        const scale   = await ringWithSound({ down: true, ring: RING_DONE });
        const played2 = tunes(scale.since(() => scale.play(30))).filter(point => !point.loop && point.f >= 20);
        expect(played2.length).toBeGreaterThan(100);
        expect(played2.filter(point => point.from !== 0)).toEqual([]);
        expect(played2.filter(point => point.kind === 'tone' && point.f >= 4000)).toEqual([]);
    }, 30_000);

    it("keeps the shamisen low and on the chords: B-flat 3 to E-flat 5, never a half step off the chord's notes", async () =>
    {
        const { music } = await ringWithSound();
        const chords    = [[0, 3, 7], [0, 3, 7], [8, 0, 3], [10, 2, 5]];
        music.GLOOP_TUNE.forEach((bar, index) =>
        {
            const pcs = chords[index % 4];

            for (const note of bar)
            {
                expect(note.m).toBeGreaterThanOrEqual(58);
                expect(note.m).toBeLessThanOrEqual(75);

                if (note.s % 4 === 0)
                {
                    expect(pcs).toContain(note.m % 12);
                }

                expect(pcs.some(pc => [1, 11].includes(((note.m - pc) % 12 + 12) % 12))).toBe(false);
            }
        });
    });
});

describe('the crowd', () =>
{
    it('reacts to every moment of a bout, in voices: men and women shouting, babbling between, and clapping', async () =>
    {
        const scale = await ringWithSound();
        const heard = scale.since(() => scale.play(30)).filter(point => point.bus === 'sfx');
        // a voice: the vocal folds' buzz (a custom wave) at a speaking or shouting pitch, through its vowel's formants
        const voices = heard.filter(point => point.kind === 'tone' && point.type === 'custom' && point.f >= 90 && point.f <= 300);
        expect(voices.length).toBeGreaterThan(60);
        expect(voices.some(point => point.f < 170)).toBe(true); // men
        expect(voices.some(point => point.f > 185)).toBe(true);
        expect(heard.some(point => point.kind === 'tone' && point.f === 82)).toBe(true); // the charge's thud
        expect(heard.filter(point => point.kind === 'noise' && point.f >= 1100 && point.f <= 2300).length).toBeGreaterThan(50);

        expect(heard.some(point => point.kind === 'noise' && [480, 420, 700, 1000].includes(point.f))).toBe(false);
    }, 30_000);

    it('cheers a moment with a dozen people at once, each their own pitch', async () =>
    {
        const scale = await ringWithSound();
        scale.play(0.5);
        scale.ringSound.crowd.size = 1; // (a hall full of them)
        const cheer = scale.since(() => scale.ringSound.react('win')).filter(point => point.type === 'custom');
        expect(cheer.length).toBeGreaterThanOrEqual(12);
        expect(new Set(cheer.map(point => Math.round(point.f))).size).toBeGreaterThanOrEqual(10);
    });

    it('roars down in the cellar, and is only a murmur through the floor from the dock', async () =>
    {
        const scale           = await ringWithSound();
        const [cellar, fight] = await Promise.all([import('../src/cellar'), import('../src/fight')]);
        scale.g.player.g.position.set(cellar.RING.x + 1, cellar.CY, cellar.RING.z + 5); // at the ringside

        while (fight.toStall(false))
        {
            ;
        }

        scale.play(27); // (into the first fight: the fans buy soup for 20 s, sit down for 5, then the charge)
        const ring  = fake.played.find(point => point.loop && point.f === 520)!;
        const below = level(ring);
        expect(below).toBeGreaterThan(0.2);
        scale.g.stage.setLevel(false);
        scale.play(2);
        expect(level(ring)).toBeLessThan(below * 0.3);
        // and down there, nothing from outside: no sea
        scale.g.stage.setLevel(true);
        scale.play(3);
        expect(level(fake.played.find(point => point.loop && point.f === 420)!)).toBe(0);
    }, 30_000);

    it('hears nothing from the world above down in the cellar, and nothing from the cellar but the crowd up there', async () =>
    {
        const scale         = await ringWithSound();
        const [sfx, cellar] = await Promise.all([import('../src/sfx'), import('../src/cellar')]);
        scale.play(0.1);

        // (a moment apart, as the register only rings so often)
        const till = (y: number) =>
        {
            scale.play(0.15);

            return scale.since(() => sfx.till({ x: 0, y, z: 3 } as never)).filter(point => point.bus === 'sfx');
        };

        expect(till(1)).toEqual([]); // the restaurant's register, overhead
        expect(till(cellar.CY).length).toBeGreaterThan(0);
        scale.g.stage.setLevel(false);
        scale.play(0.1);
        expect(till(1).length).toBeGreaterThan(0);
        expect(till(cellar.CY)).toEqual([]);
    });

    it('plays the recorded crowd once its recordings are in: one continuous crowd, its layers following the bout', async () =>
    {
        const scale = await ringWithSound();
        const LEN   = { murmur: 20, chant: 11, roar: 10, applause: 10, cheer1: 8, cheer2: 11.5, swell: 7 } as const;

        for (const [key2, duration] of Object.entries(LEN))
        {
            scale.audio.setClip(key2 as keyof typeof LEN, { duration, name: key2 } as unknown as AudioBuffer);
        }

        scale.g.player.g.position.set(-3.4, -30, 3.6); // by the ring
        scale.play(0.5);
        const named = (point: Played) => (point.src as unknown as { buffer?: { name?: string } }).buffer?.name;
        const loop  = (key3: string) => fake.played.find(point => point.loop && named(point) === key3)!;

        // the murmur, the chant and the roar loop the whole time: no stopping and starting between moments
        for (const key3 of ['murmur', 'chant', 'roar'])
        {
            expect(loop(key3)).toBeTruthy();
        }

        const chant = () => level(loop('chant'));
        const  roar = () => level(loop('roar'));

        // from here, only the crowd's own clock runs (the game's own bouts would cheer over this one), with a full hall
        const run = (secs: number) =>
        {
            for (let time = 0; time < secs; time += 1 / 60)
            {
                fake.now += 1 / 60;
                scale.ringSound.updRingSound(1 / 60);
            }
        };

        scale.ringSound.crowd.size = 1;
        run(4);
        // the wrestlers step up: the chant builds, a beat louder on each stamp
        scale.ringSound.react('billing');
        run(0.3);
        const stepping = chant();
        expect(stepping).toBeGreaterThan(0);
        scale.ringSound.react('stomp');
        run(0.1);
        expect(chant()).toBeGreaterThan(stepping);
        // the hush: the chant and the roar fall away
        scale.ringSound.react('crouch');
        run(1);
        expect(chant()).toBeLessThan(0.01);
        expect(roar()).toBeLessThan(0.01);
        // the charge: the roar surges, and stays up through the push
        scale.ringSound.react('charge');
        run(0.1);
        const surge = roar();
        expect(surge).toBeGreaterThan(0.05);
        run(2);
        expect(roar()).toBeGreaterThan(surge * 0.3);
        // the win: a cheer over it, then the roar drains away gradually, back to the murmur
        const win = scale.since(() => scale.ringSound.react('win'));
        expect(win.map(named).some(label => label === 'cheer1' || label === 'cheer2')).toBe(true);
        expect(win.some(point => point.type === 'custom')).toBe(false); // no synthesised voices
        run(1);
        const after1 = roar();
        run(1.5);
        const after2 = roar();
        run(4);
        const after6 = roar();
        expect(after1).toBeGreaterThan(after2);
        expect(after2).toBeGreaterThan(after6);
        expect(after6).toBeLessThan(0.01);
        // no synthesised babble with the recorded murmur in
        expect(scale.since(() => scale.play(3)).filter(point => point.type === 'custom' && point.bus === 'sfx')).toEqual([]);
    });

    it("is silent in an empty hall but for the wrestlers' thuds, swells as the fans come in, and dies away as they go", async () =>
    {
        const scale                  = await ringWithSound();
        const [cellar, swarm, fight] = await Promise.all([import('../src/cellar'), import('../src/swarm'), import('../src/fight')]);

        for (const factor of ['murmur', 'chant', 'roar', 'applause', 'cheer1', 'cheer2', 'swell'] as const)
        {
            scale.audio.setClip(factor, { duration: 10, name: factor } as unknown as AudioBuffer);
        }

        scale.g.player.g.position.set(cellar.RING.x + 1, cellar.CY, cellar.RING.z + 5); // at the ringside
        const named  = (point: Played) => (point.src as unknown as { buffer?: { name?: string } }).buffer?.name;
        const murmur = () => level(fake.played.find(point => point.loop && named(point) === 'murmur')!);
        // the cellar just opened: nobody's in yet, and there's no murmur
        scale.play(0.2);
        expect(swarm.inHall()).toBe(0);
        expect(murmur()).toBeLessThan(0.002);
        // a moment of the fight then is only the ring's own thud: no cheer, no voices
        expect(scale.since(() => scale.ringSound.react('win'))).toEqual([]);
        const charge = scale.since(() => scale.ringSound.react('charge'));
        expect(charge.length).toBeGreaterThan(0);
        expect(charge.some(point => !!named(point) || point.type === 'custom')).toBe(false);
        // the fans come in: the hall's murmur grows with them
        const levels: number[] = [];

        for (let i = 0; i < 3; i++)
        {
            scale.play(3);
            levels.push(murmur());
        }

        expect(swarm.inHall()).toBeGreaterThan(0);
        expect(levels[0]).toBeGreaterThan(0.01);
        expect(levels[2]).toBeGreaterThan(levels[0]);

        // nothing on the bar, so once they sit down the hungry ones all go home, and it dies away with them
        for (let time = 0; time < 60 && !(fight.currentFight().bout.phase !== 'prep' && swarm.inHall() === 0); time += 1)
        {
            scale.play(1);
        }

        expect(swarm.inHall()).toBe(0);
        scale.play(4);
        expect(murmur()).toBeLessThan(0.002);
    }, 60_000);

    it('carries the crowd by room: all of it at the ringside, half across the arena, low in the kitchen, lower in the prep hall, very low in the office', async () =>
    {
        const scale                  = await ringWithSound();
        const [cellar, layout, plan] = await Promise.all([import('../src/cellar'), import('../src/layout'), import('../src/cellarPlan')]);
        const hears                  = ({ x, z, down = true }: { x: number; z: number; down?: boolean }) => scale.ringSound.hearsAt({ point: { x, z }, down });
        const ringside               = hears({ x: cellar.RING.x + 1, z: cellar.RING.z + 5 });
        const stands                 = hears({ x: cellar.RING.x, z: layout.ARENA.z0 + 1.5 }); // the back stands
        const farArena               = hears({ x: layout.ARENA.x0 + 0.5, z: layout.ARENA.z1 - 0.5 });
        const landing                = hears({ x: cellar.LADDER_FOOT.x, z: cellar.LADDER_FOOT.z });
        const kitchen                = hears({ x: plan.POT_PAD.x, z: plan.POT_PAD.z });
        const prep                   = hears({ x: plan.BIN_PADS.rice.x, z: plan.BIN_PADS.rice.z });
        const office                 = hears({ x: cellar.OFFICE.x, z: cellar.OFFICE.z + 1.5 });
        const dock                   = hears({ x: cellar.RING.x, z: cellar.RING.z, down: false });
        const loser                  = layout;
        const  undertow              = [loser.DEN, loser.LOANS, loser.VIP, loser.CARDS].map(radius => hears({ x: (radius.x0 + radius.x1) / 2, z: (radius.z0 + radius.z1) / 2 }));
        expect(ringside).toBe(1);
        expect(undertow).toEqual([0, 0, 0, 0]); // none of it behind the Undertow's doors
        expect(stands).toBeGreaterThan(0.95);
        expect(farArena).toBeGreaterThan(0.4);
        expect(farArena).toBeLessThan(0.7);
        expect(landing).toBeLessThan(farArena);
        expect(kitchen).toBeLessThan(landing);
        expect(prep).toBeLessThan(kitchen);
        expect(office).toBeLessThan(prep);
        expect(office).toBeLessThan(0.1);
        expect(dock).toBeLessThan(0.2);
    });

    it("plays the recorded crowd's layers at that, easing as the player goes through a doorway", async () =>
    {
        const scale          = await ringWithSound();
        const [cellar, plan] = await Promise.all([import('../src/cellar'), import('../src/cellarPlan')]);

        for (const factor of ['murmur', 'chant', 'roar', 'applause', 'cheer1', 'cheer2', 'swell'] as const)
        {
            scale.audio.setClip(factor, { duration: 10, name: factor } as unknown as AudioBuffer);
        }

        const roar = () => level(fake.played.find(point => point.loop && (point.src as unknown as { buffer?: { name?: string } }).buffer?.name === 'roar')!);

        const run = (secs: number) =>
        {
            for (let time = 0; time < secs; time += 1 / 60)
            {
                fake.now += 1 / 60;
                scale.ringSound.updRingSound(1 / 60);
            }
        };

        scale.g.player.g.position.set(cellar.RING.x + 1, cellar.CY, cellar.RING.z + 5);

        // (a full hall: the room's the only thing that changes)
        const full = () =>
        {
            scale.ringSound.crowd.size = 1;
        };

        scale.play(0.2);
        full();
        run(4);
        scale.ringSound.react('charge');
        run(1);
        const ringside = roar();
        // into the kitchen: it eases down, rather than dropping at once
        scale.g.player.g.position.set(plan.POT_PAD.x, cellar.CY, plan.POT_PAD.z);
        scale.play(1 / 60);
        full();
        scale.ringSound.react('charge');
        run(0.05);
        expect(roar()).toBeGreaterThan(ringside * 0.4);
        run(2);
        scale.ringSound.react('charge');
        run(0.2);
        expect(roar()).toBeLessThan(ringside * 0.3);

        scale.g.player.g.position.set(cellar.OFFICE.x, cellar.CY, cellar.OFFICE.z + 1.5);
        scale.play(2);
        full();
        scale.ringSound.react('charge');
        run(0.2);
        expect(roar()).toBeLessThan(ringside * 0.1);
    });

    it('moves no filter as it works up (one moved every frame can blow up): its voices fade from a hubbub over to shouts', async () =>
    {
        const scale  = await ringWithSound();
        const cellar = await import('../src/cellar');
        scale.g.player.g.position.set(cellar.RING.x + 1, cellar.CY, cellar.RING.z + 5); // at the ringside
        scale.play(0.1);
        // every filter an endless sound goes through, watched from here on
        const moved: string[] = [];

        for (const point of fake.played.filter(played2 => played2.loop))
        {
            for (let index: FakeNode | undefined = point.src; index && !fake.buses.has(index); index = index.outs[0])
            {
                const fakeParam = (index as FakeNode & { frequency?: FakeParam; Q?: FakeParam }).Q && (index as FakeNode & { frequency: FakeParam }).frequency;

                if (!fakeParam)
                {
                    continue;
                }

                for (const factor of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime'] as const)
                {
                    const was = fakeParam[factor].bind(fakeParam);

                    fakeParam[factor] = (value: number) =>
                    {
                        moved.push(`${point.f} Hz: ${factor}(${value})`);

                        return was(value);
                    };
                }
            }
        }

        // into the first fight (the fans buy soup for 20 s, sit down for 5, then the charge), the synthesised crowd on
        const bed   = (item: number) => level(fake.played.find(played2 => played2.loop && played2.f === item)!);
        let hubbub  = 0;
        let  shouts = 0;
        let  excite = 0;

        for (let time = 0; time < 30; time += 0.5)
        {
            scale.play(0.5);
            hubbub = Math.max(hubbub, bed(850));
            shouts = Math.max(shouts, bed(1300));
            excite = Math.max(excite, scale.ringSound.crowd.excite);
        }

        expect(excite).toBeGreaterThan(0.8);
        expect(hubbub).toBeGreaterThan(0);
        expect(shouts).toBeGreaterThan(0);
        expect(moved).toEqual([]);
    }, 30_000);

    it("loops the recorded crowd short of each recording's end, where Chrome 152 can stick on a loop", async () =>
    {

        const scale = await ringWithSound();
        const LEN   = { murmur: 20, chant: 11, roar: 10, applause: 10, cheer1: 8, cheer2: 11.5, swell: 7 } as const;

        for (const [key2, duration] of Object.entries(LEN))
        {
            scale.audio.setClip(key2 as keyof typeof LEN, { duration, name: key2 } as unknown as AudioBuffer);
        }

        scale.g.player.g.position.set(-3.4, -30, 3.6); // by the ring
        scale.play(0.5);
        const named = (point: Played) => (point.src as unknown as { buffer?: { name?: string } }).buffer?.name;

        for (const factor of ['murmur', 'chant', 'roar'] as const)
        {
            const src = fake.played.find(point => point.loop && named(point) === factor)!.src as unknown as { loopStart: number; loopEnd: number };
            expect(src.loopStart, factor).toBeGreaterThan(0);
            expect(src.loopEnd, factor).toBeGreaterThan(src.loopStart);
            expect(LEN[factor] - src.loopEnd, factor).toBeGreaterThan(0.05); // thousands of frames short of the end
        }
    });
});
