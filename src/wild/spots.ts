import saved from './spots.json';

export const GRASSES = ['grassLeafy1', 'grassLeafy2', 'grassLeafy3', 'grassLeafy4', 'grassSlim1', 'grassSlim2', 'grassSlim3', 'grassSlim4'];
export const SASAS   = ['sasa1', 'sasa2', 'sasa3'];
export const ROSES   = ['roseBush1', 'roseBush2', 'roseBush3'];

// The file holds whole hundredths, five numbers a plant: x, z, size, turn, light.
const NUMBERS    = 5;
const HUNDREDTHS = 100;

export interface Plant { x: number; z: number; size: number; turn: number; light: number }

export function plantsOf(name: string)
{
    const numbers         = (saved as Record<string, number[]>)[name];
    const plants: Plant[] = [];

    for (let i = 0; i < numbers.length; i += NUMBERS)
    {
        const [x, z, size, turn, light] = numbers.slice(i, i + NUMBERS).map(number => number / HUNDREDTHS);
        plants.push({ x, z, size, turn, light });
    }

    return plants;
}
