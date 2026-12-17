// npm run sim:balance, sim:stage2 and sim:capacity: builds one of the reports in test/reports and runs it in plain Node.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { build } from 'vite';

const [name] = process.argv.slice(2);
const folder = mkdtempSync(`${tmpdir()}/floe-sim-`);

try
{
    await build({
        configFile: false, logLevel:   'silent', ssr:        { noExternal: true },
        build:      { ssr: `test/reports/${name}.ts`, outDir: folder, emptyOutDir: false },
    });
    execFileSync('node', [`${folder}/${name}.js`], { stdio: 'inherit' });
}
finally
{
    rmSync(folder, { recursive: true });
}
