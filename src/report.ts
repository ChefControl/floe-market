import { prefs } from './audio';
import { cloud, cloudEnabled, onCloud, sendReport, type Report, type Sent } from './cloud';
import { recentErrors, view3d } from './errors';
import { frameRate, gfx } from './graphics';
import { level, stage } from './layout';
import { player } from './player';
import { camera, gpu, renderer, scene } from './render';
import { deviceStore, save, SAVE_KEY } from './save';
import { current } from './season';
import { openSettings } from './settings';
import { celebrate } from './sendFx';
import { INK, paint, sketch, type Stroke } from './sketch';
import { toast } from './ui';
import { viewSize } from './viewSize';

export const TEXT_MAX = 1000;

export const SHOT_MAX  = 200_000;
export const  SAVE_MAX = 100_000;

export const KEEP_DAYS = 30;

const SHOT_W = 640;

export const QUOTA   = 20;
export const  WINDOW = 3_600_000;
export const  GAP    = 1000;

export const QUEUE_KEY  = 'floe-reports';
export const  COUNT_KEY = 'floe-report-count';

const QUEUE_MAX = 2;
// How long Send waits for the picture as the player sees it, if it isn't made yet, before it goes without, in ms.
export const UI_WAIT = 4000;

const NOT_SHOWN = new Set(['report', 'draw', 'sendFx', 'game']);

const PANELS = ['shop', 'look', 'rouletteAsk', 'roulette', 'blackjackAsk', 'blackjack', 'slotsAsk', 'slots', 'bubbly', 'tears',
    'shameCard', 'shame', 'korki', 'scores', 'cloudPick', 'stale', 'glLost', 'hint', 'gong', 'coin', 'fightCard', 'offer', 'eddie',
    'monteAsk', 'monte', 'loans', 'denBar', 'denGus'];

const elementById = (id: string) => document.getElementById(id)!;

export const NEWS_KEY = 'floe-market-report-news';

export const NEWS_AFTER = 3;
// A player who played before reports came (their save was here when the game loaded) gets told; a new one doesn't.
let news      = false;
let  newsWait = 0;

try
{
    const was = localStorage.getItem(NEWS_KEY);
    news = was === null ? !!localStorage.getItem(SAVE_KEY) : was === 'new';

    if (was === null)
    {
        localStorage.setItem(NEWS_KEY, news ? 'new' : 'seen');
    }
}
catch
{
// storage unavailable: nobody to tell
}

function newsSeen()
{
    news = false;

    try
    {
        localStorage.setItem(NEWS_KEY, 'seen');
    }
    catch
    {
        // it may come again next time
    }
}

const row      = elementById('reportCat');
const  win     = elementById('report');
const  name    = elementById('reportName');
const text     = elementById('reportText') as HTMLTextAreaElement;
const  count   = elementById('reportCount');
const shotImg  = elementById('reportShot') as HTMLImageElement;
const shotOn   = elementById('reportShotOn') as HTMLInputElement;
const  stateOn = elementById('reportStateOn') as HTMLInputElement;
const warn     = elementById('reportWarn');
const  notice  = elementById('reportNotice');
const kinds    = [...elementById('reportKind').querySelectorAll<HTMLButtonElement>('button')];
const drawBtn  = elementById('reportDraw') as HTMLButtonElement;

let world: HTMLCanvasElement | null   = null;
let  screen: HTMLCanvasElement | null = null;
let  strokes: Stroke[]                = [];
let shot                              = '';
let  ui                               = '';

let making: Promise<void> = Promise.resolve();
let  opens                = 0;
let kind: Report['kind']  = 'bug';

export function takeShot()
{
    try
    {
    // the game's canvas is cleared once a frame is shown, so draw one and copy it straight away
        renderer.render(scene, camera);
        const src     = renderer.domElement;
        const  width2 = Math.min(SHOT_W, src.width || SHOT_W);
        const out     = document.createElement('canvas');
        out.width = width2;
        out.height = Math.round(width2 * (src.height || 1) / (src.width || 1));
        out.getContext('2d')?.drawImage(src, 0, 0, out.width, out.height);

        return out;
    }
    catch
    {
        return null;
    }
}

let pageKit: Promise<typeof import('html2canvas')> | undefined;

export async function takeUi(world: HTMLCanvasElement)
{
    try
    {
    // loaded once, or again next time if it couldn't be
        const { default: html2canvas } = await (pageKit ??= import('html2canvas').catch(entry =>
        {
            pageKit = undefined;
            throw entry;
        }));
        const dOMRect = renderer.domElement.getBoundingClientRect();
        const layer   = await html2canvas(document.body, {
            backgroundColor: null, logging:         false, scale:           world.width / (dOMRect.width || viewSize.w),
            x:               dOMRect.left + scrollX, y:               dOMRect.top + scrollY, width:           dOMRect.width || viewSize.w, height:          dOMRect.height || viewSize.h,
            windowWidth:     viewSize.w, windowHeight:    viewSize.h,
            // (another site's frame, put in the page by the browser or an extension, can't be drawn anyway)
            ignoreElements:  el => NOT_SHOWN.has(el.id) || el.tagName === 'IFRAME',
            onclone:         doc =>
            {
                // the page's own colour is behind the game, not over it
                for (const el of [doc.documentElement, doc.body])
                {
                    el.style.background = 'transparent';
                }

                // html2canvas draws a slider as a box with its number in: a line with a knob where it's set, instead
                for (const sl of doc.querySelectorAll<HTMLInputElement>('input[type=range]'))
                {
                    const lo       = Number(sl.min || 0);
                    const  hi      = Number(sl.max || 100);
                    const  at      = (Number(sl.value) - lo) / (hi - lo || 1);
                    const knob     = doc.createElement('div');
                    const  height2 = sl.offsetHeight || 20;
                    knob.style.cssText = `display:inline-block;vertical-align:middle;width:${sl.offsetWidth}px;height:${height2}px;`
            + `background:radial-gradient(circle ${height2 / 2 - 1}px at ${Math.round(at * 100)}% 50%, #fff 98%, transparent),`
            + 'linear-gradient(transparent 42%, rgba(255,255,255,.45) 42% 58%, transparent 58%)';
                    sl.replaceWith(knob);
                }
            },
        });
        const out = document.createElement('canvas');
        out.width = world.width;
        out.height = world.height;
        const context = out.getContext('2d');
        context?.drawImage(world, 0, 0);
        context?.drawImage(layer, 0, 0, out.width, out.height);

        return out;
    }
    catch
    {
        return null;
    }
}

function jpeg(canvas: HTMLCanvasElement)
{
    try
    {
        for (const other of [0.7, 0.5])
        {
            const url = canvas.toDataURL('image/jpeg', other);

            if (url.startsWith('data:image/jpeg') && url.length <= SHOT_MAX)
            {
                return url;
            }
        }
    }
    catch
    {
        // no picture, then
    }

    return '';
}

async function draw()
{
    const pic = screen ?? world;

    if (!pic || !shotOn.checked)
    {
        return;
    }

    const kept = await sketch(pic, strokes, kind === 'idea');

    if (kept)
    {
        strokes = kept;
        repaint();
    }

    drawBtn.focus();
}

function withLines(pic: HTMLCanvasElement)
{
    const out = document.createElement('canvas');
    paint({ out, base: pic, strokes, ink: INK[kind] });

    return jpeg(out);
}

function repaint()
{
    if (!world)
    {
        return;
    }

    shot = withLines(world) || shot;

    if (screen)
    {
        ui = withLines(screen) || ui;
    }

    shotImg.src = ui || shot;
    drawBtn.classList.toggle('drawn', strokes.length > 0);
}

function live()
{
    const point = player.g.position;

    return JSON.stringify({
        x:      Math.round(point.x * 10) / 10, z:      Math.round(point.z * 10) / 10,
        facing: Math.round(player.g.rotation.y * 180 / Math.PI),
        stage:  stage.n,
        cellar: level.down,
        season: current(),
        open:   PANELS.filter(id =>
        {
            const el = document.getElementById(id);

            return !!el && !el.hidden;
        }),
        muted:   prefs.mute,
        cloud:   cloud.state,
        minutes: Math.round(performance.now() / 60_000),
    });
}

function device()
{
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;

    return JSON.stringify({
        graphics:     gfx.picked ? gfx.quality : 'auto ' + gfx.quality,
        fps:          Math.round(frameRate.fps),
        lost3d:       view3d.lost,
        lost3dHidden: view3d.lostHidden,
        gpu,
        memory:       memory ? `${memory} GB` : null,
        screen:       `${viewSize.w}x${viewSize.h}@${Math.round(devicePixelRatio * 100) / 100}`,
        touch:        window.matchMedia?.('(pointer: coarse)').matches ?? false,
        browser:      navigator.userAgent.slice(0, 200),
    });
}

function saveNow()
{
    save();
    const raw = deviceStore.read();

    return raw && raw.length < SAVE_MAX ? raw : undefined;
}

// A name for the report, the way Firestore makes them, so sending it again from the device can't make two.
function newId()
{
    const uint8Array = crypto.getRandomValues(new Uint8Array(20));

    return [...uint8Array].map(second => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[second % 62]).join('');
}

const words = (label: string[]) => label.length < 2 ? label.join('') : label.slice(0, -1).join(', ') + ' and ' + label[label.length - 1];

function showNotice()
{
    const pic    = shotOn.checked && !!shot;
    const  state = stateOn.checked;
    notice.textContent = words(['your note', ...(pic ? ['this picture'] : []), ...(state ? ['your game state'] : [])]);
    elementById('whatShot').hidden = !pic;
    elementById('whatState').hidden = !state;
    elementById('whatKept').hidden = !pic && !state;

    const chooseTextContent = (): string | null =>
    {
        if (pic && state)
        {
            return 'the picture and game state are';
        }

        if (pic)
        {
            return 'the picture is';
        }

        return 'the game state is';
    };

    elementById('whatKeptText').textContent = chooseTextContent();
    const lost = [
        ...(shotOn.checked ? [] : ['Without the picture, it may be hard to see what went wrong.']),
        ...(stateOn.checked ? [] : ['Without your game state, the developer may not be able to make it happen again to fix it.']),
    ];
    warn.textContent = lost.join(' ');
    warn.hidden = !lost.length;
    shotImg.classList.toggle('off', !shotOn.checked);
    drawBtn.disabled = !shotOn.checked;
}

function showCount()
{
    count.textContent = `${text.value.length} / ${TEXT_MAX}`;
}

function setKind(factor: Report['kind'])
{
    kind = factor;

    for (const second of kinds)
    {
        second.setAttribute('aria-checked', String(second.dataset.kind === factor));
    }

    text.placeholder = factor === 'bug' ? 'What happened? What did you expect instead?' : 'What would you like in the game?';
    elementById('reportDrawName').textContent = factor === 'bug' ? 'Draw-a-Bug' : 'Doodle It';
    win.dataset.kind = factor;

    if (strokes.length)
    {
        repaint();
    } // the lines take the new kind's ink
}

function showRow()
{
    const signedIn = !!cloud.user;
    name.textContent = signedIn ? 'Report a bug or idea' : 'Sign in to send a report';

    if (signedIn)
    {
        row.setAttribute('aria-haspopup', 'dialog');
    }
    else
    {
        row.removeAttribute('aria-haspopup');
        win.hidden = true;
    }
}

export function openReport(note = '')
{
    if (news)
    {
        newsSeen();
    } // found it already

    if (!cloud.user)
    {
        elementById('cloud').click();

        return;
    }

    openSettings({ open: false });
    world = takeShot();
    screen = null;
    strokes = [];
    shot = world ? jpeg(world) : '';
    ui = '';

    applyOpened();

function applyOpened()
{
if (!shot)
    {
        world = null;
    }

    const opened = ++opens;
    const  pic   = world;
    making = pic ? takeUi(pic).then(canvas =>
    {
        if (opened !== opens || !canvas)
        {
            return;
        }

        screen = canvas;
        repaint();
    }) : Promise.resolve();
    shotImg.hidden = drawBtn.hidden = !shot;
    drawBtn.classList.remove('drawn');

    if (shot)
    {
        shotImg.src = shot;
    }

    shotOn.checked = stateOn.checked = true;
    shotOn.disabled = !shot;

    if (note)
    {
        setKind('bug');
        text.value = note.slice(0, TEXT_MAX);
    }
}

    (elementById('reportWhat') as HTMLDetailsElement).open = false; // What's sent starts folded
    win.hidden = false;
    showNotice();
    showCount();
    kinds.find(button => button.dataset.kind === kind)?.focus();
}

function closeReport()
{
    if (win.hidden)
    {
        return;
    }

    // a keyboard goes back to the gear the window was opened from
    const focused = win.contains(document.activeElement);
    win.hidden = true;

    if (focused)
    {
        elementById('gear').focus();
    }
}

// ---------- sending, and the reports waiting for the cloud ----------
const readQueue = (): Report[] =>
{
    try
    {
        return JSON.parse(deviceStore.read(QUEUE_KEY) ?? '[]') as Report[];
    }
    catch
    {
        return [];
    }
};

function writeQueue(report: Report[])
{
    for (let keep = report.slice(-QUEUE_MAX); keep.length; keep = keep.slice(1))
    {
        if (deviceStore.write(JSON.stringify(keep), QUEUE_KEY))
        {
            return;
        }
    }

    deviceStore.remove(QUEUE_KEY);
}

interface Count { since: number; n: number; last: number }

function sentCount(now = Date.now()): Count
{
    try
    {
        const count2 = JSON.parse(deviceStore.read(COUNT_KEY) ?? '') as Count;

        if (now - count2.since <= WINDOW && count2.n > 0)
        {
            return { ...count2, last: Number(count2.last) || 0 };
        }
    }
    catch
    {
        // none kept yet
    }

    return { since: now, n: 0, last: 0 };
}

let sending: Promise<unknown> = Promise.resolve();

function sendSpaced(report: Report): Promise<Sent>
{
    const go = sending.then(async () =>
    {
        const wait = sentCount().last + GAP - Date.now();

        if (wait > 0)
        {
            await new Promise(res => setTimeout(res, wait));
        }

        const how = await sendReport(report);

        if (how === 'sent')
        {
            const count2 = sentCount();
            deviceStore.write(JSON.stringify({ since: count2.since, n: count2.n + 1, last: Date.now() }), COUNT_KEY);
        }

        return how;
    });
    sending = go.catch(() =>
    {});

    return go;
}

let flushing = false;

// Sends the reports waiting on the device, oldest first, while the cloud takes them.
export async function flush()
{
    if (flushing || !cloud.user)
    {
        return;
    }

    flushing = true;

    try
    {
        for (let index = readQueue(); index.length; index = readQueue())
        {
            const report = index[0];
            const  how   = await sendSpaced(report);

            if (how === 'offline')
            {
                return;
            }

            // refused: most likely it got through last time and was waiting in Firebase, so it's there already
            writeQueue(readQueue().filter(report2 => report2.id !== report.id));
        }
    }
    finally
    {
        flushing = false;
    }
}

async function send()
{
    const note = text.value.trim();

    if (!note)
    {
        const applyWarn = () =>
{
warn.textContent = 'Write a few words first.';
        warn.hidden = false;
        text.focus();
};
applyWarn();

        return;
    }

    const count2 = sentCount();

    if (count2.n >= QUOTA)
    {
        const min = Math.max(1, Math.ceil((count2.since + WINDOW - Date.now()) / 60_000));
        toast(`That's ${QUOTA} reports this hour. You can send more in ${min} minute${min === 1 ? '' : 's'}`, 'report', 3200);

        return;
    }

    const pic            = shotOn.checked && !!shot;
    const { opened, report } = makeOpened();

function makeOpened()
{
const  opened        = opens;
    const report = makeReport();

function makeReport()
{
const report: Report = {
        id:     newId(), kind, text:   note.slice(0, TEXT_MAX), build:  __BUILD__, device: device(),
        errors: JSON.stringify(recentErrors), keep:   KEEP_DAYS,
        ...(stateOn.checked ? { live: live(), save: saveNow() } : {}),
        ...(pic ? { shot } : {}),
    };
    applyText();

function applyText()
{
text.value = '';
    closeReport();
    celebrate(kind);
}
return report;
}
return { opened, report };
}

    // the picture as the player saw it may still be being made
    if (pic)
    {
        await Promise.race([making, new Promise(res => setTimeout(res, UI_WAIT))]);

        if (ui && opened === opens)
        {
            report.ui = ui;
        }
    }

    // sent, the moment above says so; it only needs words when it didn't go
    const how = await sendSpaced(report);

    applyReport();

function applyReport()
{
if (how === 'refused')
    {
        toast("Couldn't send it just now. Try again later", 'report', 2600);
    }
    else if (how === 'offline')
    {
        writeQueue([...readQueue(), report]);
        toast("Thanks! It'll send when you're back online", 'report', 2600);
    }
}
}

// Call every frame: tells a returning player once that they can report from the menu (when nothing's open over it).
export function updReports(dt: number)
{
    if (!news || row.hidden)
    {
        return;
    }

    newsWait += dt;

    if (newsWait < NEWS_AFTER || !elementById('settings').hidden || !win.hidden || elementById('banner').classList.contains('on'))
    {
        return;
    }

    newsSeen();
    toast('🐞 You can now report bugs and ideas from the ⚙️ menu', undefined, 5000);
}

export function initReports()
{
    if (!cloudEnabled())
    {
        return;
    }

    row.hidden = false;
    elementById('errReport').hidden = false;
    row.addEventListener('click', () => openReport());
    // ✕, Cancel, a click on the dimmed game around it, or Escape (unless Draw-a-Bug is open over it, sketch.ts) closes it
    elementById('reportClose').addEventListener('click', closeReport);
    win.addEventListener('click', event =>
    {
        if (event.target === win)
        {
            closeReport();
        }
    });
    window.addEventListener('keydown', event =>
    {
        if (event.key === 'Escape')
        {
            closeReport();
        }
    });

    applyClick();

function applyClick()
{
for (const second of kinds)
    {
        second.addEventListener('click', () => setKind(second.dataset.kind as Report['kind']));
    }

    text.maxLength = TEXT_MAX;
    text.addEventListener('input', () =>
    {
        showCount();

        if (text.value.trim())
        {
            showNotice();
        }
    });
    shotOn.addEventListener('change', showNotice);
    stateOn.addEventListener('change', showNotice);
    elementById('reportCancel').addEventListener('click', closeReport);
    drawBtn.addEventListener('click', () =>
    {
        void draw();
    });
    shotImg.addEventListener('click', () =>
    {
        void draw();
    });
    elementById('reportSend').addEventListener('click', () =>
    {
        void send();
    });
    elementById('errReport').addEventListener('click', () => openReport(recentErrors[recentErrors.length - 1] ?? elementById('errMsg').textContent ?? ''));
    // signing in, or coming back online, sends what was waiting
    onCloud(() =>
    {
        showRow();

        if (cloud.user && cloud.state === 'saved')
        {
            void flush();
        }
    });
    window.addEventListener('online', () =>
    {
        void flush();
    });
    setKind('bug');
    showRow();
}
}
