import type { Beast } from './creatures/beast';
import { catfish } from './creatures/catfish';
import { crab } from './creatures/crab';
import { octopus } from './creatures/octopus';
import { puffer } from './creatures/puffer';
import { shark } from './creatures/shark';
import type { Monster } from './ecs/cellarNumbers';
import type { RikishiModel } from './rikishi';

export type Kind = Monster;

interface Creature {
    model: string;
    // What he weighs, and how much wider than a man's his shoulders are.
    kg:    number;
    broad: number;
    grow(body: RikishiModel): Beast;
}

export const BEASTS: Record<Kind, Creature> = {
    octopus: { model: 'octopusBoss', kg: 160, broad: 0, grow: octopus },
    crab:    { model: 'crabBoss', kg: 168, broad: 0.14, grow: crab },
    catfish: { model: 'catfishBoss', kg: 200, broad: 0.13, grow: catfish },
    shark:   { model: 'sharkBoss', kg: 200, broad: 0.15, grow: shark },
    puffer:  { model: 'pufferBoss', kg: 200, broad: 0.06, grow: puffer },
};

// What each one shouts when his slap lands (on High, as the other words).
export const SLAPS: Record<Kind, string[]> = {
    octopus: ['SPLAT!', 'SLAP!', 'THWAP!'], crab:    ['SNIP!', 'CLACK!', 'SNAP!'], catfish: ['SPLOP!', 'SLAP!', 'GLORP!'],
    shark:   ['CHOMP!', 'SLAP!', 'CHOMP!'], puffer:  ['PAF!', 'POMF!', 'WHAP!'],
};
