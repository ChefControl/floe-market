import { BoxGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import { gamePad, type StakeRules, Stakes } from './casinoKit';
import { CY, parts } from './cellar';
import { BOOTH_PADS, BOOTHS, DESKS } from './ecs/cellarPlan';
import { QUEEN } from './family';
import { CHIP } from './fight';
import { dealMonte as deal, endPlaces, limitOf, MONTE_S, pickMonte as pick, roundsLeft as leftAt } from './ecs/clubTables';
import { type MonteRound, placesAfter, ROUNDS, START, WIN } from './ecs/monte';
import { simulation } from './simulation';
import { canvasTex, FONT } from './render';
import { deal as dealSound, lose, win } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { chips, V } from './util';
import { wallet } from './wallet';

const EASE_FACTOR_THRESHOLD   = 0.5;
const DRAW_CARDS_COLUMN_LIMIT = 3;

const tommy2 = DESKS.tommy;
const FACE   = BOOTHS.tommy.face;

const TOP  = { x: tommy2.x, y: CY + tommy2.h + 0.016, z: tommy2.z };
const GAP  = 0.2;
const CARD = { w: 0.13, d: 0.19, h: 0.004 };

const { club } = simulation;

// Seconds for a card to be turned over.
const FLIP = 0.25;

// ---------- the cards ----------
const back = canvasTex(64, 96, (context, width, height) =>
{
    context.fillStyle = '#F5F0E2';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#8E2B26';
    context.fillRect(4, 4, width - 8, height - 8);
    context.strokeStyle = 'rgba(245,240,226,.55)';
    context.lineWidth = 2;

    for (let i = -height; i < width + height; i += 10)
    {
        context.beginPath();
        context.moveTo(i, 4);
        context.lineTo(i + height, height - 4);
        context.moveTo(i + height, 4);
        context.lineTo(i, height - 4);
        context.stroke();
    }
});

const black = (rank: string, suit: string) => canvasTex(64, 90, (context, width, height) =>
{
    context.fillStyle = '#F5F0E2';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#1B1A1E';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `800 18px ${FONT}`;
    context.fillText(rank, 10, 13);
    context.font = '44px serif';
    context.fillText(suit, width / 2, height / 2 + 4);
}).tex;
const edge    = new MeshLambertMaterial({ color: 0xE8E0CC });
const backMat = new MeshLambertMaterial({ map: back.tex });
const cardGeo = new BoxGeometry(CARD.w, CARD.h, CARD.d);

const top = new Group();
top.position.set(TOP.x, TOP.y, TOP.z);
top.rotation.y = FACE;
parts.den.add(top);

const cards = [black('8', '♠'), QUEEN, black('8', '♣')].map(face =>
{
    const group = new Group();
    const mesh  = new Mesh(cardGeo, [edge, edge, backMat, new MeshLambertMaterial({ map: face }), edge, edge]);
    // its face is the underside: turned over, it shows the right way up to someone in front of the table
    mesh.rotation.y = Math.PI;
    group.add(mesh);
    top.add(group);

    return { g: group, m: mesh };
});
const QUEEN_CARD = START;

function lay({ color: color2, at, lift = 0, up = 0, dz = 0 }: { color: number; at: number; lift?: number; up?: number; dz?: number })
{
    const { g, m } = cards[color2];
    g.position.set((at - 1) * GAP, CARD.h / 2 + 0.002 + lift + Math.sin(Math.PI * up) * 0.06, dz);
    m.rotation.z = Math.PI * up;
}

// ---------- a round in play ----------

// How the cards lay as the round began, for them to be gathered from.
let from = [0, 1, 2];
let up   = [0, 0, 0];

let lie   = [0, 1, 2];
let upNow = [0, 0, 0];

const ease    = (factor: number) => factor < EASE_FACTOR_THRESHOLD ? 2 * factor * factor : 1 - Math.pow(-2 * factor + 2, 2) / 2;
const clamp01 = (factor: number) => Math.max(0, Math.min(1, factor));

function drawCards()
{
    if (!club.monte)
    {
        for (let column = 0; column < DRAW_CARDS_COLUMN_LIMIT; column++)
        {
            lay({ color: column, at: lie[column], lift: 0, up: upNow[column] });
        }

        return;
    }

    const play2  = club.monte;
    const round2 = play2.round;

    updateTable();

    function updateTable()
    {
        if (play2.phase === 'gather')
        {
            const factor = ease(clamp01(play2.t / MONTE_S.gather));

            for (let column2 = 0; column2 < DRAW_CARDS_COLUMN_LIMIT; column2++)
            {
                lay({ color: column2, at: from[column2] + (column2 - from[column2]) * factor, lift: 0, up: up[column2] * (1 - factor) });
            }
        }
        else if (play2.phase === 'show')
        {
            // the queen turns up, stays up a moment, and goes back down
            const turned = clamp01(play2.t / FLIP) - clamp01((play2.t - (MONTE_S.show - FLIP)) / FLIP);

            for (let column3 = 0; column3 < DRAW_CARDS_COLUMN_LIMIT; column3++)
            {
                lay({ color: column3, at: column3, lift: 0, up: column3 === QUEEN_CARD ? turned : 0 });
            }
        }
        else if (play2.phase === 'shuffle')
        {
            const applyPlay2 = () =>
            {
                const i               = Math.min(round2.swaps.length - 1, Math.floor(play2.t / play2.swap));
                const factor2         = ease(clamp01(play2.t / play2.swap - i));
                const at              = placesAfter(round2.swaps, i);
                const [first, second] = round2.swaps[i];

                for (let column4 = 0; column4 < DRAW_CARDS_COLUMN_LIMIT; column4++)
                {
                    if (at[column4] !== first && at[column4] !== second)
                    {
                        lay({ color: column4, at: at[column4] });
                        continue;
                    }

                    // the two being swapped pass each other, one in front and one behind
                    const to   = at[column4] === first ? second : first;
                    const side = at[column4] === first ? 1 : -1;
                    lay({ color: column4, at: at[column4] + (to - at[column4]) * factor2, lift: 0.01 * Math.sin(Math.PI * factor2), up: 0, dz: side * 0.09 * Math.sin(Math.PI * factor2) });
                }
            };

            applyPlay2();
        }
        else
        {
            const at = placesAfter(round2.swaps, round2.swaps.length);

            for (let column5 = 0; column5 < DRAW_CARDS_COLUMN_LIMIT; column5++)
            {
                const mine = at[column5] === round2.picked;
                // in a reveal, the one you picked turns first, then the other two
                const turned = play2.phase === 'reveal' ? clamp01((play2.t - (mine ? 0 : 0.5)) / FLIP) : 0;
                lay({ color: column5, at: at[column5], lift: play2.phase === 'pick' ? 0.004 : 0, up: turned });
            }
        }
    }
}

// ---------- panel ----------
const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('monte');
const msg         = elementById('monteMsg');
const dealBtn     = elementById('monteDeal') as HTMLButtonElement;
const picks       = elementById('montePick');

const RULES: StakeRules = {
    chips:    () => [1, 5, 25, 100].map(count => count * CHIP),
    limit:    () => limit(),
    chip:     value2 => `🐡 ${(value2 / CHIP).toLocaleString('en-US')}`,
    label:    value2 => `🐡 ${(value2 / CHIP).toLocaleString('en-US')}`,
    hideOver: true,
};
const stakes = new Stakes({ el: panel.querySelector<HTMLElement>('.stakes')!, busy: () => !!club.monte, picked: () => refresh(), rules: RULES });

const limit = () => limitOf(club);

export const roundsLeft = () => leftAt(club);

function refresh()
{
    stakes.refresh(!!club.monte);
    const left = roundsLeft();
    state(dealBtn, club.monte || left <= 0 ? 'busy' : stakes.play({ busy: false }));

    const chooseTextContent = (): string | null =>
    {
        if (club.monte)
        {
            return 'Watch the lady…';
        }

        if (left <= 0)
        {
            return 'Three rounds a fight';
        }

        return `Deal · ${stakes.label}`;
    };

    dealBtn.textContent = chooseTextContent();
    picks.hidden = club.monte?.phase !== 'pick';
}

function idleLine()
{
    const left = roundsLeft();

    if (left <= 0)
    {
        return "That's three. Next fight, kid.";
    }

    if (wallet.money <= 0)
    {
        return 'Come back with some chips, kid.';
    }

    return `${left} round${left === 1 ? '' : 's'} left · limit ${chips({ dollars: limit() })}`;
}

export function dealMonte(luck?: () => number)
{
    if (!stakes.ok || !deal(club, stakes.value, luck))
    {
        return false;
    }

    from = [...lie];
    up = [...upNow];
    dealSound();
    msg.textContent = "Here's the lady…";
    refresh();

    return true;
}

dealBtn.addEventListener('click', () => dealMonte());

export const pickMonte = (place: number) => pick(club, place);

club.watch.phase = phase =>
{
    if (phase === 'shuffle')
    {
        msg.textContent = 'Watch her now…';
    }
    else if (phase === 'pick')
    {
        msg.textContent = "Where'd she go? Pick a card.";
    }

    if (phase === 'pick' || phase === 'reveal')
    {
        refresh();
    }
};

picks.addEventListener('click', event =>
{
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-card]');

    if (button)
    {
        pickMonte(Number(button.dataset.card));
    }
});

const PLACE = ['left', 'middle', 'right'];

// Walked off before picking: the queen's turned up for them to see.
club.watch.over = (round, how) =>
{
    const isWalked = how === 'walked';
    lie = endPlaces(round);
    upNow = [1, 1, 1];

    if (isWalked)
    {
        upNow = [0, 0, 0];
        upNow[QUEEN_CARD] = 1;
        msg.textContent = idleLine();
    }
    else
    {
        tellResult(round);
    }

    drawCards();
    refresh();
};

function tellResult({ won, stake, queen }: MonteRound)
{
    if (won)
    {
        msg.textContent = `Sharp eyes! You win ${chips({ dollars: stake * WIN })}.`;
        popText(`+${chips({ dollars: stake * WIN })}`, { x: TOP.x, y: TOP.y + 0.6, z: TOP.z });
        win();
        say('Sharp eyes, kid.');
    }
    else
    {
        msg.textContent = `She was on the ${PLACE[queen]}.`;
        lose();
        say('Better luck next time.');
    }
}

let say: (text: string) => void = () =>
{};

export function tommySays(callback: (text: string) => void)
{
    say = callback;
}

export const ABOUT = [
    'Find the queen after he swaps the cards.',
    `Find her: you win ${WIN}× your stake.`,
    `${ROUNDS} rounds, then wait for the next fight.`,
];

const { tommy: seat } = club.seats;

const pad = gamePad({ seat, at:   BOOTH_PADS.tommy, icon: '🃏', panel, game: {
    opened()
    {
        msg.textContent = idleLine();
        drawCards();
        refresh();
    },
    greet()
    {},
    say:  text => say(text),
    away: "Hey! The lady's still on the table.",
    ask:  elementById('monteAsk'),
    info: { who: 'Three-Card Tommy', lines: ABOUT },
}, view: {
    at: V(TOP.x, TOP.y, TOP.z), from: V(Math.sin(FACE) * 0.75, 0.95, Math.cos(FACE) * 0.75).normalize(), wide: 0.8, tall: 0.55,
} });

pad.enable();
pad.mark.removeFromParent();

export function updMonte()
{
    if (seat.taken || club.monte)
    {
        drawCards();
    }
}

export const monteNow = () => (club.monte ? { phase: club.monte.phase, round: club.monte.round } : null);

export const monteMsg = () => msg.textContent ?? '';

export function stakeMonte(chipsWanted: number)
{
    let left = chipsWanted;
    stakes.all = false;
    stakes.pile = [100, 25, 5, 1].map(count =>
    {
        const factor = Math.floor(left / count);
        left -= factor * count;

        return factor;
    }).reverse();
    refresh();
}

drawCards();
