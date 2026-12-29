import { type Material, MeshLambertMaterial, type Object3D } from 'three';
import { BANNERS, onBack } from '../cellarMaterials';
import { withoutShadow } from '../cellarWalls/pieces';
import { TUNNELS } from '../ecs/cellarPlan';
import { copyIn, copyOf, partOf, without } from '../models';
import { placed, still } from '../models/places';
import { type Cells, written } from '../models/words';
import { canvasTex, MINCHO } from '../render';

const ON_THE_CLADDING = 0.02;
const BANNER_Y        = 3.05;
const SCROLL_Y        = 5.2;
// The scroll lies beside the banner in the model, so it's taken back by as much.
const SCROLL_ASIDE = 1.2;

const INKS   = { black: '#1E1A18', white: '#F4F1EA', gold: '#F2D06B' };
const COLUMN = { width: 64, height: 262 };

type Ink = keyof typeof INKS;
interface Cloth { model: () => Object3D; ink: Ink }

export const PLAIN: Cloth[] = [
    { model: () => copyOf('crestBanner'), ink: 'black' },
    { model: () => copyIn('crestBanner', 'indigo'), ink: 'white' },
];

export const FINE: Cloth[] = [
    { model: () => copyIn('crestBanner', 'plum'), ink: 'gold' },
    { model: () => copyIn('crestBanner', 'purple'), ink: 'white' },
];

let letters: Material | null = null;

// Along the arena's two tall walls, the two cloths by turns.
export const banners = (cloths: Cloth[]) => withoutShadow(still(BANNERS.map((_, i) => bannerAt(i, cloths[i % cloths.length]))));

function bannerAt(i: number, { model, ink }: Cloth)
{
    const { side, a }     = BANNERS[i];
    const [x, y, z, turn] = onBack({ side, first2: a, y: BANNER_Y, out: ON_THE_CLADDING });
    const banner          = without(model(), 'scroll', 'scrollWords');
    letters ??= new MeshLambertMaterial({ map: lettersPicture(), transparent: true, depthWrite: false });
    written(partOf(banner, 'bannerWords'), letters, cellOf(ink));

    return placed(banner, { x, y, z, turn });
}

const cellOf = (ink: Ink): Cells => ({ first: Object.keys(INKS).indexOf(ink), across: Object.keys(INKS).length, down: 1 });

// Sumo, down a banner, once in each ink.
function lettersPicture()
{
    const inks = Object.values(INKS);

    return canvasTex(COLUMN.width * inks.length, COLUMN.height, context =>
    {
        context.textAlign = 'center';
        context.textBaseline = 'middle';

        for (const [i, ink] of inks.entries())
        {
            const x = COLUMN.width * (i + 0.5);
            context.fillStyle = ink;
            context.font = `800 58px ${MINCHO}`;
            context.fillText('相', x, 52);
            context.fillText('撲', x, 130);
            context.font = `800 28px ${MINCHO}`;
            context.fillText('撲', x, 214);
        }
    }).tex;
}

// Over the way in on the north side.
export function scroll()
{
    const tunnel    = TUNNELS.find(({ side }) => side === 'n')!;
    const [x, y, z] = onBack({ side: 'n', first2: tunnel.at, y: SCROLL_Y, out: ON_THE_CLADDING });
    const model     = placed(without(copyOf('crestBanner'), 'banner', 'bannerWords'), { x: x - SCROLL_ASIDE, y, z });
    written(partOf(model, 'scrollWords'), new MeshLambertMaterial({ map: scrollPicture(), transparent: true, depthWrite: false }));

    return withoutShadow(still([model]));
}

function scrollPicture()
{
    return canvasTex(120, 200, (context, width, height) =>
    {
        context.fillStyle = INKS.black;
        context.font = `800 76px ${MINCHO}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText('相', width / 2, height * 0.28);
        context.fillText('撲', width / 2, height * 0.72);
    }).tex;
}
