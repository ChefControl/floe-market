import { cloud, cloudEnabled, connect, postScore, type Score } from './cloud';
import { stage } from './layout';
import { money } from './util';
import { wallet } from './wallet';

export const TOP = 20;

const elementById = (id: string) => document.getElementById(id)!;
const btn         = elementById('board');
const panel       = elementById('scores');
const list        = elementById('scoresList');
const me          = elementById('scoresMe');
const join        = elementById('scoresJoin');

const STAGES = { 1: 'Fish Market', 2: 'Floe Sushi', 3: 'The Dohyo Below' } as const;

function row(score: Score, rank: number, mine: boolean)
{
    const li = document.createElement('li');
    li.classList.toggle('me', mine);
    const cells = [
        ['rank', String(rank)], ['name', mine ? `${score.name} (you)` : score.name],
        ['stage', `Stage ${score.stage}`], ['best', money(score.best)],
    ] as const;

    for (const [cls, text] of cells)
    {
        const span = document.createElement('span');
        span.className = cls;
        span.textContent = text;

        if (cls === 'stage')
        {
            span.dataset.stage = String(score.stage);
            span.title = STAGES[score.stage];
        }

        li.append(span);
    }

    return li;
}

const here = () => `${money(Math.max(wallet.best, wallet.money))} · Stage ${stage.n}`;

// Each opening fetches the list again; only the latest fetch gets to fill it in.
let asked = 0;

async function fill()
{
    const count = ++asked;
    applyTrue();

    try
    {
        const cloudBackend = await connect();

        // so a signed-in player sees their latest best, not the last sync's
        if (cloud.user)
        {
            await postScore().catch(() =>
            {});
        }

        const top = await cloudBackend.topScores(TOP);

        if (count !== asked)
        {
            return;
        }

        const applyUid = () =>
        {
            const uid = cloud.user?.uid;
            list.replaceChildren(...top.map((score, i) => row(score, i + 1, score.uid === uid)));

            if (!top.length)
            {
                me.textContent = 'Nobody on the scoreboard yet.';
            }
            else if (!uid)
            {
                me.textContent = `Your best: ${here()}`;
            }
            else if (!top.some(score => score.uid === uid))
            {
                me.textContent = `You: ${here()}`;
            }
            else
            {
                me.textContent = '';
            }
        };

        applyUid();
    }
    catch
    {
        if (count !== asked)
        {
            return;
        }

        me.textContent = "Can't load the scoreboard right now.";
    }
    finally
    {
        if (count === asked)
        {
            list.removeAttribute('aria-busy');
        }
    }

    if (count === asked)
    {
        join.hidden = !!cloud.user;
    }

    function applyTrue()
    {
        list.replaceChildren();
        list.setAttribute('aria-busy', 'true');
        me.textContent = 'Loading…';
        join.hidden = true;
    }
}

export function openScores()
{
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    elementById('scoresClose').focus();
    void fill();
}

export function closeScores()
{
    if (panel.hidden)
    {
        return;
    }

    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.focus();
}

// Shows the scoreboard button, when cloud saves are set up.
export function initScores()
{
    if (!cloudEnabled())
    {
        return;
    }

    btn.hidden = false;
    btn.addEventListener('click', () =>
    {
        if (panel.hidden)
        {
            openScores();
        }
        else
        {
            closeScores();
        }
    });
    elementById('scoresClose').addEventListener('click', closeScores);
    // a tap on the dimmed game around the card closes it too
    panel.addEventListener('click', event =>
    {
        if (event.target === panel)
        {
            closeScores();
        }
    });
    panel.addEventListener('keydown', event =>
    {
        if (event.key === 'Escape')
        {
            event.stopPropagation();
            closeScores();
        }
    });
    join.addEventListener('click', () =>
    {
        closeScores();
        elementById('cloud').click();
    });
}
