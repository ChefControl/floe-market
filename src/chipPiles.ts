import { Group } from 'three';
import { cellar, CY } from './cellar';
import { CHIP_SPOT, MAMA_CHIPS } from './ecs/cellarPlan';
import { CHIP, currentFight, type Pile } from './fight';
import { fly } from './holder';
import { headless } from './headless';
import { CHIP_H, newChip } from './items';
import { quietly } from './kit';
import { player } from './player';
import { scene } from './render';
import { coin } from './sfx';
import { d2xz, V, type XZ } from './util';
import { addMoney } from './wallet';
import { simulation } from './simulation';

const SCOOP_THRESHOLD = 1e-6;

export const PILE_AT: Record<Pile, XZ & { y: number }> = {
    bar:  { ...CHIP_SPOT, y: CY },
    mama: { ...MAMA_CHIPS, y: CY },
};
export const PILE_REACH = 1.5;

const TOKEN = 2;
const STACK = 8;

const PITCH  = 0.24;
const TOWERS = Array.from({ length: 9 }, (_, time): [number, number] =>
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

const tokensFor = (chips: number) => (chips > 0 ? Math.min(TOWERS.length * STACK, Math.ceil(chips / TOKEN)) : 0);
// Chips scooped up from each pile since the page opened (the tutorial's lessons in collecting them).
export const scooped: Record<Pile, number> = { bar: 0, mama: 0 };

export function pileUp(pile: Pile, chips: number)
{
    if (chips > 0)
    {
        currentFight().piles[pile] += chips;
    }
}

const { wait } = simulation.hands;

export function scoop(point: XZ, dt: number)
{
    for (const pile of Object.keys(PILE_AT) as Pile[])
    {
        const at = PILE_AT[pile];

        if (currentFight().piles[pile] <= 0 || d2xz(point, at) >= PILE_REACH * PILE_REACH)
        {
            continue;
        }

        wait.cash -= dt;

        const addPiles = () =>
        {
            while (wait.cash <= 0 && currentFight().piles[pile] > 0)
            {
                wait.cash += 0.025;
                const take = Math.min(currentFight().piles[pile], Math.max(TOKEN, currentFight().piles[pile] / tokensFor(currentFight().piles[pile])));
                currentFight().piles[pile] = currentFight().piles[pile] - take < SCOOP_THRESHOLD ? 0 : currentFight().piles[pile] - take;
                scooped[pile] += take;
                addMoney(Math.round(take * CHIP));

                if (headless.on)
                {
                    continue;
                }

                // (a chip off the top, up into their hands)
                const i    = Math.max(0, tokensFor(currentFight().piles[pile] + take) - 1);
                const mesh = quietly(() => newChip(gold(Math.floor(i / STACK))));
                piles[pile].tokens[i].getWorldPosition(mesh.position);
                scene.add(mesh);
                const pos = player.g.position;
                fly({ object: mesh, toFn:   () => V(pos.x, pos.y + 0.75, pos.z), dur:    0.22, arc:    0.6, done:   () =>
                {
                    scene.remove(mesh);
                    coin();
                } });
            }
        };

        addPiles();

        if (wait.cash < 0)
        {
            wait.cash = 0;
        }
    }
}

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
