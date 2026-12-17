import type { CloudBackend } from '../src/cloud';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Wallet } from '../src/ecs/money';
import { resetDom } from './dom';
import { bought, loadGame, MARKET, saveText, type SaveFixture } from './helpers';

const mocks = vi.hoisted(() =>
{
    type User = { uid: string; name: string } | null;
    type Score = { uid: string; name: string; best: number; stage: 1 | 2 | 3 };
    const fake = {
        signedIn:    false,
        user:        { uid: 'u1', name: 'Pat Smith' },
        store:       new Map<string, { data: string; savedAt: number; hidden?: boolean }>(),
        scores:      new Map<string, Score>(),
        shame:       new Map<string, { uid: string; name: string; lost: number }>(),
        scoreWrites: 0,
        boardDown:   false,
        reads:       0,
        writes:      0,
        offline:     false,
        brokenStart: false,
        signInError: null as Error | null,
        cb:          null as ((user2: User) => void) | null,
    };
    const backend: Omit<CloudBackend, 'sendReport'> = {
        onUser(cb: (user2: User) => void)
        {
            fake.cb = cb;
            queueMicrotask(() => cb(fake.signedIn ? fake.user : null));
        },
        async signIn()
        {
            if (fake.signInError)
            {
                throw fake.signInError;
            }

            fake.signedIn = true;
            fake.cb!(fake.user);
        },
        async signOut()
        {
            fake.signedIn = false;
            fake.cb!(null);
        },
        async read(uid: string)
        {
            fake.reads++;

            if (fake.offline)
            {
                throw new Error('offline');
            }

            return fake.store.get(uid) ?? null;
        },
        async write(uid: string, scale: { data: string; savedAt: number })
        {
            if (fake.offline)
            {
                throw new Error('offline');
            }

            fake.writes++;
            fake.store.set(uid, { ...fake.store.get(uid), ...scale });
        },
        async hide(uid, hidden)
        {
            if (fake.offline)
            {
                throw new Error('offline');
            }

            fake.store.set(uid, { ...fake.store.get(uid)!, hidden });

            if (hidden)
            {
                fake.scores.delete(uid);
                fake.shame.delete(uid);
            }
        },
        async postScore(score: Score)
        {
            if (fake.offline)
            {
                throw new Error('offline');
            }

            fake.scoreWrites++;
            const was = fake.scores.get(score.uid);
            fake.scores.set(score.uid, { ...score, best: Math.max(score.best, was?.best ?? 0), stage: Math.max(score.stage, was?.stage ?? 1) as 1 | 2 | 3 });
        },
        async topScores(count: number)
        {
            if (fake.offline || fake.boardDown)
            {
                throw new Error('offline');
            }

            return [...fake.scores.values()].sort((score, second) => second.best - score.best).slice(0, count);
        },
        async postShame(scale: { uid: string; name: string; lost: number })
        {
            fake.shame.set(scale.uid, { ...scale });
        },
        async topShame()
        {
            return [];
        },
    };
    const config = { apiKey: 'test-key', authDomain: 'test', projectId: 'test', appId: 'test' };

    return { fake, backend, config };
});
vi.mock('../src/cloud.config', () => ({ firebaseConfig: mocks.config }));
vi.mock('../src/firebase', () => ({
    createBackend: () =>
    {
        if (mocks.fake.brokenStart)
        {
            throw new Error('no network');
        }

        return mocks.backend;
    },
}));

const { fake }    = mocks;
const elementById = (id: string) => document.getElementById(id)!;
const SAVE_KEY    = 'floe-market-v1';
const LINK_KEY    = 'floe-cloud';
const NOTE_KEY    = 'floe-cloud-note';
const local       = () => localStorage.getItem(SAVE_KEY)!;
const link        = () => JSON.parse(localStorage.getItem(LINK_KEY)!) as { uid: string; on: boolean; base: number };

interface Opening { save?: SaveFixture; again?: boolean }

// The cloud only knows the save on this device, so most of these play the rules alone, with nothing drawn.
async function start({ save, again = false }: Opening = {})
{
    const kept = linkOf(again);
    const text = again ? local() : save && saveText(save);
    vi.resetModules();
    resetDom();
    localStorage.clear();
    const { simulation }           = await import('../src/simulation');
    const { deviceStore, isStale } = await import('../src/deviceSave');
    const { restore, saveGame }    = await import('../src/ecs/save');
    const { migrate }              = await import('../src/ecs/saveData');

    if (text)
    {
        restore(simulation, migrate(JSON.parse(text)));
    }

    const saveHere = () =>
    {
        if (!isStale())
        {
            deviceStore.write(JSON.stringify(saveGame(simulation, { savedAt: Date.now(), look: null })));
        }
    };

    return { wallet: simulation.wallet as Wallet, saveHere, ...await openCloud(kept, saveHere) };
}

async function startWholeGame({ save, again = false }: Opening = {})
{
    const kept                                    = linkOf(again);
    const { wallet, saveMod: { save: saveHere } } = await loadGame(again ? local() : save);

    return { wallet, saveHere, ...await openCloud(kept, saveHere) };
}

const linkOf = (again: boolean) => (again ? [LINK_KEY, NOTE_KEY].map(key => [key, localStorage.getItem(key)] as const) : []);

async function openCloud(kept: ReturnType<typeof linkOf>, saveHere: () => void)
{
    for (const [key, value] of kept)
    {
        if (value !== null)
        {
            localStorage.setItem(key, value);
        }
    }

    saveHere();
    const cloud  = await import('../src/cloud');
    const reload = vi.fn();
    cloud.cloud.reload = reload;

    return { c: cloud, reload };
}

// Somebody's game on another device.
async function otherGame(money: number)
{
    await start({ save: { money, tiles: bought(...MARKET, 'sushi') } });

    return local();
}

const signIn = async (color: Awaited<ReturnType<typeof start>>['c']) =>
{
    color.initCloud();
    elementById('cloud').click();
};

beforeEach(() =>
{
    Object.assign(fake, {
        signedIn: false, reads: 0, writes: 0, scoreWrites: 0, offline: false, boardDown: false, brokenStart: false, signInError: null, cb: null,
    });
    fake.store.clear();
    fake.scores.clear();
    fake.shame.clear();
    mocks.config.apiKey = 'test-key';
});

describe('cloud saves', () =>
{
    it("stay out of sight until there's a Firebase project to save to", async () =>
    {
        mocks.config.apiKey = '';
        const { c } = await start();
        c.initCloud();
        expect(elementById('cloud').hidden).toBe(true);
    });

    it("signing in puts this device's game in the cloud when the account has none", async () =>
    {
        const { c } = await start({ save: { money: 120, tiles: bought('pack') } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.store.get('u1')?.data).toBe(local()));
        await vi.waitFor(() => expect(elementById('cloud').dataset.state).toBe('saved'));
        expect(elementById('cloudName').textContent).toBe('Pat');
        expect(link()).toMatchObject({ uid: 'u1', on: true });
        elementById('cloud').click();
        expect(elementById('cloudMenu').hidden).toBe(false);
        expect(elementById('cloudWho').textContent).toBe('Signed in as Pat Smith');
        expect(elementById('cloudStatus').textContent).toBe('Saved to the cloud just now');
    });

    it("a new device picks up the account's game, and says so after the reload", async () =>
    {
        const theirs = await otherGame(9000);
        fake.store.set('u1', { data: theirs, savedAt: 1000 });
        const { c, reload } = await startWholeGame();
        await signIn(c);
        await vi.waitFor(() => expect(reload).toHaveBeenCalled());
        expect(local()).toBe(theirs);
        expect(elementById('cloudPick').hidden).toBe(true);

        const next = await startWholeGame({ save: undefined, again: true });
        expect(next.wallet.money).toBe(9000);
        next.c.initCloud();
        expect(elementById('toast').textContent).toBe('Loaded your game from the cloud');
    });

    it('asks which game to keep when both have progress, and keeps the one picked', async () =>
    {
        const theirs = await otherGame(9000);
        fake.store.set('u1', { data: theirs, savedAt: 1000 });
        const { c, reload } = await start({ save: { money: 250, tiles: bought('pack') } });
        await signIn(c);
        await vi.waitFor(() => expect(elementById('cloudPick').hidden).toBe(false));
        expect(document.activeElement).toBe(elementById('cloudPick').querySelector('button')); // a dialog: focus goes there
        expect(elementById('cloudHere').textContent).toBe('Stage 1 · $250 · 1 upgrades · played just now');
        expect(elementById('cloudThere').textContent).toBe('Stage 2 · $9,000 · 9 upgrades · played just now');
        (elementById('cloudPick').querySelector('[data-keep="device"]') as HTMLElement).click();
        await vi.waitFor(() => expect(fake.store.get('u1')?.data).toBe(local()));
        expect(elementById('cloudPick').hidden).toBe(true);
        expect(reload).not.toHaveBeenCalled();
    });

    it("can keep the cloud's game instead", async () =>
    {
        const theirs = await otherGame(9000);
        fake.store.set('u1', { data: theirs, savedAt: 1000 });
        const { c, reload } = await start({ save: { money: 250, tiles: bought('pack') } });
        await signIn(c);
        await vi.waitFor(() => expect(elementById('cloudPick').hidden).toBe(false));
        elementById('cloudPick').click(); // not on a button: still asking
        expect(elementById('cloudPick').hidden).toBe(false);
        (elementById('cloudPick').querySelector('[data-keep="cloud"] span') as HTMLElement).click();
        await vi.waitFor(() => expect(reload).toHaveBeenCalled());
        expect(local()).toBe(theirs);
    });

    it('once linked, whichever side moved on wins without asking', async () =>
    {
        const theirs                          = await otherGame(9000);
        const { wallet, saveHere, c, reload } = await start({ save: { money: 120, tiles: bought('pack') } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        // played on here: the cloud catches up
        wallet.money += 50;
        saveHere();
        await c.sync();
        expect(fake.writes).toBe(2);
        expect(fake.store.get('u1')!.data).toBe(local());
        // nothing new on either side: nothing to do
        await c.sync();
        expect(fake.writes).toBe(2);
        // played on another device since: this one catches up
        fake.store.set('u1', { data: theirs, savedAt: Date.now() + 5000 });
        await c.sync();
        expect(reload).toHaveBeenCalled();
        expect(local()).toBe(theirs);
    });

    it('a device signed in before picks up where it was: signed in, and syncing every half minute', async () =>
    {
        const { c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        // a reload later: Firebase remembers the sign-in
        vi.useFakeTimers();
        const next = await start({ save: undefined, again: true });
        next.c.initCloud();
        await vi.waitFor(() => expect(next.c.cloud.user?.uid).toBe('u1'));
        await vi.waitFor(() => expect(next.c.cloud.state).toBe('saved'));
        const writes = fake.writes;
        next.wallet.money += 10;
        next.saveHere();
        await vi.advanceTimersByTimeAsync(next.c.SYNC_EVERY * 1000);
        expect(fake.writes).toBe(writes + 1);
    });

    it('Restart, signed in, starts the cloud save over too', async () =>
    {
        const { c } = await startWholeGame({ save: { money: 5000, tiles: bought('pack', 'turret') } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        (await import('../src/deviceSave')).wipeSave();
        const next = await startWholeGame({ save: undefined, again: true }); // the reload: a new game, still signed in
        next.c.initCloud();
        await vi.waitFor(() => expect(fake.writes).toBe(2));
        expect(JSON.parse(fake.store.get('u1')!.data)).toMatchObject({ money: 0 });
        expect(elementById('cloudPick').hidden).toBe(true);
    });

    it("can't reach the cloud: says so, and the game carries on saving here", async () =>
    {
        fake.offline = true;
        const { c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(elementById('cloud').dataset.state).toBe('offline'));
        expect(elementById('cloudStatus').textContent).toBe("Can't reach the cloud right now. Your game is still saved on this device.");
        expect(JSON.parse(local()).money).toBe(120);
    });

    it('signing out keeps the game here; signing back in carries on without asking', async () =>
    {
        const { wallet, saveHere, c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        elementById('cloud').click();
        elementById('cloudOut').click();
        await vi.waitFor(() => expect(c.cloud.user).toBeNull());
        expect(elementById('cloudName').textContent).toBe('Sign in');
        expect(elementById('cloudMenu').hidden).toBe(true);
        expect(link()).toMatchObject({ uid: 'u1', on: false });
        wallet.money += 500;
        saveHere();
        elementById('cloud').click();
        await vi.waitFor(() => expect(fake.writes).toBe(2));
        expect(elementById('cloudPick').hidden).toBe(true);
        expect(JSON.parse(fake.store.get('u1')!.data).money).toBe(620);
    });

    it("someone else signing in on this device is asked, since it's not their game", async () =>
    {
        const theirs = await otherGame(9000);
        fake.store.set('u2', { data: theirs, savedAt: 1000 });
        const { c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        elementById('cloud').click();
        elementById('cloudOut').click();
        await vi.waitFor(() => expect(c.cloud.user).toBeNull());
        fake.user = { uid: 'u2', name: 'Sam' };
        elementById('cloud').click();
        await vi.waitFor(() => expect(elementById('cloudPick').hidden).toBe(false));
        fake.user = { uid: 'u1', name: 'Pat Smith' };
    });

    it('shows why signing in failed', async () =>
    {
        const { c } = await start();
        c.initCloud();

        for (const [code, msg] of [
            ['auth/popup-closed-by-user', 'Sign-in cancelled'], ['auth/popup-blocked', 'Allow pop-ups to sign in'],
            ['auth/unauthorized-domain', "Sign-in isn't set up for this site yet"], ['auth/network-request-failed', "Couldn't sign in. Try again"],
        ])
        {
            fake.signInError = Object.assign(new Error(code), { code });
            elementById('cloud').click();
            await vi.waitFor(() => expect(elementById('toast').textContent).toBe(msg));
        }
    });

    it('when the page is hidden, syncs without stopping to ask', async () =>
    {
        const theirs                  = await otherGame(9000);
        const { wallet, saveHere, c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        // both sides have moved on since
        wallet.money += 50;
        saveHere();
        fake.store.set('u1', { data: theirs, savedAt: Date.now() + 5000 });
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        await vi.waitFor(() => expect(c.cloud.state).toBe('idle'));
        expect(elementById('cloudPick').hidden).toBe(true);
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    });

    it('leaves the cloud alone while the page stays hidden, and syncs again once it is back', async () =>
    {
        vi.useFakeTimers();
        const { c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        const reads = fake.reads;
        await vi.advanceTimersByTimeAsync(c.SYNC_EVERY * 1000 * 3);
        expect(fake.reads).toBe(reads);
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
        await vi.advanceTimersByTimeAsync(c.SYNC_EVERY * 1000);
        expect(fake.reads).toBeGreaterThan(reads);
    });

    it("a tab that's handed the game to another tab leaves the cloud alone", async () =>
    {
        const { c } = await start({ save: { money: 120 } });
        await signIn(c);
        await vi.waitFor(() => expect(fake.writes).toBe(1));
        (await import('../src/deviceSave')).replaceSave(local());
        const reads = fake.reads;
        await c.sync();
        expect(fake.reads).toBe(reads);
    });

    it("a signed-in device that couldn't reach Firebase at the start connects later", async () =>
    {
        vi.useFakeTimers();
        fake.signedIn = true;
        fake.brokenStart = true;
        const { c } = await start({ save: { money: 120 } });
        localStorage.setItem(LINK_KEY, JSON.stringify({ uid: 'u1', on: true, base: 0, sum: '' }));
        c.initCloud();
        await vi.waitFor(() => expect(elementById('cloud').dataset.state).toBe('offline'));
        fake.brokenStart = false;
        await vi.advanceTimersByTimeAsync(c.SYNC_EVERY * 1000);
        await vi.waitFor(() => expect(fake.store.get('u1')?.data).toBe(local()));
    });

    it('shows a signed-in device as offline until it reaches Firebase, and a tap tries again', async () =>
    {
        fake.signedIn = true;
        fake.brokenStart = true;
        const { c } = await start({ save: { money: 120 } });
        localStorage.setItem(LINK_KEY, JSON.stringify({ uid: 'u1', on: true, base: 0, sum: '' }));
        c.initCloud();
        await vi.waitFor(() => expect(elementById('cloudName').textContent).toBe('Offline'));
        fake.brokenStart = false;
        elementById('cloud').click();
        await vi.waitFor(() => expect(elementById('cloudName').textContent).toBe('Pat'));
        expect(fake.signedIn).toBe(true); // picked back up, without a second sign-in
    });

    it("fetches Firebase a few seconds into the game, so signing in doesn't wait for it", async () =>
    {
        vi.useFakeTimers();
        const { c } = await start();
        c.initCloud();
        expect(fake.cb).toBeNull();
        await vi.advanceTimersByTimeAsync(4000);
        await vi.waitFor(() => expect(fake.cb).not.toBeNull());
    });
});

describe('the scoreboard', () =>
{
    const rows = () => [...elementById('scoresList').children].map(li => li.textContent);

    async function board(save?: SaveFixture)
    {
        const started = await start({ save });
        const scores2 = await import('../src/scores');
        started.c.initCloud();
        scores2.initScores();

        return { ...started, s: scores2 };
    }

    const others = () =>
    {
        fake.scores.set('u7', { uid: 'u7', name: 'Mia Kowalski', best: 52_000, stage: 2 });
        fake.scores.set('u8', { uid: 'u8', name: 'Ola', best: 900, stage: 1 });
    };

    it("stays out of sight until there's a Firebase project to keep it in", async () =>
    {
        mocks.config.apiKey = '';
        await board();
        expect(elementById('board').hidden).toBe(true);
    });

    it('knows a stage 3 game: the ring under the dock', async () =>
    {
        await board({ money: 300, tiles: bought(...MARKET, 'sushi', 'dohyo') });
        elementById('cloud').click();
        await vi.waitFor(() => expect(fake.scores.get('u1')?.stage).toBe(3));
        elementById('board').click();
        await vi.waitFor(() => expect(elementById('scoresList').querySelector('.stage')?.getAttribute('title')).toBe('The Dohyo Below'));
    });

    it('a signed-in player goes on it as the game syncs: first name and initial, best cash and stage', async () =>
    {
        const { wallet, saveHere, c } = await board({ money: 300, tiles: bought(...MARKET, 'sushi') });
        elementById('cloud').click();
        await vi.waitFor(() => expect(fake.scores.get('u1')).toEqual({ uid: 'u1', name: 'Pat S.', best: 300, stage: 2 }));
        // spending doesn't lower it; nothing new, nothing written
        wallet.money = 40;
        saveHere();
        await c.sync();
        expect(fake.scoreWrites).toBe(1);
        expect(fake.scores.get('u1')!.best).toBe(300);
        // a new best is
        const { addMoney } = await import('../src/wallet');
        addMoney(1000);
        saveHere();
        await c.sync();
        expect(fake.scores.get('u1')!.best).toBe(1040);
    });

    it('lists the top players, best first, with the player picked out', async () =>
    {
        others();
        const { c } = await board({ money: 5000 });
        elementById('cloud').click();
        await vi.waitFor(() => expect(c.cloud.state).toBe('saved'));
        elementById('board').click();
        expect(elementById('scores').hidden).toBe(false);
        expect(elementById('board').getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement).toBe(elementById('scoresClose'));
        await vi.waitFor(() => expect(rows()).toEqual([
            '1Mia KowalskiStage 2$52k', '2Pat S. (you)Stage 1$5,000', '3OlaStage 1$900',
        ]));
        expect(elementById('scoresList').children[1].classList.contains('me')).toBe(true);
        expect(elementById('scoresMe').textContent).toBe('');
        expect(elementById('scoresJoin').hidden).toBe(true);
        elementById('scoresClose').click();
        expect(elementById('scores').hidden).toBe(true);
        expect(document.activeElement).toBe(elementById('board'));
    });

    it('closes with Escape, a tap beside it, or the 🏆 button again', async () =>
    {
        const { s } = await board();
        s.openScores();
        elementById('scoresClose').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        expect(elementById('scores').hidden).toBe(true);
        s.openScores();
        elementById('scores').querySelector('.card')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(elementById('scores').hidden).toBe(false); // on the card: stays open
        elementById('scores').click();
        expect(elementById('scores').hidden).toBe(true);
        elementById('board').click();
        elementById('board').click();
        expect(elementById('scores').hidden).toBe(true);
    });

    it("shows a player who isn't signed in their own best, and a way to join", async () =>
    {
        others();
        const { wallet } = await board({ money: 2500 });
        wallet.money = 100; // spent since
        elementById('board').click();
        await vi.waitFor(() => expect(rows()).toEqual(['1Mia KowalskiStage 2$52k', '2OlaStage 1$900']));
        expect(elementById('scoresMe').textContent).toBe('Your best: $2,500 · Stage 1');
        expect(elementById('scoresJoin').hidden).toBe(false);
        elementById('scoresJoin').click();
        expect(elementById('scores').hidden).toBe(true);
        await vi.waitFor(() => expect(fake.scores.get('u1')?.best).toBe(2500));
    });

    it("shows a signed-in player who isn't in the top their own line", async () =>
    {
        others();
        const { c } = await board({ money: 10 });
        elementById('cloud').click();
        await vi.waitFor(() => expect(c.cloud.state).toBe('saved'));
        const sc = await import('../src/scores');

        for (let i = 0; i < sc.TOP; i++)
        {
            fake.scores.set(`x${i}`, { uid: `x${i}`, name: `P${i}`, best: 1000 + i, stage: 1 });
        }

        elementById('board').click();
        await vi.waitFor(() => expect(rows()).toHaveLength(sc.TOP));
        expect(elementById('scoresMe').textContent).toBe('You: $10 · Stage 1');
    });

    it("says so when it's empty, or can't be reached", async () =>
    {
        const { s } = await board();
        s.openScores();
        await vi.waitFor(() => expect(elementById('scoresMe').textContent).toBe('Nobody on the scoreboard yet.'));
        s.closeScores();
        fake.boardDown = true;
        s.openScores();
        await vi.waitFor(() => expect(elementById('scoresMe').textContent).toBe("Can't load the scoreboard right now."));
        expect(elementById('scoresList').hasAttribute('aria-busy')).toBe(false);
    });

    it('shows a first name and the initial of the last, never a full name or an email', async () =>
    {
        const { c } = await start();
        expect(c.publicName('Pat Smith')).toBe('Pat S.');
        expect(c.publicName('  Ana  de la cruz ')).toBe('Ana C.');
        expect(c.publicName('Sam')).toBe('Sam');
        expect(c.publicName('Pat S.')).toBe('Pat S.');
        expect(c.publicName('דן כהן')).toBe('דן כ.');
        expect(c.publicName('Zoë 𝒵eta')).toBe('Zoë 𝒵.');
        expect(c.publicName('pat@example.com')).toBe('A player');
        expect(c.publicName(' ')).toBe('A player');
        const long = c.publicName('Q'.repeat(60) + ' Smith');
        expect(long).toHaveLength(c.NAME_MAX);
        expect(long.endsWith('…')).toBe(true);
    });
});

describe('showing on the scoreboards', () =>
{
    const toggle = () => elementById('boardsToggle') as HTMLButtonElement;

    async function onBoth()
    {
        const started      = await start({ save: { money: 300 } });
        const { scoreBet } = await import('../src/worstBet');
        scoreBet({ game: 'roulette', staked: 9_000, paid: 0 });
        await signIn(started.c);
        await vi.waitFor(() => expect(fake.shame.get('u1')?.name).toBe('Pat S.'));
        expect(fake.scores.get('u1')?.name).toBe('Pat S.');
        elementById('cloud').click();

        return started;
    }

    it('starts on, saying how the player shows, under Privacy in the settings', async () =>
    {
        await onBoth();
        expect(elementById('privacyCard').contains(toggle())).toBe(true);
        expect(elementById('boards').hidden).toBe(false);
        expect(toggle().getAttribute('aria-checked')).toBe('true');
        expect(toggle().disabled).toBe(false);
        expect(elementById('boardsNote').textContent).toBe('As Pat S.');
    });

    it('off takes both entries down and puts nothing new up; on puts them back', async () =>
    {
        const { saveHere, c } = await onBoth();
        toggle().click();
        await vi.waitFor(() => expect(toggle().getAttribute('aria-checked')).toBe('false'));
        expect(fake.scores.has('u1')).toBe(false);
        expect(fake.shame.has('u1')).toBe(false);
        expect(fake.store.get('u1')?.hidden).toBe(true);
        expect(elementById('boardsNote').textContent).toBe('Hidden from other players');
        // a new best, synced: still off
        const { addMoney } = await import('../src/wallet');
        addMoney(5000);
        saveHere();
        await c.sync();
        await c.postScore();
        await c.postShame();
        expect(fake.scores.has('u1')).toBe(false);
        expect(fake.shame.has('u1')).toBe(false);
        // and back on
        toggle().click();
        await vi.waitFor(() => expect(fake.scores.get('u1')).toMatchObject({ name: 'Pat S.', best: 5300 }));
        expect(fake.shame.get('u1')).toMatchObject({ name: 'Pat S.', lost: 9_000 });
        expect(fake.store.get('u1')?.hidden).toBe(false);
        expect(toggle().getAttribute('aria-checked')).toBe('true');
    });

    it("another device follows the account's choice", async () =>
    {
        fake.store.set('u1', { data: await otherGame(0), savedAt: 0, hidden: true });
        const { c } = await start({ save: { money: 700 } });
        await signIn(c);
        await vi.waitFor(() => expect(c.cloud.state).toBe('saved'));
        expect(fake.scores.has('u1')).toBe(false);
        expect(fake.store.get('u1')?.hidden).toBe(true); // the save went up, the choice stayed
        elementById('cloud').click();
        expect(toggle().getAttribute('aria-checked')).toBe('false');
    });

    it("can't reach the cloud: stays as it was, and says so", async () =>
    {
        await onBoth();
        fake.offline = true;
        toggle().click();
        await vi.waitFor(() => expect(elementById('toast').textContent).toBe("Couldn't reach the cloud. Try again"));
        expect(toggle().getAttribute('aria-checked')).toBe('true');
        expect(toggle().disabled).toBe(false);
        expect(fake.scores.has('u1')).toBe(true);
    });

    it("isn't there signed out, and can't be switched until the account's been read", async () =>
    {
        const { c } = await start();
        c.initCloud();
        expect(elementById('boards').hidden).toBe(true);
        expect(toggle().disabled).toBe(true);
        expect(elementById('boardsNote').textContent).toBe('');
    });
});
