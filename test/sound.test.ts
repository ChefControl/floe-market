import { describe, expect, it, vi } from 'vitest';
import { fake, FakeAudioContext, FakeNode, installFakeAudio, level, nameBuses, type Played } from './fakeAudio';
import { bought, FLOE_SUSHI, loadGame, MARKET, type SaveFixture } from './helpers';
import { seeded } from './setup';

const elementById = (id: string) => document.getElementById(id)!;
const near        = (item: number, want: number) => Math.abs(item - want) < 1;
const hz          = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

async function withSound({ save, start = true }: { save?: SaveFixture; start?: boolean } = {})
{
    installFakeAudio();
    const game2                                = await loadGame(save);
    const [audio, sfx, ambience, season, rain] = await Promise.all([
        import('../src/audio'), import('../src/sfx'), import('../src/ambience'), import('../src/season'), import('../src/rain'),
    ]);

    if (start)
    {
        game2.press('x');
        game2.press('x', 'keyup');
        nameBuses(audio.buses);
    }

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

    const bed = (item: number) => level(fake.played.filter(point => point.loop && point.f === item).pop()!);

    const wind = () => Math.hypot(bed(330), bed(650));

    return { g: game2, audio, sfx, ambience, season, rain, play, since, bed, wind };
}

const tones = (ps: Played[]) => ps.filter(point => point.kind === 'tone' && point.bus === 'sfx');

describe('sound', () =>
{
    it('is silent until a tap or a key press, then starts the world sounding under the game', async () =>
    {
        const scale = await withSound({ save: undefined, start: false });
        scale.play(2);
        expect(fake.made).toBe(0);
        expect(scale.audio.audioContext()).toBeNull();
        window.dispatchEvent(new Event('pointerdown'));
        expect(fake.made).toBe(1);
        expect(scale.audio.audioContext()!.state).toBe('running');

        expect(fake.played.filter(point => point.loop)).toHaveLength(10);
        window.dispatchEvent(new Event('pointerdown'));
        expect(fake.made).toBe(1); // one for good
    });

    it('guards each bus: only real samples get through to the mix, and it says when something has gone wrong', async () =>
    {
        const { GUARD } = await import('../src/audio');
        // the guard's worklet, run here: its clock, its messages, and the class it registers
        let now               = 0;
        const said: unknown[] = [];
        class AudioWorkletProcessor
        {
            port = { postMessage: (model: unknown) => said.push(model) };
        }
        let Guard: new () => { process(i: Float32Array[][], values2: Float32Array[][]): boolean } = null!;
        vi.stubGlobal('currentTime', 0);
        Object.defineProperty(globalThis, 'currentTime', { get: () => now, configurable: true });
        new Function('registerProcessor', 'AudioWorkletProcessor', GUARD)((_: string, color: typeof Guard) =>
        {
            Guard = color;
        }, AudioWorkletProcessor);
        const game2 = new Guard();

        const  run = (input: number[] | null) =>
        {
            const out = [new Float32Array(5), new Float32Array(5)];
            expect(game2.process([input ? [Float32Array.from(input)] : []], [out])).toBe(true);

            return out.map(values2 => [...values2]);
        };

        // a filter blowing up: a runaway level, then Infinity, then NaN, all silenced; the rest let through, in both ears
        expect(run([0.25, 5, Infinity, NaN, -0.5])).toEqual([[0.25, 0, 0, 0, -0.5], [0.25, 0, 0, 0, -0.5]]);
        expect(said).toEqual(['bad']);
        now = 0.5;
        run([NaN, 0, 0, 0, 0]);
        expect(said).toHaveLength(1); // at most once a second
        now = 1.6;
        run([NaN, 0, 0, 0, 0]);
        expect(said).toHaveLength(2);
        now = 5;
        run([0.1, -0.1, 0.2, -0.2, 0]);
        expect(said).toHaveLength(2); // all's well
        expect(run(null)).toEqual([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]);
        vi.unstubAllGlobals();
    });

    it("puts a scene's own sound through guards too: each output goes on to the mix through one of its own", async () =>
    {
    // a browser with audio worklets: the guard's module loads, and each guard is a node of its own
        type Guard = FakeNode & { port: { onmessage: (() => void) | null } };
        const made: Guard[] = [];
        vi.stubGlobal('AudioWorkletNode', class extends FakeNode
        {
            port = { onmessage: null as (() => void) | null };
            constructor()
            {
                super();
                made.push(this);
            }
        });
        const url = URL.createObjectURL;
        URL.createObjectURL = () => 'blob:guard';
        Object.defineProperty(FakeAudioContext.prototype, 'audioWorklet', { value: { addModule: () => Promise.resolve() }, configurable: true });

        try
        {
            const scale = await withSound();
            await new Promise(callback => setTimeout(callback, 0)); // (the module's loaded)
            const outs    = ['sfx', 'amb', 'music', 'cue', 'scene'] as const;
            const guardOf = (second: (typeof outs)[number]) => (scale.audio.buses[second] as unknown as FakeNode).outs;

            // the three buses, and Mr. Fugu's scene's effects and music: each into a guard of its own, and only that
            for (const second of outs)
            {
                expect(guardOf(second), second).toHaveLength(1);
                expect(made, second).toContain(guardOf(second)[0]);
            }

            expect(new Set(outs.map(out2 => guardOf(out2)[0])).size).toBe(5);
            // and on into the mix: a scene's effects where the effects go, its music where the music goes (the music's volume)
            const into = (second2: (typeof outs)[number]) => guardOf(second2)[0].outs[0];
            expect(into('cue')).toBe(into('sfx'));
            expect(into('scene')).toBe(into('music'));
            expect(into('music')).not.toBe(into('sfx'));
            // a guard that finds something gone wrong says which output it's on
            const said: string[] = [];
            scale.audio.onBroken(out2 => said.push(out2));
            (guardOf('scene')[0] as Guard).port.onmessage!();
            expect(said).toEqual(['scene']);
        }
        finally
        {
            URL.createObjectURL = url;
            delete (FakeAudioContext.prototype as { audioWorklet?: unknown }).audioWorklet;
            vi.unstubAllGlobals();
        }
    });

    it('sleeps while the page is hidden, and wakes with it, or with the next tap', async () =>
    {
        const scale = await withSound();
        const ac    = scale.audio.audioContext()!;
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        expect(ac.state).toBe('suspended');
        Object.defineProperty(document, 'hidden', { value: false, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        expect(ac.state).toBe('running');
        void ac.suspend();
        scale.g.press('x');
        expect(ac.state).toBe('running');
    });

    it("sounds the player's work: catching, chopping, picking up, putting down, cash, and footsteps on the boards", async () =>
    {
        const { g, since }  = await withSound();
        const { PAD, PILE } = g.stations;
        // catching a fish, and chopping it in three
        g.placePlayer(PAD.x, PAD.z);
        const fishing = since(() => g.runUntil(() => g.stations.pile.count2 >= 3));
        expect(fishing.some(point => point.kind === 'noise' && point.f === 700)).toBe(true); // the line whipping out
        expect(fishing.some(point => point.kind === 'noise' && point.f === 2400)).toBe(true);
        expect(fishing.some(point => point.type === 'sine' && point.f === 240)).toBe(true); // onto the board

        const collectMap = () =>
        {
            const result = [];

            for (const point of tones(fishing).filter(point => point.type === 'triangle' && [190, 215, 240].includes(point.f)))
            {
                result.push(point.f);
            }

            return result;
        };

        expect(collectMap().slice(0, 3)).toEqual([190, 215, 240]);
        // picking slices up climbs the scale
        g.placePlayer(PILE.x, PILE.z);
        const picks = since(() => g.runUntil(() => g.player.back.count2 >= 3));

        const collectMap2 = () =>
        {
            const result = [];

            for (const point of tones(picks).filter(point => point.f > 500 && point.f < 900))
            {
                result.push(Math.round(point.f));
            }

            return result;
        };

        const up = collectMap2();
        expect(up.slice(0, 3)).toEqual([698, 784, 880]);

        const { C1 } = g.counters;
        g.placePlayer(C1.dropPos!.x, C1.dropPos!.z);
        const puts = since(() => g.runUntil(() => g.player.back.count2 === 0));

        const collectMap3 = () =>
        {
            const result = [];

            for (const point of tones(puts).filter(point => point.f > 600 && point.f < 900))
            {
                result.push(Math.round(point.f));
            }

            return result;
        };

        expect(collectMap3().slice(0, 2)).toEqual([880, 784]);

        // cash: a coin and its fifth
        for (let i = 0; i < 3; i++)
        {
            C1.cash.put(g.items.newBill(4));
        }

        g.placePlayer(C1.cashPos.x, C1.cashPos.z);
        const cash = since(() => g.run(0.5));
        expect(cash.some(point => point.type === 'triangle' && near(point.f, hz(84)))).toBe(true); // C6
        expect(cash.some(point => point.type === 'sine' && near(point.f, hz(84) * 1.5))).toBe(true);
        // walking the deck: a knock on the boards each step
        g.placePlayer(0, -3);
        g.press('d');
        const steps = since(() => g.run(1.2));
        g.press('d', 'keyup');
        expect(steps.filter(point => point.type === 'triangle' && point.f >= 125 && point.f <= 155).length).toBeGreaterThanOrEqual(3);
    });

    it('sounds money draining into an upgrade, then a run up the marimba when it is bought', async () =>
    {
        const { g, since } = await withSound({ save: { money: 1000 } });
        const tile         = g.unlocks.tiles.find(x => x.id === 'pack')!;
        g.placePlayer(tile.x, tile.z);
        g.press('e');
        const buying = since(() => g.runUntil(() => tile.done));
        expect(buying.filter(point => point.type === 'triangle').length).toBeGreaterThan(3); // the ticks
        const run = since(() => g.run(0.1));
        expect(run.length + buying.length).toBeGreaterThan(0);
        expect([...buying, ...run].some(point => near(point.f, hz(101)))).toBe(true); // the bell at the top of the run
    });

    it('places sounds out in the world: quieter further off, from their side, and not at all far away', async () =>
    {
        const { g, sfx, since } = await withSound();
        g.placePlayer(0, -2);
        g.run(1 / 60);
        // the screen's right is east and a little north
        expect(since(() => sfx.flop({ x: 6, z: -4.5 })).every(point => point.pan > 0)).toBe(true);
        expect(since(() => sfx.flop({ x: -6, z: 0.5 })).every(point => point.pan < 0)).toBe(true);
        expect(since(() => sfx.flop({ x: 0, z: -2 })).every(point => point.pan === 0)).toBe(true);
        expect(since(() => sfx.flop({ x: 40, z: -2 }))).toHaveLength(0);
    });

    it('plays every sound the game has (the net catches quietly), and paces the ones that come by the dozen', async () =>
    {
        const { sfx, since, play }        = await withSound();
        const at                          = { x: 0, z: 0 };
        const all: [string, () => void][] = [
            ['wood', () => sfx.step('wood')], ['snow', () => sfx.step('winter')], ['grass', () => sfx.step('spring')],
            ['leaves', () => sfx.step('fall')], ['cast', () => sfx.cast(at, 'player')], ['harpoon', () => sfx.cast(at, 'turret')],
            ['splash', () => sfx.splash(at)], ['flop', () => sfx.flop(at)], ['chop', () => sfx.chop(at, 2)], ['pick', sfx.pick],
            ['put', sfx.put], ['coin', sfx.coin], ['till', () => sfx.till(at)], ['1 star', () => sfx.review(1, at)],
            ['2 stars', () => sfx.review(2, at)], ['5 stars', () => sfx.review(5, at)], ['pay', () => sfx.pay(0.5)],
            ['unlock', sfx.unlock], ['pop', sfx.pop], ['chime', sfx.chime], ['level', sfx.levelUp], ['fanfare 1', () => sfx.fanfare(1)],
            ['fanfare 2', () => sfx.fanfare(2)], ['winter', () => sfx.seasonSting('winter')], ['spring', () => sfx.seasonSting('spring')],
            ['summer', () => sfx.seasonSting('summer')], ['autumn', () => sfx.seasonSting('fall')], ['tick', sfx.tick], ['win', sfx.win],
            ['lose', sfx.lose], ['clink', () => sfx.clink(at)], ['swish', () => sfx.swish(at)], ['honk', () => sfx.honk({ at })],
            ['cross honk', () => sfx.honk({ at, cross: true })], ['boop', () => sfx.boop(at)], ['click', sfx.click],
        ];

        for (const [name, fn] of all)
        {
            play(0.6);
            expect(since(fn).length, name).toBeGreaterThan(0);
        }

        expect(since(() => sfx.cast(at, 'net'))).toHaveLength(0);
        play(0.6);
        sfx.coin();
        expect(since(sfx.coin)).toHaveLength(0);

        expect(since(() => elementById('gear').click()).length).toBeGreaterThan(0);
    });

    it('keeps runs of coins and pick-ups out of the shrill, and turns high notes down for the ear', async () =>
    {
        const { sfx, since, audio } = await withSound();
        const wait                  = () => audio.updAudio(0.05, { x: 0, z: 0 }); // the sound clock only: nothing else in the game plays
        const coins                 = since(() =>
        {
            for (let i = 0; i < 30; i++)
            {
                wait();
                sfx.coin();
            }
        });

        const collectMap4 = () =>
        {
            const result = [];

            for (const point of coins.filter(point => point.type === 'triangle'))
            {
                result.push(point.f);
            }

            return result;
        };

        expect(Math.max(...collectMap4())).toBeLessThan(1600);
        const picks = since(() =>
        {
            for (let i = 0; i < 30; i++)
            {
                wait();
                sfx.pick();
            }
        });

        // each pick-up is a note and a soft octave over it
        const collectMap5 = () =>
        {
            const result = [];

            for (const point of picks.filter((_, i) => i % 2 === 0))
            {
                result.push(point.f);
            }

            return result;
        };

        expect(Math.max(...collectMap5())).toBeLessThan(1600);
        expect(audio.forEar(3200)).toBeCloseTo(0.5);
        expect(audio.forEar(1600)).toBeGreaterThan(0.6);
        expect(audio.forEar(200)).toBeCloseTo(1, 2);
    });

    it('starts every sound from silence, so none clicks on its first sample', async () =>
    {
        const scale = await withSound({ save: { tiles: bought(...MARKET), season: 1 } }); // spring: a hi-hat on every eighth
        const all   = scale.since(() =>
        {
            scale.play(10);
            scale.sfx.step('winter');
            scale.sfx.splash({ x: 0, z: -3 });
            scale.sfx.tick();
            scale.sfx.unlock();
        }).filter(point => !point.loop && point.f >= 20); // not the vibrato and tremolo, which shape sounds rather than play
        expect(all.length).toBeGreaterThan(50);

        const collectMap6 = (): string[] =>
        {
            const result = [];

            for (const point of all.filter(point => point.from !== 0))
            {
                result.push(point.kind + ' ' + Math.round(point.f));
            }

            return result;
        };

        expect(collectMap6()).toEqual([]);
    });

    it("can't pile up more than 64 voices at once (a crowd's shout's worth, over everything else)", async () =>
    {
        const { sfx, since } = await withSound();
        fake.hold = true;
        expect(since(() =>
        {
            for (let i = 0; i < 90; i++)
            {
                sfx.tick();
            }
        })).toHaveLength(64);
    });

    it('mutes the effects, the ambience or the music from the settings, and remembers levels and mutes on this device', async () =>
    {
        const { sfx, since, play, audio } = await withSound();
        await import('../src/settings');
        expect(elementById('muteSfx').textContent).toBe('🔊');
        elementById('muteSfx').click();
        expect(elementById('muteSfx').textContent).toBe('🔇');
        expect(elementById('muteSfx').getAttribute('aria-pressed')).toBe('true');
        expect(elementById('muteSfx').closest('.vol')!.classList.contains('muted')).toBe(true);
        expect(audio.buses.sfx.gain.value).toBe(0);
        expect(since(sfx.unlock)).toHaveLength(0); // muted: not even played
        elementById('muteMusic').click();
        expect(since(() => play(4)).some(point => point.bus === 'music')).toBe(false);
        elementById('muteMusic').click();
        expect(since(() => play(4)).some(point => point.bus === 'music')).toBe(true);
        elementById('muteAmb').click();
        expect(audio.buses.amb.gain.value).toBe(0);
        expect(JSON.parse(localStorage.getItem('floe-market-sound')!)).toEqual({
            level: { sfx: 7, amb: 7, music: 7 }, mute: { sfx: true, amb: true, music: false },
        });

        // read back on the next visit; older settings carried over; unreadable, the defaults
        const reload = async (stored: string) =>
        {
            localStorage.setItem('floe-market-sound', stored);
            vi.resetModules();

            return (await import('../src/audio')).prefs;
        };

        expect(await reload('{"level":{"sfx":3,"amb":12,"music":"x"},"mute":{"music":true}}')).toEqual({
            level: { sfx: 3, amb: 7, music: 7 }, mute: { sfx: false, amb: false, music: true },
        });
        expect(await reload('{"sound":true,"music":false,"vol":{"sfx":0.3,"amb":0.9,"music":7}}')).toEqual({
            level: { sfx: 2, amb: 7, music: 7 }, mute: { sfx: false, amb: false, music: true },
        });
        expect((await reload('{"sound":false}')).mute).toEqual({ sfx: true, amb: true, music: true });
        expect(await reload('not json')).toEqual({ level: { sfx: 7, amb: 7, music: 7 }, mute: { sfx: false, amb: false, music: false } });
    });

    it('sets each kind of sound from 0 to 10, 7 being the mix, and plays a coin to judge the effects by', async () =>
    {
        const { audio, since } = await withSound();
        await import('../src/settings');

        const slide = (id: string, value2: number) =>
        {
            const input = elementById(id) as HTMLInputElement;
            input.value = String(value2);

            return since(() => input.dispatchEvent(new Event('input')));
        };

        expect(elementById('volSfxN').textContent).toBe('7');
        expect(audio.buses.sfx.gain.value).toBeCloseTo(0.24); // the mix
        expect(slide('volSfx', 4).length).toBeGreaterThan(0);
        expect(elementById('volSfxN').textContent).toBe('4');
        expect(audio.buses.sfx.gain.value).toBeCloseTo(0.24 / 2); // three steps down: half
        expect((elementById('volSfx') as HTMLInputElement).style.getPropertyValue('--fill')).toBe('40%');
        expect(slide('volSfx', 3)).toHaveLength(0); // not a coin for every step
        slide('volAmb', 10);
        expect(audio.buses.amb.gain.value).toBeCloseTo(0.063 * 2);

        elementById('muteMusic').click();
        slide('volMusic', 5);
        expect(audio.prefs.mute.music).toBe(false);
        expect(audio.prefs.level).toEqual({ sfx: 3, amb: 10, music: 5 });
        // muting puts the slider at 0, and unmuting brings back the level from before
        const vol = (id: string) => [(elementById(id) as HTMLInputElement).value, elementById(id + 'N').textContent];
        elementById('muteMusic').click();
        expect(vol('volMusic')).toEqual(['0', '0']);
        expect((elementById('volMusic') as HTMLInputElement).style.getPropertyValue('--fill')).toBe('0%');
        elementById('muteMusic').click();
        expect(vol('volMusic')).toEqual(['5', '5']);
        // sliding to 0 mutes, keeping the level to come back to; no coin at 0
        expect(slide('volSfx', 0)).toHaveLength(0);
        expect(audio.prefs.mute.sfx).toBe(true);
        expect(elementById('muteSfx').textContent).toBe('🔇');
        expect(audio.buses.sfx.gain.value).toBe(0);
        expect(audio.prefs.level.sfx).toBe(3);
        elementById('muteSfx').click();
        expect(vol('volSfx')).toEqual(['3', '3']);
        expect(audio.prefs.mute.sfx).toBe(false);
        audio.setLevel('sfx', 25);
        expect(audio.prefs.level.sfx).toBe(10);
        expect(audio.gainOf(1)).toBeCloseTo(0.25);
    });

    it('changes the settings before sound has started without trouble', async () =>
    {
        const scale = await withSound({ save: undefined, start: false });
        scale.audio.setMute({ bus2: 'music', on: true });
        scale.audio.setLevel('sfx', 3);
        scale.audio.duck(0, 1);
        scale.g.press('x');
        expect(scale.audio.audioContext()).not.toBeNull();
    });
});

describe('music', () =>
{
    const music = (ps: Played[]) => ps.filter(point => point.bus === 'music');
    const bass  = (point: Played) => point.type === 'triangle' && point.f >= hz(36) - 1 && point.f <= hz(47) + 1;
    // The café's tune: in winter the celesta's overtone is the only thing in the music above 1.5 kHz.
    const lead = (ps: Played[]) => music(ps).filter(point => point.kind === 'tone' && point.f > 1500);

    const CAFE = ['paddy', 'seats', 'chef', 'farmer', 'porter', 'plot2', 'tables', 'chef3', 'tables2', 'plot3', 'kiosk', 'premium'];

    it('plays a kalimba at the market, and brings in the drum, a shaker, the tune and a bass line as it grows', async () =>
    {
        const early = await withSound();
        const start = music(early.since(() => early.play(8)));
        expect(early.audio.key.root).toBe(65); // the game's sounds in F major: the notes of D minor's pentatonic
        expect(start.some(point => point.type === 'sine' && near(point.f, hz(62)))).toBe(true);
        expect(start.some(point => point.kind === 'noise' || point.f === 95)).toBe(false); // no drum or shaker yet
        expect(start.some(point => point.type === 'sawtooth' || bass(point))).toBe(false);

        const built = await withSound({ save: { tiles: bought(...MARKET) } });
        const full  = music(built.since(() => built.play(8)));
        expect(full.some(point => point.f === 95)).toBe(true); // the frame drum
        expect(full.some(point => point.kind === 'noise' && point.f === 7000)).toBe(true);
        expect(full.some(point => point.type === 'sine' && near(point.f, hz(50)))).toBe(true); // the bass line, an octave under
        expect(full.filter(point => point.type === 'sine').length).toBeGreaterThan(start.filter(point => point.type === 'sine').length * 2);
    });

    it('plays the café band in the restaurant: piano, bass and the tune, then drums and a walking bass as it is built', async () =>
    {
        const early = await withSound({ save: { tiles: bought('sushi') } });
        const start = music(early.since(() => early.play(8)));
        expect(early.audio.key.root).toBe(62); // winter's D major
        expect(start.filter(bass).length).toBeGreaterThan(3);
        expect(start.some(point => point.type === 'sine' && point.f > 180 && point.f < 380)).toBe(true); // the electric piano
        expect(lead(start).length).toBeGreaterThan(3);
        expect(start.some(point => point.kind === 'noise')).toBe(false); // no drums yet

        const built = await withSound({ save: { tiles: bought('sushi', ...CAFE) } });
        const full  = music(built.since(() => built.play(8)));
        expect(full.some(point => point.kind === 'noise' && point.f === 3200)).toBe(true); // brushes
        expect(full.filter(bass).length).toBeGreaterThan(start.filter(bass).length * 1.5);
    });

    it("takes each season's key, feel and band in the restaurant", async () =>
    {
        const want: [number, (ps: Played[]) => boolean][] = [
            [62, ps => ps.some(point => point.kind === 'noise' && point.f === 5200)], // sleigh bells
            [65, ps => ps.some(point => point.f === 880 && point.type === 'triangle')],
            [67, ps => ps.some(point => point.kind === 'noise' && point.f === 6500)], // the ride cymbal
            [63, ps => ps.some(point => point.type === 'square')],
        ];

        for (const [i, [root, heard]] of want.entries())
        {
            const scale   = await withSound({ save: { tiles: bought('sushi', ...CAFE), season: i } });
            const played2 = music(scale.since(() => scale.play(8)));
            expect(scale.audio.key.root).toBe(root);
            expect(heard(played2)).toBe(true);
        }
    }, 30_000);

    it('plays each tune twice, and rests the tune every fifth verse', async () =>
    {
        const scale  = await withSound({ save: { tiles: bought('sushi') } });
        const verse  = 8 * 8 * 60 / 84 / 2;
        const verses = [0, 1, 2, 3, 4].map(() => lead(scale.since(() => scale.play(verse))).length);
        // (high notes of the tune: a lower tune has fewer of them over 1500 Hz)
        expect(verses.slice(0, 4).every(count => count > 5)).toBe(true);
        expect(verses[4]).toBeLessThan(6); // (a note either side, scheduled a moment ahead)
    });

    it('has no pops: no thump that starts high and drops fast, and nothing high-pitched', async () =>
    {
        const saves = [{ tiles: bought(...MARKET) }, ...[0, 1, 2, 3].map(season => ({ tiles: bought('sushi', ...CAFE), season }))];

        for (const save of saves)
        {
            const scale   = await withSound({ save });
            const played2 = music(scale.since(() => scale.play(20)));
            expect(played2.filter(point => point.kind === 'tone' && point.type !== 'triangle').every(point => point.f < 4000)).toBe(true);
            expect(played2.some(point => point.kind === 'tone' && point.f > 100 && point.f < 130 && point.type === 'sine')).toBe(false); // the old kick's 110 Hz start
        }
    }, 30_000);

    it('voices its chords without half-step clashes, and never holds a note that clashes with the chord', async () =>
    {
        await withSound();
        const music2 = await import('../src/music');
        const held   = (bar: { s: number; m: number }[], pcs: Set<number>) => bar.filter((count, j) =>
        {
            const pc       = count.m % 12;
            const  passing = count.s % 2 === 1 && bar[j + 1]?.s === count.s + 1;

            return !passing && !pcs.has(pc) && (pcs.has((pc + 11) % 12) || pcs.has((pc + 1) % 12));
        });

        for (const band of Object.values(music2.BANDS))
        {
            for (const chord of band.chords)
            {
                const value2 = music2.voicing(band.key, chord);
                expect(value2.every((x, i) => !i || x - value2[i - 1] !== 1)).toBe(true);
            }

            for (let index = 0; index < 6; index++)
            {
                music2.compose(band).forEach((bar, second) =>
                {
                    const pcs = music2.classes(band.key, band.chords[second]);
                    // over the café's chords, only a note a half step above one clashes (one below is a seventh or a ninth)
                    expect(bar.filter((note, j) =>
                    {
                        const pc       = note.m % 12;
                        const  passing = note.s % 2 === 1 && bar[j + 1]?.s === note.s + 1;

                        return !passing && !pcs.has(pc) && pcs.has((pc + 11) % 12);
                    })).toEqual([]);
                });
            }
        }

        for (let index2 = 0; index2 < 6; index2++)
        {
            const tune = music2.marketTune();
            // the market's lead sits from A4 up to C6 (and a step either side, where it settles onto the chord)
            expect(tune.flat().every(note => note.m >= 67 && note.m <= 86)).toBe(true);
            tune.forEach((bar, second) =>
            {
                const [root, iv] = music2.MARKET_CHORDS[second % 4];
                expect(held(bar, new Set(iv.map(x => (62 + root + x) % 12)))).toEqual([]);
            });
        }
    });

    it('keeps its beat when the game is held up (a window in the background gets few frames): no notes late, none off the beat', async () =>
    {
        const scale  = await withSound({ save: { tiles: bought('sushi', ...CAFE) } });
        const eighth = 60 / 84 / 2;

        const phase = (point: Played) => (((point.at % eighth) + eighth) % eighth).toFixed(4);
        const beat  = new Set(music(scale.since(() => scale.play(4))).map(phase));
        expect(beat.size).toBe(2); // the beats and the swung off-beats

        for (const stall of [0.25, 1, 3])
        {
            fake.now += stall; // no frames for a while
            const after = music(scale.since(() => scale.play(2)));
            expect(after.length).toBeGreaterThan(10);
            expect(after.filter(point => !beat.has(phase(point)))).toEqual([]);
        }

        // nothing scheduled in the past, crammed in late
        fake.now += 0.5;
        const count = fake.played.length;
        const  at   = fake.now;
        scale.g.game.tick(1 / 60);
        expect(music(fake.played.slice(count)).filter(point => point.at < at)).toEqual([]);
    });

    it("plays the song in the rain at her house, from the top, the stage's music going out under it, and comes back after", async () =>
    {
        const scale  = await withSound();
        const music2 = await import('../src/music');
        const  rt    = await import('../src/rainTune');
        scale.play(2);
        expect(rt.rainMix()).toBe(0);
        // a second in the circle: coming in, the market's music still under it
        scale.g.placePlayer(scale.rain.RAIN_PAD.x, scale.rain.RAIN_PAD.z);
        scale.play(1);
        expect(rt.rainMix()).toBeGreaterThan(0.3);
        expect(rt.rainMix()).toBeLessThan(1);
        expect(music2.musicMix().stage).toBeGreaterThan(0.01);
        scale.play(2);
        expect(rt.rainMix()).toBeCloseTo(1, 3);
        expect(music2.musicMix().stage).toBeLessThan(0.001);
        expect(scale.audio.key.root).toBe(68);

        scale.g.placePlayer(15, scale.rain.RAIN_PAD.z);
        scale.play(4);
        expect(rt.rainMix()).toBeLessThan(0.001);
        scale.g.placePlayer(scale.rain.RAIN_PAD.x, scale.rain.RAIN_PAD.z);
        const heard = music(scale.since(() => scale.play(4)));

        for (const count of [56, 60, 65, 77, 79, 80])
        {
            expect(heard.some(point => near(point.f, hz(count))), `note ${count}`).toBe(true);
        }

        expect(heard.filter(point => point.kind === 'tone').every(point => point.f < 4000)).toBe(true);
        // walking off: it fades with the rain and the market's music comes back
        scale.g.placePlayer(15, scale.rain.RAIN_PAD.z);
        scale.play(4);
        expect(rt.rainMix()).toBeLessThan(0.001);
        expect(music2.musicMix().stage).toBeCloseTo(1, 3);
        expect(music(scale.since(() => scale.play(2))).length).toBeGreaterThan(0);
    }, 30_000);

    it('brings the lounge band in up the quay to the casino yacht, in a key of its own, and gives it the music aboard', async () =>
    {
        const scale            = await withSound({ save: { tiles: bought(...MARKET) } });
        const music2           = await import('../src/music');
        const  { GAMES, SHIP } = scale.g.layout;
        scale.g.placePlayer(0, -3);
        scale.play(2);
        expect(music2.musicMix()).toEqual({ stage: 1, lounge: 0, noir: 0 });
        expect(scale.audio.key.root).toBe(65);
        // on the quay, alongside: mostly the band already, the market's music still under it
        scale.g.placePlayer(-12, -4.5);
        scale.play(1);
        expect(music2.harborK()).toBeGreaterThan(0.3);
        expect(music2.harborK()).toBeLessThan(1);
        expect(music2.musicMix().stage).toBeGreaterThan(0.01);
        // aboard: the band alone, its upright bass walking down at D2 and A2, under the market's lowest note
        scale.g.placePlayer(GAMES.roulette.x, GAMES.roulette.z);
        scale.play(1);
        expect(music2.musicMix().stage).toBeLessThan(0.001);
        expect(music2.musicMix().lounge).toBeCloseTo(1, 3);
        expect(scale.audio.key.root).toBe(65); // F major pentatonic: D Dorian's notes, whatever the season
        const heard = music(scale.since(() => scale.play(32)));
        expect(heard.some(point => near(point.f, hz(38))) && heard.some(point => near(point.f, hz(45)))).toBe(true);
        expect(heard.some(point => point.type === 'custom')).toBe(true); // the alto sax, in the last A once the stage is built
        expect(heard.filter(point => point.kind === 'tone' && point.type !== 'triangle').every(point => point.f < 4000)).toBe(true);
        // back to the market: the band fades away and the market's music comes back
        scale.g.placePlayer(0, -3);
        scale.play(2);
        expect(music2.musicMix()).toEqual({ stage: 1, lounge: 0, noir: 0 });
        expect(music2.harborK({ x: SHIP.x, z: SHIP.z })).toBe(1);
    }, 30_000);

    it("plays Korki's tune once the player lingers on his statue's pad, from the top, the stage's music going out under it", async () =>
    {
        const scale      = await withSound({ save: { tiles: bought('korki') } });
        const music2     = await import('../src/music');
        const  kt        = await import('../src/korkiTune');
        const  { KORKI } = await import('../src/korki');
        scale.g.placePlayer(KORKI.x, KORKI.z);
        scale.play(2.5);
        expect(kt.korkiMix()).toBe(0);
        expect(music2.musicMix().stage).toBeCloseTo(1, 3);
        // three seconds on the pad, then half its fade in: coming in, the market's music still under it
        scale.play(3.5);
        expect(kt.korkiMix()).toBeGreaterThan(0.3);
        expect(kt.korkiMix()).toBeLessThan(1);
        expect(music2.musicMix().stage).toBeGreaterThan(0.01);
        scale.play(4);
        expect(kt.korkiMix()).toBeCloseTo(1, 3);
        expect(music2.musicMix().stage).toBeLessThan(0.001);
        expect(scale.audio.key.root).toBe(62);

        scale.g.placePlayer(0, 0);
        scale.play(3);
        expect(kt.korkiMix()).toBeLessThan(0.001);
        scale.g.placePlayer(KORKI.x, KORKI.z);
        const heard = music(scale.since(() => scale.play(6)));

        for (const count of [47, 74, 73, 71])
        {
            expect(heard.some(point => near(point.f, hz(count))), `note ${count}`).toBe(true);
        }

        expect(heard.filter(point => point.kind === 'tone').every(point => point.f < 4000)).toBe(true);
        // walking off: it fades away and the market's music comes back
        scale.g.placePlayer(0, 0);
        scale.play(4);
        expect(kt.korkiMix()).toBeLessThan(0.001);
        expect(music2.musicMix().stage).toBeCloseTo(1, 3);
    }, 30_000);

    it("the Undertow's band, down in the stage 3 cellar: through the out-of-order stall in Mama Moray's restroom, and the music in the club", async () =>
    {
        const scale = await withSound({ save: {
            tiles:   bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:    2, level:   1, reviews: Array(20).fill(5),
            ring:    { beaten: 2, lines: { mush: { n: 1 } }, den: { door: true } },
        } });
        const music2        = await import('../src/music');
        const  { CY }       = await import('../src/cellar');
        const  plan         = await import('../src/cellarPlan');
        const { club }      = await import('../src/noir');
        const  { DEN, LOO } = scale.g.layout;
        const at            = (x: number, z: number) => scale.g.player.g.position.set(x, CY, z);
        const  mid          = (plan.CLUB_DOOR.z0 + plan.CLUB_DOOR.z1) / 2;
        at(plan.GONG_PAD.x, plan.GONG_PAD.z);
        scale.play(2);
        expect(music2.musicMix().noir).toBe(0);
        // in the restroom: the band through the stall's back, under the stage's music, louder nearer it
        at(LOO.x1 - 0.3, LOO.z0 + 0.5);
        scale.play(1);
        const far = music2.musicMix().noir;
        expect(far).toBeGreaterThan(0.1);
        expect(club.muffle).toBe(1);
        at(plan.STALLS.x + 0.2, mid);
        scale.play(1);
        expect(music2.musicMix().noir).toBeGreaterThan(far);
        expect(music2.musicMix().stage).toBeGreaterThan(0.01);
        // in the club: the band alone, in its own key, its upright bass on D2 and A2, the harmon mute's trumpet, nothing shrill
        at((DEN.x0 + DEN.x1) / 2, DEN.z1 - 0.3);
        scale.play(1);
        expect(music2.musicMix().noir).toBeCloseTo(1, 3);
        expect(music2.musicMix().stage).toBeLessThan(0.001);
        expect(scale.audio.key.root).toBe(65);
        const heard = music(scale.since(() => scale.play(24)));
        expect(heard.some(point => near(point.f, hz(38))) && heard.some(point => near(point.f, hz(45)))).toBe(true);
        expect(heard.some(point => point.type === 'custom')).toBe(true);
        expect(heard.filter(point => point.kind === 'tone' && point.type !== 'triangle').every(point => point.f < 4000)).toBe(true);
        // back out through the restroom to the ring: gone
        at(plan.GONG_PAD.x, plan.GONG_PAD.z);
        scale.play(2);
        expect(music2.musicMix().noir).toBeLessThan(0.001);
    }, 30_000);

    it("the Undertow's band plays on as you walk in through the out-of-order stall and out again: one tune going on, never started over", async () =>
    {
        const scale = await withSound({ save: {
            tiles:   bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu:    2, level:   1, reviews: Array(20).fill(5),
            ring:    { beaten: 2, lines: { mush: { n: 1 } }, den: { door: true } },
        } });
        const music2                       = await import('../src/music');
        const  { CY }                      = await import('../src/cellar');
        const  plan                        = await import('../src/cellarPlan');
        const { club, eighth, NOIR_STEPS } = await import('../src/noir');
        const  { DEN, LOO }                = scale.g.layout;
        const at                           = (x: number, z: number) => scale.g.player.g.position.set(x, CY, z);
        const  mid                         = (plan.CLUB_DOOR.z0 + plan.CLUB_DOOR.z1) / 2;

        const drift = (from: number, time: number) =>
        {
            const distance = (music2.noirHeard()! - from - (fake.now - time) / eighth()) % NOIR_STEPS;

            return Math.min(Math.abs(distance), NOIR_STEPS - Math.abs(distance));
        };

        // in the out-of-order stall, at its back: the band through it
        at(LOO.x0 + 0.3, mid);
        scale.play(2);
        const h0  = music2.noirHeard()!;
        const  t0 = fake.now;
        expect(club.k).toBeGreaterThan(0.5);

        // through the stall's back a step a frame: heard all the way, and on into the club without starting again
        for (let x = LOO.x0 + 0.3; x > DEN.x1 - 1.5; x -= 0.02)
        {
            at(x, mid);
            scale.play(1 / 60);
            expect(club.k, `x ${x.toFixed(2)}`).toBeGreaterThan(0.5);
        }

        scale.play(1);
        expect(club.k).toBe(1);
        expect(drift(h0, t0)).toBeLessThan(0.5);
        // out to the ring, where it isn't heard, and back into the restroom: still the same tune, where it would be by now
        at(plan.GONG_PAD.x, plan.GONG_PAD.z);
        scale.play(4);
        expect(music2.musicMix().noir).toBeLessThan(0.001);
        at(LOO.x1 - 0.3, LOO.z0 + 0.5);
        scale.play(1);
        expect(music2.musicMix().noir).toBeGreaterThan(0.1);
        expect(drift(h0, t0)).toBeLessThan(0.5);
    }, 30_000);

    it("plays the cooking game its own music at the pot: in as the show starts, the cellar's music and the crowd making room, and away after", async () =>
    {
    // (the game holds still while the show's on: the music goes on on the audio's timer, a worker's, run here by hand)
        const workers: { onmessage: (() => void) | null }[] = [];
        vi.stubGlobal('Worker', class
        {
            onmessage = null; constructor()
            {
                workers.push(this);
            }
        });
        const url = URL.createObjectURL;
        URL.createObjectURL = () => 'blob:tick';

        try
        {
            const scale                                   = await withSound({ save: { tiles: bought(...MARKET, 'sushi', ...FLOE_SUSHI, 'dohyo'), fugu: 2, level: 1, reviews: Array(20).fill(5), ring: { beaten: 3 } } });
            const [plan, cellar, fight, show, model, pot] = await Promise.all([
                import('../src/cellarPlan'), import('../src/cellar'), import('../src/fight'), import('../src/chanko'), import('../src/music'), import('../src/potMusic'),
            ]);
            scale.g.player.g.position.set(plan.POT_PAD.x, cellar.CY, plan.POT_PAD.z);
            fight.currentFight().pantry = { rice: 8, fish: 8, mush: 8 };
            fight.currentFight().cookT = 1e9;
            scale.play(2);
            const amb = scale.audio.buses.amb.gain.value;
            expect(model.musicMix().stage).toBeGreaterThan(0.9);
            expect(pot.potState()).toMatchObject({ on: false, level: 0 });

            const wait = (secs: number) =>
            {
                for (let time = 0; time < secs; time += 0.04)
                {
                    fake.now += 0.04;
                    workers.forEach(worker => worker.onmessage?.());
                }
            };

            expect(show.startShow()).toBe(true);
            const heard = music(scale.since(() => wait(4)));
            expect(pot.potState()).toMatchObject({ on: true, playing: true });
            expect(pot.potState().level).toBeCloseTo(1, 2);
            expect(model.musicMix().stage).toBeLessThan(0.01);
            expect(scale.audio.buses.amb.gain.value).toBeLessThan(amb * 0.5);
            // its notes, steadily, and nothing shrill
            expect(heard.length).toBeGreaterThan(40);
            expect(heard.filter(point => point.kind === 'tone' && point.type !== 'triangle').every(point => point.f < 4000)).toBe(true);
            // the show over: it fades away, and the cellar's music and the crowd come back
            show.stopShow();
            wait(2);
            expect(pot.potState()).toMatchObject({ on: false, playing: false });
            expect(pot.potState().level).toBeLessThan(0.01);
            expect(model.musicMix().stage).toBeGreaterThan(0.9);
            scale.play(3);
            expect(show.showing()).toBe(false);
            expect(model.musicMix().stage).toBeGreaterThan(0.9);
            expect(scale.audio.buses.amb.gain.value).toBeCloseTo(amb, 2);
            // and the next show starts it again from the top
            fight.currentFight().bonus = { pct: 0, t: 0 };
            expect(show.startShow()).toBe(true);
            wait(0.5);
            expect(pot.potState().playing).toBe(true);
        }
        finally
        {
            URL.createObjectURL = url;
            vi.unstubAllGlobals();
        }
    }, 30_000);

    it('the casino yacht\'s room: the dining room faint below anywhere aboard, the bar up close, and each guest\'s spin from their machine', async () =>
    {
        const fetch = vi.fn(() => Promise.resolve({ arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }));
        vi.stubGlobal('fetch', fetch);
        const scale                = await withSound({ save: { tiles: bought('roulette') } });
        const { roomTones }        = await import('../src/roomTone');
        const  { BAR, ROW, SPINS } = await import('../src/casinoSalon');
        const { GAMES, SHIP }      = scale.g.layout;
        const  settle              = () => new Promise(callback => setTimeout(callback, 0));
        scale.g.placePlayer(0, -3);
        scale.play(1);
        expect(fetch).not.toHaveBeenCalled(); // nothing downloaded until the player heads out to the yacht
        scale.g.placePlayer(-12, -4.5);
        scale.play(0.2);
        expect(fetch).toHaveBeenCalledTimes(3);

        for (let i = 0; i < 4; i++)
        {
            await settle();
        }

        scale.play(0.2);
        const lv = () => Object.fromEntries((['dining', 'bar'] as const).map(factor => [factor, +roomTones[factor]!.g.gain.value.toFixed(3)]));
        expect(lv()).toEqual({ dining: 0, bar: 0 }); // on the quay
        scale.g.placePlayer(SHIP.x + 6, SHIP.z + 0.3);
        scale.play(0.5);
        expect(lv()).toEqual({ dining: 0.08, bar: 0 });
        // up at the bar: the guests at the slot machines by the door are too far off to hear
        scale.g.placePlayer(SHIP.x + BAR.x + 1.2, SHIP.z);
        const spins = (ps: Played[]) => ps.filter(point => point.kind === 'noise' && !point.loop && point.bus === 'amb' && SPINS.some(factor => factor.at === (point.src as unknown as { offset: number }).offset));
        expect(spins(scale.since(() => scale.play(8)))).toEqual([]);
        expect(lv().bar).toBeGreaterThan(0.24);
        expect(lv().dining).toBe(0.08);
        scale.g.placePlayer(GAMES.slots.x, GAMES.slots.z); // at the player's own machine
        scale.play(0.5);
        expect(lv().bar).toBe(0);
        // beside the guests' row: each pull plays the machine's next spin from the recording, from that machine
        scale.g.placePlayer(SHIP.x + ROW.x - 0.75, SHIP.z + (ROW.zs[0] + ROW.zs[1]) / 2);
        const heard = spins(scale.since(() => scale.play(16)));
        expect(heard.length).toBeGreaterThanOrEqual(3);
        const at = heard.map(point => (point.src as unknown as { offset: number }).offset);
        expect(new Set(at)).toEqual(new Set(SPINS.map(factor => factor.at)));

        const loud = (point: Played) => (point.src.outs[0].outs[0] as unknown as { gain: { first: number } }).gain.first;

        for (const point of heard)
        {
            expect(loud(point)).toBeCloseTo(0.15, 1);
        }

        // if the ambience's guard finds something wrong, each loop plays again from a new source, as loud as before
        const was  = lv();
        const  old = roomTones.bar!.src as unknown as { stopped: boolean };
        scale.audio.broken('amb');
        expect(old.stopped).toBe(true);
        expect(roomTones.bar!.src).not.toBe(old);
        scale.play(2);
        expect(lv()).toEqual(was);
        vi.unstubAllGlobals();
    });

    it("cuts a recording to a length Chrome can loop: the dining room's loses a frame at 48 kHz", async () =>
    {
        await withSound();
        const { loopable } = await import('../src/roomTone');

        const recording = (length: number, sampleRate: number) =>
        {
            const values2 = new Float32Array(length);

            for (let i = 0; i < length; i++)
            {
                values2[i] = (i % 997) / 997;
            }

            return { length, sampleRate, numberOfChannels: 1, duration: length / sampleRate, getChannelData: () => values2 } as unknown as AudioBuffer;
        };

        // Chrome 152 puts the end of this one's loop a hair past its last frame, and sticks there
        expect((4_111_488 / 48_000) * 48_000).toBeGreaterThan(4_111_488);
        const dining = recording(4_111_488, 48_000);
        const  cut   = loopable(dining).getChannelData(0);
        expect(cut).toHaveLength(4_111_487);
        expect([cut[0], cut[1234], cut[4_111_486]]).toEqual([0, 1234 % 997 / 997, 4_111_486 % 997 / 997].map(Math.fround));

        // the bar's loops as it is, so it's kept as it is
        for (const count of [4_371_213])
        {
            const audioBuffer = recording(count, 48_000);
            expect(loopable(audioBuffer)).toBe(audioBuffer);
        }
    });

    it('picks up again after the page has been asleep', async () =>
    {
        const scale = await withSound();
        scale.play(2);
        fake.now += 30; // asleep: the audio clock ran on without the game
        expect(music(scale.since(() => scale.play(1))).length).toBeGreaterThan(0);
        void scale.audio.audioContext()!.suspend();
        expect(music(scale.since(() => scale.play(1)))).toHaveLength(0);
    });
});

describe('ambience', () =>
{
    it('follows the player and the season: the sea on the dock, wind in winter, cicadas in summer', async () =>
    {
        const scale = await withSound();

        const at = (x: number, z: number) =>
        {
            scale.audio.updAudio(0, { x, z });
            scale.ambience.updAmbience();
        };

        at(0, -6);
        expect(scale.bed(420)).toBeGreaterThan(0.03);
        at(0, 30);
        expect(scale.bed(420)).toBe(0);
        const winter = scale.wind();
        expect(winter).toBeGreaterThan(0.27 * 0.3 - 1e-9); // a winter wind, between gusts at least
        scale.season.setSeason({ index: 2, time: 0, silent: true });
        at(0, 0);
        const summer = scale.wind();
        expect(summer).toBeLessThan(winter);
        expect(summer).toBeLessThanOrEqual(0.04);
        expect(scale.bed(4200)).toBeCloseTo(0.03); // cicadas
        scale.audio.setMute({ bus2: 'amb', on: true });
        scale.season.setSeason({ index: 0, time: 0, silent: true });
        at(0, 0);
        expect(scale.wind()).toBe(summer); // left alone while sound's off
    });

    it('brings the sea in as waves, with calm between, and the wind in gusts, on soft brown noise', async () =>
    {
        const scale           = await withSound();
        const sea: number[]   = [];
        const  wind: number[] = [];
        const  high: number[] = [];

        for (let i = 0; i < 240; i++)
        {
            scale.audio.updAudio(0.25, { x: 0, z: -6 });
            scale.ambience.updAmbience();
            sea.push(scale.bed(420));
            wind.push(scale.wind());
            high.push(scale.bed(650) / scale.wind());
        }

        expect(Math.min(...sea)).toBeLessThan(0.35 * Math.max(...sea));
        expect(Math.min(...wind)).toBeLessThan(0.5 * Math.max(...wind));
        // the harder it blows, the more of it is the high wind: its pitch rises with the gusts
        expect(high[wind.indexOf(Math.max(...wind))]).toBeGreaterThan(high[wind.indexOf(Math.min(...wind))] + 0.3);
        const soft = fake.played.filter(point => point.loop && [420, 800, 330, 650, 500].includes(point.f));
        expect(soft).toHaveLength(5); // sea, wash, the two winds and diners: the brown-noise beds
    });

    it("lays its beds again if the ambience's guard finds something gone wrong, and carries on as before", async () =>
    {
        const scale = await withSound();

        const at = (x: number, z: number) =>
        {
            scale.audio.updAudio(0.25, { x, z });
            scale.ambience.updAmbience();
        };

        at(0, -6);
        const old = fake.played.filter(point => point.loop);
        const sea = scale.bed(420);
        scale.audio.broken('music'); // not the ambience's
        expect(fake.played.filter(point => point.loop)).toHaveLength(10);
        scale.audio.broken('amb');
        expect(old.every(point => (point.src as unknown as { stopped: boolean }).stopped)).toBe(true);
        expect(fake.played.filter(point => point.loop)).toHaveLength(20); // ten new ones in their place
        expect(scale.bed(420)).toBe(0);
        at(0, -6);
        expect(scale.bed(420)).toBeCloseTo(sea, 1);
    });

    it('rains at her house', async () =>
    {
        const scale = await withSound();
        scale.g.placePlayer(scale.rain.RAIN_PAD.x, scale.rain.RAIN_PAD.z);
        scale.play(3);
        expect(scale.bed(2200)).toBeCloseTo(0.2); // softer than the rest of the weather, so the song comes through
    });

    it('murmurs with diners in the restaurant, under crickets at dusk', async () =>
    {
        const scale = await withSound({ save: { tiles: bought('sushi'), plates: 12, season: 2 } });
        scale.g.placePlayer(0, 12);
        const evening = scale.since(() => scale.play(25));
        expect(scale.g.restaurant.sushi.diners.length).toBeGreaterThan(0);
        expect(scale.bed(500)).toBeGreaterThan(0);
        expect(evening.some(point => point.bus === 'amb' && point.f === 4400)).toBe(true);
    });

    it('calls now and then: gulls over the sea, birds by day in spring', async () =>
    {
        const scale = await withSound({ save: { season: 1 } });
        scale.g.placePlayer(0, -4);
        const day = scale.since(() => scale.play(40));
        expect(day.some(point => point.bus === 'amb' && point.type === 'triangle' && point.f >= 1500 && point.f <= 1800)).toBe(true);
        expect(day.some(point => point.bus === 'amb' && point.type === 'sine' && point.f >= 2600 && point.f <= 3400)).toBe(true);
    });
});

it("leaves the game's own random numbers alone", async () =>
{
    const run = async (sound: boolean) =>
    {
        vi.spyOn(Math, 'random').mockImplementation(seeded(9));
        const scale = await withSound({ save: undefined, start: sound });
        scale.g.placePlayer(scale.g.stations.PAD.x, scale.g.stations.PAD.z);
        scale.play(20);

        return [scale.g.stations.pile.count2, scale.g.counters.C1.queue.length, Math.random()];
    };

    expect(await run(true)).toEqual(await run(false));
});
