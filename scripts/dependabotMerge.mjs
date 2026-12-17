// Merges Dependabot's open pull requests, one at a time, once the full test run passes on each.
// Run daily by .github/workflows/dependabot.yml. Major version bumps are left for the owner.
import { appendFileSync } from 'node:fs';

const API            = 'https://api.github.com';
const REPO           = process.env.GITHUB_REPOSITORY;
const TOKEN          = process.env.GITHUB_TOKEN;
const DEPENDABOT     = 'dependabot[bot]';
const TEST_WORKFLOW  = 'deploy.yml';
const MAIN           = 'main';
const HUMAN_LABEL    = 'ready-for-human';
const POLL_SECONDS   = 30;
const MOST_WAIT_MIN  = 60;
const MOST_ATTEMPTS  = 2;
const RUNS_LOOKED_AT = 20;
const SECOND         = 1000;
const MINUTE         = 60;
const NO_CONTENT     = 204;
const BUMP           = /from v?(\d+)\.(\d+)\S* to v?(\d+)\.(\d+)/;

const lines = [];

await main();

async function main()
{
    const pulls = await github('GET', `/repos/${REPO}/pulls?state=open&per_page=100`);
    let merged  = 0;

    for (const pull of pulls)
    {
        if (pull.user.login !== DEPENDABOT)
        {
            continue;
        }

        const outcome = await safelyHandle(pull);

        note(`#${pull.number} ${pull.title}: ${outcome}`);

        if (outcome === 'merged')
        {
            merged += 1;
        }
    }

    if (merged > 0)
    {
        await github('POST', `/repos/${REPO}/actions/workflows/${TEST_WORKFLOW}/dispatches`, { ref: MAIN });
    }

    finish();
}

async function safelyHandle(pull)
{
    try
    {
        return await handlePull(pull);
    }
    catch (error)
    {
        process.exitCode = 1;

        return `failed: ${error.message}`;
    }
}

async function handlePull(pull)
{
    if (!isSafeBump(pull.title))
    {
        await labelForOwner(pull);

        return 'left for the owner (major or unreadable version change)';
    }

    const fresh = await upToDatePull(pull.number);

    if (!fresh)
    {
        return 'waiting for Dependabot to rebase it onto main';
    }

    const passed = await testsPass(fresh.head);

    if (!passed)
    {
        return 'not merged: the tests failed twice or took too long';
    }

    return mergePull(fresh);
}

function isSafeBump(title)
{
    const found = BUMP.exec(title);

    if (!found)
    {
        return false;
    }

    const [, oldMajor, oldMinor, newMajor, newMinor] = found;

    if (oldMajor !== newMajor)
    {
        return false;
    }

    return oldMajor !== '0' || oldMinor === newMinor;
}

async function labelForOwner(pull)
{
    const labels = [];

    for (const label of pull.labels)
    {
        labels.push(label.name);
    }

    if (labels.includes(HUMAN_LABEL))
    {
        return;
    }

    await github('POST', `/repos/${REPO}/issues/${pull.number}/labels`, { labels: [HUMAN_LABEL] });
}

async function upToDatePull(number)
{
    const pull = await settledPull(number);

    if (pull.mergeable === false)
    {
        return undefined;
    }

    const compare = await github('GET', `/repos/${REPO}/compare/${MAIN}...${pull.head.sha}`);

    if (compare.behind_by === 0)
    {
        return pull;
    }

    const updated = await updateBranch(pull);

    if (!updated)
    {
        return undefined;
    }

    return newHead(number, pull.head.sha);
}

async function updateBranch(pull)
{
    try
    {
        await github('PUT', `/repos/${REPO}/pulls/${pull.number}/update-branch`, { expected_head_sha: pull.head.sha });

        return true;
    }
    catch (error)
    {
        // This token may not touch workflow files, so a main that changed one can't be merged in from here.
        note(`#${pull.number} can't be brought up to date here (${error.message}), so Dependabot is asked to rebase it`);
        await github('POST', `/repos/${REPO}/issues/${pull.number}/comments`, { body: '@dependabot rebase' });

        return false;
    }
}

async function settledPull(number)
{
    for (let waited = 0; waited < MOST_WAIT_MIN * MINUTE; waited += POLL_SECONDS)
    {
        const pull = await github('GET', `/repos/${REPO}/pulls/${number}`);

        if (pull.mergeable !== null)
        {
            return pull;
        }

        await sleep(POLL_SECONDS);
    }

    throw new Error(`GitHub never worked out whether #${number} can merge`);
}

async function newHead(number, oldSha)
{
    for (let waited = 0; waited < MOST_WAIT_MIN * MINUTE; waited += POLL_SECONDS)
    {
        await sleep(POLL_SECONDS);

        const pull = await settledPull(number);

        if (pull.head.sha !== oldSha)
        {
            return pull;
        }
    }

    throw new Error(`#${number} never moved up to main`);
}

async function testsPass(head)
{
    let run = await usableRun(head.sha, 0);

    if (!run)
    {
        run = await startRun(head, 0);
    }

    for (let attempt = 1; ; attempt += 1)
    {
        run = await finishedRun(run.id);

        if (run.conclusion === 'success')
        {
            return true;
        }

        if (attempt >= MOST_ATTEMPTS)
        {
            return false;
        }

        // The sharded tests sometimes time out on a slow runner, so a failure gets one more try.
        run = await retryRun(run, head);
    }
}

async function usableRun(sha, afterId)
{
    const found = await github('GET', `/repos/${REPO}/actions/workflows/${TEST_WORKFLOW}/runs?head_sha=${sha}&per_page=${RUNS_LOOKED_AT}`);

    for (const run of found.workflow_runs)
    {
        // A push made by this workflow's token starts runs that wait for someone's approval and can't be retried.
        if (run.id > afterId && run.conclusion !== 'action_required')
        {
            return run;
        }
    }

    return undefined;
}

async function startRun(head, afterId)
{
    await github('POST', `/repos/${REPO}/actions/workflows/${TEST_WORKFLOW}/dispatches`, { ref: head.ref });

    for (let waited = 0; waited < MOST_WAIT_MIN * MINUTE; waited += POLL_SECONDS)
    {
        await sleep(POLL_SECONDS);

        const run = await usableRun(head.sha, afterId);

        if (run)
        {
            return run;
        }
    }

    throw new Error(`The test run for ${head.sha} never started`);
}

async function retryRun(run, head)
{
    try
    {
        await github('POST', `/repos/${REPO}/actions/runs/${run.id}/rerun-failed-jobs`);
        await sleep(POLL_SECONDS);

        return run;
    }
    catch (error)
    {
        note(`Run ${run.id} can't be retried (${error.message}), so a new run starts`);

        return startRun(head, run.id);
    }
}

async function finishedRun(id)
{
    for (let waited = 0; waited < MOST_WAIT_MIN * MINUTE; waited += POLL_SECONDS)
    {
        const run = await github('GET', `/repos/${REPO}/actions/runs/${id}`);

        if (run.status === 'completed')
        {
            return run;
        }

        await sleep(POLL_SECONDS);
    }

    return { id, conclusion: 'timed_out' };
}

async function mergePull(pull)
{
    await github('PUT', `/repos/${REPO}/pulls/${pull.number}/merge`, { merge_method: 'squash', sha: pull.head.sha });

    return 'merged';
}

async function github(method, path, body)
{
    const response = await fetch(API + path, {
        method,
        headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json' },
        body:    body ? JSON.stringify(body) : undefined,
    });

    if (!response.ok)
    {
        throw new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
    }

    if (response.status === NO_CONTENT)
    {
        return undefined;
    }

    return response.json();
}

function sleep(seconds)
{
    return new Promise((resolve) => setTimeout(resolve, seconds * SECOND));
}

function note(line)
{
    lines.push(`- ${line}`);
    process.stdout.write(`${line}\n`);
}

function finish()
{
    if (process.env.GITHUB_STEP_SUMMARY)
    {
        appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Dependabot\n\n${lines.join('\n')}\n`);
    }
}
