// Every upgrade the player can buy: what it costs, where its tile lies, and what it waits for.
import { BOSSES, BUYOUT, CHIP, FAST_BEAT, FAST_COST, FAST_SLIDE, HALL_COST, HALL_SHARE, HIRES, MACH, MACH_COST, MAMA_BEAT, MAMA_COST, RESTO_SHARE, SLIDE, SLIDE_BEAT, SLIDE_COST, TIER_BEAT, TIER_COST, TIERS, UPS } from './cellarNumbers';
import { ROOM_MENUS, type Ing, type MenuRoom } from './cellarPlan';
import { CELLAR_Y, GAMES, HATCH_AT, TERRACES, type StageN } from './floorPlan';

export type UnlockId =
  | 'pack' | 'turret' | 'roulette' | 'runner' | 'boots' | 'sled' | 'runner2' | 'net' | 'runner3' | 'sushi'
  | 'paddy' | 'seats' | 'chef' | 'farmer' | 'porter' | 'plot2' | 'tables' | 'chef3' | 'tables2' | 'plot3' | 'kiosk'
  | 'premium' | 'korki' | 'blackjack' | 'slots'
  | 'dohyo' | 'rack' | 'barrel' | 'bed' | 'washer' | 'salter' | 'picker' | 'cook' | 'attendant' | 'steam' | 'smoke' | 'shelves'
  | 'slide' | 'fastslide' | 'mama' | 'hall' | 'tier1' | 'tier2' | 'tier3' | 'buyout';

export interface UpgradePlan {
    id:   UnlockId;
    cost: number;
    x:    number;
    z:    number;
    icon: string;

    art?:  string;
    name:  string;
    desc:  string;
    stage: StageN;

    stars?: number;
    // Offered only once this is bought (the terraces' upgrades need the first terrace).
    needs?: UnlockId;

    always?: boolean;

    shown?: boolean;

    everywhere?: boolean;

    gold?: boolean;

    y?: number;

    beat?: number;
    // Down in the cellar: on sale only once the practice fight's won (a game that's beaten a boss has).
    spar?: boolean;
    line?: Ing;
    size?: number;

    menu?: MenuRoom;
}

// Korki's statue moves to the garden when the market closes, and the pad in front of it too.
export const KORKI_PAD = {
    market: { x: -3.7, z: 6.75 },
    garden: { x: -5.0, z: 17.3, y: 0.02 },
};

export const KORKI_STATUE = {
    market: { x: -3.7, z: 10.3 },
    garden: { x: -6.6, z: 18.7 },
};

const onTerrace = (i: number) => ({ x: (TERRACES[i].x0 + TERRACES[i].x1) / 2, z: 0.8, y: TERRACES[i].top + 0.08 });

const below = (x: number, z: number) => ({ x, z, y: CELLAR_Y + 0.02 });

function ring({ id, x, z, icon, name, desc, beat, chipCost, line, needs }: { id: UnlockId; x: number; z: number; icon: string; name: string; desc: string; beat: number; chipCost: number; line?: Ing; needs?: UnlockId }): UpgradePlan[]
{
    return [{ id, cost: chipCost * CHIP, ...below(x, z), icon, name, desc, stage: 3, beat, line, needs, size: 1.6 }];
}

export const UPGRADES: UpgradePlan[] = [
    { id: 'pack', cost: 30, x: -1.3, z: 6.0, icon: '🎒', name: 'Bigger arms', desc: 'Carry 14 things at once', stage: 1 },
    { id: 'turret', cost: 90, x: -6.0, z: -3.3, icon: '🎯', name: 'Auto harpoon', desc: 'Keeps catching fish while you are away', stage: 1 },

    { id: 'roulette', cost: 150, x: -6.3, z: -1.2, icon: '🎟️', name: 'Casino boat ticket', desc: 'Board Lady Luck and play roulette', stage: 1 },
    { id: 'runner', cost: 300, x: -4.0, z: 3.6, icon: '🏃', name: 'Hire a runner', desc: 'Carries fish from the pile to your counters', stars: 3.5, stage: 1 },
    { id: 'boots', cost: 500, x: -6.0, z: 6.2, icon: '🥾', name: 'Snow boots', desc: 'Walk faster', stage: 1 },
    { id: 'sled', cost: 900, x: 6.55, z: -1.0, icon: '🚗', name: 'Drive-up window', desc: 'Drivers on the road buy fish in bulk, for half as much again', stars: 3.8, stage: 1 },
    { id: 'runner2', cost: 1200, x: -4.0, z: 3.6, icon: '🏃', name: 'Second runner', desc: 'Another runner carrying fish to your counters', stars: 3.9, needs: 'runner', stage: 1 },
    { id: 'net', cost: 1600, x: -1.9, z: -4.4, icon: '🥅', name: 'Ice net', desc: 'Hauls in fish nonstop', stars: 4.0, stage: 1 },
    { id: 'sushi', cost: 12000, x: -1.6, z: 1.4, icon: '🏯', name: 'Open Floe Sushi', desc: 'Stage 2: rebuild the market as a sushi restaurant, with rice terraces to the west', stage: 1, gold: true },

    { id: 'paddy', cost: 5000, ...onTerrace(0), z: -1.4, icon: '🌾', name: 'Rice terrace', desc: 'Plant the rest of the bottom terrace round your patch: three times the rice', stage: 2 },

    { id: 'farmer', cost: 8000, x: -6.4, z: 0.6, icon: '🧑‍🌾', name: 'Hire a farmer', desc: 'Harvests the terraces onto a stack on the path, and your runners carry it in', needs: 'paddy', stage: 2 },
    { id: 'seats', cost: 15000, x: -8.0, z: 9.0, icon: '🪑', name: 'More seats', desc: 'Eight more seats at the bar', stars: 3.6, stage: 2 },
    { id: 'chef', cost: 30000, x: 8.0, z: 9.0, icon: '🔪', name: 'Second chef', desc: 'Another chef at the bar', stars: 3.6, shown: true, stage: 2 },
    { id: 'tables', cost: 80000, x: 6.2, z: 17.7, y: 0.02, icon: '⛱️', name: 'Garden tables', desc: 'Four tables in the front garden, and a waiter to serve them', stars: 4.2, stage: 2 },
    { id: 'plot2', cost: 120000, ...onTerrace(1), icon: '🌱', name: 'Second terrace', desc: 'Plant the middle terrace: rice for more diners', stars: 4.1, needs: 'paddy', stage: 2 },

    { id: 'runner3', cost: 180000, x: 4.8, z: -0.5, icon: '🏃', name: 'Third runner', desc: 'Another pair of hands carrying fish and rice to the kitchen line', needs: 'runner2', stage: 2 },
    { id: 'chef3', cost: 250000, x: 8.0, z: 11.8, icon: '🔪', name: 'Third chef', desc: 'A third chef at the bar', stars: 4.3, needs: 'chef', shown: true, stage: 2 },
    { id: 'tables2', cost: 320000, x: -2.6, z: 21.2, y: 0.02, icon: '⛱️', name: 'More garden tables', desc: 'Four more tables west of the path, and a second waiter', stars: 4.3, needs: 'tables', stage: 2 },
    { id: 'plot3', cost: 400000, ...onTerrace(2), icon: '🌱', name: 'Third terrace', desc: 'Rice right up to the hot spring, for a full garden', stars: 4.4, needs: 'plot2', stage: 2 },
    { id: 'kiosk', cost: 500000, x: 8.2, z: 3.6, icon: '🥡', name: 'Takeout kiosk', desc: 'Drivers on the road buy boxes of sushi with the rice to spare; the chefs pack them', stars: 4.4, stage: 2 },

    { id: 'porter', cost: 300000, x: -8.2, z: 5.0, icon: '🧺', name: 'Rice porter', desc: 'Carries harvested rice in to the kitchen line, 18 bags a trip', stars: 4.1, needs: 'kiosk', stage: 2 },
    { id: 'premium', cost: 600000, x: -6.2, z: 13.6, icon: '🏮', name: 'Premium menu', desc: 'Everything sells for 60% more', stars: 4.5, stage: 2 },

    { id: 'dohyo', cost: 1_000_000, x: HATCH_AT.x, z: HATCH_AT.z + 1.65, size: 2.0, icon: '🐡', art: 'mrFugu', name: 'Buy into the ring', desc: "Stage 3: Mr. Fugu's sumo ring under the dock. Your cash stays in the till", stage: 2, gold: true },

    ...ring({ id: 'rack', x: 13.2, z: 3.9, icon: '🌾', name: 'Another drying rack', desc: 'More room on the rice line', beat: 0, chipCost: MACH_COST.rice, line: 'rice' }),
    ...ring({ id: 'washer', x: 14.8, z: 3.9, icon: '🧺', name: HIRES.washer.name, desc: 'Fills the racks, carries rice to the pot', beat: HIRES.washer.beat, chipCost: HIRES.washer.cost }),
    ...ring({ id: 'steam', x: 16.4, z: 3.9, icon: '♨️', name: MACH.rice[1].name, desc: `Racks steam: ${MACH.rice[1].cap} rice every ${MACH.rice[1].time} s`, beat: UPS.rice.beat, chipCost: UPS.rice.cost }),
    ...ring({ id: 'barrel', x: 13.2, z: 5.9, icon: '🛢️', name: 'Another salt barrel', desc: 'More room on the fish line', beat: 0, chipCost: MACH_COST.fish, line: 'fish' }),
    ...ring({ id: 'salter', x: 14.8, z: 5.9, icon: '🧂', name: HIRES.salter.name, desc: 'Fills the barrels, carries fish to the pot', beat: HIRES.salter.beat, chipCost: HIRES.salter.cost }),
    ...ring({ id: 'smoke', x: 16.4, z: 5.9, icon: '🏚️', name: MACH.fish[1].name, desc: `Barrels smoke: ${MACH.fish[1].cap} fish every ${MACH.fish[1].time} s`, beat: UPS.fish.beat, chipCost: UPS.fish.cost }),
    ...ring({ id: 'bed', x: 13.3, z: -3.95, icon: '🍄', name: 'Another mushroom bed', desc: 'More room on the mushroom line', beat: 1, chipCost: MACH_COST.mush, line: 'mush' }),
    ...ring({ id: 'picker', x: 14.7, z: -3.95, icon: '🧑‍🌾', name: HIRES.picker.name, desc: 'Picks the beds, carries mushrooms to the pot', beat: HIRES.picker.beat, chipCost: HIRES.picker.cost }),
    ...ring({ id: 'shelves', x: 16.1, z: -3.95, icon: '✨', name: 'Glowing grow shelves', desc: `Beds glow: ${MACH.mush[1].cap} mushrooms, one every ${MACH.mush[1].time} s`, beat: UPS.mush.beat, chipCost: UPS.mush.cost }),
    ...ring({ id: 'attendant', x: 9.6, z: 5.9, icon: '🍲', name: HIRES.attendant.name, desc: 'Carries counter bowls to the soup bar', beat: HIRES.attendant.beat, chipCost: HIRES.attendant.cost }),
    ...ring({ id: 'slide', x: 8.6, z: 5.9, icon: '🛝', name: 'Bowl slide', desc: `${SLIDE} bowls a second to the soup bar`, beat: SLIDE_BEAT, chipCost: SLIDE_COST }),
    ...ring({ id: 'cook', x: 7.6, z: 5.9, icon: '👨‍🍳', name: HIRES.cook.name, desc: "Cooks while you're away, ladles twice as fast", beat: HIRES.cook.beat, chipCost: HIRES.cook.cost }),
    ...ring({ id: 'fastslide', x: 6.6, z: 5.9, icon: '⏩', name: 'Faster belt', desc: `Slide runs ${FAST_SLIDE} bowls a second, not ${SLIDE}`, beat: FAST_BEAT, chipCost: FAST_COST }),
    ...ring({ id: 'mama', x: 5.6, z: 5.9, icon: '🍜', name: "Mama Moray's", desc: `Sells spare bowls out front, ${RESTO_SHARE * 100}% to you`, beat: MAMA_BEAT, chipCost: MAMA_COST }),
    ...ring({ id: 'hall', x: 4.6, z: 5.9, icon: '🍽️', name: "Mama's dining hall", desc: `Mama pays ${HALL_SHARE * 100}% a bowl, not ${RESTO_SHARE * 100}%`, beat: BOSSES.length, chipCost: HALL_COST }),
    ...[1, 2, 3].flatMap(i => ring({ id:       `tier${i}` as UnlockId, x:        1.6, z:        1.9, icon:     ['', '🏮', '🥁', '⛩️'][i], name:     TIERS[i].name,
        desc:     `The venue seats ${TIERS[i].seats}${i === 2 ? ', with taiko drummers' : ''}`, beat:     TIER_BEAT[i], chipCost: TIER_COST[i], line:     undefined, needs:    i > 1 ? `tier${i - 1}` as UnlockId : undefined })),
    { id: 'buyout', cost: BUYOUT * CHIP, ...below(7.55, -5.25), icon: '🐡', name: 'Buy back all his chips', desc: 'His 30% ends, and the till comes back', stage: 3, gold: true, beat: BOSSES.length },
    { id: 'korki', cost: 10, ...KORKI_PAD.market, icon: '🛴', name: "Korki's golden statue", desc: 'In memory of a good scooter', stage: 1, always: true, everywhere: true },

    { id: 'slots', cost: 250, ...GAMES.slots, icon: '🎰', name: 'Slots pass', desc: 'Opens a slot machine for you', stage: 1, always: true, everywhere: true, needs: 'roulette' },
    { id: 'blackjack', cost: 400, ...GAMES.blackjack, icon: '🃏', name: 'Blackjack pass', desc: 'Opens a blackjack table for you', stage: 1, always: true, everywhere: true, needs: 'roulette' },
];

const MENU_OF: Partial<Record<UnlockId, MenuRoom>> = {
    rack:      'prep', barrel:    'prep', washer:    'prep', salter:    'prep', steam:     'prep', smoke:     'prep',
    bed:       'grow', picker:    'grow', shelves:   'grow', attendant: 'hearth', slide:     'hearth', cook:      'hearth', fastslide: 'hearth', mama:      'hearth', hall:      'hearth', tier1:     'venue', tier2:     'venue', tier3:     'venue',
};

const NEEDS: Partial<Record<UnlockId, UnlockId>> = { steam: 'washer', smoke: 'salter', shelves: 'picker', slide: 'attendant', cook: 'attendant', fastslide: 'slide', mama: 'slide', hall: 'mama' };

for (const unlock of UPGRADES)
{
    const room = MENU_OF[unlock.id];

    if (room)
    {
        Object.assign(unlock, { menu: room, ...below(ROOM_MENUS[room].x, ROOM_MENUS[room].z) });
    }

    if (NEEDS[unlock.id])
    {
        unlock.needs = NEEDS[unlock.id];
    }

    if (unlock.id === 'washer' || unlock.id === 'salter')
    {
        unlock.spar = true;
    }
}
