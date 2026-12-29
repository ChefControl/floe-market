import { type Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { CY } from '../cellarFloor';
import { copyOf, partOf } from '../models';
import { placed, type Spot, still } from '../models/places';
import { written } from '../models/words';
import { canvasTex, FONT, MINCHO } from '../render';
import { unshaded } from './curtains';
import { withoutShadow } from './pieces';

const MAMAS_AT     = { x: -1.3, y: CY + 1.97, z: 7.83 };
const SHOP_DOOR_AT = { x: 6.6, y: CY + 1.89, z: 7.76 };
// The long one lies beside the short one in the model, so it's taken back by as much.
const LONG_ASIDE   = 2.2;
const SHOP_BACK_AT = { x: 6.3 - LONG_ASIDE, y: CY + 1.93, z: 12.03 };

const CREAM = '#F4F1EA';
const FADED = '#928E84';
const RED   = '#B0202E';

interface Written { part: string; words: string[]; ink: string; size: number; font: string; cell: [width: number, height: number] }

const NAME: Omit<Written, 'ink'>     = { part: 'norenWords', words: ['ちゃんこ'], size: 56, font: MINCHO, cell: [256, 64] };
const OPEN: Written                  = { part: 'openWords', words: ['OPEN'], ink: RED, size: 44, font: FONT, cell: [128, 42] };
const COOKWARE: Omit<Written, 'ink'> = { part: 'longWords', words: ['道', '具'], size: 60, font: FONT, cell: [72, 72] };

// Across the way in from the arena: torn, torn with a sign that she's open, and whole.
export const mamasCurtains = () => [
    curtain({ name: 'chankoNoren', spot: MAMAS_AT, cloths: ['torn'], writing: [{ ...NAME, ink: FADED }] }),
    curtain({ name: 'chankoNoren', spot: MAMAS_AT, cloths: ['torn', 'openSign'], writing: [{ ...NAME, ink: FADED }, OPEN] }),
    curtain({ name: 'chankoNoren', spot: MAMAS_AT, cloths: ['whole'], writing: [{ ...NAME, ink: CREAM }] }),
];

// Over the cookware shop's back door, to the restaurant: torn, and whole.
export const shopBackCurtains = () => [
    curtain({ name: 'shopNoren', spot: SHOP_BACK_AT, cloths: ['longTorn'], writing: [{ ...COOKWARE, ink: FADED }] }),
    curtain({ name: 'shopNoren', spot: SHOP_BACK_AT, cloths: ['longWhole'], writing: [{ ...COOKWARE, ink: CREAM }] }),
];

export const shopDoorCurtain = () => unshaded(curtain({ name: 'shopNoren', spot: SHOP_DOOR_AT, cloths: ['short'], writing: [{ ...COOKWARE, part: 'shortWords', ink: CREAM }] }));

interface Curtain { name: string; spot: Spot; cloths: string[]; writing: Written[] }

function curtain({ name, spot, cloths, writing }: Curtain)
{
    const model = copyOf(name);
    const kept  = [...cloths.map(cloth => partOf(model, cloth)), ...writing.map(words => writtenOn(model, words))];
    model.clear();
    model.add(...kept);

    return withoutShadow(still([placed(model, spot)]));
}

function writtenOn(model: Object3D, { part, ...words }: Written): Mesh
{
    const ink = new MeshLambertMaterial({ map: pictureOf(words), transparent: true, depthWrite: false });

    return written(partOf(model, part), ink, { first: 0, across: words.words.length, down: 1 });
}

function pictureOf({ words, ink, size, font, cell: [width, height] }: Omit<Written, 'part'>)
{
    return canvasTex(width * words.length, height, context =>
    {
        context.fillStyle = ink;
        context.font = `800 ${size}px ${font}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        for (const [i, word] of words.entries())
        {
            context.fillText(word, width * (i + 0.5), height / 2 + 3);
        }
    }).tex;
}
