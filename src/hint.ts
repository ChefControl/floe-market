const UPD_HINT_WALKED_THRESHOLD = 1.2;
const UPD_HINT_UP_FOR_LIMIT     = 8;

const SEEN = 'floe-market-hint';

const BUY_BUTTON       = 'floe-market-buy-button';
export const buyButton = { on: true };

try
{
    buyButton.on = localStorage.getItem(BUY_BUTTON) !== '0';
}
catch
{
// storage unavailable: on
}

export function setBuyButton(on: boolean)
{
    buyButton.on = on;

    try
    {
        localStorage.setItem(BUY_BUTTON, on ? '1' : '0');
    }
    catch
    {
        // storage unavailable: for this visit
    }
}

export function isTouch(
    { ua = navigator.userAgent, touchPoints = navigator.maxTouchPoints ?? 0, coarse = typeof matchMedia === 'function' && !!matchMedia('(pointer: coarse)')?.matches }: { ua?: string; touchPoints?: number; coarse?: boolean } = {},
)
{
    return /Android|iPhone|iPad|iPod|Mobile|Silk|Kindle/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1) || coarse;
}

const el    = document.getElementById('hint')!;
const  gear = document.getElementById('gear')!;
const art   = el.querySelector('.art')!;
const  text = el.querySelector('p')!;

const GO = 0.65;

let state: 'off' | 'on' | 'going' = 'off';
// Seconds the player has walked, and the hint has been up, since it was shown; brought back from the settings?
let walked  = 0;
let  upFor  = 0;
let  again  = false;
const still = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// The hint's transform when it's shrunk down over the gear.
function overGear()
{
    const dOMRect   = gear.getBoundingClientRect();
    const  dOMRect2 = el.getBoundingClientRect();
    const dx        = dOMRect.left + dOMRect.width / 2 - (dOMRect2.left + dOMRect2.width / 2);
    const  dy       = dOMRect.top + dOMRect.height / 2 - (dOMRect2.top + dOMRect2.height / 2);

    return `translate(calc(-50% + ${Math.round(dx)}px), ${Math.round(dy)}px) scale(0.1)`;
}

// Shows the hint: at the start of a first game on this device, or `fromGear` when asked for in the settings.
export function showHint({ fromGear = false }: { fromGear?: boolean } = {})
{
    if (isTouch())
    {
        art.innerHTML = '<span class="ring"></span><span class="stick"></span>';
        text.innerHTML = '<b>Drag anywhere to walk</b><small class="buyline">On a tile, hold 🛒 to buy</small>' +
      '<small class="buyline binline">To throw away what you carry, stand at a bin and tap Toss</small>';
    }
    else
    {
        art.innerHTML = '<span class="keys"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span>';
        text.innerHTML = '<b>Walk with WASD</b><small>or the arrow keys, or drag with the mouse</small><small class="buyline">On a tile, hold <kbd>E</kbd>'
      + (buyButton.on ? ' or 🛒' : '') + ' to buy</small>'
      + '<small class="buyline binline">To throw away what you carry, stand at a bin and press <kbd>E</kbd></small>';
    }

    state = 'on';
    walked = 0;
    upFor = 0;
    again = fromGear;
    el.hidden = false;
    el.style.transition = el.style.transform = el.style.opacity = '';

    if (!fromGear || still())
    {
        return;
    }

    // grows back out of the gear
    el.style.transition = 'none';
    el.style.transform = overGear();
    el.style.opacity = '0';
    void el.offsetWidth;
    el.style.transition = 'transform .5s cubic-bezier(.25,1,.5,1), opacity .4s';
    el.style.transform = el.style.opacity = '';
}

function putAway()
{
    state = 'going';

    try
    {
        localStorage.setItem(SEEN, '1');
    }
    catch
    {
        // storage unavailable: it may show again next time
    }

    if (!still())
    {
        el.style.transform = overGear();
    }

    el.style.opacity = '0';
    setTimeout(() =>
    {
        state = 'off';
        el.hidden = true;
        el.style.transition = el.style.transform = el.style.opacity = '';
        gear.classList.add('ping');
        setTimeout(() => gear.classList.remove('ping'), 1300);
    }, GO * 1000);
}

const READ = 5;

export function updHint({ dt, walking }: { dt: number; walking: boolean })
{
    if (state !== 'on')
    {
        return;
    }

    upFor += dt;

    if (walking)
    {
        walked += dt;
    }

    // brought back from the settings, it also goes after a while, walking or not
    if ((walked > UPD_HINT_WALKED_THRESHOLD && upFor > READ) || (again && upFor > UPD_HINT_UP_FOR_LIMIT))
    {
        putAway();
    }
}

export function initHint()
{
    let seen = false;

    try
    {
        seen = localStorage.getItem(SEEN) === '1';
    }
    catch
    {
        // storage unavailable: show it
    }

    if (!seen)
    {
        showHint();
    }
}
