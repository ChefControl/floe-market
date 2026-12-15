import { firebaseConfig } from './cloud.config';
import type { StageN } from './layout';
import { publicName } from './publicName';
import { deviceStore, isStale, replaceSave } from './deviceSave';
import type { SaveData } from './save';
import { toast } from './ui';
import { money } from './util';
import { worstBet, type Game } from './worstBet';

const AGO_MODEL_LIMIT  = 60;
const AGO_HEIGHT_LIMIT = 24;

export interface CloudUser { uid: string; name: string }
// A save as the cloud keeps it: save.ts's JSON, and when it was made.
export interface CloudSave { data: string; savedAt: number }

export interface CloudAccount extends CloudSave { hidden?: boolean }

export interface Score { uid: string; name: string; best: number; stage: StageN }

export interface Shame { uid: string; name: string; lost: number; game: Game; on?: string; broke: boolean; at: number }

export interface Report {
    id:     string;
    kind:   'bug' | 'idea';
    text:   string;
    build:  string;
    device: string;
    errors: string;
    live?:  string;
    save?:  string;
    shot?:  string;

    ui?: string;

    keep?: number;
}

export interface CloudBackend {
    onUser(cb: (cloudUser: CloudUser | null) => void): void;
    signIn(): Promise<void>;
    signOut(): Promise<void>;
    read(uid: string): Promise<CloudAccount | null>;

    write(uid: string, cloudSave: CloudSave): Promise<void>;

    hide(uid: string, hidden: boolean): Promise<void>;

    postScore(score: Score): Promise<void>;

    topScores(count: number): Promise<Score[]>;

    postShame(shame: Shame): Promise<void>;

    topShame(count: number): Promise<Shame[]>;

    sendReport(uid: string, report: Report): Promise<void>;
}

interface Link { uid: string; on: boolean; base: number; sum: string }
export const LINK_KEY = 'floe-cloud';

const NOTE_KEY = 'floe-cloud-note';
// Seconds between syncs while playing.
export const SYNC_EVERY = 30;

export const cloud = {
    user:     null as CloudUser | null,
    state:    'idle' as 'idle' | 'syncing' | 'saved' | 'offline',
    // When the cloud last had this device's game.
    syncedAt: 0,
    // Whether the signed-in player keeps off the scoreboards, as the account last said; null until it's been read.
    hidden:   null as boolean | null,

    reload: () => location.reload(),
};

export const cloudEnabled = () => !!firebaseConfig.apiKey;

const readLink = (): Link | null =>
{
    try
    {
        return JSON.parse(deviceStore.read(LINK_KEY) ?? 'null') as Link | null;
    }
    catch
    {
        return null;
    }
};

const writeLink = (left: Link) => deviceStore.write(JSON.stringify(left), LINK_KEY);

// A save's contents, leaving out when it was made, boiled down to a short fingerprint.
function digest(raw: string)
{
    const text2 = raw.replace(/"savedAt":\d+,?/, '');
    let height  = 5381;

    for (let i = 0; i < text2.length; i++)
    {
        height = (height * 33 + text2.charCodeAt(i)) | 0;
    }

    return (height >>> 0).toString(36) + '.' + text2.length;
}

interface Facts { stage: StageN; money: number; best: number; upgrades: number; savedAt: number; progress: boolean }

function facts(raw: string): Facts
{
    let partial: Partial<SaveData> = {};

    try
    {
        partial = JSON.parse(raw) as Partial<SaveData>;
    }
    catch
    {
        // unreadable: nothing worth keeping
    }

    const tiles  = partial.tiles ?? [];
    const  money = partial.money ?? 0;

    const chooseStage = (): StageN =>
    {
        if (tiles.some(tile => tile.id === 'dohyo' && tile.done))
        {
            return 3;
        }

        if (tiles.some(tile => tile.id === 'sushi' && tile.done))
        {
            return 2;
        }

        return 1;
    };

    return {
        stage:    chooseStage(),
        money,
        best:     Math.max(partial.best ?? 0, money),
        upgrades: tiles.filter(tile => tile.done).length + Object.values(partial.mods ?? {}).reduce((total, count) => total + (count ?? 0), 0),
        savedAt:  partial.savedAt ?? 0,
        progress: money > 0 || tiles.some(tile => tile.paid > 0),
    };
}

function ago(time: number)
{
    const model = Math.round((Date.now() - time) / 60_000);

    if (model < 1)
    {
        return 'just now';
    }

    if (model < AGO_MODEL_LIMIT)
    {
        return `${model} min ago`;
    }

    const height = Math.round(model / 60);

    return height < AGO_HEIGHT_LIMIT ? `${height} h ago` : `${Math.round(height / 24)} days ago`;
}

const describe = (facts2: Facts) =>
    `Stage ${facts2.stage} · ${money(facts2.money)} · ${facts2.upgrades} upgrades · played ${ago(facts2.savedAt)}`;

// ---------- the service ----------
let backend: CloudBackend | null          = null;
let loading: Promise<CloudBackend> | null = null;

export function connect()
{
    loading ??= import('./firebase').then(model =>
    {
        const cloudBackend = model.createBackend();
        cloudBackend.onUser(cloudUser =>
        {
            void onUser(cloudUser);
        });

        return (backend = cloudBackend);
    }).catch((entry: unknown) =>
    {
        loading = null;
        throw entry;
    });

    return loading;
}

async function onUser(cloudUser: CloudUser | null)
{
    cloud.user = cloudUser;
    cloud.hidden = null;
    const link = readLink();

    if (cloudUser)
    {
        writeLink({ ...(link?.uid === cloudUser.uid ? link : { uid: cloudUser.uid, base: 0, sum: '' }), on: true });
        await sync();
    }
    else if (link?.on)
    {
        writeLink({ ...link, on: false });
    }

    render();
}

// ---------- syncing ----------
let busy = false;

// Brings this device and the account into line. `ask`: may ask the player which game to keep, if it comes to that.
export async function sync({ ask = true }: { ask?: boolean } = {})
{
    const { user2, cloudBackend, raw } = makeUser2();

function makeUser2()
{
const user2         = cloud.user;
    const  cloudBackend = backend;
    const  raw          = deviceStore.read();
return { user2, cloudBackend, raw };
}
    const  link         = readLink();

    if (!user2 || !cloudBackend || busy || isStale() || raw === null || link?.uid !== user2.uid)
    {
        return;
    }

    applySyncing();

function applySyncing()
{
busy = true;
    cloud.state = 'syncing';
    render();
}

    try
    {
        const asked   = chose;
        const  remote = await cloudBackend.read(user2.uid);

        // (unless the player switched it while this read was on its way)
        const makeSum2 = () =>
{
const makeSum = () =>
{
const applyHidden = () =>
{
if (asked === chose)
        {
            cloud.hidden = !!remote?.hidden;
        }
};
applyHidden();

        const sum    = digest(raw);
return sum;
};
const sum = makeSum();
        const  moved = sum !== link.sum;
return { sum, moved };
};
const { sum, moved } = makeSum2();

        if (!remote || remote.savedAt === link.base)
        {
            // nobody else has saved to the account since this device last synced
            if (moved || !remote)
            {
                await push(cloudBackend, user2, raw);
            }
        }
        else if (digest(remote.data) === sum)
        {
            writeLink({ ...link, base: remote.savedAt, sum });
        }
        else
        {
            const here   = facts(raw);
            const  there = facts(remote.data);

            if (!moved || !here.progress)
            {
                adopt(link, remote);

                return;
            }

            if (!there.progress)
            {
                await push(cloudBackend, user2, raw);
            }
            else if (!ask)
            {
                cloud.state = 'idle';

                return;
            }
            else if (await pick(here, there) === 'cloud')
            {
                adopt(link, remote);

                return;
            }
            else
            {
                await push(cloudBackend, user2, deviceStore.read() ?? raw);
            }
        }

        cloud.state = 'saved';
        cloud.syncedAt = Date.now();
        await postScore().catch(() =>
        {
            // the scoreboard can wait for the next sync
        });
        await postShame().catch(() =>
        {
            // and so can the wall of shame
        });
    }
    catch
    {
        cloud.state = 'offline';
    }
    finally
    {
        busy = false;
        render();
    }
}

async function push(cloudBackend: CloudBackend, cloudUser: CloudUser, raw: string)
{
    const savedAt = facts(raw).savedAt || Date.now();
    await cloudBackend.write(cloudUser.uid, { data: raw, savedAt });
    writeLink({ uid: cloudUser.uid, on: true, base: savedAt, sum: digest(raw) });
}

// ---------- the scoreboard ----------
export { NAME_MAX, publicName } from './publicName';

// What this device last put on the scoreboard, so it only writes again when something changed.
let posted = '';

export async function postScore()
{
    const user2         = cloud.user;
    const  cloudBackend = backend;
    const  raw          = deviceStore.read();

    if (!user2 || !cloudBackend || raw === null || cloud.hidden !== false)
    {
        return;
    }

    const facts2       = facts(raw);
    const score: Score = { uid: user2.uid, name: publicName(user2.name), best: facts2.best, stage: facts2.stage };
    const key          = JSON.stringify(score);

    if (key === posted)
    {
        return;
    }

    await cloudBackend.postScore(score);
    posted = key;
}

let shamed = '';

export async function postShame()
{
    const user2         = cloud.user;
    const  cloudBackend = backend;
    const  worstBet2    = worstBet();

    if (!user2 || !cloudBackend || !worstBet2 || cloud.hidden !== false)
    {
        return;
    }

    const shame: Shame = { uid: user2.uid, name: publicName(user2.name), ...worstBet2 };
    const key          = JSON.stringify(shame);

    if (key === shamed)
    {
        return;
    }

    await cloudBackend.postShame(shame);
    shamed = key;
}

export const topShame = (count: number) => backend?.topShame(count) ?? Promise.resolve(null);

// Times the player has switched showing on the scoreboards, so a sync's read from before a switch can't undo it.
let chose = 0;

export async function showOnBoards({ on }: { on: boolean })
{
    const user2         = cloud.user;
    const  cloudBackend = backend;
    const  was          = cloud.hidden;

    if (!user2 || !cloudBackend)
    {
        return;
    }

    chose++;

    // nothing more goes up from the moment they say no
    if (!on)
    {
        cloud.hidden = true;
    }

    try
    {
        await cloudBackend.hide(user2.uid, !on);
    }
    catch (error)
    {
        chose++;
        cloud.hidden = was;
        render();
        throw error;
    }

    cloud.hidden = !on;
    posted = shamed = '';
    render();

    if (on)
    {
        await postScore().catch(() =>
        {
            // it goes up at the next sync
        });
        await postShame().catch(() =>
        {
            // and so does this
        });
    }
}

function adopt(link: Link, remote: CloudSave)
{
    writeLink({ ...link, on: true, base: remote.savedAt, sum: digest(remote.data) });
    deviceStore.write('Loaded your game from the cloud', NOTE_KEY);
    replaceSave(remote.data);
    cloud.reload();
}

export type Sent = 'sent' | 'refused' | 'offline';

export const SEND_WAIT = 20;

export async function sendReport(report: Report): Promise<Sent>
{
    const user2         = cloud.user;
    const  cloudBackend = backend;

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

// ---------- on screen ----------
const elementById              = (id: string) => document.getElementById(id)!;
const watchers: (() => void)[] = [];

export const onCloud = (callback: () => void) =>
{
    watchers.push(callback);
};

const btn      = elementById('cloud');
const  menu    = elementById('cloudMenu');
const  chooser = elementById('cloudPick');

function render()
{
    const user2 = cloud.user;
    // signed in on this device, but Firebase couldn't be reached to pick the sign-in back up
    const away = !user2 && cloud.state === 'offline' && !!readLink()?.on;

    const chooseTextContent = (): string | null =>
    {
        if (user2)
        {
            return user2.name.split(' ')[0];
        }

        if (away)
        {
            return 'Offline';
        }

        return 'Sign in';
    };

    elementById('cloudName').textContent = chooseTextContent();
    btn.dataset.state = user2 || away ? cloud.state : 'out';
    // the cloud's state shows on the settings gear too, while its menu is closed
    elementById('gear').dataset.cloud = btn.dataset.state;
    btn.setAttribute('aria-label', user2 ? `Cloud saves: signed in as ${user2.name}` : 'Sign in with Google to save to the cloud');
    elementById('cloudWho').textContent = user2 ? `Signed in as ${user2.name}` : '';

    const chooseTextContent2 = (): string | null =>
    {
        if (cloud.state === 'offline')
        {
            return "Can't reach the cloud right now. Your game is still saved on this device.";
        }

        if (cloud.syncedAt)
        {
            return `Saved to the cloud ${ago(cloud.syncedAt)}`;
        }

        return 'Syncing with the cloud…';
    };

    elementById('cloudStatus').textContent = chooseTextContent2();
    // under Privacy in the settings, for a signed-in player
    elementById('boards').hidden = !user2;
    const boards = elementById('boardsToggle') as HTMLButtonElement;
    const  shown = cloud.hidden === false;
    boards.setAttribute('aria-checked', String(shown));
    // not known until the account's been read
    boards.disabled = cloud.hidden === null;

    const chooseTextContent3 = (): string | null =>
    {
        if (!user2 || cloud.hidden === null)
        {
            return '';
        }

        if (shown)
        {
            return `As ${publicName(user2.name)}`;
        }

        return 'Hidden from other players';
    };

    elementById('boardsNote').textContent = chooseTextContent3();

    if (!user2)
    {
        menu.hidden = true;
    }

    watchers.forEach(callback => callback());
}

// Asks which of two different games to keep.
function pick(here: Facts, there: Facts)
{
    elementById('cloudHere').textContent = describe(here);
    elementById('cloudThere').textContent = describe(there);
    chooser.hidden = false;
    chooser.querySelector('button')!.focus();

    return new Promise<'device' | 'cloud'>(resolve =>
    {
        chooser.onclick = event =>
        {
            const keep = (event.target as HTMLElement).closest<HTMLElement>('[data-keep]')?.dataset.keep;

            if (keep !== 'device' && keep !== 'cloud')
            {
                return;
            }

            chooser.hidden = true;
            chooser.onclick = null;
            resolve(keep);
        };
    });
}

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
        if (!backend && readLink()?.on)
        {
            await connect();

            return;
        }

        const cloudBackend = backend ?? await connect();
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
    await backend?.signOut();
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
        if (!backend && readLink()?.on)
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
