import { gamePad } from './casinoKit';
import { CY } from './cellar';
import { BOOTH_PADS, DESKS } from './cellarPlan';
import { apart, dice } from './kit';
import { CHIP } from './fight';
import { found, inUndertow, level, stage } from './layout';
import { met } from './meet';
import { borrow, canBorrow, freezeLimit, INTEREST, LOAN_FLOOR, LOAN_STEP, maxLoan, owed, owedAtFirst, payBack, repay, SHARE } from './loan';
import { player } from './player';
import { coin } from './sfx';
import { popText } from './ui';
import { state } from './uiKit';
import { V } from './util';
import { addMoney, wallet } from './wallet';

const OUT_STAGE_N_VALUE       = 3;
const UPD_LOANS_STAGE_N_VALUE = 3;

const elementById = (id: string) => document.getElementById(id)!;
const panel       = elementById('loans');
const msg         = elementById('loansMsg');
const pick        = elementById('loansPick');
const amount      = elementById('loansAmount') as HTMLInputElement;
const borrowBtn   = elementById('loansBorrow') as HTMLButtonElement;
const repayBtn    = elementById('loansRepay') as HTMLButtonElement;

const fmt = (color: number) => `🐡 ${Math.ceil(color - 1e-6).toLocaleString('en-US')}`;

const CUT = `${Math.round(SHARE * 100)}%`;

const wanted = () => Number(amount.value);

function refresh()
{
    const out = owed() > 0;
    const max = maxLoan();
    pick.hidden = borrowBtn.hidden = out;
    repayBtn.hidden = !out;

    if (amount.max !== String(max))
    {
    // (a new limit: the slider goes up to it, and starts there)
        amount.min = String(LOAN_FLOOR);
        amount.step = String(LOAN_STEP);
        amount.max = String(max);
        amount.value = String(max);
    }

    borrowBtn.textContent = `Borrow ${fmt(wanted())} · Return ${fmt(payBack(wanted()))}`;
    repayBtn.textContent = `Pay off ${fmt(owed())}`;
    state(repayBtn, wallet.money < owed() * CHIP - 1e-6 ? 'broke' : 'ok');
    msg.textContent = `${CUT} of your sales till it's paid`;
}

amount.addEventListener('input', () => refresh());

export function takeLoan(count = wanted())
{
    if (!canBorrow(count))
    {
        return false;
    }

    const lent = borrow(count);
    addMoney(lent * CHIP);
    coin();
    popText(`+${fmt(lent)}`, { x: DESKS.harry.x, y: CY + 1.4, z: DESKS.harry.z });
    say('Pleasure doing business, kid.');
    refresh();

    return true;
}

export function payLoan()
{
    const paid = repay(wallet.money / CHIP);

    if (!paid)
    {
        return false;
    }

    wallet.money -= paid * CHIP;
    coin();
    say('Paid in full. Always a pleasure.');
    refresh();

    return true;
}

borrowBtn.addEventListener('click', () => takeLoan());
repayBtn.addEventListener('click', () => payLoan());

let say: (text: string) => void = () =>
{};

export function harrySays(callback: (text: string) => void)
{
    say = callback;
}

export const ABOUT = [
    `Borrow chips, pay back ${Math.round((INTEREST - 1) * 100)}% more.`,
    `He takes ${CUT} of your sales till paid.`,
    'No deadline. Pay it off any time.',
];

const harry2 = DESKS.harry;
// (built with dice of its own, so the game's luck, which three.js draws on to name what it makes, is where it was)
const pad = apart(() => gamePad({ at:     BOOTH_PADS.harry, icon:   '💰', panel, height: {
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
    info: { who: 'Hammerhead Harry', lines: ABOUT },
}, view: {
    at: V(harry2.x - 0.35, CY + 1.05, harry2.z), from: V(0.75, 0.6, 0).normalize(), wide: 1.7, tall: 1.2,
}, here: () => level.down && found.den && met('harry') }), dice(0x4A221));

pad.enable();
pad.mark.removeFromParent();

// ---------- the IOU in the HUD ----------
const iou     = elementById('iou');
const iouN    = elementById('iouN');
const iouLeft = elementById('iouLeft');
const iouBar  = elementById('iouBar');

let shown      = '';
let shownPanel = '';
let inside     = false;
let wasOwed    = 0;

export function updLoans(dt: number)
{
    const inNow = level.down && found.den && inUndertow(player.g.position);

    if (inNow && !inside)
    {
        freezeLimit();
    }

    inside = inNow;

    advanceOut();

    function advanceOut()
    {
        if (pad.upd(dt) && !panel.hidden)
        {
            // (what's owed goes down as he takes his share, and the wallet changes as the stall sells)
            const key = `${maxLoan()}|${Math.ceil(owed())}|${Math.floor(wallet.money / CHIP)}`;

            if (key !== shownPanel)
            {
                shownPanel = key;
                refresh();
            }
        }

        const out = stage.n === OUT_STAGE_N_VALUE && owed() > 0;
        const key = out ? `${Math.ceil(owed())}|${owedAtFirst()}` : '';

        if (key !== shown)
        {
            shown = key;
            iou.hidden = !out;

            if (out)
            {
                iouN.textContent = fmt(owed());
                iouLeft.textContent = `${CUT} of sales`;
                iouBar.style.width = `${Math.round((1 - owed() / Math.max(1, owedAtFirst())) * 100)}%`;
            }
        }
    }

    if (wasOwed > 0 && owed() <= 0 && stage.n === UPD_LOANS_STAGE_N_VALUE)
    {
        const at = player.g.position;
        popText("🦈 Harry's paid off", { x: at.x, y: at.y + 2.4, z: at.z });
    }

    wasOwed = owed();
}

export const loansMsg = () => msg.textContent ?? '';
