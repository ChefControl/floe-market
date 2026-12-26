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
const WORDS  = { text: 'Takeout', colour: '#FFF4E6', width: 1.66, height: 0.34, size: 0.26, sharp: 256 };
const UNDER  = { x: 5.5, north: 1, south: 12 };
const isNear = ({ x, z }: XZ) => x > UNDER.x && z > UNDER.north && z < UNDER.south;

export const kiosk = piece(11.4, KIOSK.z);

quietly(() =>
{
    const model = copyOf('takeoutKiosk');
    lightUp([partOf(model, 'paper')], GLOW.shoji);
    kiosk.add(...roofSide({ tiles: partOf(model, 'roof'), snow: partOf(model, 'snow'), isNear }));
    kiosk.add(joined(without(model, 'roof', 'snow')), placed(sign(), SIGN));
}, dice(LUCK));

function sign(): Group
{
    const board = copyOf('takeoutSign');
    const words = signWords(partOf(board, 'panel'), WORDS);

    return still([board]).add(words);
}
