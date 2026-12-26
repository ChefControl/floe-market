import { apart, dice } from '../kit';
import { copyIn, copyOf, partOf, type Solid } from '../models';

const LUCK = 0x41CE;

// What every clump of rice is drawn with, so that all of them take a few calls together (src/pooled.ts).
export const clump = apart(() =>
{
    const model  = copyOf('riceClump');
    const stalks = partOf(model, 'stalks') as Solid;
    const heads  = partOf(model, 'heads') as Solid;

    return {
        stalks:  stalks.geometry,
        // Low and Potato draw plainer stalks.
        low:     (partOf(model, 'low') as Solid).geometry,
        heads:   heads.geometry,
        growing: stalks.material,
        ripe:    (partOf(copyIn('riceClump', 'ripe'), 'stalks') as Solid).material,
        grain:   heads.material,
    };
}, dice(LUCK));
