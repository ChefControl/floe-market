import { offerTalk } from './buy';
import { gamePad, leaveSeat, takeSeat } from './casinoKit';
import { chatter } from './chatter';
import { CY, parts } from './cellar';
import { BAR_STOOLS, BARMAN, DEN_BAR, DRINK_PAD } from './ecs/cellarPlan';
import { BOSSES, CHIP, currentFight } from './fight';
import { buyHeld } from './input';
import { found, inUndertow, level } from './layout';
import { player, makeTipsy } from './player';
import { BUBBLE_Y, glass, type Regular, regularParts, regulars, updRegulars, velvetAt, where } from './regulars';
import { coin } from './sfx';
import { bubble, onlyVendor } from './speech';
import { panel as kitPanel, state } from './uiKit';
import { d2xz, V } from './util';
import { wallet } from './wallet';

for (const regularPart of regularParts)
{
    parts.den.add(regularPart);
}

export const CLUB_LINES: Record<Regular, string[]> = {
    al:     ['Angler Al. I keep the light on.', "Don't mind Gus. He's been sinking lately.", 'What can I get you?'],
    gus:    ['*sigh*', "It's always last call somewhere, kid.", 'Buy a fish a drink? I hear things.'],
    coat:   ['Evening. We are one tall gentleman.', 'Nothing fishy here, pal.', 'Keep walking. We... I mean I... am busy.'],
    doc:    ["Don't touch the green one.", "It's for science. Mostly.", 'Ink? Fresh out. Ask me tomorrow.'],
    velvet: ['Request? Honey, I only know the one song.', 'Stay a while. The tide never hurries.'],
    inky:   ["Inky. I keep Harry's books, all eight.", 'Interest compounds, friend. So do I.', 'Shh. Counting what everybody owes.'],
};

export const SONG = ["♪ Down where the light don't reach... ♪", '♪ Every chip runs out, baby... ♪', '♪ The undertow keeps what it takes... ♪', '♪ ...and it never gives it back ♪'];

export const RUMOURS = [
    "Hakkaku's lot are impatient. Have bowls out before you ring.",
    "The crab's crowd comes starving. Fill the stall first.",
    'His lot eat fast. Keep that pot going.',
    "Samehada's Harry's nephew. Borrow from the uncle, beat the nephew.",
    "Mr. Fugu's own: a thousand mouths. Bring everything.",
];
const ALL_BEATEN = 'You beat the lot. They whisper about you.';

export const DRINKS = {
    tonic: { name: 'Kelp tonic', cost: 2, says: 'Kelp tonic. Clears the head.' },
    house: { name: 'The Undertow', cost: 10, says: "The house special. Don't stand up too fast." },
} as const;
export type Drink = keyof typeof DRINKS;

export const GUS_DRINK = 5;
export const TIPSY     = 12;

const NEAR       = 1.9;
const WATCH      = 4.5;
const SING_EVERY = 7;
const GUS_OFF    = 0.05;
// How near Doc or Gus you have to be to speak to them (closer than the others come up to you: they keep to themselves).
const QUIET_NEAR = 1.1;

const BAR_MARK  = 0.42;
const BAR_REACH = 0.6;

// ---------- who's talking ----------
const ALL: Regular[] = ['al', 'gus', 'coat', 'doc', 'velvet', 'inky'];
const talk           = Object.fromEntries(ALL.map(regular => [regular, { b: bubble(parts.den, regular === 'velvet' ? 2.4 : 2.3), next: 0, near: false }])) as
  Record<Regular, { b: ReturnType<typeof bubble>; next: number; near: boolean }>;

const voices = Object.fromEntries(ALL.map(regular => [regular, chatter()])) as Record<Regular, ReturnType<typeof chatter>>;

const say = (regular: Regular, text: string) =>
{
    talk[regular].b.say(text);
    voices[regular].say(text);
};

const nextLine = (regular: Regular) => CLUB_LINES[regular][talk[regular].next++ % CLUB_LINES[regular].length];
// What each is saying now ('' while they're quiet), for tests.
export const clubSays = (regular: Regular) => talk[regular].b.text;

// ---------- the bar ----------
const elementById = (id: string) => document.getElementById(id)!;
const barPanel    = elementById('denBar');
const barMsg      = elementById('denBarMsg');
const gusPanel    = elementById('denGus');
const gusMsg      = elementById('denGusMsg');
const gusBtn      = elementById('buyGus') as HTMLButtonElement;
const drinkBtns   = [...barPanel.querySelectorAll<HTMLButtonElement>('[data-drink]')];
// A drink on its way: which, and how long since Al poured it.
let pour: { kind: Drink; t: number } | null = null;
const POUR                                  = { slide: 0.6, drink: 1.6 };
const afford                                = (cost: number) => wallet.money >= cost * CHIP;

function refreshBar()
{
    for (const drinkBtn of drinkBtns)
    {
        const distance = DRINKS[drinkBtn.dataset.drink as Drink];
        drinkBtn.textContent = `${distance.name} · 🐡 ${distance.cost}`;

        const chooseState = () =>
        {
            if (pour)
            {
                return 'busy';
            }

            if (afford(distance.cost))
            {
                return 'ok';
            }

            return 'broke';
        };

        state(drinkBtn, chooseState());
    }

    gusBtn.textContent = `Buy Gus a drink · 🐡 ${GUS_DRINK}`;
    state(gusBtn, afford(GUS_DRINK) ? 'ok' : 'broke');
}

export function buyDrink(kind: Drink)
{
    const distance = DRINKS[kind];

    if (pour || !afford(distance.cost))
    {
        return false;
    }

    wallet.money -= distance.cost * CHIP;
    coin();
    pour = { kind, t: 0 };
    glass.visible = true;
    say('al', distance.says);
    barMsg.textContent = distance.says;
    refreshBar();

    return true;
}

drinkBtns.forEach(button => button.addEventListener('click', () => buyDrink(button.dataset.drink as Drink)));

function drunk()
{
    const kind = pour!.kind;
    pour = null;
    glass.visible = false;

    if (kind === 'house')
    {
        makeTipsy(TIPSY);
        barMsg.textContent = 'Whoa. The floor\'s moving. Or is it you?';
    }
    else
    {
        makeTipsy(0);
        barMsg.textContent = 'Clear as the deep.';
    }

    refreshBar();
}

export const rumour = () => (currentFight().beaten < BOSSES.length ? `${BOSSES[currentFight().beaten].face} ${RUMOURS[currentFight().beaten]}` : ALL_BEATEN);

export function buyGus()
{
    if (!afford(GUS_DRINK))
    {
        return false;
    }

    wallet.money -= GUS_DRINK * CHIP;
    coin();
    const label = rumour();
    say('gus', label);
    gusMsg.textContent = `Gus leans in: "${label}"`;
    refreshBar();

    return true;
}

gusBtn.addEventListener('click', () => buyGus());

const here   = () => level.down && found.den;
const barPad = gamePad({ at:     DRINK_PAD, icon:   '🍸', panel:  barPanel, height: {
    opened()
    {
        barMsg.textContent = 'Angler Al wipes the counter. "What\'ll it be?"';
        refreshBar();
        say('al', nextLine('al'));
    },
    closed()
    {
        if (pour)
        {
            drunk();
        }
    },
    greet()
    {},
    live: () => !!pour,
    say:  text => say('al', text),
    away: 'Hey, your drink!',
}, view: { at: V(BARMAN.x, CY + 1.55, DEN_BAR.front - 0.35), from: V(0, 0.5, 1).normalize(), wide: 2.4, tall: 1.9 }, here, reach: BAR_REACH });

const gus     = BAR_STOOLS[3];
const gusView = { at: V(gus.x, CY + 1.2, gus.z + 0.1), from: V(0.7, 0.55, 0.75).normalize(), wide: 1.8, tall: 1.6 };
let gusOpen   = false;
// (Esc, as moving off: he turns back to his mug)
kitPanel(gusPanel, { place: 'card', skin: 'casino', close: () => openGus({ open: false }) });
const gusFrom = V(0, 0, 0);

function openGus({ open }: { open: boolean })
{
    if (open === gusOpen)
    {
        return;
    }

    gusOpen = open;
    gusPanel.hidden = !open;

    if (open)
    {
        gusFrom.copy(player.g.position);
        gusMsg.textContent = 'Gus stares into his mug.';
        refreshBar();
        takeSeat(gusView, gusPanel);
    }
    else
    {
        leaveSeat(gusPanel);
    }
}

// (the bar's marking is the club's own: club.ts's)
barPad.enable();
barPad.mark.scale.setScalar(BAR_MARK);
barPad.mark.position.set(DRINK_PAD.x, CY + 0.035, DRINK_PAD.z);
parts.den.add(barPad.mark);

const inDen = inUndertow;

const QUIET = ['doc', 'gus'] as const;
let pressed = false;
let singT   = SING_EVERY;
let verse   = 0;
const tmp   = V(0, 0, 0);

export function updClub(dt: number)
{
    const atBar = barPad.upd(dt);

    // (at Al's pad, or talking to Gus, theirs is the only bubble up: speech.ts)
    const chooseOnlyVendor = () =>
    {
        if (atBar)
        {
            return talk.al.b;
        }

        if (gusOpen)
        {
            return talk.gus.b;
        }

        return null;
    };

    onlyVendor('club', chooseOnlyVendor());

    if (!found.den)
    {
        return;
    }

    const point  = player.g.position;
    const inRoom = level.down && inDen(point);

    if (pour)
    {
        pour.t += dt;
        const factor = Math.min(1, pour.t / POUR.slide);
        const entry  = 1 - (1 - factor) ** 3;
        glass.position.set(BARMAN.x + (DRINK_PAD.x - BARMAN.x) * entry, CY + DEN_BAR.h + 0.06, DEN_BAR.front - 0.2 + 0.08 * entry);

        if (pour.t >= POUR.drink)
        {
            drunk();
        }
    }

    // the trench coat, Velvet and Inky, as you come up to them; Doc and Gus only when spoken to (E, or Talk)
    addQuiet();

    advanceVelvet();

    updRegulars(dt);

    function addQuiet()
    {
        for (const factor2 of ['coat', 'velvet', 'inky'] as const)
        {
            const at   = where(factor2);
            const near = inRoom && d2xz(point, at) < NEAR * NEAR;

            if (near && !talk[factor2].near)
            {
                say(factor2, nextLine(factor2));
            }

            talk[factor2].near = near;
        }

        // (whichever's nearest, if either's near enough)
        const collectFilter = () =>
        {
            const result = [];

            for (const candidate of QUIET.map(factor3 => [factor3, d2xz(point, where(factor3))] as const))
            {
                const [, distance] = candidate;

                if (distance < QUIET_NEAR * QUIET_NEAR)
                {
                    result.push(candidate);
                }
            }

            return result;
        };

        const by    = inRoom ? collectFilter().sort((first, second) => first[1] - second[1]) : [];
        const quiet = by[0]?.[0] ?? null;
        const press = buyHeld() && !pressed;
        pressed = buyHeld();
        const free = !!quiet && !talk[quiet].b.text && !(quiet === 'gus' && gusOpen);
        offerTalk({ on: free });

        if (free && press)
        {
            say(quiet, nextLine(quiet));

            if (quiet === 'gus')
            {
                openGus({ open: true });
            }
        }
    }

    function advanceVelvet()
    {
        if (gusOpen && !(inRoom && d2xz(point, gusFrom) < GUS_OFF * GUS_OFF))
        {
            openGus({ open: false });
        }

        // Velvet's song, a line now and then, while you're in the room
        if (inRoom && !talk.velvet.b.text && (singT -= dt) <= 0)
        {
            singT = SING_EVERY;
            say('velvet', SONG[verse++ % SONG.length]);
        }

        // (each over its speaker, kept in sight: speech.ts)
        for (const regular of ALL)
        {
            const time = talk[regular];

            if (!time.b.upd(dt))
            {
                continue;
            }

            const at = regular === 'velvet' ? velvetAt.getWorldPosition(tmp) : where(regular);
            const y  = BUBBLE_Y[regular];
            time.b.place({ x: at.x, y: at.y + y, z: at.z });
        }

        for (const [factor3, hood] of Object.entries(regulars) as [Exclude<Regular, 'velvet'>, (typeof regulars)['al']][])
        {
            if (voices[factor3].upd(dt))
            {
                hood.syllable();
            }

            hood.talking = voices[factor3].talking;
            hood.watch = inRoom && d2xz(point, hood.position) < WATCH * WATCH ? point : null;
        }
    }
}
