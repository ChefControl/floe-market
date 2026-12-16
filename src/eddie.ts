import { gamePad } from './casinoKit';
import { CY } from './cellar';
import { BOOTH_PADS, BOOTHS } from './ecs/cellarPlan';
import { CHIP, currentFight, FIX, fixFee, fixOn, keptHome, nextBoss, setFix } from './fight';
import { apart, dice } from './kit';
import { found, level } from './layout';
import { met } from './meet';
import { requestSave } from './deviceSave';
import { coin } from './sfx';
import { state } from './uiKit';
import { V } from './util';
import { wallet } from './wallet';

const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('eddie');
const msg         = elementById('eddieMsg');
const odds        = elementById('eddieOdds');
const shake       = elementById('eddieFix') as HTMLButtonElement;
const cuts        = [...panel.querySelectorAll<HTMLButtonElement>('[data-cut]')];

let cut       = 1;
const pct     = (factor: number) => `${Math.round(factor * 100)}%`;
const compute = (value: number) => value.toLocaleString('en-US');

const afford = (color: number) =>
{
    const boss = nextBoss();

    return !!boss && wallet.money >= fixFee(boss, color) * CHIP;
};

const RISK       = ['#139A43', '#6B9E00', '#A66A00', '#E8590C', '#D61F2C'];
const riskColour = (color: number) => RISK[color - 1];

function refresh()
{
    const boss = nextBoss();
    const on   = fixOn();
    const busy = !boss || !!currentFight().rush || !!on;
    msg.textContent = 'Fix a fight';
    msg.hidden = false;
    odds.hidden = true;

    applySpan();

    if (!boss)
    {
        odds.textContent = 'Nobody left to fix.';
        odds.hidden = false;
        shake.hidden = true;

        return;
    }

    shake.hidden = false;

    const activeBoss = boss;

    return finishRisk();

    function applySpan()
    {
        for (const el of cuts)
        {
            const color = Number(el.dataset.cut);
            el.setAttribute('aria-pressed', String(color === cut));
            el.disabled = busy;
            el.style.setProperty('--risk', riskColour(color));

            // (the chip over its fee, each on a line of its own)
            if (boss)
            {
                el.replaceChildren(Object.assign(document.createElement('span'), { className: 'chip', textContent: '🐡' }),
                    Object.assign(document.createElement('span'), { className: 'fee', textContent: compute(fixFee(boss, color)) }));
            }
        }
    }

    function finishRisk()
    {
        if (currentFight().rush)
        {
            state(shake, 'busy');
            shake.textContent = 'Not during a fight';

            return;
        }

        if (on)
        {
            odds.textContent = "You'll know at the gong.";
            odds.hidden = false;
            state(shake, 'busy');
            shake.textContent = `Fixed 🤝 ${activeBoss.face} −${compute(keptHome(activeBoss, on.cut))} fans`;

            return;
        }

        // (the risk in the picked size's colour, right on the button you shake on)
        const risk = document.createElement('b');
        risk.className = 'caught';
        risk.textContent = `${pct(FIX.caught[cut - 1])} caught`;
        shake.style.setProperty('--risk', riskColour(cut));
        state(shake, afford(cut) ? 'ok' : 'broke');
        shake.replaceChildren(`Fix ${activeBoss.face} −${compute(keptHome(activeBoss, cut))} fans · `, risk);
    }
}

cuts.forEach(el => el.addEventListener('click', () =>
{
    cut = Number(el.dataset.cut);
    refresh();
}));

let say: (text: string) => void = () =>
{};

export function eddieSays(callback: (text: string) => void)
{
    say = callback;
}

export function payEddie(color = cut, rng: () => number = Math.random)
{
    const boss = nextBoss();

    if (!boss || currentFight().rush || fixOn() || !afford(color))
    {
        return false;
    }

    if (!setFix({ cut: color, caught: rng() < FIX.caught[color - 1] }))
    {
        return false;
    }

    wallet.money -= fixFee(boss, color) * CHIP;
    coin();
    say('Done. We never talked.');
    refresh();
    requestSave();

    return true;
}

shake.addEventListener('click', () => payEddie());

export function pickCut(color: number)
{
    cut = Math.max(1, Math.min(5, Math.round(color)));
    refresh();
}

export const eddieMsg = () => `${msg.textContent} ${odds.textContent} ${shake.textContent}`;

// What his "i" says he does, for anyone who's forgotten since he introduced himself (report 33).
export const ABOUT = [
    "Pay him: fewer of the boss's fans come.",
    "Bigger fix, bigger chance he's caught.",
    'Caught? No fix, boss fans arrive as usual.',
];

const pad = apart(() => gamePad({ at:     BOOTH_PADS.eddie, icon:   '🤝', panel, height: {
    opened()
    {
        refresh();
    },
    closed()
    {},
    greet()
    {},
    live: () => false,
    say:  text => say(text),
    away: '',
    info: { who: 'Slick Eddie', lines: ABOUT },
}, view: {
    at: V(BOOTHS.eddie.x + 0.45, CY + 0.95, BOOTHS.eddie.z), from: V(0.8, 0.75, 0.25).normalize(), wide: 1.5, tall: 1.2,
}, here: () => level.down && found.den && met('eddie') }), dice(0xED1E));

pad.enable();
pad.mark.removeFromParent();

// What the panel was last drawn for, so it's only redrawn when that changes.
let drawn = '';

export function updEddie(dt: number)
{
    if (!pad.upd(dt))
    {
        drawn = '';

        return;
    }

    const key = [currentFight().beaten, !!currentFight().rush, !!fixOn(), cut, afford(cut)].join('|');

    if (key !== drawn)
    {
        drawn = key;
        refresh();
    }
}
