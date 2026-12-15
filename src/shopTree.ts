import { BOSSES, currentFight, PRACTICE, practiceDue } from './fight';
import type { Tile, UnlockId } from './unlocks';

export interface Gate { face: string; name: string }

export const GATES: Gate[] = [{ face: '🏁', name: 'Start' }, { face: PRACTICE.face, name: 'Practice' }, ...BOSSES.map(boss => ({ face: boss.face, name: boss.name }))];

export const gateOpen = (group: number) => group === 0 || (group === 1 ? !practiceDue() : currentFight().beaten >= group - 1);

export const gateOf = (tile: Tile) =>
{
    const chooseGateOf = () =>
    {
        if (tile.spar)
        {
            return 1;
        }

        if (tile.beat)
        {
            return tile.beat + 1;
        }

        return 0;
    };

    return (chooseGateOf());
};

export const LEVELS_A_BOSS = 2;

export const levelGate = (count: number) => Math.ceil(count / LEVELS_A_BOSS) + 1;

export const nextGate = () =>
{
    const group = GATES.findIndex((_, i) => !gateOpen(i));

    return group < 0 ? GATES.length : group;
};

export type Lane = 'rice' | 'fish' | 'mush' | 'hearth' | 'venue';

export const LANES: { id: Lane; icon: string; name: string }[] = [
    { id: 'rice', icon: '🍚', name: 'Rice' }, { id: 'fish', icon: '🐟', name: 'Fish' }, { id: 'mush', icon: '🍄', name: 'Grow' },
    { id: 'hearth', icon: '🍲', name: 'Hearth' }, { id: 'venue', icon: '🏮', name: 'Venue' },
];

export interface Place {

    lane?: Lane;

    sub?: number;

    from?: UnlockId;

    label?: string;
}

export const PLACES: Partial<Record<UnlockId, Place>> = {
    rack:      { lane: 'rice', label: 'Drying rack' }, washer:    { lane: 'rice', from: 'rack' }, steam:     { lane: 'rice', from: 'washer' },
    barrel:    { lane: 'fish', label: 'Salt barrel' }, salter:    { lane: 'fish', from: 'barrel' }, smoke:     { lane: 'fish', from: 'salter' },
    bed:       { lane: 'mush', label: 'Mushroom bed' }, picker:    { lane: 'mush', sub: 1, from: 'bed' }, shelves:   { lane: 'mush', from: 'picker', label: 'Glowing shelves' },
    attendant: { lane: 'hearth' }, slide:     { lane: 'hearth', sub: 1, from: 'attendant' }, cook:      { lane: 'hearth', from: 'attendant' }, fastslide: { lane: 'hearth', sub: 1, from: 'slide', label: 'Faster belt' },
    // (Mama Moray's and her hall a row of their own, so no link crosses a node on its way)
    mama:      { lane: 'hearth', sub: 2, from: 'slide', label: "Mama Moray's" }, hall:      { lane: 'hearth', sub: 2, from: 'mama', label: "Mama's hall" },
    tier1:     { lane: 'venue', label: 'Back-Alley Ring' }, tier2:     { lane: 'venue', from: 'tier1', label: 'Underground Arena' }, tier3:     { lane: 'venue', from: 'tier2', label: 'Grand Hall Below' },
    buyout:    { label: 'Buy him out' },
};
