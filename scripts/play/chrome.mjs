// Starts and stops the game's own server and a Chrome nobody sees, and talks to that Chrome.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const CHROME     = process.env.CHROME ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const RUN        = join(tmpdir(), 'floe-verify');
const RUN_FILE   = join(RUN, 'run.json');
const PROFILE    = join(RUN, 'profile');
const START_WAIT = 60_000;
const STOP_WAIT  = 10_000;
const LOOK_EVERY = 50;
const SIZE       = '1280,800';

// For a computer with no graphics card, as GitHub's are: a small window, drawn without one. player.mjs picks Potato as well.
export const IS_SMALL = process.env.PLAY_SMALL === 'on';
const SMALL_SIZE      = '800,600';
const NO_CARD         = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

export const pause = wait => new Promise(done => setTimeout(done, wait));

export async function waitFor(look, { what, atMost = START_WAIT })
{
    const end = Date.now() + atMost;

    while (Date.now() < end)
    {
        const found = await look();

        if (found)
        {
            return found;
        }

        await pause(LOOK_EVERY);
    }

    throw new Error(`Waited ${atMost / 1000} s for ${what}.`);
}

export function currentRun()
{
    return existsSync(RUN_FILE) ? JSON.parse(readFileSync(RUN_FILE, 'utf8')) : null;
}

export function needRun()
{
    const run = currentRun();

    if (!run)
    {
        throw new Error('Nothing is running. Start with: floe.mjs start');
    }

    return run;
}

export async function startRun({ saves, out })
{
    const before = currentRun();

    if (before)
    {
        throw new Error(`A run is already open at ${before.page}. Only one at a time: floe.mjs stop`);
    }

    const old = oldPackages();

    if (old.length)
    {
        throw new Error(`Run npm ci first. Not the version package.json asks for: ${old.join(', ')}`);
    }

    rmSync(RUN, { recursive: true, force: true });
    mkdirSync(PROFILE, { recursive: true });
    const port = await freePort();
    const run  = { root: process.cwd(), page: `http://127.0.0.1:${port}/`, saves, out: resolve(out ?? join(tmpdir(), 'floe-evidence')), server: 0, chrome: 0 };
    mkdirSync(run.out, { recursive: true });
    run.server = startServer(port, saves);
    run.chrome = startChrome();
    writeFileSync(RUN_FILE, JSON.stringify(run));

    try
    {
        return await waitForBoth(run);
    }
    catch (error)
    {
        await stopRun();

        throw error;
    }
}

async function waitForBoth(run)
{
    const portFile = join(PROFILE, 'DevToolsActivePort');
    await Promise.all([
        waitFor(() => answers(run.page), { what: `the game's server (its log: ${join(RUN, 'server.log')})` }),
        waitFor(() => existsSync(portFile) && readFileSync(portFile, 'utf8').includes('\n'), { what: `Chrome (its log: ${join(RUN, 'chrome.log')})` }),
    ]);
    run.devtools = Number(readFileSync(portFile, 'utf8').split('\n')[0]);
    writeFileSync(RUN_FILE, JSON.stringify(run));

    return run;
}

const answers = page => fetch(page).then(answer => answer.ok, () => false);

function freePort()
{
    return new Promise((done, failed) =>
    {
        const server = createServer();
        server.once('error', failed);
        server.listen(0, '127.0.0.1', () =>
        {
            const { port } = server.address();
            server.close(() => done(port));
        });
    });
}

function startServer(port, saves)
{
    const env = { ...process.env };
    delete env.VITE_FUGU_DEMO;

    if (!saves)
    {
        env.VITE_FUGU_DEMO = '1';
    }

    return startAlone(process.execPath, { words: ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], log: 'server.log', env });
}

function startChrome()
{
    const words = [
        '--headless=new', `--user-data-dir=${PROFILE}`, '--remote-debugging-port=0', `--window-size=${IS_SMALL ? SMALL_SIZE : SIZE}`, '--enable-automation', '--mute-audio', '--no-first-run', '--no-default-browser-check',
        '--use-mock-keychain', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        ...(IS_SMALL ? NO_CARD : []), 'about:blank',
    ];

    return startAlone(CHROME, { words, log: 'chrome.log', env: process.env });
}

function startAlone(program, { words, log, env })
{
    const file  = openSync(join(RUN, log), 'w');
    const child = spawn(program, words, { detached: true, stdio: ['ignore', file, file], env });
    child.unref();

    return child.pid;
}

export async function stopRun()
{
    const run = needRun();
    stopOurs(run.chrome, PROFILE);
    stopOurs(run.server, new URL(run.page).port);
    await waitFor(() => !commandOf(run.chrome) && !commandOf(run.server), { what: 'Chrome and the server to close', atMost: STOP_WAIT });
    rmSync(RUN, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });

    return run;
}

// A number can be given to another program once ours has ended, so what it runs is looked at first.
function stopOurs(pid, sign)
{
    if (commandOf(pid).includes(sign))
    {
        process.kill(pid);
    }
}

export function commandOf(pid)
{
    try
    {
        return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).trim();
    }
    catch
    {
        return '';
    }
}

// One open line to the game's tab.
export async function connect(run)
{
    const tabs   = await fetch(`http://127.0.0.1:${run.devtools}/json`).then(answer => answer.json());
    const tab    = tabs.find(({ type }) => type === 'page');
    const socket = new WebSocket(tab.webSocketDebuggerUrl);
    const asked  = new Map();
    let last     = 0;
    await new Promise((done, failed) =>
    {
        socket.onopen  = done;
        socket.onerror = () => failed(new Error('Chrome did not answer.'));
    });

    socket.onclose   = () => asked.forEach(({ failed }) => failed(new Error('Chrome has closed.')));

    socket.onmessage = ({ data }) =>
    {
        const { id, result, error } = JSON.parse(data);
        const waiting               = asked.get(id);
        asked.delete(id);

        if (error)
        {
            waiting?.failed(new Error(error.message));
        }
        else
        {
            waiting?.done(result);
        }
    };

    return {
        close: () => socket.close(),
        send:  (method, params = {}) => new Promise((done, failed) =>
        {
            if (socket.readyState !== WebSocket.OPEN)
            {
                failed(new Error('Chrome has closed.'));

                return;
            }

            last += 1;
            asked.set(last, { done, failed });
            socket.send(JSON.stringify({ id: last, method, params }));
        }),
    };
}

// The packages that aren't the version package.json asks for: the game would be tested on something it doesn't ship with.
export function oldPackages()
{
    const { dependencies, devDependencies } = JSON.parse(readFileSync('package.json', 'utf8'));
    const old                               = [];

    for (const [name, wanted] of Object.entries({ ...dependencies, ...devDependencies }))
    {
        const file = join('node_modules', name, 'package.json');

        if (!existsSync(file) || JSON.parse(readFileSync(file, 'utf8')).version !== wanted)
        {
            old.push(name);
        }
    }

    return old;
}
