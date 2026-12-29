import { CY, WALL } from '../cellar';
import { withoutShadow } from '../cellarWalls/pieces';
import { quietly } from '../kit';
import { RESTO, WING } from '../layout';
import { copyOf } from '../models';
import { placed, type Spot, standing } from '../models/places';
import { joinedPieces, pieceAt, QUARTER } from './pieces';
import { menu, writeOn } from './words';

interface Photo { part: string; spot: Spot; scale?: number }

const OVER_COUNTER = { y: CY + WALL + 0.4, z: 7.56 };
const ON_WING      = { y: CY + 0.72, z: WING.z0 - 0.222 };

const PHOTOS: Photo[] = [
    { part: 'tall', spot: { x: -0.225, ...OVER_COUNTER } },
    { part: 'tall', spot: { x: 2.28, ...OVER_COUNTER }, scale: 0.88 },
    { part: 'portrait', spot: { x: -2.925, y: CY + 0.72, z: 9.3, turn: QUARTER } },
    { part: 'wideA', spot: { x: 4.6, ...ON_WING } },
    { part: 'wideB', spot: { x: 7.6, ...ON_WING } },
    { part: 'wideA', spot: { x: 8.6, ...ON_WING } },
    { part: 'wideB', spot: { x: 9.8, ...ON_WING } },
];

const BANNER_Y = CY + 1.18;

// Between the red lanterns.
const BANNERS: Spot[] = [
    ...[4.86, 7.34, 8.99].map(x => ({ x, y: BANNER_Y, z: WING.z0 - 0.3 })),
    ...[8.68, 11.16].map(z => ({ x: RESTO.x0 - 0.1, y: BANNER_Y, z, turn: QUARTER })),
];

const MENU: Spot = { x: -2.48, y: CY, z: 8.35, turn: 0.55 };

export const familyPhotos = () => withoutShadow(joinedPieces(() => PHOTOS.map(hung)));

function hung({ part, spot, scale = 1 }: Photo)
{
    const photo = pieceAt({ name: 'familyPhoto', part }, spot);
    photo.scale.setScalar(scale);

    return photo;
}

export const fishBanners = () => standing('fishBanner', BANNERS);

export const menuStand = () => quietly(() => placed(writeOn(copyOf('chankoMenuStand'), menu()), MENU));
