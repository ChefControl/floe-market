import { simulation } from './simulation';

// What he's been told, and whether he's on (src/ecs/offer.ts).
export const { offer }    = simulation;
export const offerPlaying = () => offer.isPlaying;

interface Cue { t: number; run: () => void }
type Pitch = { t: number; cues: Cue[]; blast: number | null };
export const pitchScene: { show: Pitch | null } = { show: null };
