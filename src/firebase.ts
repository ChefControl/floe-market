import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
    collection, doc, getDoc, getDocs, initializeFirestore, limit, orderBy, query, runTransaction, serverTimestamp, setDoc,
    writeBatch, type Timestamp,
} from 'firebase/firestore';
import type { CloudBackend } from './cloud';

const WINDOW = 3_600_000;
import { firebaseConfig } from './cloud.config';
import type { StageN } from './layout';

const TOP_SCORES_DOCUMENT_DATA_STAGE_VALUE = 3;

export function createBackend(): CloudBackend
{
    const app = initializeApp(firebaseConfig);

    const auth     = getAuth(app);
    const db       = initializeFirestore(app, { experimentalForceLongPolling: true });
    const ref      = (uid: string) => doc(db, 'saves', uid);
    const scoreRef = (uid: string) => doc(db, 'scores', uid);
    const shameRef = (uid: string) => doc(db, 'shame', uid);

    return {
        onUser: cb =>
        {
            onAuthStateChanged(auth, user =>
            {
                const chooseName = (): string =>
                {
                    if (user?.displayName)
                    {
                        return user.displayName;
                    }

                    if (user?.email)
                    {
                        return user.email;
                    }

                    return 'you';
                };

                return cb(user && { uid: user.uid, name: chooseName() });
            });
        },
        signIn: async () =>
        {
            await signInWithPopup(auth, new GoogleAuthProvider());
        },
        signOut: () => signOut(auth),
        async read(uid)
        {
            const documentSnapshot = await getDoc(ref(uid));

            if (!documentSnapshot.exists())
            {
                return null;
            }

            const documentData = documentSnapshot.data();

            return { data: String(documentData.data), savedAt: Number(documentData.savedAt), hidden: documentData.hidden === true };
        },
        // merged, so the player's choice about the scoreboards stays
        write: (uid, cloudSave) => setDoc(ref(uid), { data: cloudSave.data, savedAt: cloudSave.savedAt, updated: serverTimestamp() }, { merge: true }),
        async hide(uid, hidden)
        {
            // the choice and taking the entries down go together: both, or neither
            const second = writeBatch(db);
            second.set(ref(uid), { hidden, updated: serverTimestamp() }, { merge: true });

            if (hidden)
            {
                second.delete(scoreRef(uid));
                second.delete(shameRef(uid));
            }

            await second.commit();
        },
        async postScore(score)
        {
            // a Restart starts the game over, but not the player's place on the scoreboard
            await runTransaction(db, async tx =>
            {
                const was = (await tx.get(scoreRef(score.uid))).data();
                tx.set(scoreRef(score.uid), {
                    name:    score.name, best:    Math.max(score.best, Number(was?.best) || 0), stage:   Math.max(score.stage, Number(was?.stage) || 1) as StageN,
                    updated: serverTimestamp(),
                });
            });
        },
        async topScores(count)
        {
            const querySnapshot = await getDocs(query(collection(db, 'scores'), orderBy('best', 'desc'), limit(count)));

            return querySnapshot.docs.map(queryDocumentSnapshot =>
            {
                const documentData = queryDocumentSnapshot.data();

                const chooseStage = (): 1 | 2 | 3 =>
                {
                    if (documentData.stage === TOP_SCORES_DOCUMENT_DATA_STAGE_VALUE)
                    {
                        return 3;
                    }

                    if (documentData.stage === 2)
                    {
                        return 2;
                    }

                    return 1;
                };

                return { uid: queryDocumentSnapshot.id, name: String(documentData.name), best: Number(documentData.best) || 0, stage: chooseStage() };
            });
        },
        async postShame({ uid, ...scale })
        {
            // a worse bet on another device stays up
            await runTransaction(db, async tx =>
            {
                if (Number((await tx.get(shameRef(uid))).data()?.lost) >= scale.lost)
                {
                    return;
                }

                tx.set(shameRef(uid), { ...Object.fromEntries(Object.entries(scale).filter(([, value]) => value !== undefined)), updated: serverTimestamp() });
            });
        },
        async topShame(count)
        {
            const querySnapshot = await getDocs(query(collection(db, 'shame'), orderBy('lost', 'desc'), limit(count)));

            return querySnapshot.docs.map(queryDocumentSnapshot =>
            {
                const documentData = queryDocumentSnapshot.data();
                const game         = (['roulette', 'blackjack', 'slots'] as const).find(group => group === documentData.game) ?? 'slots';

                return {
                    uid:   queryDocumentSnapshot.id, name:  String(documentData.name), lost:  Number(documentData.lost) || 0, game, ...(typeof documentData.on === 'string' ? { on: documentData.on } : {}),
                    broke: documentData.broke === true, at:    Number(documentData.at) || 0,
                };
            });
        },
        async sendReport(uid, { id, ...radius })
        {
            // the report and the player's count go together, so the rules can turn away one over the hour's quota
            const lim    = doc(db, 'limits', uid);
            const was    = (await getDoc(lim)).data();
            const since  = was?.since as Timestamp | undefined;
            const now    = serverTimestamp();
            const fresh  = !since || Date.now() - since.toMillis() > WINDOW;
            const fields = Object.fromEntries(Object.entries(radius).filter(([, value]) => value !== undefined));
            const second = writeBatch(db);
            second.set(doc(db, 'reports', id), { ...fields, uid, at: now, status: 'new' });
            second.set(lim, fresh ? { last: now, since: now, n: 1 } : { last: now, since, n: Number(was?.n) + 1 });
            await second.commit();
        },
    };
}
