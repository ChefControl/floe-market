// The noise the sea's shader is made of: two soft clouds (red, green), and rounded cells by how near their edge is (blue) and their middle (alpha).
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';
import { apart, dice } from '../kit';

const SIZE    = 128;
const FULL    = 255;
const LUCK    = 0x5EA71;
const OCTAVES = [{ cells: 4, weight: 0.6 }, { cells: 8, weight: 0.28 }, { cells: 16, weight: 0.12 }];
const CELLS   = 7;
const LOOSE   = 0.8;
const EVEN    = 1.5;

export const seaTile = apart(makeTile, dice(LUCK));

function makeTile()
{
    const red    = cloud();
    const green  = cloud();
    const cells  = roundedCells();
    const pixels = new Uint8Array(SIZE * SIZE * 4);

    for (let row = 0; row < SIZE; row++)
    {
        for (let column = 0; column < SIZE; column++)
        {
            const x             = column / SIZE;
            const y             = row / SIZE;
            const { edge, mid } = cells(x, y);
            pixels.set([red(x, y), green(x, y), edge, mid].map(byte), (row * SIZE + column) * 4);
        }
    }

    return repeating(pixels, SIZE);
}

function byte(value: number)
{
    return Math.round(Math.max(0, Math.min(1, value)) * FULL);
}

export function repeating(pixels: Uint8Array, size: number)
{
    const picture = new DataTexture(pixels, size, size, RGBAFormat);
    picture.wrapS = picture.wrapT = RepeatWrapping;
    picture.magFilter = LinearFilter;
    picture.minFilter = LinearMipmapLinearFilter;
    picture.generateMipmaps = true;
    picture.needsUpdate = true;

    return picture;
}

type Field = (x: number, y: number) => number;

// Clouds that run on over the tile's edges, spread out to use the whole of 0 to 1.
function cloud(): Field
{
    const layers = OCTAVES.map(({ cells, weight }) => ({ at: lattice(cells), weight }));

    return (x, y) =>
    {
        let total = 0;

        for (const { at, weight } of layers)
        {
            total += at(x, y) * weight;
        }

        return (total - 0.5) * EVEN + 0.5;
    };
}

function lattice(cells: number): Field
{
    const values = Array.from({ length: cells * cells }, () => Math.random());
    const value  = (column: number, row: number) => values[(row % cells) * cells + column % cells];
    const ease   = (part: number) => part * part * (3 - 2 * part);
    const blend  = (first: number, second: number, part: number) => first + (second - first) * part;

    return (x, y) =>
    {
        const column = Math.floor(x * cells);
        const row    = Math.floor(y * cells);
        const right  = ease(x * cells - column);
        const down   = ease(y * cells - row);
        const upper  = blend(value(column, row), value(column + 1, row), right);
        const lower  = blend(value(column, row + 1), value(column + 1, row + 1), right);

        return blend(upper, lower, down);
    };
}

function roundedCells()
{
    const middles = Array.from({ length: CELLS * CELLS }, () => ({ x: 0.5 + (Math.random() - 0.5) * LOOSE, y: 0.5 + (Math.random() - 0.5) * LOOSE }));

    return (x: number, y: number) =>
    {
        const column = Math.floor(x * CELLS);
        const row    = Math.floor(y * CELLS);
        let nearest  = Infinity;
        let second   = Infinity;

        for (let i = column - 1; i <= column + 1; i++)
        {
            for (let j = row - 1; j <= row + 1; j++)
            {
                const middle = middles[((j + CELLS) % CELLS) * CELLS + (i + CELLS) % CELLS];
                const away   = Math.hypot(i + middle.x - x * CELLS, j + middle.y - y * CELLS);
                second = Math.min(second, Math.max(away, nearest));
                nearest = Math.min(nearest, away);
            }
        }

        return { edge: second - nearest, mid: nearest };
    };
}
