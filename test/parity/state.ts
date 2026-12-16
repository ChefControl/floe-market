// A whole game as plain values, and where in it each part is.

// Everything but who's listening to it. What's met twice is only named.
export function stateOf(game: object)
{
    return plain(game, '', new Map<object, string>());
}

function plain(value: unknown, path: string, met: Map<object, string>): unknown
{
    if (typeof value === 'function')
    {
        return 'function';
    }

    if (typeof value !== 'object' || value === null)
    {
        return value;
    }

    if (met.has(value))
    {
        return `same as ${met.get(value)}`;
    }

    met.set(value, path);
    const copied = partsOf(value).map(([name, part]) => [name, plain(part, `${path}.${name}`, met)]);

    return Object.fromEntries(copied);
}

function partsOf(value: object): [string, unknown][]
{
    if (value instanceof Set || value instanceof Map)
    {
        return [...value].map((item, i) => [String(i), item]);
    }

    return Object.entries(value).filter(([name]) => !/watch$/i.test(name));
}

export function pathsIn(game: object)
{
    const paths = new Map<unknown, string[]>([[game, []]]);
    const left  = [game];

    for (let at = left.pop(); at; at = left.pop())
    {
        for (const [name, part] of partsOf(at))
        {
            if (typeof part === 'object' && part !== null && !paths.has(part))
            {
                paths.set(part, [...paths.get(at)!, name]);
                left.push(part);
            }
        }
    }

    return paths;
}

export function partAt(game: object, path: string[])
{
    let at: unknown = game;

    for (const name of path)
    {
        at = partsOf(at as object).find(([own]) => own === name)![1];
    }

    return at;
}
