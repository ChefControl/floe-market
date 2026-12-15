import { gameSession } from './ecs/session';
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
import { deviceStore, isStale, replaceSave, type SaveData } from './save';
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
  onUser(cb: (u: CloudUser | null) => void): void;
  signIn(): Promise<void>;
  signOut(): Promise<void>;
  read(uid: string): Promise<CloudAccount | null>;
  /** Writes the save, keeping the account's other fields. */
  write(uid: string, s: CloudSave): Promise<void>;
  /** Keeps the player off the scoreboard and the wall of shame, taking their entries down, or lets them back on. */
  hide(uid: string, hidden: boolean): Promise<void>;
  /** Puts a player's score on the scoreboard, keeping their best and furthest stage if those were higher before. */
  postScore(s: Score): Promise<void>;
  /** The scoreboard's top `n`, best first. */
  topScores(n: number): Promise<Score[]>;
  /** Puts a player's worst bet on the wall of shame, unless they'd already lost more in one round. */
  postShame(s: Shame): Promise<void>;
  /** The wall of shame's top `n`, the most lost first. */
  topShame(n: number): Promise<Shame[]>;
  /** Files a report for the signed-in player. Refused (`permission-denied`) if it came too soon after the last. */
  sendReport(uid: string, r: Report): Promise<void>;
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
const writeLink = (l: Link) => deviceStore.write(JSON.stringify(l), LINK_KEY);

/** A save's contents, leaving out when it was made, boiled down to a short fingerprint. */
function digest(raw: string) {
  const s = raw.replace(/"savedAt":\d+,?/, '');
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + '.' + s.length;
}

/** What the player would recognise a save by. */
interface Facts { stage: StageN; money: number; best: number; upgrades: number; savedAt: number; progress: boolean }
function facts(raw: string): Facts {
  let s: Partial<SaveData> = {};
  try { s = JSON.parse(raw) as Partial<SaveData>; } catch { /* unreadable: nothing worth keeping */ }
  const tiles = s.tiles ?? [], money = s.money ?? 0;
  return {
    stage: tiles.some(t => t.id === 'dohyo' && t.done) ? 3 : tiles.some(t => t.id === 'sushi' && t.done) ? 2 : 1,
    money,
    best: Math.max(s.best ?? 0, money),
    upgrades: tiles.filter(t => t.done).length + Object.values(s.mods ?? {}).reduce((a, n) => a + (n ?? 0), 0),
    savedAt: s.savedAt ?? 0,
    progress: money > 0 || tiles.some(t => t.paid > 0),
  };
}
function ago(t: number) {
  const m = Math.round((Date.now() - t) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} days ago`;
}
const describe = (f: Facts) =>
  `Stage ${f.stage} · ${money(f.money)} · ${f.upgrades} upgrades · played ${ago(f.savedAt)}`;

// ---------- the service ----------
const session = gameSession();
let generation = 0;
let busy = false;
let cancelPicker: (() => void) | undefined;
function invalidate() {
  generation++;
  busy = false;
  cancelPicker?.();
  cloud.state = 'idle';
}
session.onStop(invalidate);
let backend: CloudBackend | null = null;
let loading: Promise<CloudBackend> | null = null;
/** Fetches Firebase (once), for syncing and the scoreboard. */
export function connect() {
  loading ??= import('./firebase').then(m => {
    const b = m.createBackend();
    b.onUser(u => { void onUser(u); });
    return (backend = b);
  }).catch((e: unknown) => { loading = null; throw e; });
  return loading;
}

async function onUser(u: CloudUser | null) {
  if (!session.active || isStale()) return;
  invalidate();
  cloud.user = u; cloud.hidden = null;
  const link = readLink();
  if (u) {
    writeLink({ ...(link?.uid === u.uid ? link : { uid: u.uid, base: 0, sum: '' }), on: true });
    await sync();
  } else if (link?.on) writeLink({ ...link, on: false });
  if (session.active && cloud.user === u) render();
}

// ---------- syncing ----------
/** Brings this device and the account into line. `ask`: may ask the player which game to keep, if it comes to that. */
export async function sync(ask = true) {
  const u = cloud.user, b = backend, raw = deviceStore.read(), link = readLink();
  if (!session.active || !u || !b || busy || isStale() || raw === null || !link?.on || link.uid !== u.uid) return;
  const version = generation;
  let expectedLink = deviceStore.read(LINK_KEY);
  // A tab can take ownership before its storage event reaches this page.
  const owns = () => version === generation && session.active && !isStale() &&
    cloud.user === u && b === backend && deviceStore.read(LINK_KEY) === expectedLink;
  const fresh = () => owns() && deviceStore.read() === raw;
  function linkTo(savedAt: number) {
    writeLink({ ...link!, base: savedAt, sum: digest(raw!) });
    expectedLink = deviceStore.read(LINK_KEY);
  }
  busy = true;
  cloud.state = 'syncing'; render();
  try {
    const asked = chose, remote = await b.read(u.uid);
    if (!fresh()) return;
    if (asked === chose) cloud.hidden = !!remote?.hidden;
    const sum = digest(raw), moved = sum !== link.sum;
    let upload = !remote || moved;
    if (remote && remote.savedAt !== link.base) {
      if (digest(remote.data) === sum) {
        linkTo(remote.savedAt);
        upload = false;
      } else {
        const here = facts(raw), there = facts(remote.data);
        if (!moved || !here.progress) { adopt(link, remote); return; }
        if (there.progress) {
          if (!ask) return;
          const choice = await pick(here, there);
          if (!choice || !fresh()) return;
          if (choice === 'cloud') { adopt(link, remote); return; }
        }
      }
    }
    if (upload) {
      if (!fresh()) return;
      const savedAt = facts(raw).savedAt || Date.now();
      await b.write(u.uid, { data: raw, savedAt });
      if (!fresh()) return;
      linkTo(savedAt);
    }
    if (!fresh()) return;
    cloud.state = 'saved'; cloud.syncedAt = Date.now();
    await postScore().catch(() => {});
    if (fresh()) await postShame().catch(() => {});
  } catch {
    if (fresh()) cloud.state = 'offline';
  } finally {
    if (generation === version) {
      busy = false;
      if (cloud.state === 'syncing') cloud.state = 'idle';
      if (session.active && !isStale()) render();
    }
  }
}

// ---------- the scoreboard ----------
export { NAME_MAX, publicName } from './publicName';

/** What this device last put on the scoreboard, so it only writes again when something changed. */
let posted = '';
/** Puts this device's game on the scoreboard, for a signed-in player who shows on it. */
export async function postScore() {
  const u = cloud.user, b = backend, raw = deviceStore.read();
  if (!u || !b || raw === null || cloud.hidden !== false) return;
  const f = facts(raw);
  const s: Score = { uid: u.uid, name: publicName(u.name), best: f.best, stage: f.stage };
  const key = JSON.stringify(s);
  if (key === posted) return;
  await b.postScore(s);
  posted = key;
}

/** What this device last put on the wall of shame. */
let shamed = '';
/** Puts this device's worst bet on the wall of shame, for a signed-in player who shows on it. */
export async function postShame() {
  const u = cloud.user, b = backend, w = worstBet();
  if (!u || !b || !w || cloud.hidden !== false) return;
  const s: Shame = { uid: u.uid, name: publicName(u.name), ...w };
  const key = JSON.stringify(s);
  if (key === shamed) return;
  await b.postShame(s);
  shamed = key;
}
/** The wall of shame's top `n`, if the cloud's been started (it isn't asked to start just for this); null if not. */
export const topShame = (n: number) => backend?.topShame(n) ?? Promise.resolve(null);

/** Times the player has switched showing on the scoreboards, so a sync's read from before a switch can't undo it. */
let chose = 0;
/**
 * Puts the signed-in player on the scoreboard and the wall of shame, or takes them off both, entries and all. The
 * choice is kept with the account, so every device follows it. Throws if the cloud didn't take it.
 */
export async function showOnBoards(on: boolean) {
  const u = cloud.user, b = backend, was = cloud.hidden;
  if (!u || !b) return;
  const revision = ++chose, account = generation;
  const current = () => session.active && account === generation && revision === chose && cloud.user === u;
  // nothing more goes up from the moment they say no
  if (!on) cloud.hidden = true;
  try {
    await b.hide(u.uid, !on);
  } catch (e) {
    if (!current()) return;
    chose++; cloud.hidden = was; render();
    throw e;
  }
  if (!current()) return;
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
export async function sendReport(r: Report): Promise<Sent> {
  const u = cloud.user, b = backend;
  if (!u || !b) return 'offline';
  try {
    await Promise.race([
      b.sendReport(u.uid, r),
      new Promise((_, no) => setTimeout(() => no(new Error('timed out')), SEND_WAIT * 1000)),
    ]);
    return 'sent';
  } catch (e) {
    return (e as { code?: string } | null)?.code === 'permission-denied' ? 'refused' : 'offline';
  }
}

// ---------- on screen ----------
const $ = (id: string) => document.getElementById(id)!;
const watchers: (() => void)[] = [];
/** Calls `f` whenever the player signs in or out, or the cloud's state changes. */
export const onCloud = (f: () => void) => { watchers.push(f); };
const btn = $('cloud'), menu = $('cloudMenu'), chooser = $('cloudPick');

function render() {
  const u = cloud.user;
  // signed in on this device, but Firebase couldn't be reached to pick the sign-in back up
  const away = !u && cloud.state === 'offline' && !!readLink()?.on;
  $('cloudName').textContent = u ? u.name.split(' ')[0] : away ? 'Offline' : 'Sign in';
  btn.dataset.state = u || away ? cloud.state : 'out';
  // the cloud's state shows on the settings gear too, while its menu is closed
  $('gear').dataset.cloud = btn.dataset.state;
  btn.setAttribute('aria-label', u ? `Cloud saves: signed in as ${u.name}` : 'Sign in with Google to save to the cloud');
  $('cloudWho').textContent = u ? `Signed in as ${u.name}` : '';
  $('cloudStatus').textContent = cloud.state === 'offline' ? "Can't reach the cloud right now. Your game is still saved on this device."
    : cloud.syncedAt ? `Saved to the cloud ${ago(cloud.syncedAt)}` : 'Syncing with the cloud…';
  // under Privacy in the settings, for a signed-in player
  $('boards').hidden = !u;
  const boards = $('boardsToggle') as HTMLButtonElement, shown = cloud.hidden === false;
  boards.setAttribute('aria-checked', String(shown));
  // not known until the account's been read
  boards.disabled = cloud.hidden === null;
  $('boardsNote').textContent = !u || cloud.hidden === null ? '' : shown ? `As ${publicName(u.name)}` : 'Hidden from other players';
  if (!u) menu.hidden = true;
  watchers.forEach(f => f());
}

/** Asks which of two different games to keep. */
function pick(here: Facts, there: Facts) {
  $('cloudHere').textContent = describe(here);
  $('cloudThere').textContent = describe(there);
  chooser.hidden = false;
  chooser.querySelector('button')!.focus();
  return new Promise<'device' | 'cloud' | undefined>(resolve => {
    function finish(keep?: 'device' | 'cloud') {
      chooser.hidden = true;
      chooser.onclick = null;
      cancelPicker = undefined;
      resolve(keep);
    }
    cancelPicker = () => finish();
    chooser.onclick = e => {
      const keep = (e.target as HTMLElement).closest<HTMLElement>('[data-keep]')?.dataset.keep;
      if (keep !== 'device' && keep !== 'cloud') return;
      finish(keep);
    };
  });
}

function signInError(e: unknown) {
  const code = (e as { code?: string } | null)?.code ?? '';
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
    const b = backend ?? await connect();
    await b.signIn();
  } catch (e) { toast(signInError(e), 'cloud'); }
}

async function signOut() {
  menu.hidden = true;
  const u = cloud.user;
  if (busy) invalidate();
  else await sync(false);
  if (session.active && cloud.user === u) await backend?.signOut();
}

/** Shows the sign-in button (when cloud saves are set up) and starts syncing for a device that's signed in. */
export function initCloud() {
  if (!cloudEnabled()) return;
  btn.hidden = false;
  btn.addEventListener('click', () => { void tap(); });
  $('cloudOut').addEventListener('click', () => { void signOut(); });
  const boards = $('boardsToggle') as HTMLButtonElement;
  boards.addEventListener('click', () => {
    boards.disabled = true;
    showOnBoards(cloud.hidden !== false)
      .catch(() => toast("Couldn't reach the cloud. Try again", 'cloud'))
      .finally(render);
  });
  const note = deviceStore.read(NOTE_KEY);
  if (note) { deviceStore.remove(NOTE_KEY); toast(note); }
  if (readLink()?.on) connect().catch(() => { cloud.state = 'offline'; render(); });
  else setTimeout(() => { connect().catch(() => {}); }, 4000);
  const interval = setInterval(() => {
    // nothing changes while the page is hidden (it synced on the way out), so don't spend a cloud read on it
    if (document.hidden) return;
    // a signed-in device that started offline fetches Firebase once it can
    if (!backend && readLink()?.on) connect().catch(() => {});
    else void sync();
  }, SYNC_EVERY * 1000);
  const hidden = () => { if (document.hidden) void sync(false); };
  document.addEventListener('visibilitychange', hidden);
  session.onStop(() => {
    clearInterval(interval);
    document.removeEventListener('visibilitychange', hidden);
  });
  render();
}
