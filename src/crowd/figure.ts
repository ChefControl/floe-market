import { Matrix4 } from 'three';
import { Hood } from '../family';
import { type Drink, type Guest, type Hat, HEADS } from './guests';
import type { Piece } from './together';

const FISH     = 'clubFish';
const EXTRAS   = 'fishHats';
const DRINKS   = 'clubDrinks';
const NECK     = 0.92;
const HAT_BACK = -0.01;
const GRIP     = { y: -0.35, z: 0.205 };
const HIPS     = 0.3;
const NOTHING  = { coat: 0, lapel: 0, shirt: 0, hand: 0 };

// How far forward the hand with the glass rests. The glass is upright there.
export const GLASS_AT_REST = { sitting: -0.5, standing: -1.05 };

// One who's sat on a seat this high.
export function sitter(guest: Guest, seat: number, drink: Drink)
{
    const hood = skeleton();
    hood.body.position.y = seat - HIPS;
    hood.remove(...hood.legs);

    const lap = { model: FISH, part: 'lap', bone: hood, offset: raised(seat - HIPS), hasShadow: true };

    return { hood, pieces: [...dressed(hood, guest), lap, glassIn(hood, drink, GLASS_AT_REST.sitting)] };
}

export function stander(guest: Guest)
{
    const hood          = skeleton();
    const legs: Piece[] = [
        { model: FISH, part: 'legLeft', bone: hood.legs[0], hasShadow: true },
        { model: FISH, part: 'legRight', bone: hood.legs[1], hasShadow: true },
    ];

    return { hood, pieces: [...dressed(hood, guest), ...legs] };
}

export const glassIn = (hood: Hood, drink: Drink, resting: number): Piece =>
    ({ model: DRINKS, part: drink, bone: hood.arms[1], offset: new Matrix4().makeRotationX(-resting).setPosition(0, GRIP.y, GRIP.z) });

// Only the bones are used. The guests' shapes are drawn together.
function skeleton()
{
    const hood  = new Hood(NOTHING);
    const bones = new Set([hood.body, hood.head, ...hood.arms, ...hood.legs]);

    for (const bone of [hood, ...bones])
    {
        bone.remove(...bone.children.filter(child => !bones.has(child as typeof hood.body)));
    }

    return hood;
}

function dressed(hood: Hood, guest: Guest): Piece[]
{
    const { head, coat }  = guest;
    const { skin }        = HEADS[head];
    const { body, arms }  = hood;
    const [left, right]   = arms;
    const pieces: Piece[] = [
        { model: FISH, part: 'coat', bone: body, colour: coat, hasShadow: true },
        { model: FISH, part: 'shirt', bone: body },
        { model: FISH, part: head, bone: hood.head, hasShadow: true },
        { model: FISH, part: 'sleeveLeft', bone: left, colour: coat, hasShadow: true },
        { model: FISH, part: 'sleeveRight', bone: right, colour: coat, hasShadow: true },
        { model: FISH, part: 'handLeft', bone: left, colour: skin, hasShadow: true },
        { model: FISH, part: 'handRight', bone: right, colour: skin, hasShadow: true },
    ];

    return [...pieces, ...jewels(hood, guest), ...hatOn(hood, guest)];
}

function jewels(hood: Hood, { hasPearls, monocle }: Guest)
{
    const pieces: Piece[] = [];

    if (hasPearls)
    {
        pieces.push({ model: EXTRAS, part: 'pearls', bone: hood.body, offset: raised(NECK) });
    }

    if (monocle)
    {
        const { x, y, z } = monocle;
        pieces.push({ model: EXTRAS, part: 'monocle', bone: hood.head, offset: new Matrix4().makeTranslation(x, y, z) });
    }

    return pieces;
}

const RIBBON: Record<Hat['shape'], string | null> = { fedora: 'fedoraBand', cloche: 'clocheFlower', cap: null };

function hatOn({ head: bone }: Hood, { head, hat }: Guest)
{
    if (!hat)
    {
        return [];
    }

    const offset          = new Matrix4().makeTranslation(0, HEADS[head].hatY, HAT_BACK);
    const ribbon          = RIBBON[hat.shape];
    const pieces: Piece[] = [{ model: EXTRAS, part: hat.shape, bone, offset, colour: hat.colour }];

    if (ribbon)
    {
        pieces.push({ model: EXTRAS, part: ribbon, bone, offset, colour: hat.band });
    }

    return pieces;
}

const raised = (y: number) => new Matrix4().makeTranslation(0, y, 0);
