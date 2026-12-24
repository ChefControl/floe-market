const KEY = 'floe-market-stage3';

const built = import.meta.env.VITE_STAGE3 as string | undefined;
let on      = built ? built === 'on' : import.meta.env.DEV || import.meta.env.VITE_FUGU_DEMO === '1';

try
{
    const asked = new URLSearchParams(location.search).get('stage3');

    if (asked === 'on')
    {
        localStorage.setItem(KEY, '1');
    }

    if (asked === 'off')
    {
        localStorage.removeItem(KEY);
    }

    on ||= localStorage.getItem(KEY) === '1';
}
catch
{
// storage unavailable: as built
}

export const stage3On = () => on;

export function keepStage3()
{
    if (on)
    {
        return;
    }

    on = true;

    try
    {
        localStorage.setItem(KEY, '1');
    }
    catch
    {
        // on for this visit
    }
}

const DOCK_KEY = 'floe-market-new-dock';

export const newDockOn = () => dockOn;

const dockOn = keptSwitch('dock', { on: 'new', off: 'old', key: DOCK_KEY });

// A switch in the page's address that stays as it was last set.
function keptSwitch(name: string, { on: asOn, off: asOff, key }: { on: string; off: string; key: string })
{
    try
    {
        const asked = new URLSearchParams(location.search).get(name);

        if (asked === asOn)
        {
            localStorage.setItem(key, '1');
        }

        if (asked === asOff)
        {
            localStorage.removeItem(key);
        }

        return localStorage.getItem(key) === '1';
    }
    catch
    {
        return false;
    }
}

const kofi = import.meta.env.VITE_KOFI === 'on';

export const kofiOn = () => kofi;

const HERE = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

export function testSilent({ at = globalThis.location, driven = !!globalThis.navigator?.webdriver }: { at?: Pick<Location, 'search' | 'hostname'> | undefined; driven?: boolean } = {})
{
    const asked = at ? new URLSearchParams(at.search).get('sound') : null;

    if (asked === 'on')
    {
        return false;
    }

    if (asked === 'off' || driven)
    {
        return true;
    }

    const demo = import.meta.env.VITE_FUGU_DEMO === '1' || import.meta.env.MODE === 'demo';

    return demo && HERE.has(at?.hostname ?? '');
}
