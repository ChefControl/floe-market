import { readFileSync } from 'node:fs';
import {
    assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
    deleteDoc, doc, getDoc, serverTimestamp, setDoc, Timestamp, updateDoc, writeBatch, type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

let env: RulesTestEnvironment;
beforeAll(async () =>
{
    env = await initializeTestEnvironment({ projectId: 'demo-floe-market', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(() => env.cleanup());
beforeEach(async () =>
{
    await env.clearFirestore();
    await admin(db => setDoc(doc(db, 'config', 'reports'), { open: true }));
});

const admin = (callback: (db: Firestore) => Promise<unknown>) =>
    env.withSecurityRulesDisabled(rulesTestContext => callback(rulesTestContext.firestore() as unknown as Firestore).then(() =>
    {}));
const google = (uid = 'u1') => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'google.com' } }).firestore() as unknown as Firestore;
const ago    = (min: number) => Timestamp.fromMillis(Date.now() - min * 60_000);

const report = (over: Record<string, unknown> = {}) => ({
    uid:    'u1', at:     serverTimestamp(), status: 'new', kind:   'bug', text:   'The fish fell through the ice', build:  'abc123',
    device: '{"fps":60}', errors: '[]', live:   '{"x":1}', save:   '{"v":4}', shot:   'data:image/jpeg;base64,/9j/4AAQ',
    ui:     'data:image/jpeg;base64,/9j/4AAR', ...over,
});

let next = 0;

const newId = () => ('r' + String(++next)).padEnd(20, 'x');

function send({ db, record = report(), lim = { last: serverTimestamp(), since: serverTimestamp(), n: 1 }, uid = 'u1', id = newId() }: { db: Firestore; record?: Record<string, unknown>; lim?: Record<string, unknown> | null; uid?: string; id?: string })
{
    const second = writeBatch(db);
    second.set(doc(db, 'reports', id), record);

    if (lim)
    {
        second.set(doc(db, 'limits', uid), lim);
    }

    return second.commit();
}

const counted = (since: Timestamp, count: number) => ({ last: serverTimestamp(), since, n: count });

describe('bug reports', () =>
{
    it('a player signed in with Google can send one, with or without the picture and game state', async () =>
    {
        await expect(send({ db: google() })).resolves.toBeUndefined();
        const since = ago(30);
        await admin(db => setDoc(doc(db, 'limits', 'u2'), { last: ago(3), since, n: 1 }));
        const bare = Object.fromEntries(Object.entries(report({ uid: 'u2' })).filter(([key]) => !['live', 'save', 'shot', 'ui'].includes(key)));
        await expect(send({ db: google('u2'), record: bare, lim: counted(since, 2), uid: 'u2' })).resolves.toBeUndefined();
    });

    it("can't be read, changed or deleted by any player, even the one who sent it", async () =>
    {
        await admin(db => setDoc(doc(db, 'reports', 'mine'), { uid: 'u1', text: 'hi' }));
        const db = google();
        await expect(getDoc(doc(db, 'reports', 'mine'))).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(updateDoc(doc(db, 'reports', 'mine'), { text: 'changed' })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(deleteDoc(doc(db, 'reports', 'mine'))).rejects.toMatchObject({ code: 'permission-denied' });
    });

    it('needs a Google sign-in, as the player it says it is from', async () =>
    {
        await expect(send({ db: env.unauthenticatedContext().firestore() as unknown as Firestore })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: env.authenticatedContext('u1', { firebase: { sign_in_provider: 'anonymous' } }).firestore() as unknown as Firestore })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google('u2'), record: report(), lim: undefined, uid: 'u2' })).rejects.toMatchObject({ code: 'permission-denied' });
    });

    it("must go with the player's count, under a name like the game's", async () =>
    {
        await expect(send({ db: google(), record: report(), lim: null })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google(), record: report(), lim: undefined, uid: 'u1', id: 'short' })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google(), record: report(), lim: undefined, uid: 'u1', id: 'has-a-dash-in-its-nm' })).rejects.toMatchObject({ code: 'permission-denied' });
    });

    it('is turned away when reports are switched off, or missing the switch', async () =>
    {
        await admin(db => setDoc(doc(db, 'config', 'reports'), { open: false }));
        await expect(send({ db: google() })).rejects.toMatchObject({ code: 'permission-denied' });
        await admin(db => deleteDoc(doc(db, 'config', 'reports')));
        await expect(send({ db: google() })).rejects.toMatchObject({ code: 'permission-denied' });
    });

    it('holds only the fields a report has, each the right kind and size', async () =>
    {
        const db = google();
        await expect(send({ db, record: report({ extra: 1 }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ kind: 'rant' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ text: '' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ text: 'x'.repeat(1001) }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ status: 'filed' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ at: ago(1) }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ save: 'x'.repeat(100_000) }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ shot: 'https://example.com/x.jpg' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ shot: 'data:image/jpeg;base64,' + 'A'.repeat(200_000) }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ ui: 'https://example.com/x.jpg' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ ui: 'data:image/jpeg;base64,' + 'A'.repeat(200_000) }) })).rejects.toMatchObject({ code: 'permission-denied' });
        // the picture of the screen only goes with the one of just the game
        await expect(send({ db, record: Object.fromEntries(Object.entries(report()).filter(([key]) => key !== 'shot')) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ errors: 5 }) })).rejects.toMatchObject({ code: 'permission-denied' });
        // how many days it's kept: up to 30, a whole number (reports from older builds don't say)
        await expect(send({ db, record: report({ keep: 31 }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ keep: 0 }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ keep: 7.5 }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ keep: '30' }) })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db, record: report({ text: 'x'.repeat(1000), keep: 30 }) })).resolves.toBeUndefined();
    });
});

describe('the count that keeps reports to 20 an hour', () =>
{
    it('lets a player send them a second apart, but not closer', async () =>
    {
        const since = ago(1);
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: Timestamp.now(), since, n: 1 }));
        await expect(send({ db: google(), record: report(), lim: counted(since, 2) })).rejects.toMatchObject({ code: 'permission-denied' });
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: ago(2 / 60), since, n: 1 }));
        await expect(send({ db: google(), record: report(), lim: counted(since, 2) })).resolves.toBeUndefined();
    });

    it('allows 20 an hour, then starts again an hour after the count began', async () =>
    {
        const since = ago(40);
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: ago(3), since, n: 19 }));
        await expect(send({ db: google(), record: report(), lim: counted(since, 20) })).resolves.toBeUndefined();
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: ago(3), since, n: 20 }));
        await expect(send({ db: google(), record: report(), lim: counted(since, 21) })).rejects.toMatchObject({ code: 'permission-denied' });
        // the count can't be started over before the hour is out, or skipped back
        await expect(send({ db: google(), record: report() })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google(), record: report(), lim: counted(since, 20) })).rejects.toMatchObject({ code: 'permission-denied' });
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: ago(3), since: ago(61), n: 20 }));
        await expect(send({ db: google(), record: report() })).resolves.toBeUndefined();
    });

    it("can be read by its own player only, and holds only the count's fields", async () =>
    {
        const since = ago(30);
        await admin(db => setDoc(doc(db, 'limits', 'u1'), { last: ago(3), since, n: 1 }));
        await assertSucceeds(getDoc(doc(google(), 'limits', 'u1')));
        await expect(getDoc(doc(google('u2'), 'limits', 'u1'))).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google(), record: report(), lim: { ...counted(since, 2), extra: true } })).rejects.toMatchObject({ code: 'permission-denied' });
        await expect(send({ db: google(), record: report(), lim: counted(since, 2) })).resolves.toBeUndefined();
    });
});
