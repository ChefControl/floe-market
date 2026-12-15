import type { Object3D } from 'three';
import { V } from './util';
export const CELLAR_ZOOM = 1.1;
// ---------- camera ----------
/**
 * How far the camera sits back (1 = stage 1), and how much it looks at `focus` instead of the player; `close` brings it
 * in for a moment over a new upgrade (spotlight.ts); `snap` has it go straight to the player (up or down the ladder);
 * `shake` shakes it, for a big hit in the ring seen from the watch spot (gong.ts).
 */
export const view = { zoom: 1, k: 0, focus: V(-5, 0, 6), close: 1, snap: false, shake: 0 };
export type Axis = 'all' | 'y' | 'x';
export interface Anim { o: Object3D; t0: number; out: boolean; axis: Axis }
interface Cue { t: number; run: () => void }
type Timeline = { t: number; anims: Anim[]; cues: Cue[]; kind: 2 | 3 } | null;
export const transition: { active: Timeline } = { active: null };
/** The stage-up is playing. */
export const staging = () => transition.active !== null;
