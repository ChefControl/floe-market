import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';

const MEGABYTES = 1024 * 1024;

// Builds a file of this folder and runs it in plain Node, with no browser and no test tools. Hands back what it wrote.
export async function runInNode(name: string, input: unknown = null): Promise<unknown>
{
    const folder = mkdtempSync(`${tmpdir()}/floe-node-`);

    try
    {
        await build({
            configFile: false, logLevel:   'silent', ssr:        { noExternal: true },
            build:      { ssr: `test/ecs/${name}.ts`, outDir: folder, emptyOutDir: false },
        });

        return JSON.parse(execFileSync('node', [`${folder}/${name}.js`], { encoding: 'utf8', input: JSON.stringify(input), maxBuffer: 64 * MEGABYTES }));
    }
    finally
    {
        rmSync(folder, { recursive: true });
    }
}
