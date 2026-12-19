// Every feature that's played, in order, and the panels nobody plays yet. A new panel goes in one or the other: test/play.test.ts checks.
import { casino } from './casino.mjs';
import { fightNight } from './fightNight.mjs';
import { fishingAndSelling } from './fishingAndSelling.mjs';
import { saving } from './saving.mjs';
import { sushiKitchen } from './sushiKitchen.mjs';

export const FEATURES = [fishingAndSelling, saving, sushiKitchen, casino, fightNight];

export const NOT_PLAYED = {
    'blackjackAsk':  'Blackjack',
    'blackjack':     'Blackjack',
    'bubbly':        "The casino's champagne",
    'shameCard':     'The wall of shame',
    'shame':         'The wall of shame, filled from the cloud',
    'tears':         "The casino's restroom",
    'korki':         "Korki's statue",
    'matkot':        'Paddle on the beach',
    'look':          "The player's look",
    'show':          'The cooking show at the pot',
    'fightCard':     "A fight's result",
    'coin':          "The coin toss for Eddie's fix",
    'eddie':         'The Undertow: fixes',
    'loans':         'The Undertow: loans',
    'monteAsk':      'The Undertow: three-card monte',
    'monte':         'The Undertow: three-card monte',
    'denBar':        'The Undertow: the bar',
    'denGus':        'The Undertow: Gus',
    'privacyDialog': 'The privacy notice',
    'report':        'Reports',
    'draw':          'Drawing on a report',
    'cloudPick':     'Cloud saves: a run is always offline',
    'scores':        'The scoreboard: a run is always offline',
    'stale':         'The game open in a second tab',
    'glLost':        'The graphics card giving up',
    'demo':          'Only in the demo build',
    'kitShow':       'Only in the demo build',
    'hazard':        'Cooking Hazard, not out yet',
};
