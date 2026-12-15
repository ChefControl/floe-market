import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const CHECKED        = ['src', 'test'];
const CODE           = /\.(ts|js|mjs)$/;
const VENDOR         = 'src/vendor/';
const FEWEST_FILES   = 100;
const FIX_ROUNDS     = 10;
const MOST_SHOWN     = 15;
const FOUND_PROBLEMS = 1;
const OUTPUT_LIMIT   = 1 << 28;

main();

function main()
{
    const files = codeFiles(...CHECKED, 'scripts');

    if (process.argv.includes('--fix'))
    {
        fixLayout(files);
    }

    report([...findProblems(), ...layoutProblems(files)]);
}

function git(...words)
{
    return execFileSync('git', words, { encoding: 'utf8', maxBuffer: OUTPUT_LIMIT, stdio: ['ignore', 'pipe', 'ignore'] });
}

function oxlint(words)
{
    try
    {
        return execFileSync('node_modules/.bin/oxlint', [...words, '-f', 'json'], { encoding: 'utf8', maxBuffer: OUTPUT_LIMIT });
    }
    catch (error)
    {
        if (error.status === FOUND_PROBLEMS && error.stdout)
        {
            return error.stdout;
        }

        throw error;
    }
}

function toProblems(output)
{
    const problems = [];

    for (const found of JSON.parse(output).diagnostics)
    {
        problems.push({
            file: found.filename,
            rule: found.code,
            line: found.labels[0]?.span.line ?? 1,
            text: `${found.message} ${found.help ?? ''}`,
        });
    }

    return problems;
}

function findProblems()
{
    const output  = oxlint(CHECKED);
    const checked = JSON.parse(output).number_of_files;

    if (!(checked > FEWEST_FILES))
    {
        throw new Error(`Oxlint checked too few files: ${checked}`);
    }

    return [...toProblems(output), ...disabledRules()];
}

function codeFiles(...folders)
{
    const files = [];

    for (const file of git('ls-files', '-co', '--exclude-standard', ...folders).split('\n'))
    {
        if (CODE.test(file) && !file.startsWith(VENDOR) && existsSync(file))
        {
            files.push(file);
        }
    }

    return files;
}

function disabledRules()
{
    const problems = [];

    for (const file of codeFiles(...CHECKED))
    {
        for (const [index, line] of readFileSync(file, 'utf8').split('\n').entries())
        {
            if (/(oxlint|eslint)-disable/.test(line))
            {
                problems.push({ file, rule: 'disabled-rule', line: index + 1, text: 'Switches a lint rule off. Fix the cause, or ask the owner.' });
            }
        }
    }

    return problems;
}

function layoutProblems(files)
{
    return toProblems(oxlint(['-c', '.oxlintrc.layout.json', ...files]));
}

function fixLayout(files)
{
    for (let round = 0; round < FIX_ROUNDS; round++)
    {
        const output = oxlint(['-c', '.oxlintrc.layout.json', '--fix', ...files]);

        if (toProblems(output).length === 0)
        {
            break;
        }
    }
}

function report(problems)
{
    const shown = new Map();

    for (const { file, rule, line, text } of problems)
    {
        const key  = `${file} ${rule}`;
        const seen = (shown.get(key) ?? 0) + 1;

        shown.set(key, seen);

        if (seen <= MOST_SHOWN)
        {
            console.error(`${file}:${line} ${rule} ${text}`);
        }
        else if (seen === MOST_SHOWN + 1)
        {
            console.error(`${file} has more of ${rule}`);
        }
    }

    if (shown.size === 0)
    {
        console.log('No lint problems.');

        return;
    }

    console.error(`\nLint problems in ${shown.size} place(s). "npm run fix" tidies the layout. AGENTS.md and TASTE.md explain the rest.`);
    process.exitCode = FOUND_PROBLEMS;
}
