export const SAVE_KEY = 'floe-market-v1';

export const deviceStore = {
    read(key = SAVE_KEY)
    {
        try
        {
            return localStorage.getItem(key);
        }
        catch
        {
            return null;
        }
    },
    write(data: string, key = SAVE_KEY)
    {
        try
        {
            localStorage.setItem(key, data);

            return true;
        }
        catch
        {
            return false;
        }
    },
    remove(key = SAVE_KEY)
    {
        try
        {
            localStorage.removeItem(key);
        }
        catch
        {
            // storage unavailable
        }
    },
};
let stale            = false;
export const isStale = () => stale;

export function markStale()
{
    if (stale)
    {
        return;
    }

    stale = true;
    document.getElementById('stale')?.removeAttribute('hidden');
    document.querySelector<HTMLElement>('#stale button')?.focus(); // it's a dialog: keyboards and screen readers go there
}

export function replaceSave(raw: string)
{
    stale = true;
    deviceStore.write(raw);
}

// Erases progress for good (the Restart button). Blocks saves so nothing on the way out writes it back.
export function wipeSave()
{
    stale = true;
    deviceStore.remove();
}

let writeSave: (() => void) | undefined;

export function onSaveRequest(write: () => void)
{
    writeSave = write;
}

export function requestSave()
{
    writeSave?.();
}
