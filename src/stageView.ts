import type { Object3D } from 'three';
import { V } from './util';

export const CELLAR_ZOOM = 1.1;

export const view = { zoom: 1, k: 0, focus: V(-5, 0, 6), close: 1, snap: false, shake: 0 };
export type Axis = 'all' | 'y' | 'x';
export interface Anim { o: Object3D; t0: number; out: boolean; axis: Axis }
interface Cue { t: number; run: () => void }
type Timeline = { t: number; anims: Anim[]; cues: Cue[]; kind: 2 | 3 } | null;
export const transition: { active: Timeline } = { active: null };

export const staging = () => transition.active !== null;
