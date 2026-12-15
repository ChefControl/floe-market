import { deviceStore } from './deviceSave';
import { toast } from './ui';
import { NOTE_KEY, SYNC_EVERY, btn, cloud, cloudEnabled, cloudSyncState, connect, elementById, menu, readLink, render, showOnBoards, sync, type Report, watchers } from './cloudSync';

export { type CloudUser, type CloudSave, type CloudAccount, type Score, type Shame, type Report, type CloudBackend, LINK_KEY, SYNC_EVERY, cloud, cloudEnabled, connect, sync, postScore, postShame, showOnBoards } from './cloudSync';

// ---------- the scoreboard ----------
export { NAME_MAX, publicName } from './publicName';
export const topShame = (count: number) => cloudSyncState.backend?.topShame(count) ?? Promise.resolve(null);
export type Sent = 'sent' | 'refused' | 'offline';
export const SEND_WAIT = 20;

export async function sendReport(report: Report): Promise<Sent>
{
    const user2        = cloud.user;
    const cloudBackend = cloudSyncState.backend;

    if (!user2 || !cloudBackend)
    {
        return 'offline';
    }

    try
    {
        await Promise.race([
            cloudBackend.sendReport(user2.uid, report),
            new Promise((_, no) => setTimeout(() => no(new Error('timed out')), SEND_WAIT * 1000)),
        ]);

        return 'sent';
    }
    catch (error)
    {
        return (error as { code?: string } | null)?.code === 'permission-denied' ? 'refused' : 'offline';
    }
}

export const onCloud = (callback: () => void) =>
{
    watchers.push(callback);
};

function signInError(entry: unknown)
{
    const code = (entry as { code?: string } | null)?.code ?? '';

    if (code.includes('popup-blocked'))
    {
        return 'Allow pop-ups to sign in';
    }

    if (code.includes('popup-closed') || code.includes('cancelled'))
    {
        return 'Sign-in cancelled';
    }

    // the site's domain isn't in Firebase's authorized domains (see docs/game.md)
    if (code.includes('unauthorized-domain'))
    {
        return "Sign-in isn't set up for this site yet";
    }

    return "Couldn't sign in. Try again";
}

async function tap()
{
    if (cloud.user)
    {
        menu.hidden = !menu.hidden;
        render();

        return;
    }

    try
    {
    // already signed in here: reaching Firebase picks the sign-in back up
        if (!cloudSyncState.backend && readLink()?.on)
        {
            await connect();

            return;
        }

        const cloudBackend = cloudSyncState.backend ?? await connect();
        await cloudBackend.signIn();
    }
    catch (error)
    {
        toast(signInError(error), 'cloud');
    }
}

async function signOut()
{
    menu.hidden = true;
    await sync({ ask: false });
    await cloudSyncState.backend?.signOut();
}

// Shows the sign-in button (when cloud saves are set up) and starts syncing for a device that's signed in.
export function initCloud()
{
    if (!cloudEnabled())
    {
        return;
    }

    btn.hidden = false;
    btn.addEventListener('click', () =>
    {
        void tap();
    });
    elementById('cloudOut').addEventListener('click', () =>
    {
        void signOut();
    });
    const boards = elementById('boardsToggle') as HTMLButtonElement;
    boards.addEventListener('click', () =>
    {
        boards.disabled = true;
        showOnBoards({ on: cloud.hidden !== false })
            .catch(() => toast("Couldn't reach the cloud. Try again", 'cloud'))
            .finally(render);
    });
    const note = deviceStore.read(NOTE_KEY);

    if (note)
    {
        deviceStore.remove(NOTE_KEY);
        toast(note);
    }

    if (readLink()?.on)
    {
        connect().catch(() =>
        {
            cloud.state = 'offline';
            render();
        });
    }
    else
    {
        setTimeout(() =>
        {
            connect().catch(() =>
            {});
        }, 4000);
    }

    setInterval(() =>
    {
    // nothing changes while the page is hidden (it synced on the way out), so don't spend a cloud read on it
        if (document.hidden)
        {
            return;
        }

        // a signed-in device that started offline fetches Firebase once it can
        if (!cloudSyncState.backend && readLink()?.on)
        {
            connect().catch(() =>
            {});
        }
        else
        {
            void sync();
        }
    }, SYNC_EVERY * 1000);
    document.addEventListener('visibilitychange', () =>
    {
        if (document.hidden)
        {
            void sync({ ask: false });
        }
    });
    render();
}
