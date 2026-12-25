// Copies the game's models from the private floe-market-art repo into public/, which Git ignores.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const REPO   = 'https://github.com/ChefControl/floe-market-art.git';
const FOLDER = 'game';

function git(...words)
{
    execFileSync('git', words, { stdio: ['ignore', 'ignore', 'inherit'] });
}

function download(place)
{
    git('clone', '--quiet', '--depth', '1', '--filter=blob:none', '--sparse', REPO, place);
    git('-C', place, 'sparse-checkout', 'set', FOLDER);
}

const place = mkdtempSync(join(tmpdir(), 'floe-art-'));

try
{
    download(place);
    rmSync('public/models', { recursive: true, force: true });
    cpSync(join(place, FOLDER), 'public', { recursive: true });
    console.log('The models are in public/models.');
}
finally
{
    rmSync(place, { recursive: true, force: true });
}
