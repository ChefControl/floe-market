// The cooking game at the pot, as numbers: what's cut, where a throw counts, how much to pour and how fast to stir.

// ---------- the cut ----------
export type Cut = 'cabbage' | 'carrot' | 'tofu' | 'fish';

// What lies on the board end to end, each cut into pieces this long. `d` is how deep it is.
export const ROW: { k: Cut; lens: number[]; d: number }[] = [
    { k: 'cabbage', lens: [0.1, 0.1], d: 0.16 }, { k: 'carrot', lens: [0.1, 0.1], d: 0.08 }, { k: 'tofu', lens: [0.1, 0.1], d: 0.13 },
    { k: 'fish', lens: [0.15, 0.15, 0.15], d: 0.17 },
];
const ROW_GAP = 0.03;

interface Piece { item: number; nth: number; x: number; len: number }

export const PIECES: Piece[] = layRow();

function layRow()
{
    const pieces: Piece[] = [];
    let x                 = 0;

    for (const [item, { lens }] of ROW.entries())
    {
        for (const [nth, len] of lens.entries())
        {
            pieces.push({ item, nth, x: x + len / 2, len });
            x += len;
        }

        x += ROW_GAP;
    }

    return pieces;
}

// The lines to cut along: after piece `i`, where the next one is of the same thing.
export const LINES = PIECES.flatMap((piece, i) => (PIECES[i + 1]?.item === piece.item ? [{ i, x: piece.x + piece.len / 2 }] : []));

// How fast the row slides to the knife, and how far from it the row starts.
export const CUT_V    = 0.72 / 4.2;
export const ROW_FROM = 0.22 - LINES[0].x;

// How far a line may be from the knife for a clean cut, a good one, a ragged one.
export const CLEAN  = 0.024;
export const GOOD   = 0.05;
export const RAGGED = 0.075;
export const CUT_S  = (ROW_FROM + LINES[LINES.length - 1].x + RAGGED) / CUT_V;

// When each line is right under the knife.
export const cutTimes = () => LINES.map(line => (ROW_FROM + line.x) / CUT_V);

// ---------- the throw ----------
export const STEW_R   = 0.78;
export const BULLSEYE = 0.35;
export const HOP_S    = 0.34;
export const FLY_S    = 0.55;
export const TIP      = { seconds: 0.5, apart: 0.14 };

// ---------- the seasoning ----------
export const SEASONINGS = ['Salt', 'Soy', 'Miso'] as const;
export const LINE_FROM  = 0.42;
export const LINE_TO    = 0.78;
export const POURS      = [{ within: 0.025, score: 1 }, { within: 0.07, score: 0.6 }, { within: 0.13, score: 0.2 }];

// ---------- the stir ----------
export const STIR_S     = 5;
export const STIR_GRACE = 0.6;
export const STIR_BAND  = 0.15;
