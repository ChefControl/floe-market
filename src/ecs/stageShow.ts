// The show that plays while the game goes from one stage to the next. Its timing is in stageChange.ts.
export type ShowName = 'restaurant' | 'ring' | 'buyout';

export interface Showing {
    name:     ShowName;
    t:        number;
    // How many of its cues have been given.
    cues:     number;
    // What came back to them out of the restaurant's till, when they buy Mr. Fugu out.
    tillBack: number;
}

export interface StageShow {
    now: Showing | null;
}

export const newShow = (): StageShow => ({ now: null });

export const isChanging = ({ now }: StageShow) => now !== null;
