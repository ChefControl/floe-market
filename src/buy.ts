// Buying an upgrade: stand on its tile and hold E, or the Buy button that comes up while the player is on a tile. A
// computer has the button too unless it's turned off under Controls in the settings (hint.ts); a touch screen has no
// E, so there it's always up: on a phone or tablet from the start, and on a laptop with a touch screen from its first
// touch. The button says Hold (under its 🛒), and a gold ring round it fills with how much of the tile is paid, so even
// a short tap shows a little going in (report 31: taps on an iPhone each paid a little, with nothing to say so). Stood
// on a tile for a few seconds without buying, a reminder says how. Holding buy with no cash
// at all shakes the cash in the HUD, and the reminder says so straight away. The same button, as Talk, is how you speak to
// one of the Undertow's regulars who waits to be spoken to (club.ts), with E on a computer: the reminder says so as soon
// as you're beside them.
import { buyButton, isTouch } from './hint';
import { buyHeld, holdBuyButton } from './input';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const btn = document.getElementById('buy')!, reminder = document.getElementById('buyHint')!;
const tip = document.getElementById('tip')!, cash = document.getElementById('cash')!;
let touch = false;
/** Whether buying is by holding the Buy button (a touch screen), or E: what instructions should say. */
export const touchBuy = () => touch;
/** Whether the Buy button comes up on a tile: always on a touch screen, and on a computer unless it's turned off. */
export const buyButtonShown = () => touch || buyButton.on;
/** What the reminder says: how to buy, or that there's no cash to buy with. */
const HOW = { keys: 'Hold <kbd>E</kbd> to buy this', both: 'Hold <kbd>E</kbd> or 🛒 to buy this', touch: 'Hold 🛒 to buy this' };
const TALK = { keys: 'Press <kbd>E</kbd> to talk', both: 'Press <kbd>E</kbd> or <b>Talk</b> to talk', touch: 'Tap <b>Talk</b> to talk' };
/** Whether there's someone beside the player waiting to be spoken to, by where (club.ts says, every frame). */
const talk = new Map<string, boolean>();
export const offerTalk = ({ on, where = 'club' }: { on: boolean; where?: string }) => { talk.set(where, on); };
/** What the button says: Hold (to buy), or Talk (with no ring). */
let label = '';
function labelled({ talking }: { talking: boolean }) {
  const want = talking ? '<span aria-hidden="true">💬</span>Talk' : '<span aria-hidden="true">🛒</span>Hold';
  if (want === label) return;
  btn.innerHTML = label = want;
  if (talking) btn.removeAttribute('aria-label');
  else btn.setAttribute('aria-label', 'Hold to buy');
  btn.classList.toggle('talk', talking);
}
/** How full the ring is (0 to 1), set only when it changes. */
let ring = -1;
function filled(part: number) {
  const want = Math.round(part * 1000) / 1000;
  if (want !== ring) btn.style.setProperty('--paid', String(ring = want));
}
const BROKE = 'Out of cash: earn some first';
let says = '';
function say(html: string) { if (html !== says) reminder.innerHTML = says = html; }
function useTouch() {
  touch = true;
  // on a touch screen the reminder goes with the Buy button, at the side, rather than above the tip
  reminder.classList.add('touch'); document.body.append(reminder);
}
if (isTouch()) useTouch();
else window.addEventListener('pointerdown', event => { if (event.pointerType === 'touch' && !touch && reminder.isConnected) useTouch(); }, { capture: true });

btn.addEventListener('pointerdown', event => {
  holdBuyButton(true);
  btn.classList.add('down');
  try { btn.setPointerCapture(event.pointerId); } catch { /* pointer already gone */ }
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  btn.addEventListener(ev, () => { holdBuyButton(false); btn.classList.remove('down'); });
}
// a long press shouldn't bring up the browser's menu
btn.addEventListener('contextmenu', event => event.preventDefault());

/** Seconds stood on a tile without buying, and how long before the reminder. */
let stood = 0;
const REMIND = 2;

/** Call every frame with whether the player is standing on a tile that's for sale, and how much of it is paid (0 to
 *  1). */
export function updBuy({ onTile, dt, paid = 0 }: { onTile: boolean; dt: number; paid?: number }) {
  const talking = [...talk.values()].some(Boolean) && !onTile;
  labelled({ talking });
  filled(onTile ? paid : 0);
  btn.hidden = !(buyButtonShown() && (onTile || talking));
  if (!btn.hidden) {
    // the button (and its reminder) sit above the tip, however tall the tip's description makes it: the tip alone, not
    // the reminder over it on a computer, or the button jumped up each time the reminder came (report 31's playtest)
    const bottom = Math.max(100, viewSize.h - tip.getBoundingClientRect().top + 12);
    btn.style.bottom = bottom + 'px';
    reminder.style.bottom = bottom + 96 + 'px';
  }
  if (!onTile && !talking) { holdBuyButton(false); btn.classList.remove('down'); }
  const broke = onTile && buyHeld() && wallet.money <= 0;
  cash.classList.toggle('broke', broke);
  stood = onTile && !buyHeld() ? stood + dt : 0;
  const how = talking ? TALK : HOW;
  say(broke ? BROKE : touch ? how.touch : buyButton.on ? how.both : how.keys);
  reminder.hidden = !broke && !talking && stood < REMIND;
}
