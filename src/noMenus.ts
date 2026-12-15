// A long press or a long drag on a phone is play (the walking stick, holding Buy, stirring the pot), never the browser's
// own menus: no text gets selected, so no "Copy / Find in Page / Search with..." bar pops up over the game, and no
// "Save image" sheet or right-click menu either. index.html's CSS makes nothing selectable; this covers what CSS
// can't: iOS still runs its long-press and loupe gestures on a touch that starts on the play surface, and a browser
// may start a selection or a menu anyway. Text fields, links and the few texts meant to be copied keep theirs.

/** Where the browser's own selecting and menus still belong: what's typed, links, and text meant to be copied. */
export const FREE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), a[href], #korki .memo, #kitShow';
/** Surfaces a finger drags on for a while: the game, turning the south door's find, the pot's game, drawing on a
 *  report's picture. */
const SURFACES = '#game, #wayLook, #showPlay, #drawCanvas';
/** Controls inside those surfaces, which still get their taps (clicks). */
const CONTROLS = 'button, a, input, textarea, select, label';

const el = (eventTarget: EventTarget | null) => (eventTarget instanceof Element ? eventTarget : eventTarget instanceof Node ? eventTarget.parentElement : null);
const free = (eventTarget: EventTarget | null) => !!el(eventTarget)?.closest(FREE);

document.addEventListener('contextmenu', event => { if (!free(event.target)) event.preventDefault(); });
document.addEventListener('selectstart', event => { if (!free(event.target)) event.preventDefault(); });
// A touch that starts on a play surface is the game's: taking its default stops iOS's long-press, loupe and menu
// there. The game reads pointer events, which still come; only the click after a tap doesn't, and nothing on these
// surfaces but their buttons wants one.
document.addEventListener('touchstart', event => {
  const element = el(event.target);
  if (element?.closest(SURFACES) && !element.closest(CONTROLS)) event.preventDefault();
}, { passive: false });
// and should a selection start anyway, it's let go at once, so no menu has anything to show
document.addEventListener('selectionchange', () => {
  const selection = document.getSelection();
  if (!selection || selection.isCollapsed || free(selection.anchorNode) || free(document.activeElement)) return;
  selection.removeAllRanges();
});
