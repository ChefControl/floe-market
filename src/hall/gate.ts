import { dice, quietly } from '../kit';
import { HALL_BOX } from '../layout';
import { copyOf, partOf } from '../models';
import { placed, standing, still } from '../models/places';
import { type Hung, lanterns } from './lanterns';
import { piece } from './piece';
import { clothWords, signWords } from './words';

const LUCK = 0x6A7E;

const SIGN  = { text: '鮨  Floe Sushi', colour: '#FFF4E6', width: 3.1, height: 0.6, size: 0.4, sharp: 512 };
const CLOTH = { colour: '#F7F1E3', width: 0.8, height: 0.62, size: 0.56, sharp: 128 };

const BIG: Hung[] = [{ x: -3.15, y: 2.55, z: 0.3, paint: 'red', size: 2.625 }, { x: 3.15, y: 2.55, z: 0.3, paint: 'red', size: 2.625 }];

export const gate = piece(0, HALL_BOX.z1 + 0.4);

quietly(() =>
{
    gate.add(standing('sushiGate'), placed(curtain(), { x: 0, y: 3.03, z: 0 }), placed(nameBoard(), { x: 0, y: 3.42, z: 0.255 }), lanterns(BIG));
}, dice(LUCK));

function nameBoard()
{
    const board = copyOf('sushiGateSign');
    const words = signWords(partOf(board, 'panel'), SIGN);

    return still([board]).add(words);
}

function curtain()
{
    const noren = copyOf('gateNoren');
    const left  = clothWords(partOf(noren, 'wordLeft'), { ...CLOTH, text: 'す' });
    const right = clothWords(partOf(noren, 'wordRight'), { ...CLOTH, text: 'し' });

    return still([noren]).add(left, right);
}
