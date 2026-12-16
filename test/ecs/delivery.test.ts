import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';
import { bought, loadGame } from '../helpers';
import { BILLS, FACTS, SAVED, watchDelivery } from './delivery';

const FOLDER     = mkdtempSync(`${tmpdir()}/floe-node-`);
const MEGABYTES  = 1024 * 1024;
const TIME_LIMIT = 60_000;
const CASH       = BILLS.reduce((total, value) => total + value);

afterAll(() => rmSync(FOLDER, { recursive: true }));

async function playInNode(): Promise<ReturnType<typeof watchDelivery> & { browser: boolean }>
{
    await build({
        configFile: false, logLevel:   'silent', ssr:        { noExternal: true },
        build:      { ssr: 'test/ecs/nodeDelivery.ts', outDir: FOLDER, emptyOutDir: false },
    });

    return JSON.parse(execFileSync('node', [`${FOLDER}/nodeDelivery.js`], { encoding: 'utf8', maxBuffer: 64 * MEGABYTES }));
}

describe('three runners and the player emptying the pile', () =>
{
    it('does the same in plain Node as in the browser, on every tick', async () =>
    {
        const game           = await loadGame({ ...SAVED, c1c: CASH, tiles: bought('runner', 'runner2', 'runner3', 'sled') });
        const { simulation } = await import('../../src/simulation');
        const { C1, SLED }   = game.counters;
        C1.trading.spawnT = SLED.trading.spawnT = Infinity;
        expect(game.runner.marketFacts()).toEqual(FACTS);

        const inBrowser = watchDelivery(simulation, dt => game.game.tick(dt));
        const inNode    = await playInNode();

        expect(inNode.browser).toBe(false);
        expect(inNode.ticks.findIndex((tick, i) => tick !== inBrowser.ticks[i])).toBe(-1);
        expect(inNode.ticks).toHaveLength(inBrowser.ticks.length);
        expect(inNode.saved).toMatchObject({ ...SAVED, pile: 0, c1: expect.any(Number), c2: expect.any(Number), back: 0, money: CASH, c1c: 0 });
        expect(inNode.saved.c1 + inNode.saved.c2).toBe(SAVED.pile + SAVED.c1);
        game.saveMod.save();
        expect(JSON.parse(localStorage.getItem('floe-market-v1')!)).toMatchObject(inNode.saved);
    }, TIME_LIMIT);
});
