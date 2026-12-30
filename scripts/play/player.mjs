// Somebody at the game: what they can press, click and see. Waiting is counted on the game's own clock, so a slow computer gets the time it needs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, IS_SMALL, pause, waitFor } from './chrome.mjs';

const PAGE_CODE   = readFileSync(new URL('page.js', import.meta.url), 'utf8');
const KEEP_ERRORS = `window.floeErrors = [];
addEventListener('error', event => floeErrors.push(String(event.message)));
addEventListener('unhandledrejection', event => floeErrors.push('unhandled: ' + event.reason));
${IS_SMALL ? "localStorage.setItem('floe-market-graphics', 'potato');" : ''}
{ const tell = console.error; console.error = (...words) => { floeErrors.push(words.join(' ')); tell(...words); }; }`;

// Names for spots. Where each one is stays in the game's own files.
export const PLACES = {
    'fishing':       ['ecs/marketPlan.ts', 'PAD'],
    'pile':          ['ecs/marketPlan.ts', 'PILE'],
    'counter':       ['ecs/marketPlan.ts', 'COUNTER_DROP'],
    'fish-tray':     ['ecs/marketPlan.ts', 'FISH_DROP'],
    'rice-pot':      ['ecs/marketPlan.ts', 'RICE_DROP'],
    'rice-stack':    ['ecs/marketPlan.ts', 'FIELD_STACK'],
    'market-square': ['ecs/marketPlan.ts', 'MARKET_SQUARE'],
    'sushi-square':  ['ecs/marketPlan.ts', 'SUSHI_SQUARE'],
    'counter-cash':  ['simulation.ts', 'simulation.tills.counter.at'],
    'sled-cash':     ['simulation.ts', 'simulation.tills.sled.at'],
    'kiosk-cash':    ['simulation.ts', 'simulation.tills.takeout.at'],
    'register':      ['simulation.ts', 'simulation.tills.register.at'],
    'slots':         ['ecs/floorPlan.ts', 'GAMES.slots'],
    'roulette':      ['ecs/floorPlan.ts', 'GAMES.roulette'],
    'blackjack':     ['ecs/floorPlan.ts', 'GAMES.blackjack'],
    'gong':          ['ecs/cellarPlan.ts', 'GONG_PAD'],
    'pot':           ['ecs/cellarPlan.ts', 'POT_PAD'],
    'soup-bar':      ['ecs/cellarPlan.ts', 'BAR_PAD'],
    'ladder':        ['ecs/cellarPlan.ts', 'LADDER_PAD'],
    'hatch':         ['ecs/floorPlan.ts', 'HATCH_AT'],
};

// Any upgrade's square on the floor, by its id in src/ecs/upgradePlan.ts: tile:kiosk.
const TILE = 'tile:';

const ARROWS       = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const KEY_CODES    = { Escape: 27, Enter: 13, Shift: 16, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ' ': 32 };
const CLOSE_ENOUGH = 0.25;
const RIGHT_THERE  = 0.15;
const FAR_OFF      = 0.6;
const LEAN         = 0.38;
const STUCK_AFTER  = 3;
const CLICK_WAIT   = 5;
const DEFAULT_WAIT = 30;
const LOOK_EVERY   = 40;
const REAL_LIMIT   = 300_000;

export async function withPlayer(run, act)
{
    const tab = await openTab(run);

    try
    {
        return await act(playerAt(tab, run));
    }
    finally
    {
        tab.close();
    }
}

async function openTab(run)
{
    const tab    = await connect(run);
    const helper = PAGE_CODE.replace(/^\/\/.*\n/, '').replace(/;\s*$/, '');

    // What the page works out, with floe (page.js) there to help.
    tab.run = async code =>
    {
        const { result, exceptionDetails } = await tab.send('Runtime.evaluate', { expression: `(window.floe ?? ${helper}, ${code})`, awaitPromise: true, returnByValue: true });

        if (exceptionDetails)
        {
            throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        }

        return result.value;
    };

    return tab;
}

function playerAt(tab, run)
{
    const seen = new Set();

    const noted = async looking =>
    {
        const now = await looking;
        now.showing.forEach(panel => seen.add(panel));

        return now;
    };

    return {
        seen,
        open:        (query = '') => load(tab, () => tab.send('Page.navigate', { url: run.page + query })),
        reload:      () => load(tab, () => tab.send('Page.reload')),
        openNewGame: () => openNewGame(tab, run),
        now:         () => noted(tab.run('floe.state()')),
        look:        code => tab.run(code),
        words:       selector => tab.run(`floe.words(${JSON.stringify(selector)})`),
        waitUntil:   (test, limits) => noted(waitUntil(tab, test, limits)),
        walkTo:      (place, z) => walkTo(tab, place, z),
        press:       key => press(tab, key),
        holdFor:     (key, seconds) => holdFor(tab, key, seconds),
        holdUntil:   (key, test) => holding(tab, key, () => waitUntil(tab, test)),
        click:       asked => click(tab, asked),
        shot:        name => shot(tab, join(run.out, `${name}.png`)),
    };
}

// ---------- opening ----------
// Ready means the loading screen has gone and the game's clock is going, not just that the page answered.
async function load(tab, go)
{
    await tab.send('Page.enable');
    await tab.send('Page.addScriptToEvaluateOnNewDocument', { source: KEEP_ERRORS });
    await tab.run('window.floeOld = true');
    await go();
    await waitFor(() => tab.run("!window.floeOld && !!window.floeErrors && document.readyState === 'complete' && !document.getElementById('loading')").catch(() => false), { what: 'the loading screen to go' });
    await waitFor(() => tab.run('floe.state().then(now => now.seconds > 0)').catch(() => false), { what: "the game's clock to start" });
}

// The game saves as its page closes, so it's closed before what it saved is cleared away.
async function openNewGame(tab, run)
{
    await tab.send('Page.navigate', { url: 'about:blank' });
    await waitFor(() => tab.run("location.href === 'about:blank'").catch(() => false), { what: 'the last game to close' });
    await tab.send('Storage.clearDataForOrigin', { origin: new URL(run.page).origin, storageTypes: 'all' });
    await load(tab, () => tab.send('Page.navigate', { url: run.page }));
}

// ---------- waiting ----------
// `test` is a function of the game's state, run in the page: now => now.money > 0.
async function waitUntil(tab, test, { atMost = DEFAULT_WAIT, what = String(test) } = {})
{
    const code  = `floe.state().then(now => ({ now, isSo: !!(${test})(now) }))`;
    const end   = Date.now() + REAL_LIMIT;
    const first = (await tab.run('floe.state()')).seconds;

    while (Date.now() < end)
    {
        const { now, isSo } = await tab.run(code);

        if (isSo)
        {
            return now;
        }

        if (now.seconds - first > atMost)
        {
            throw new Error(`Waited ${atMost} s in the game for ${what}`);
        }

        await pause(LOOK_EVERY);
    }

    throw new Error(`The game is too slow or has stopped, waiting for ${what}`);
}

// ---------- keys and clicks ----------
function press(tab, key)
{
    return holding(tab, key, () => pause(LOOK_EVERY));
}

async function holdFor(tab, key, seconds)
{
    const { seconds: from } = await tab.run('floe.state()');

    return holding(tab, key, () => waitUntil(tab, `now => now.seconds >= ${from + seconds}`, { atMost: seconds + 1 }));
}

async function holding(tab, key, act)
{
    await keyDown(tab, key);

    try
    {
        return await act();
    }
    finally
    {
        await keyUp(tab, key);
    }
}

// It gives a button a moment to come up, as a player would, then says why it can't be clicked.
async function click(tab, asked)
{
    const code = `floe.target(${JSON.stringify(asked)})`;
    await waitUntil(tab, `() => !${code}.problem`, { atMost: CLICK_WAIT }).catch(() => null);
    const spot = await tab.run(code);

    if (spot.problem)
    {
        throw new Error(spot.problem);
    }

    const at = { x: spot.x, y: spot.y, button: 'left', clickCount: 1 };
    await tab.send('Input.dispatchMouseEvent', { ...at, type: 'mouseMoved', button: 'none' });
    await tab.send('Input.dispatchMouseEvent', { ...at, type: 'mousePressed' });
    await tab.send('Input.dispatchMouseEvent', { ...at, type: 'mouseReleased' });

    return spot.words;
}

function keyDown(tab, key)
{
    return tab.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...keyNames(key) });
}

function keyUp(tab, key)
{
    return tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...keyNames(key) });
}

function keyNames(key)
{
    if (/^[a-z]$/i.test(key))
    {
        return { key, code: `Key${key.toUpperCase()}`, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) };
    }

    if (/^\d$/.test(key))
    {
        return { key, code: `Digit${key}`, windowsVirtualKeyCode: key.charCodeAt(0) };
    }

    return { key, code: key, windowsVirtualKeyCode: KEY_CODES[key] ?? 0 };
}

async function shot(tab, file)
{
    const { data } = await tab.send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(data, 'base64'));

    return file;
}

// ---------- walking ----------
async function walkTo(tab, place, z)
{
    const to             = await spotOf(tab, place, z);
    const { off, spots } = await tab.run(`floe.route(${JSON.stringify(to)})`);

    if (off > FAR_OFF)
    {
        throw new Error(`No way to ${place}: the nearest they can stand is ${off} away. Is it open yet?`);
    }

    const walker = { tab, spots, directions: await tab.run('floe.keyDirections()'), down: new Set() };

    try
    {
        return await follow(walker);
    }
    finally
    {
        await steer(walker, new Set());
    }
}

async function spotOf(tab, place, z)
{
    if (z !== undefined)
    {
        return { x: Number(place), z: Number(z) };
    }

    if (place?.startsWith(TILE))
    {
        return tab.run(`floe.tileAt(${JSON.stringify(place.slice(TILE.length))})`);
    }

    if (!PLACES[place])
    {
        throw new Error(`No place called ${place}. Places: ${Object.keys(PLACES).join(', ')}`);
    }

    return tab.run(`floe.placeAt(...${JSON.stringify(PLACES[place])})`);
}

async function follow(walker)
{
    const last = { x: Infinity, z: Infinity, seconds: 0 };

    while (walker.spots.length)
    {
        const { player, seconds } = await walker.tab.run('floe.state()');

        if (far(player, last) > CLOSE_ENOUGH)
        {
            Object.assign(last, { x: player.x, z: player.z, seconds });
        }

        if (seconds - last.seconds > STUCK_AFTER)
        {
            stopHere(walker, player);
        }

        passReached(walker.spots, player);
        await steer(walker, keysTowards(walker, player));
    }

    return (await walker.tab.run('floe.state()')).player;
}

const far = (from, to) => Math.hypot(from.x - to.x, from.z - to.z);

// Stepping back and forth over the last spot is as close as a slow computer gets.
function stopHere({ spots }, player)
{
    if (far(spots.at(-1), player) > CLOSE_ENOUGH)
    {
        throw new Error(`Stuck at ${player.x}, ${player.z}${player.held.length ? `, held by ${player.held.join(', ')}` : ''}`);
    }

    spots.length = 0;
}

// Any spot further on that's already reached counts, so a corner cut short isn't walked back to.
function passReached(spots, player)
{
    for (let i = spots.length - 1; i >= 0; i--)
    {
        const near = i === spots.length - 1 ? RIGHT_THERE : CLOSE_ENOUGH;

        if (far(spots[i], player) < near)
        {
            spots.splice(0, i + 1);

            return;
        }
    }
}

function keysTowards({ spots, directions: { up, right } }, player)
{
    const keys = new Set();

    if (!spots.length)
    {
        return keys;
    }

    const x      = spots[0].x - player.x;
    const z      = spots[0].z - player.z;
    const length = Math.hypot(x, z);
    const ahead  = (x * up.x + z * up.z) / length;
    const aside  = (x * right.x + z * right.z) / length;

    if (Math.abs(ahead) > LEAN)
    {
        keys.add(ahead > 0 ? ARROWS.up : ARROWS.down);
    }

    if (Math.abs(aside) > LEAN)
    {
        keys.add(aside > 0 ? ARROWS.right : ARROWS.left);
    }

    return keys;
}

async function steer({ tab, down }, keys)
{
    for (const key of [...down])
    {
        if (!keys.has(key))
        {
            down.delete(key);
            await keyUp(tab, key);
        }
    }

    for (const key of keys)
    {
        if (!down.has(key))
        {
            down.add(key);
            await keyDown(tab, key);
        }
    }
}
