import { kofiOn } from './flags';
import { openSettings } from './settings';
import { toast } from './ui';

const UPD_KOFI_UNSAVED_LIMIT = 10;

const KEY = 'floe-market-kofi';

export const NUDGE_AFTER = 10 * 60;

const WIN_W  = 520;
const  WIN_H = 760;

const gear     = document.getElementById('gear')!;
const  menu    = document.getElementById('settings')!;
const bannerEl = document.getElementById('banner')!;

// Seconds played so far, or -1 once the nudge is done with (shown, or the link was used).
let played = -1;

if (kofiOn())
{
    try
    {
        played = Number(localStorage.getItem(KEY)) || 0;
    }
    catch
    {
        played = 0;
    }
}

let unsaved = 0;

function store()
{
    unsaved = 0;

    try
    {
        localStorage.setItem(KEY, String(played));
    }
    catch
    {
        // storage unavailable: it may count again next time
    }
}

function done()
{
    played = -1;
    store();
}

const link = document.getElementById('kofi') as HTMLAnchorElement | null;
link?.addEventListener('click', event =>
{
    done();
    openSettings({ open: false });
    const left = window.screenX + (window.outerWidth - WIN_W) / 2;
    const  top = window.screenY + (window.outerHeight - WIN_H) / 2;
    const win  = window.open(link.href, 'kofi', `popup=yes,width=${WIN_W},height=${WIN_H},left=${Math.round(left)},top=${Math.round(top)}`);

    if (win)
    {
        win.opener = null; // the Ko-fi page can't reach back into the game
        event.preventDefault();
    } // pop-ups blocked: the link opens it in a new tab instead
});

export function updKofi(dt: number)
{
    if (played < 0)
    {
        return;
    }

    played += dt;
    unsaved += dt;

    if (played >= NUDGE_AFTER && menu.hidden && !bannerEl.classList.contains('on'))
    {
        done();
        toast('Enjoying the game? ☕ Buy me a coffee in ⚙️ Settings', undefined, 5000);
        gear.classList.add('ping');
        setTimeout(() => gear.classList.remove('ping'), 1300);

        return;
    }

    if (unsaved >= UPD_KOFI_UNSAVED_LIMIT)
    {
        store();
    }
}
