import { Group } from 'three';
import { cellar, CY } from './cellar';
import { CHIP_SPOT, MAMA_CHIPS } from './ecs/cellarPlan';
import { tokensFor, TOKENS_SHOWN } from './ecs/chips';
import { currentFight, type Pile } from './fight';
import { fly } from './holder';
import { headless } from './headless';
import { CHIP_H, newChip } from './items';
import { quietly } from './kit';
import { player } from './player';
import { scene } from './render';
import { coin } from './sfx';
import { V, type XZ } from './util';
import { simulation } from './simulation';

export const PILE_AT: Record<Pile, XZ & { y: number }> = {
    bar:  { ...CHIP_SPOT, y: CY },
    mama: { ...MAMA_CHIPS, y: CY },
};
const STACK = 8;

const PITCH  = 0.24;
const TOWERS = Array.from({ length: TOKENS_SHOWN / STACK }, (_, time): [number, number] =>
    [(time % 3 - 1) * PITCH, (Math.floor(time / 3) - 1) * PITCH]);
const gold = (time: number) => time % 2 === 1;

const piles = quietly(() => Object.fromEntries((Object.keys(PILE_AT) as Pile[]).map(pile =>
{
    const at    = PILE_AT[pile];
    const group = new Group();
    group.position.set(at.x, at.y, at.z);
    // (straight towers, every chip's puffer facing the same way)
    const tokens = TOWERS.flatMap(([x, z], index) => Array.from({ length: STACK }, (_, i) =>
    {
        const mesh = newChip(gold(index));
        mesh.position.set(x, CHIP_H / 2 + i * CHIP_H, z);
        mesh.castShadow = true;
        mesh.visible = false;
        group.add(mesh);

        return mesh;
    }));
    cellar.add(group);

    return [pile, { g: group, tokens, shown: -1 }];
}))) as Record<Pile, { g: Group; tokens: ReturnType<typeof newChip>[]; shown: number }>;

const { watch } = simulation.cellar;

// A chip off the top, up into their hands.
watch.scooped = (pile, taken) =>
{
    if (headless.on)
    {
        return;
    }

    const i    = Math.max(0, tokensFor(currentFight().piles[pile] + taken) - 1);
    const mesh = quietly(() => newChip(gold(Math.floor(i / STACK))));
    piles[pile].tokens[i].getWorldPosition(mesh.position);
    scene.add(mesh);
    const pos = player.g.position;
    fly({ object: mesh, toFn:   () => V(pos.x, pos.y + 0.75, pos.z), dur:    0.22, arc:    0.6, done:   () =>
    {
        scene.remove(mesh);
        coin();
    } });
};

export function updPiles()
{
    for (const pile of Object.keys(piles) as Pile[])
    {
        const position2 = piles[pile];
        const count     = tokensFor(currentFight().piles[pile]);

        if (count === position2.shown)
        {
            continue;
        }

        position2.shown = count;
        position2.tokens.forEach((mesh, i) =>
        {
            mesh.visible = i < count;
        });
    }
}

export const pilesNow = () => ({ bar: currentFight().piles.bar, mama: currentFight().piles.mama, tokens: { bar: tokensFor(currentFight().piles.bar), mama: tokensFor(currentFight().piles.mama) } });
