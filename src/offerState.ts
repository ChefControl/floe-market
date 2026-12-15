export const offer        = { answer: 0 as 0 | 1 | 2 };
export const offerPlaying = () => !!pitchScene.show;
interface Cue { t: number; run: () => void }
type Pitch = { t: number; cues: Cue[]; blast: number | null };
export const pitchScene: {show: Pitch | null} = { show: null };
