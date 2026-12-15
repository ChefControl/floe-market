// Fails only on problems the code didn't have before. AGENTS.md and TASTE.md explain the rules.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BASELINE       = 'lint-baseline.json';
const LAYOUT_LATER   = 'layout-later.json';
const CONFIG         = '.oxlintrc.json';
const OWN_RULES      = ['scripts/lintRules.mjs', 'scripts/tasteRules.mjs'];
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
    const base = baseBranch();

    if (process.argv.includes('--fix'))
    {
        fixLayout();
    }

    if (process.argv.includes('--update'))
    {
        writeFileSync(BASELINE, toJson(count(findProblems())));
        console.log('Baseline written.');

        return;
    }

    const problems = findProblems();
    const worse    = compare(problems, allowedCounts(base), base);
    const untidy   = layoutProblems(filesForLater(base));

    report([...worse, ...untidy]);
}

function baseBranch()
{
    const at = process.argv.indexOf('--base');

    return at === -1 ? null : process.argv[at + 1];
}

function git(...words)
{
    return execFileSync('git', words, { encoding: 'utf8', maxBuffer: OUTPUT_LIMIT, stdio: ['ignore', 'pipe', 'ignore'] });
}

function readAt(file, base)
{
    if (base === null)
    {
        return readFileSync(file, 'utf8');
    }

    const listed = git('ls-tree', '--name-only', base, file).trim();

    return listed === '' ? null : git('show', `${base}:${file}`);
}

function readJson(file, base)
{
    return JSON.parse(readAt(file, base) ?? readAt(file, null));
}

function toJson(value)
{
    return `${JSON.stringify(value, null, 1)}\n`;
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

function count(problems)
{
    const counts = {};

    for (const { file, rule } of problems.toSorted((one, other) => `${one.file} ${one.rule}` < `${other.file} ${other.rule}` ? -1 : 1))
    {
        counts[file] ??= {};
        counts[file][rule] = (counts[file][rule] ?? 0) + 1;
    }

    return counts;
}

function allowedCounts(base)
{
    const own = readJson(BASELINE, null);

    if (base === null)
    {
        return (file, rule) => own[file]?.[rule] ?? 0;
    }

    const before  = readJson(BASELINE, base);
    const changed = changedRules(base);

    return (file, rule) => (changed(rule) ? own : before)[file]?.[rule] ?? 0;
}

function settingsOf(config, name)
{
    const settings = [];

    for (const { files, rules } of [config, ...config.overrides])
    {
        for (const [rule, setting] of Object.entries(rules))
        {
            if (rule.split('/').at(-1) === name)
            {
                settings.push({ files, setting });
            }
        }
    }

    return JSON.stringify(settings);
}

function changedRules(base)
{
    const own       = readJson(CONFIG, null);
    const before    = readJson(CONFIG, base);
    const rewritten = new Set();

    for (const file of OWN_RULES)
    {
        if (readAt(file, base) !== readAt(file, null))
        {
            rewritten.add(file);
        }
    }

    return rule =>
    {
        const name  = rule.replace(/^.*\(|\)$/g, '');
        const isOwn = /^(floe|taste)\(/.test(rule);

        return (isOwn && rewritten.size > 0) || settingsOf(own, name) !== settingsOf(before, name);
    };
}

function changedLines(file, base)
{
    const lines = new Set();

    try
    {
        for (const [, start, length = '1'] of git('diff', '-U0', base ?? 'origin/main', '--', file).matchAll(/^@@ .*?\+(\d+)(?:,(\d+))? @@/gm))
        {
            for (let offset = 0; offset < Number(length); offset++)
            {
                lines.add(Number(start) + offset);
            }
        }
    }
    catch
    {
        return lines;
    }

    return lines;
}

function compare(problems, allowed, base)
{
    const groups = new Map();
    const worse  = [];

    for (const problem of problems)
    {
        const key = `${problem.file} ${problem.rule}`;

        groups.set(key, [...groups.get(key) ?? [], problem]);
    }

    for (const group of groups.values())
    {
        const [{ file, rule }] = group;
        const before           = allowed(file, rule);

        if (group.length > before)
        {
            worse.push(...likelyNew(group, { before, base }));
        }
    }

    return worse;
}

function likelyNew(group, { before, base })
{
    const [{ file, rule }] = group;

    if (before === 0)
    {
        return group;
    }

    const touched = changedLines(file, base);
    const onThem  = group.filter(problem => touched.has(problem.line));
    const summary = { file, rule, line: 1, text: `${before} before, ${group.length} now. The new ones are among these:` };

    return [summary, ...(onThem.length > 0 ? onThem : group)];
}

function filesForLater(base)
{
    const before = new Set(readJson(LAYOUT_LATER, base));

    return readJson(LAYOUT_LATER, null).filter(file => before.has(file));
}

function tidyFiles(later)
{
    const old = new Set(later);

    return codeFiles(...CHECKED, 'scripts').filter(file => !old.has(file));
}

function layoutProblems(later)
{
    const files = tidyFiles(later);

    return files.length === 0 ? [] : toProblems(oxlint(['-c', '.oxlintrc.layout.json', ...files]));
}

function fixLayout()
{
    const files = tidyFiles(readJson(LAYOUT_LATER, null));

    for (let round = 0; round < FIX_ROUNDS && files.length > 0; round++)
    {
        oxlint(['-c', '.oxlintrc.layout.json', '--fix', ...files]);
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
        console.log('No new lint problems.');

        return;
    }

    console.error(`\nNew lint problems in ${shown.size} place(s). "npm run fix" tidies the layout. AGENTS.md and TASTE.md explain the rest.`);
    process.exitCode = FOUND_PROBLEMS;
}
