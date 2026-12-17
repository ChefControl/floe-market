// The Firebase side of cloud saves (firebase.ts), against stand-ins for the Firebase SDK.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const HIDDEN = true;

const sdk = vi.hoisted(() => ({
    user:   { uid: 'u1', displayName: null as string | null, email: 'pat@example.com' } as object | null,
    doc:    null as { data: string; savedAt: number } | null,
    set:    [] as unknown[],
    score:  undefined as Record<string, unknown> | undefined,
    scores: [] as { id: string; data: Record<string, unknown> }[],
    batch:  [] as unknown[],
}));
vi.mock('firebase/app', () => ({ initializeApp: vi.fn(() => ({ name: 'app' })) }));
vi.mock('firebase/auth', () => ({
    getAuth:            vi.fn(() => ({ name: 'auth' })),
    GoogleAuthProvider: class
    {},
    onAuthStateChanged: vi.fn((_auth: unknown, cb: (progress: unknown) => void) => cb(sdk.user)),
    signInWithPopup:    vi.fn(async () => ({})),
    signOut:            vi.fn(async () =>
    {}),
}));
vi.mock('firebase/firestore', () => ({
    initializeFirestore: vi.fn(() => ({ name: 'db' })),
    doc:                 vi.fn((_db: unknown, col: string, id: string) => ({ path: `${col}/${id}` })),
    getDoc:              vi.fn(async () => ({ exists: () => sdk.doc !== null, data: () => sdk.doc })),
    setDoc:              vi.fn(async (ref: unknown, data: unknown, opts?: unknown) =>
    {
        sdk.set.push(opts ? [ref, data, opts] : [ref, data]);
    }),
    serverTimestamp: vi.fn(() => 'server-time'),
    collection:      vi.fn((_db: unknown, col: string) => ({ col })),
    orderBy:         vi.fn((field: string, dir: string) => ({ orderBy: [field, dir] })),
    limit:           vi.fn((count: number) => ({ limit: count })),
    query:           vi.fn((...parts: unknown[]) => ({ query: parts })),
    getDocs:         vi.fn(async () => ({ docs: sdk.scores.map(score2 => ({ id: score2.id, data: () => score2.data })) })),
    writeBatch:      vi.fn(() =>
    {
        const sets: unknown[] = [];

        return {
            set: (ref: unknown, data: unknown, opts?: unknown) =>
            {
                sets.push(opts ? [ref, data, opts] : [ref, data]);
            },
            delete: (ref: unknown) =>
            {
                sets.push([ref, 'deleted']);
            },
            commit: async () =>
            {
                sdk.batch.push(sets);
            },
        };
    }),
    runTransaction: vi.fn(async (_db: unknown, fn: (tx: unknown) => Promise<void>) => fn({
        get: async () => ({ data: () => sdk.score }),
        set: (ref: unknown, data: unknown) =>
        {
            sdk.set.push([ref, data]);
        },
    })),
}));

beforeEach(() =>
{
    sdk.doc = null;
    sdk.set = [];
    sdk.score = undefined;
    sdk.scores = [];
    sdk.batch = [];
});

describe('the Firebase backend', () =>
{
    it('signs in with Google and reports who is signed in', async () =>
    {
        const auth              = await import('firebase/auth');
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        const seen: unknown[]   = [];
        cloudBackend.onUser(cloudUser => seen.push(cloudUser));
        expect(seen).toEqual([{ uid: 'u1', name: 'pat@example.com' }]);
        sdk.user = null;
        cloudBackend.onUser(cloudUser => seen.push(cloudUser));
        expect(seen[1]).toBeNull();
        await cloudBackend.signIn();
        expect(auth.signInWithPopup).toHaveBeenCalledWith({ name: 'auth' }, expect.any(auth.GoogleAuthProvider));
        await cloudBackend.signOut();
        expect(auth.signOut).toHaveBeenCalled();
    });

    it('always long-polls Firestore, so a read never waits 30s on an answer Safari held back', async () =>
    {
        const fs                = await import('firebase/firestore');
        const { createBackend } = await import('../src/firebase');
        createBackend();
        expect(fs.initializeFirestore).toHaveBeenCalledWith({ name: 'app' }, { experimentalForceLongPolling: true });
    });

    it("keeps each player's save in saves/{uid}, leaving their choice about the scoreboards be", async () =>
    {
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        expect(await cloudBackend.read('u1')).toBeNull();
        sdk.doc = { data: '{"v":4}', savedAt: 42 };
        expect(await cloudBackend.read('u1')).toEqual({ data: '{"v":4}', savedAt: 42, hidden: false });
        sdk.doc = { data: '{"v":4}', savedAt: 42, hidden: true } as never;
        expect(await cloudBackend.read('u1')).toEqual({ data: '{"v":4}', savedAt: 42, hidden: true });
        await cloudBackend.write('u1', { data: '{"v":4}', savedAt: 43 });
        expect(sdk.set).toEqual([[{ path: 'saves/u1' }, { data: '{"v":4}', savedAt: 43, updated: 'server-time' }, { merge: true }]]);
    });

    it('keeping off the scoreboards takes both entries down with it, at once; coming back takes nothing down', async () =>
    {
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        await cloudBackend.hide('u1', HIDDEN);
        await cloudBackend.hide('u1', !HIDDEN);
        expect(sdk.batch).toEqual([
            [
                [{ path: 'saves/u1' }, { hidden: true, updated: 'server-time' }, { merge: true }],
                [{ path: 'scores/u1' }, 'deleted'], [{ path: 'shame/u1' }, 'deleted'],
            ],
            [[{ path: 'saves/u1' }, { hidden: false, updated: 'server-time' }, { merge: true }]],
        ]);
    });

    it('keeps the scoreboard in scores/{uid}, never lowering a best a player already had', async () =>
    {
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        await cloudBackend.postScore({ uid: 'u1', name: 'Pat Smith', best: 500, stage: 1 });
        sdk.score = { name: 'Pat Smith', best: 9000, stage: 2 }; // before a Restart
        await cloudBackend.postScore({ uid: 'u1', name: 'Pat Smith', best: 700, stage: 1 });
        expect(sdk.set).toEqual([
            [{ path: 'scores/u1' }, { name: 'Pat Smith', best: 500, stage: 1, updated: 'server-time' }],
            [{ path: 'scores/u1' }, { name: 'Pat Smith', best: 9000, stage: 2, updated: 'server-time' }],
        ]);
    });

    it('reads the top of the scoreboard, best first', async () =>
    {
        const fs                = await import('firebase/firestore');
        const { createBackend } = await import('../src/firebase');
        sdk.scores = [{ id: 'u2', data: { name: 'Sam', best: 800, stage: 2 } }, { id: 'u1', data: { name: 'Pat Smith', best: 90, stage: 1 } }];
        expect(await createBackend().topScores(20)).toEqual([
            { uid: 'u2', name: 'Sam', best: 800, stage: 2 }, { uid: 'u1', name: 'Pat Smith', best: 90, stage: 1 },
        ]);
        expect(fs.query).toHaveBeenCalledWith({ col: 'scores' }, { orderBy: ['best', 'desc'] }, { limit: 20 });
    });

    it("keeps the wall of shame in shame/{uid}, never swapping a player's worst bet for a smaller one", async () =>
    {
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        const bet               = { uid: 'u1', name: 'Pat Smith', lost: 900, game: 'roulette' as const, on: 'black', broke: true, at: 42 };
        await cloudBackend.postShame(bet);
        expect(sdk.set).toEqual([[{ path: 'shame/u1' }, {
            name: 'Pat Smith', lost: 900, game: 'roulette', on: 'black', broke: true, at: 42, updated: 'server-time',
        }]]);
        sdk.score = { lost: 5_000 };
        await cloudBackend.postShame({ ...bet, lost: 4_000 });
        expect(sdk.set).toHaveLength(1);
        sdk.score = { lost: 900 };
        await cloudBackend.postShame({ ...bet, lost: 1_000, game: 'slots', on: undefined });
        expect(sdk.set[1]).toEqual([{ path: 'shame/u1' }, { name: 'Pat Smith', lost: 1_000, game: 'slots', broke: true, at: 42, updated: 'server-time' }]);
    });

    it('reads the top of the wall of shame, the most lost first', async () =>
    {
        const fs                = await import('firebase/firestore');
        const { createBackend } = await import('../src/firebase');
        sdk.scores = [
            { id: 'u2', data: { name: 'Sam', lost: 8_000, game: 'roulette', on: 'green', broke: false, at: 7 } },
            { id: 'u1', data: { name: 'Pat Smith', lost: 90, game: 'blackjack', broke: true, at: 9 } },
        ];
        expect(await createBackend().topShame(10)).toEqual([
            { uid: 'u2', name: 'Sam', lost: 8_000, game: 'roulette', on: 'green', broke: false, at: 7 },
            { uid: 'u1', name: 'Pat Smith', lost: 90, game: 'blackjack', broke: true, at: 9 },
        ]);
        expect(fs.query).toHaveBeenCalledWith({ col: 'shame' }, { orderBy: ['lost', 'desc'] }, { limit: 10 });
    });

    it("files a report in reports/ together with the player's count in limits/{uid}", async () =>
    {
        const { createBackend } = await import('../src/firebase');
        const cloudBackend      = createBackend();
        const radius            = { id: 'r1', kind: 'bug' as const, text: 'Stuck', build: 'abc', device: '{}', errors: '[]', save: undefined };
        const fields            = { kind: 'bug', text: 'Stuck', build: 'abc', device: '{}', errors: '[]', uid: 'u1', at: 'server-time', status: 'new' };
        // the first report: a new count
        await cloudBackend.sendReport('u1', radius);
        // within the hour: the count goes on from where it was
        const since = { toMillis: () => Date.now() - 1_800_000 };
        sdk.doc = { since, n: 3 } as never;
        await cloudBackend.sendReport('u1', radius);
        // an hour on: the count starts again
        sdk.doc = { since: { toMillis: () => Date.now() - 4_000_000 }, n: 20 } as never;
        await cloudBackend.sendReport('u1', { ...radius, shot: 'data:image/jpeg;base64,AA' });
        const fresh = { last: 'server-time', since: 'server-time', n: 1 };
        expect(sdk.batch).toEqual([
            [[{ path: 'reports/r1' }, fields], [{ path: 'limits/u1' }, fresh]],
            [[{ path: 'reports/r1' }, fields], [{ path: 'limits/u1' }, { last: 'server-time', since, n: 4 }]],
            [[{ path: 'reports/r1' }, { ...fields, shot: 'data:image/jpeg;base64,AA' }], [{ path: 'limits/u1' }, fresh]],
        ]);
    });
});
