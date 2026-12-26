import { Group } from 'three';
import { dice, quietly } from '../kit';
import { KIOSK_BOOTH, KIOSK_Z } from '../layout';
import { copyOf, joined, partOf, without } from '../models';
import { placed, still } from '../models/places';
import type { XZ } from '../util';
import { GLOW, lightUp } from './glow';
import { piece } from './piece';
import { roofSide } from './roof';
import { signWords } from './words';

const LUCK = 0x7A6E;

export const KIOSK = { x: 12.2, z: KIOSK_Z, len: KIOSK_BOOTH.z1 - KIOSK_BOOTH.z0 - 0.3 };

const SIGN   = { x: 1.51, y: 2.42, z: 0, turn: Math.PI / 2 };
const CLOSED = { x: 0, y: 1.1, z: KIOSK_BOOTH.z1 - KIOSK_Z };
const SHUT   = { text: 'Closed', colour: '#FFF4E6', width: 1.4, height: 0.5, size: 0.4, sharp: 512 };
const WORDS  = { text: 'Takeout', colour: '#FFF4E6', width: 1.66, height: 0.34, size: 0.26, sharp: 256 };
const UNDER  = { x: 5.5, north: 1, south: 12 };
const isNear = ({ x, z }: XZ) => x > UNDER.x && z > UNDER.north && z < UNDER.south;

// Half built till it's bought: then the roof and its sign go on, and the closed sign goes.
export const kiosk      = piece(11.4, KIOSK.z);
export const kioskRoof  = new Group();
export const closedSign = quietly(() => placed(board('closedSign', SHUT), CLOSED));

quietly(() =>
{
    const model = copyOf('takeoutKiosk');
    lightUp([partOf(model, 'paper')], GLOW.shoji);
    kioskRoof.add(...roofSide({ tiles: partOf(model, 'roof'), snow: partOf(model, 'snow'), isNear }));
    kioskRoof.add(placed(board('takeoutSign', WORDS), SIGN));
    kiosk.add(joined(without(model, 'roof', 'snow')), kioskRoof, closedSign);
}, dice(LUCK));

function board(name: string, written: typeof WORDS): Group
{
    const model = copyOf(name);
    const words = signWords(partOf(model, 'panel'), written);

    return still([model]).add(words);
}
