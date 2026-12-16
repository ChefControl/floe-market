import type { StageN } from './floorPlan';
import type { UnlockId } from './upgradePlan';

export const FISH_PRICE  = { walk: 4, sled: 6 };
export const SUSHI_PRICE = { plate: 300, box: 350 };

export const PREMIUM = 1.6;

export type ModId = 'fillets' | 'marketing' | 'training' | 'specials' | 'promo' | 'crew' | 'fertilizer' | 'bowls' | 'street' | 'cellarcrew';

export interface Mod {
    id:    ModId;
    stage: StageN;
    kind:  'price' | 'customers' | 'speed' | 'growth';

    shed?:  boolean;
    // On sale only once this is bought: crew training needs a crew to train.
    needs?: UnlockId;
    icon:   string;
    name:   string;

    what: string;

    levels?: string[];

    per:  number;
    add?: boolean;

    cost: number;
    step: number;

    max?: number;
}

export const MODS: Mod[] = [
    { id: 'fillets', stage: 1, kind: 'price', icon: '🐟', name: 'Fine fillets', what: 'Fish sells for more', per: 1.25, cost: 40, step: 1.6 },
    {
        id:     'marketing', stage:  1, kind:   'customers', icon:   '📣', name:   'Marketing', what:   'More customers, and longer queues',
        levels: ['Posters', 'Flyers', 'Radio ad', 'Social media', 'Billboard', 'Food blogger', 'Newspaper', 'TV ad'],
        per:    1.2, cost:   60, step:   1.75, max:    8,
    },
    { id: 'training', stage: 1, kind: 'speed', icon: '💪', name: 'Crew training', what: 'Fishing, chopping and the runners go faster', needs: 'runner', per: 1.15, cost: 80, step: 1.75, max: 8 },
    { id: 'specials', stage: 2, kind: 'price', icon: '🍣', name: "Chef's specials", what: 'Sushi sells for more', per: 1.25, cost: 5000, step: 1.6 },
    {
        id:     'promo', stage:  2, kind:   'customers', icon:   '📣', name:   'Marketing', what:   'More diners and drivers',
        levels: ['Menu boards', 'Lantern signs', 'Social media', 'Food critic', 'Magazine', 'Cooking show', 'Gourmet guide', 'World famous'],
        per:    1.2, cost:   8000, step:   1.75, max:    8,
    },
    { id: 'crew', stage: 2, kind: 'speed', icon: '🧑‍🍳', name: 'Kitchen crew', what: 'Chefs, the runners and the farm work faster', per: 1.15, cost: 10000, step: 1.75, max: 8 },

    {
        id:     'fertilizer', stage:  2, kind:   'growth', shed:   true, icon:   '🌿', name:   'Rice fertilizer', what:   'Rice ripens faster on the terraces',
        levels: ['Compost', 'Fish meal', 'Spring minerals'],
        per:    1.5, cost:   200_000, step:   2, max:    3,
    },

    { id: 'bowls', stage: 3, kind: 'price', icon: '🏷️', name: 'Pricier bowls', what: 'Each level adds 25% of a bowl\'s base price', per: 1.25, cost: 30_000, step: 1.6, add: true, max: 8 },
    {
        id:     'street', stage:  3, kind:   'customers', icon:   '🔨', name:   'Fix up the arena', what:   'Each level fixes the arena up, and more fans come',
        // (named for how the arena's dressed up as the word gets round: cellarLooks.ts)
        levels: ['Scrap walls', 'Sawdust & pallets', 'Fixed up', 'Banners', 'Stone floor', 'Panelled hall', 'Purple seats', 'Tournament dohyo'],
        per:    1.105, cost:   20_000, step:   1.75, max:    8,
    },
    {
        id:     'cellarcrew', stage:  3, kind:   'speed', icon:   '🧑‍🍳', name:   'Cellar crew', what:   'Hires walk and work faster',
        levels: ['Rags', 'Work clothes', 'Plaster walls', 'Crest hangings', 'Warm lamps', 'Chef whites', 'Stone floor', 'Panelled hall'],
        per:    1.12, cost:   150_000, step:   1.45, max:    8,
    },
];
export const MOD = Object.fromEntries(MODS.map(mod => [mod.id, mod])) as Record<ModId, Mod>;

// How many levels of each have been bought.
export type Mods = Record<ModId, number>;

export const newMods = (): Mods => ({ fillets: 0, marketing: 0, training: 0, specials: 0, promo: 0, crew: 0, fertilizer: 0, bowls: 0, street: 0, cellarcrew: 0 });

export const boostOf = (mods: Mods, id: ModId) => (MOD[id].add ? 1 + (MOD[id].per - 1) * mods[id] : MOD[id].per ** mods[id]);

// The next level's price, or null when there are no more.
export const nextCost = (mods: Mods, id: ModId) =>
{
    const mod = MOD[id];

    return mod.max !== undefined && mods[id] >= mod.max ? null : Math.round(mod.cost * mod.step ** mods[id]);
};

export const priced = (base: number, factor: number) => Math.round(base * factor);
