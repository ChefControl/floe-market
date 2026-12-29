// What the cooking game is played with. Each is a model, standing where the game says.
import type { Mesh, Object3D } from 'three';
import { type Cut, PIECES, ROW } from '../ecs/cookingPlan';
import { CELLAR_Y } from '../layout';
import { copyOf, type Finished, partOf, pieceOf } from '../models';
import { lessShiny } from '../models/paint';
import { newMushroom } from '../items';
import { MUSHROOM_MIDDLE } from '../items/food';
import { BOARD, BOARD_L, BOARD_R } from '../soupSurface';

// How far the board's top is over the point it's placed by.
export const BOARD_TOP = 0.031;
// (a piece floats by its middle, and its model stands on its bottom)
export const HALF_A_PIECE = 0.04;

// `top` is where the gold lines lie on it.
const PIECES_OF: Record<Cut, { model: string; top: number }> = {
    cabbage: { model: 'cutCabbage', top: 0.126 },
    carrot:  { model: 'cutCarrot', top: 0.114 },
    tofu:    { model: 'cutTofu', top: 0.111 },
    fish:    { model: 'cutTuna', top: 0.104 },
};
const TUNA_SHINE = 0.4;
const NTH        = ['first', 'second', 'third'];
const SEASONINGS = ['saltShaker', 'soyBottle', 'misoTub'];

export function boardThings()
{
    const stand = copyOf('cookStand');
    stand.position.set(BOARD.x + (BOARD_L + BOARD_R) / 2, CELLAR_Y, BOARD.z);

    return {
        stand,
        basket: copyOf('zaruBasket'),
        knife:  copyOf('cookKnife'),
        ladle:  copyOf('cookLadle'),
        pieces: dullTuna(PIECES.map(({ item, nth }) => pieceOnBoard(ROW[item].k, nth))),
        ...seasonings(),
        ...lastTwo(),
    };
}

function dullTuna(pieces: Mesh[])
{
    const tuna  = pieces.filter((_, i) => ROW[PIECES[i].item].k === 'fish');
    const paint = lessShiny(tuna[0].material as Finished, TUNA_SHINE);

    for (const slice of tuna)
    {
        slice.material = paint;
    }

    return pieces;
}

function pieceOnBoard(cut: Cut, nth: number)
{
    const { model, top } = PIECES_OF[cut];
    const piece          = pieceOf(model, NTH[nth]) as Mesh;
    piece.userData = { y: BOARD_TOP, top, sinks: HALF_A_PIECE };

    return piece;
}

// Each with the point it pours from.
function seasonings()
{
    const shakers = SEASONINGS.map(name => copyOf(name));
    const mouths  = shakers.map(shaker => partOf(shaker, 'mouth').position.clone());

    return { shakers, mouths };
}

// The two that lie on the board to be thrown in after the rest, both out of sight till then.
function lastTwo()
{
    const mush = lyingOnBoard(newMushroom(), MUSHROOM_MIDDLE);
    const rice = lyingOnBoard(pieceOf('potRiceBall', 'body'), 0);

    return { mush, rice };
}

function lyingOnBoard(object: Object3D, middle: number)
{
    object.visible = false;
    object.userData.y = BOARD_TOP + middle;
    object.userData.sc = object.scale.clone();
    object.userData.ry = object.rotation.y;

    return object;
}
