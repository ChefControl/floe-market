// Things that happen one after another, each a while after the one before.
export interface Beat<What> {
    wait: number;
    beat: What;
}

export function passTime(queue: Beat<unknown>[], dt: number)
{
    if (queue.length)
    {
        queue[0].wait -= dt;
    }
}

// Takes the next one that's due. What it was late by comes off the wait after it.
export function nextDue<What>(queue: Beat<What>[])
{
    if (!queue.length || queue[0].wait > 0)
    {
        return null;
    }

    const { wait, beat } = queue.shift()!;

    if (queue.length)
    {
        queue[0].wait += wait;
    }

    return beat;
}
