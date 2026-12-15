// The epic's screen (stage 3): a perfect slam's finisher (finishers/) played like an anime's big moment, over the
// picture from the watch spot: speed lines rushing in on the middle, a white (or black) flash, the impact frame (the
// picture inverted for a beat), and the move's name slammed across it. Only while the camera's on the ring (gong.ts
// says how far); with less motion asked for, just the words.
import { canvas } from './render';

/** How far the camera's on the ring, 0 to 1 (gong.ts sets it). */
export const epicFx = { watch: 0 };
const el = document.getElementById('epic');
const lines = el?.querySelector<HTMLElement>('.lines'), flash = el?.querySelector<HTMLElement>('.flash'), words = el?.querySelector<HTMLElement>('.words');
const lessMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
/** What's on: the lines (how strong, for how long), the flash, the impact frame, the words. */
const state = { lines: 0, linesT: 0, flash: 0, black: false, impact: 0, text: '', textT: 0, textFor: 0, spin: 0 };

export function epicScreen(object: { lines?: number; flash?: 'white' | 'black'; impact?: boolean; text?: string; for: number }) {
  if (object.lines !== undefined) { state.lines = object.lines; state.linesT = object.for; }
  if (object.flash) { state.flash = 1; state.black = object.flash === 'black'; }
  if (object.impact) state.impact = Math.max(state.impact, Math.min(0.12, object.for));
  if (object.text) {
    state.text = object.text; state.textT = 0; state.textFor = object.for;
    if (words) { words.textContent = object.text; words.classList.remove('in'); void words.offsetWidth; words.classList.add('in'); }
  }
}
/** Clears it all (the result's over, or cut short). */
export function epicOff() {
  state.lines = state.linesT = state.flash = state.impact = state.textFor = 0; state.text = '';
  if (words) words.classList.remove('in');
  canvas.style.filter = '';
}
export function updEpic(dt: number) {
  if (!el) return;
  const watch2 = epicFx.watch, calm = lessMotion.matches;
  state.linesT = Math.max(0, state.linesT - dt);
  const ln = state.linesT > 0 ? state.lines * Math.min(1, state.linesT * 4) : 0;
  state.flash = Math.max(0, state.flash - dt * 5);
  state.impact = Math.max(0, state.impact - dt);
  state.textT += dt;
  const on = watch2 > 0.5 && (ln > 0 || state.flash > 0 || state.impact > 0 || state.textT < state.textFor);
  el.hidden = !on;
  canvas.style.filter = on && !calm && state.impact > 0 ? 'invert(1) contrast(1.7) saturate(0)' : '';
  if (!on) return;
  // (the lines flicker: a new turn of them every frame)
  state.spin = (state.spin + 7.3) % 360;
  if (lines) { lines.style.opacity = calm ? '0' : String(ln * watch2); lines.style.transform = `rotate(${state.spin}deg)`; }
  if (flash) { flash.style.opacity = calm ? '0' : String(state.flash * 0.9 * watch2); flash.style.background = state.black ? '#000' : '#fff'; }
  if (words) words.style.opacity = state.textT < state.textFor ? String(Math.min(1, (state.textFor - state.textT) * 3)) : '0';
}
