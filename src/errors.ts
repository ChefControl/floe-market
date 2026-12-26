const RELOAD_ONCE_THRESHOLD_LIMIT = 60_000;

const errBox = document.getElementById('err')!;
const errMsg = document.getElementById('errMsg')!;

const KEEP = 10;

export const recentErrors: string[] = [];
let lastFrameError                  = '';

export function note(message2: string)
{
    recentErrors.push(message2.slice(0, 300));

    if (recentErrors.length > KEEP)
    {
        recentErrors.shift();
    }
}

export function showErr(message2: string)
{
    // (with the 3D view gone, its dialog says what's wrong: what breaks without it is no news)
    if (view3d.down)
    {
        return;
    }

    errBox.style.display = 'block';
    errMsg.textContent = message2;
}

window.addEventListener('error', errorEvent =>
{
    const message2 = 'Something broke: ' + (errorEvent.message ? errorEvent.message : errorEvent.type);
    note(message2 + (errorEvent.filename ? ` (${errorEvent.filename.split('/').pop()}:${errorEvent.lineno})` : ''));

    if (errorEvent.message === 'Script error.' && !errorEvent.filename)
    {
        return;
    }

    showErr(message2);
});

// A frame that threw: said once, however many frames after it throw the same.
export function frameFailed(error: unknown)
{
    const message2 = 'Something broke: ' + String((error as Error | undefined)?.message ?? error);

    if (message2 === lastFrameError)
    {
        return;
    }

    lastFrameError = message2;
    note(message2);
    showErr(message2);
}

// a promise that failed with nothing to catch it: no box (the game carries on), but a report should know
window.addEventListener('unhandledrejection', promiseRejectionEvent =>
{
    note('Unhandled: ' + String((promiseRejectionEvent.reason as Error | undefined)?.message ?? promiseRejectionEvent.reason));
});

// When this tab last reloaded to catch up with a deploy (index.html's inline script uses it too).
export const RELOAD_KEY = 'floe-market-reload';
export const page       = { reload: () => location.reload() };

export function reloadOnce()
{
    try
    {
        if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY)) < RELOAD_ONCE_THRESHOLD_LIMIT)
        {
            return false;
        }

        sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    }
    catch
    {
        return false;
    }

    page.reload();

    return true;
}

window.addEventListener('vite:preloadError', vitePreloadErrorEvent =>
{
    if (reloadOnce())
    {
        vitePreloadErrorEvent.preventDefault();
    }
});

const glDialog = document.getElementById('glLost')!;
const glWhy    = document.getElementById('glLostWhy')!;

export const GL_SAYS = { start: 'Restart your browser to bring back the 3D', lost: 'The 3D view stopped. Your game is saved.' };

export const view3d = { down: false, lost: 0, lostHidden: 0 };
glDialog.querySelector('button')!.addEventListener('click', () => page.reload());

export function glGone(why: keyof typeof GL_SAYS, detail = '')
{
    note(`3D view ${why === 'start' ? "didn't start" : 'lost'}${detail ? ': ' + detail : ''}`);
    view3d.down = true;
    errBox.style.display = 'none';
    glWhy.textContent = GL_SAYS[why];
    glDialog.hidden = false;
    glDialog.querySelector('button')!.focus(); // it's a dialog: keyboards and screen readers go there
}

export function glBack()
{
    view3d.down = false;
    glDialog.hidden = true;
}
