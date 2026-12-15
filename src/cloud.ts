// Cloud saves: sign in with Google and the game follows you to any device. Without signing in nothing changes, and
// the save stays on this device (save.ts). Signed in, the save syncs with the account every half minute and when
// the page is hidden. A sync compares both sides with how they were at the last sync: if only one has moved on,
// it wins; if both have (two devices played since), the player picks which game to keep. Firebase itself
// (firebase.ts, downloaded by the loading screen) is only started while cloud saves are on: at once for a signed-in
// device, otherwise a few seconds after the game starts, so the sign-in window can open the moment the button is tapped. Signed-in players also put
// their best on the scoreboard (scores.ts) and their worst bet on the wall of shame (wallOfShame.ts), and can send a
// bug report or an idea (report.ts).
import { firebaseConfig } from './cloud.config';
import type { StageN } from './layout';
import { publicName } from './publicName';
import { deviceStore, isStale, replaceSave } from './deviceSave';
import type { SaveData } from './save';
import { toast } from './ui';
import { money } from './util';
import { worstBet, type Game } from './worstBet';

export interface CloudUser { uid: string; name: string }
/** A save as the cloud keeps it: save.ts's JSON, and when it was made. */
export interface CloudSave { data: string; savedAt: number }
/** The account's copy as read back: the save, and whether the player keeps off the scoreboards (unset: shows). */
export interface CloudAccount extends CloudSave { hidden?: boolean }
/** A player on the scoreboard: the most cash they've held at once, in any game, and the furthest stage reached. */
export interface Score { uid: string; name: string; best: number; stage: StageN }
/** A player on the wall of shame (wallOfShame.ts): the most one round at the casino's games ever lost them. */
export interface Shame { uid: string; name: string; lost: number; game: Game; on?: string; broke: boolean; at: number }
/**
 * A bug report or an idea, as the player sends it (report.ts). The game state and the picture are left out when the
 * player unticks them. `device`, `errors` and `live` are JSON. `id` names it, so sending it again can't make two.
 */
export interface Report {
  id: string;
  kind: 'bug' | 'idea';
  text: string;
  build: string;
  device: string;
  errors: string;
  live?: string;
  save?: string;
  shot?: string;
  /** The picture as the player saw it, with what's shown over the game (`shot` is just the game). */
  ui?: string;
  /** How many days the player was told the picture and game state are kept: the intake deletes them after that. */
  keep?: number;
}
/** What cloud saves need from the service behind them: firebase.ts, or a fake one in the tests. */
export interface CloudBackend {
  onUser(cb: (cloudUser: CloudUser | null) => void): void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  read(uid: string): Promise<CloudAccount | null>;
  /** Writes the save, keeping the account's other fields. */
  write(uid: string, cloudSave: CloudSave): Promise<void>;
  /** Keeps the player off the scoreboard and the wall of shame, taking their entries down, or lets them back on. */
  hide(uid: string, hidden: boolean): Promise<void>;
  /** Puts a player's score on the scoreboard, keeping their best and furthest stage if those were higher before. */
  postScore(score: Score): Promise<void>;
  /** The scoreboard's top `n`, best first. */
  topScores(count: number): Promise<Score[]>;
  /** Puts a player's worst bet on the wall of shame, unless they'd already lost more in one round. */
  postShame(shame: Shame): Promise<void>;
  /** The wall of shame's top `n`, the most lost first. */
  topShame(count: number): Promise<Shame[]>;
  /** Files a report for the signed-in player. Refused (`permission-denied`) if it came too soon after the last. */
  sendReport(uid: string, report: Report): Promise<void>;
}

/** This device's link to an account: whose, whether it's signed in, and both sides as they were at the last sync. */
interface Link { uid: string; on: boolean; base: number; sum: string }
export const LINK_KEY = 'floe-cloud';
/** A message to show after the reload that loads a cloud save. */
const NOTE_KEY = 'floe-cloud-note';
/** Seconds between syncs while playing. */
export const SYNC_EVERY = 30;

export const cloud = {
  user: null as CloudUser | null,
  state: 'idle' as 'idle' | 'syncing' | 'saved' | 'offline',
  /** When the cloud last had this device's game. */
  syncedAt: 0,
  /** Whether the signed-in player keeps off the scoreboards, as the account last said; null until it's been read. */
  hidden: null as boolean | null,
  /** Reloads the page to start from a save just fetched from the cloud (stubbed in the tests). */
  reload: () => location.reload(),
};

export const cloudEnabled = () => !!firebaseConfig.apiKey;

const readLink = (): Link | null => {
  try { return JSON.parse(deviceStore.read(LINK_KEY) ?? 'null') as Link | null; } catch { return null; }
};
const writeLink = (left: Link) => deviceStore.write(JSON.stringify(left), LINK_KEY);

/** A save's contents, leaving out when it was made, boiled down to a short fingerprint. */
function digest(raw: string) {
  const text2 = raw.replace(/"savedAt":\d+,?/, '');
  let height = 5381;
  for (let i = 0; i < text2.length; i++) height = (height * 33 + text2.charCodeAt(i)) | 0;
  return (height >>> 0).toString(36) + '.' + text2.length;
}

/** What the player would recognise a save by. */
interface Facts { stage: StageN; money: number; best: number; upgrades: number; savedAt: number; progress: boolean }
function facts(raw: string): Facts {
  let partial: Partial<SaveData> = {};
  try { partial = JSON.parse(raw) as Partial<SaveData>; } catch { /* unreadable: nothing worth keeping */ }
  const tiles = partial.tiles ?? [], money = partial.money ?? 0;
  return {
    stage: tiles.some(tile => tile.id === 'dohyo' && tile.done) ? 3 : tiles.some(tile => tile.id === 'sushi' && tile.done) ? 2 : 1,
    money,
    best: Math.max(partial.best ?? 0, money),
    upgrades: tiles.filter(tile => tile.done).length + Object.values(partial.mods ?? {}).reduce((total, count) => total + (count ?? 0), 0),
    savedAt: partial.savedAt ?? 0,
    progress: money > 0 || tiles.some(tile => tile.paid > 0),
  };
}
function ago(time: number) {
  const model = Math.round((Date.now() - time) / 60_000);
  if (model < 1) return 'just now';
  if (model < 60) return `${model} min ago`;
  const height = Math.round(model / 60);
  return height < 24 ? `${height} h ago` : `${Math.round(height / 24)} days ago`;
}
const describe = (facts2: Facts) =>
  `Stage ${facts2.stage} · ${money(facts2.money)} · ${facts2.upgrades} upgrades · played ${ago(facts2.savedAt)}`;

// ---------- the service ----------
let backend: CloudBackend | null = null;
let loading: Promise<CloudBackend> | null = null;
/** Fetches Firebase (once), for syncing and the scoreboard. */
export function connect() {
  loading ??= import('./firebase').then(model => {
    const cloudBackend = model.createBackend();
    cloudBackend.onUser(cloudUser => { void onUser(cloudUser); });
    return (backend = cloudBackend);
  }).catch((entry: unknown) => { loading = null; throw entry; });
  return loading;
}

async function onUser(cloudUser: CloudUser | null) {
  cloud.user = cloudUser; cloud.hidden = null;
  const link = readLink();
  if (cloudUser) {
    writeLink({ ...(link?.uid === cloudUser.uid ? link : { uid: cloudUser.uid, base: 0, sum: '' }), on: true });
    await sync();
  } else if (link?.on) writeLink({ ...link, on: false });
  render();
}

// ---------- syncing ----------
let busy = false;
/** Brings this device and the account into line. `ask`: may ask the player which game to keep, if it comes to that. */
export async function sync({ ask = true }: { ask?: boolean } = {}) {
  const user2 = cloud.user, cloudBackend = backend, raw = deviceStore.read(), link = readLink();
  if (!user2 || !cloudBackend || busy || isStale() || raw === null || link?.uid !== user2.uid) return;
  busy = true;
  cloud.state = 'syncing'; render();
  try {
    const asked = chose, remote = await cloudBackend.read(user2.uid);
    // (unless the player switched it while this read was on its way)
    if (asked === chose) cloud.hidden = !!remote?.hidden;
    const sum = digest(raw), moved = sum !== link.sum;
    if (!remote || remote.savedAt === link.base) {
      // nobody else has saved to the account since this device last synced
      if (moved || !remote) await push(cloudBackend, user2, raw);
    } else if (digest(remote.data) === sum) writeLink({ ...link, base: remote.savedAt, sum });
    else {
      const here = facts(raw), there = facts(remote.data);
      if (!moved || !here.progress) { adopt(link, remote); return; }
      if (!there.progress) await push(cloudBackend, user2, raw);
      else if (!ask) { cloud.state = 'idle'; return; }
      else if (await pick(here, there) === 'cloud') { adopt(link, remote); return; }
      else await push(cloudBackend, user2, deviceStore.read() ?? raw);
    }
    cloud.state = 'saved'; cloud.syncedAt = Date.now();
    await postScore().catch(() => { /* the scoreboard can wait for the next sync */ });
    await postShame().catch(() => { /* and so can the wall of shame */ });
  } catch {
    cloud.state = 'offline';
  } finally {
    busy = false; render();
  }
}

async function push(cloudBackend: CloudBackend, cloudUser: CloudUser, raw: string) {
  const savedAt = facts(raw).savedAt || Date.now();
  await cloudBackend.write(cloudUser.uid, { data: raw, savedAt });
  writeLink({ uid: cloudUser.uid, on: true, base: savedAt, sum: digest(raw) });
}

// ---------- the scoreboard ----------
export { NAME_MAX, publicName } from './publicName';

/** What this device last put on the scoreboard, so it only writes again when something changed. */
let posted = '';
/** Puts this device's game on the scoreboard, for a signed-in player who shows on it. */
export async function postScore() {
  const user2 = cloud.user, cloudBackend = backend, raw = deviceStore.read();
  if (!user2 || !cloudBackend || raw === null || cloud.hidden !== false) return;
  const facts2 = facts(raw);
  const score: Score = { uid: user2.uid, name: publicName(user2.name), best: facts2.best, stage: facts2.stage };
  const key = JSON.stringify(score);
  if (key === posted) return;
  await cloudBackend.postScore(score);
  posted = key;
}

/** What this device last put on the wall of shame. */
let shamed = '';
/** Puts this device's worst bet on the wall of shame, for a signed-in player who shows on it. */
export async function postShame() {
  const user2 = cloud.user, cloudBackend = backend, worstBet2 = worstBet();
  if (!user2 || !cloudBackend || !worstBet2 || cloud.hidden !== false) return;
  const shame: Shame = { uid: user2.uid, name: publicName(user2.name), ...worstBet2 };
  const key = JSON.stringify(shame);
  if (key === shamed) return;
  await cloudBackend.postShame(shame);
  shamed = key;
}
/** The wall of shame's top `n`, if the cloud's been started (it isn't asked to start just for this); null if not. */
export const topShame = (count: number) => backend?.topShame(count) ?? Promise.resolve(null);

/** Times the player has switched showing on the scoreboards, so a sync's read from before a switch can't undo it. */
let chose = 0;
/**
 * Puts the signed-in player on the scoreboard and the wall of shame, or takes them off both, entries and all. The
 * choice is kept with the account, so every device follows it. Throws if the cloud didn't take it.
 */
export async function showOnBoards({ on }: { on: boolean }) {
  const user2 = cloud.user, cloudBackend = backend, was = cloud.hidden;
  if (!user2 || !cloudBackend) return;
  chose++;
  // nothing more goes up from the moment they say no
  if (!on) cloud.hidden = true;
  try {
    await cloudBackend.hide(user2.uid, !on);
  } catch (error) {
    chose++; cloud.hidden = was; render();
    throw error;
  }
  cloud.hidden = !on; posted = shamed = '';
  render();
  if (on) {
    await postScore().catch(() => { /* it goes up at the next sync */ });
    await postShame().catch(() => { /* and so does this */ });
  }
}

/** Swaps this device's game for the account's, and restarts the page to play it. */
function adopt(link: Link, remote: CloudSave) {
  writeLink({ ...link, on: true, base: remote.savedAt, sum: digest(remote.data) });
  deviceStore.write('Loaded your game from the cloud', NOTE_KEY);
  replaceSave(remote.data);
  cloud.reload();
}

// ---------- reports ----------
/** How sending a report went: sent, refused by the rules (too soon, or reports are closed), or couldn't reach the cloud. */
export type Sent = 'sent' | 'refused' | 'offline';
/** Seconds to wait for the cloud to take a report. Offline, Firebase holds a write back rather than failing it. */
export const SEND_WAIT = 20;
/** Sends a report for the signed-in player. */
export async function sendReport(report: Report): Promise<Sent> {
  const user2 = cloud.user, cloudBackend = backend;
  if (!user2 || !cloudBackend) return 'offline';
  try {
    await Promise.race([
      cloudBackend.sendReport(user2.uid, report),
      new Promise((_, no) => setTimeout(() => no(new Error('timed out')), SEND_WAIT * 1000)),
    ]);
    return 'sent';
  } catch (error) {
    return (error as { code?: string } | null)?.code === 'permission-denied' ? 'refused' : 'offline';
  }
}

// ---------- on screen ----------
const elementById = (id: string) => document.getElementById(id)!;
const watchers: (() => void)[] = [];
/** Calls `f` whenever the player signs in or out, or the cloud's state changes. */
export const onCloud = (callback: () => void) => { watchers.push(callback); };
const btn = elementById('cloud'), menu = elementById('cloudMenu'), chooser = elementById('cloudPick');

function render() {
  const user2 = cloud.user;
  // signed in on this device, but Firebase couldn't be reached to pick the sign-in back up
  const away = !user2 && cloud.state === 'offline' && !!readLink()?.on;
  elementById('cloudName').textContent = user2 ? user2.name.split(' ')[0] : away ? 'Offline' : 'Sign in';
  btn.dataset.state = user2 || away ? cloud.state : 'out';
  // the cloud's state shows on the settings gear too, while its menu is closed
  elementById('gear').dataset.cloud = btn.dataset.state;
  btn.setAttribute('aria-label', user2 ? `Cloud saves: signed in as ${user2.name}` : 'Sign in with Google to save to the cloud');
  elementById('cloudWho').textContent = user2 ? `Signed in as ${user2.name}` : '';
  elementById('cloudStatus').textContent = cloud.state === 'offline' ? "Can't reach the cloud right now. Your game is still saved on this device."
    : cloud.syncedAt ? `Saved to the cloud ${ago(cloud.syncedAt)}` : 'Syncing with the cloud…';
  // under Privacy in the settings, for a signed-in player
  elementById('boards').hidden = !user2;
  const boards = elementById('boardsToggle') as HTMLButtonElement, shown = cloud.hidden === false;
  boards.setAttribute('aria-checked', String(shown));
  // not known until the account's been read
  boards.disabled = cloud.hidden === null;
  elementById('boardsNote').textContent = !user2 || cloud.hidden === null ? '' : shown ? `As ${publicName(user2.name)}` : 'Hidden from other players';
  if (!user2) menu.hidden = true;
  watchers.forEach(callback => callback());
}

/** Asks which of two different games to keep. */
function pick(here: Facts, there: Facts) {
  elementById('cloudHere').textContent = describe(here);
  elementById('cloudThere').textContent = describe(there);
  chooser.hidden = false;
  chooser.querySelector('button')!.focus();
  return new Promise<'device' | 'cloud'>(resolve => {
    chooser.onclick = event => {
      const keep = (event.target as HTMLElement).closest<HTMLElement>('[data-keep]')?.dataset.keep;
      if (keep !== 'device' && keep !== 'cloud') return;
      chooser.hidden = true; chooser.onclick = null;
      resolve(keep);
    };
  });
}

function signInError(entry: unknown) {
  const code = (entry as { code?: string } | null)?.code ?? '';
  if (code.includes('popup-blocked')) return 'Allow pop-ups to sign in';
  if (code.includes('popup-closed') || code.includes('cancelled')) return 'Sign-in cancelled';
  // the site's domain isn't in Firebase's authorized domains (see docs/game.md)
  if (code.includes('unauthorized-domain')) return "Sign-in isn't set up for this site yet";
  return "Couldn't sign in. Try again";
}

async function tap() {
  if (cloud.user) { menu.hidden = !menu.hidden; render(); return; }
  try {
    // already signed in here: reaching Firebase picks the sign-in back up
    if (!backend && readLink()?.on) { await connect(); return; }
    const cloudBackend = backend ?? await connect();
    await cloudBackend.signIn();
  } catch (error) { toast(signInError(error), 'cloud'); }
}

async function signOut() {
  menu.hidden = true;
  await sync({ ask: false });
  await backend?.signOut();
}

/** Shows the sign-in button (when cloud saves are set up) and starts syncing for a device that's signed in. */
export function initCloud() {
  if (!cloudEnabled()) return;
  btn.hidden = false;
  btn.addEventListener('click', () => { void tap(); });
  elementById('cloudOut').addEventListener('click', () => { void signOut(); });
  const boards = elementById('boardsToggle') as HTMLButtonElement;
  boards.addEventListener('click', () => {
    boards.disabled = true;
    showOnBoards({ on: cloud.hidden !== false })
      .catch(() => toast("Couldn't reach the cloud. Try again", 'cloud'))
      .finally(render);
  });
  const note = deviceStore.read(NOTE_KEY);
  if (note) { deviceStore.remove(NOTE_KEY); toast(note); }
  if (readLink()?.on) connect().catch(() => { cloud.state = 'offline'; render(); });
  else setTimeout(() => { connect().catch(() => {}); }, 4000);
  setInterval(() => {
    // nothing changes while the page is hidden (it synced on the way out), so don't spend a cloud read on it
    if (document.hidden) return;
    // a signed-in device that started offline fetches Firebase once it can
    if (!backend && readLink()?.on) connect().catch(() => {});
    else void sync();
  }, SYNC_EVERY * 1000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) void sync({ ask: false }); });
  render();
}
