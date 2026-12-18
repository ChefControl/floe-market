// Merges Dependabot's open pull requests one at a time, daily, from .github/workflows/dependabot.yml; DRY_RUN=true only reads.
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
const REBASE_MIN     = 20;
const MOST_ATTEMPTS  = 2;
const SECOND         = 1000;
const MINUTE         = 60;
const NO_CONTENT     = 204;
const BUMP           = /from v?(\d+)\.(\d+)\S* to v?(\d+)\.(\d+)/;
const DRY_RUN        = process.env.DRY_RUN === 'true';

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

    let current   = await settledPull(pull.number);
    const command = await dependabotCommand(current);

    if (command && DRY_RUN)
    {
        return `would ask Dependabot to ${command} it`;
    }

    if (command)
    {
        current = await dependabotVersion(current, command);
    }

    if (DRY_RUN)
    {
        return dryRunVerdict(current);
    }

    const passed = await testsPass(current.head);

    if (!passed)
    {
        return 'not merged: the tests failed twice or took too long';
    }

    return mergePull(current);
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

    if (labels.includes(HUMAN_LABEL) || DRY_RUN)
    {
        return;
    }

    await github('POST', `/repos/${REPO}/issues/${pull.number}/labels`, { labels: [HUMAN_LABEL] });
}

// A push from this workflow's token holds the pull request's own test run for approval, so only Dependabot moves its branch.
async function dependabotCommand(pull)
{
    if (await isEditedByOthers(pull.number))
    {
        return 'recreate';
    }

    if (pull.mergeable === false)
    {
        return 'rebase';
    }

    const compare = await github('GET', `/repos/${REPO}/compare/${MAIN}...${pull.head.sha}`);

    if (compare.behind_by > 0)
    {
        return 'rebase';
    }

    return undefined;
}

async function isEditedByOthers(number)
{
    const commits = await github('GET', `/repos/${REPO}/pulls/${number}/commits?per_page=100`);

    for (const commit of commits)
    {
        if (commit.author?.login !== DEPENDABOT)
        {
            return true;
        }
    }

    return false;
}

async function dependabotVersion(pull, command)
{
    await github('POST', `/repos/${REPO}/issues/${pull.number}/comments`, { body: `@dependabot ${command}` });

    for (let waited = 0; waited < REBASE_MIN * MINUTE; waited += POLL_SECONDS)
    {
        await sleep(POLL_SECONDS);

        const fresh = await settledPull(pull.number);

        if (fresh.head.sha !== pull.head.sha)
        {
            return fresh;
        }
    }

    throw new Error(`Dependabot didn't ${command} it within ${REBASE_MIN} minutes`);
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

async function dryRunVerdict(pull)
{
    const run = await pullRequestRun(pull.head.sha);

    if (!run)
    {
        return 'would wait for its test run to start';
    }

    if (run.conclusion === 'success')
    {
        return 'would merge it: its own test run passed';
    }

    return `would wait for its test run (${run.status}, ${run.conclusion ?? 'not finished'})`;
}

async function testsPass(head)
{
    let run = await startedRun(head.sha);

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
        await retryRun(run);
    }
}

async function startedRun(sha)
{
    for (let waited = 0; waited < MOST_WAIT_MIN * MINUTE; waited += POLL_SECONDS)
    {
        const run = await pullRequestRun(sha);

        if (run)
        {
            return run;
        }

        await sleep(POLL_SECONDS);
    }

    throw new Error(`The test run for ${sha} never started`);
}

// GitHub counted no required checks from runs this workflow started by hand, so only the pull request's own run will do.
async function pullRequestRun(sha)
{
    const found = await github('GET', `/repos/${REPO}/actions/workflows/${TEST_WORKFLOW}/runs?head_sha=${sha}&event=pull_request&per_page=1`);
    const run   = found.workflow_runs[0];

    if (run?.conclusion === 'action_required')
    {
        throw new Error(`test run ${run.id} waits for someone's approval, so its checks can't count`);
    }

    return run;
}

async function retryRun(run)
{
    try
    {
        await github('POST', `/repos/${REPO}/actions/runs/${run.id}/rerun-failed-jobs`);
        await sleep(POLL_SECONDS);
    }
    catch (error)
    {
        note(`Run ${run.id} can't be retried (${error.message})`);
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
    if (DRY_RUN && method !== 'GET')
    {
        throw new Error(`dry run: refused ${method} ${path}`);
    }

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
