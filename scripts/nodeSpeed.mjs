// npm run sim:speed: plays the game in plain Node with nothing drawn, ten times over, and says how fast it went.
// Run it on a quiet machine. A tick is a sixtieth of a second of play.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';

const RUNS            = 10;
const TICKS_IN_SECOND = 60;

const folder = mkdtempSync(`${tmpdir()}/floe-speed-`);

await build({
    configFile: false, logLevel:   'silent', ssr:        { noExternal: true },
    build:      { ssr: 'test/ecs/nodeSpeed.ts', outDir: folder, emptyOutDir: false },
});

const speeds = new Map();

for (let run = 0; run < RUNS; run++)
{
    for (const [name, speed] of JSON.parse(execFileSync('node', [`${folder}/nodeSpeed.js`], { encoding: 'utf8' })))
    {
        speeds.set(name, [...speeds.get(name) ?? [], speed]);
    }
}

rmSync(folder, { recursive: true });

for (const [name, all] of speeds)
{
    const sorted = all.sort((one, other) => one - other);
    const middle = sorted[Math.floor(RUNS / 2)];
    console.log(`${name}: ${middle.toLocaleString('en-US')} ticks a second (${sorted[0].toLocaleString('en-US')} to ${sorted[RUNS - 1].toLocaleString('en-US')}), ${Math.round(middle / TICKS_IN_SECOND)} times as fast as played`);
}
