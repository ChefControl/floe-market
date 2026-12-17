import { buyButton, isTouch } from './hint';
import { buyHeld, holdBuyButton } from './input';
import { viewSize } from './viewSize';
import { wallet } from './wallet';

const btn      = document.getElementById('buy')!;
const reminder = document.getElementById('buyHint')!;
const tip      = document.getElementById('tip')!;
const cash     = document.getElementById('cash')!;
let touch      = false;

export const touchBuy = () => touch;

export const buyButtonShown = () => touch || buyButton.on;

const HOW  = { keys: 'Hold <kbd>E</kbd> to buy this', both: 'Hold <kbd>E</kbd> or 🛒 to buy this', touch: 'Hold 🛒 to buy this' };
const TALK = { keys: 'Press <kbd>E</kbd> to talk', both: 'Press <kbd>E</kbd> or <b>Talk</b> to talk', touch: 'Tap <b>Talk</b> to talk' };

const talk = new Map<string, boolean>();

export const offerTalk = ({ on, where = 'club' }: { on: boolean; where?: string }) =>
{
    talk.set(where, on);
};

let label = '';

function labelled({ talking }: { talking: boolean })
{
    const want = talking ? '<span aria-hidden="true">💬</span>Talk' : '<span aria-hidden="true">🛒</span>Hold';

    if (want === label)
    {
        return;
    }

    btn.innerHTML = label = want;

    if (talking)
    {
        btn.removeAttribute('aria-label');
    }
    else
    {
        btn.setAttribute('aria-label', 'Hold to buy');
    }

    btn.classList.toggle('talk', talking);
}

// How full the ring is (0 to 1), set only when it changes.
let ring = -1;

function filled(part: number)
{
    const want = Math.round(part * 1000) / 1000;

    if (want !== ring)
    {
        btn.style.setProperty('--paid', String(ring = want));
    }
}

const BROKE = 'Out of cash: earn some first';
let says    = '';

function say(html: string)
{
    if (html !== says)
    {
        reminder.innerHTML = says = html;
    }
}

function useTouch()
{
    touch = true;
    // on a touch screen the reminder goes with the Buy button, at the side, rather than above the tip
    reminder.classList.add('touch');
    document.body.append(reminder);
}

if (isTouch())
{
    useTouch();
}
else
{
    window.addEventListener('pointerdown', event =>
    {
        if (event.pointerType === 'touch' && !touch && reminder.isConnected)
        {
            useTouch();
        }
    }, { capture: true });
}

btn.addEventListener('pointerdown', event =>
{
    holdBuyButton(true);
    btn.classList.add('down');

    try
    {
        btn.setPointerCapture(event.pointerId);
    }
    catch
    {
        // pointer already gone
    }
});

for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
{
    btn.addEventListener(ev, () =>
    {
        holdBuyButton(false);
        btn.classList.remove('down');
    });
}

// a long press shouldn't bring up the browser's menu
btn.addEventListener('contextmenu', event => event.preventDefault());

// Seconds stood on a tile without buying, and how long before the reminder.
let stood    = 0;
const REMIND = 2;

export function updBuy({ onTile, dt, paid = 0 }: { onTile: boolean; dt: number; paid?: number })
{
    const talking = [...talk.values()].some(Boolean) && !onTile;
    labelled({ talking });
    filled(onTile ? paid : 0);
    btn.hidden = !(buyButtonShown() && (onTile || talking));

    if (!btn.hidden)
    {

        const bottom = Math.max(100, viewSize.h - tip.getBoundingClientRect().top + 12);
        btn.style.bottom = bottom + 'px';
        reminder.style.bottom = bottom + 96 + 'px';
    }

    if (!onTile && !talking)
    {
        holdBuyButton(false);
        btn.classList.remove('down');
    }

    const outOfCash = () => onTile && buyHeld() && wallet.money <= 0;
    const broke     = outOfCash();
    cash.classList.toggle('broke', broke);
    stood = onTile && !buyHeld() ? stood + dt : 0;
    const how = talking ? TALK : HOW;

    const chooseSay = (): string =>
    {
        if (broke)
        {
            return BROKE;
        }

        if (touch)
        {
            return how.touch;
        }

        if (buyButton.on)
        {
            return how.both;
        }

        return how.keys;
    };

    say(chooseSay());
    reminder.hidden = !broke && !talking && stood < REMIND;
}
