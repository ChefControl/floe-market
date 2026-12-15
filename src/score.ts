const BARS_THRESHOLD = 1e-6;

export type Note = [on: number, midi: number, len: number, turn: boolean];
export type Bar = Note[];

const STEPS: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

export function midi(name: string)
{
    const regExpExecArray = /^([a-g])(#|b)?(\d)$/.exec(name);

    if (!regExpExecArray)
    {
        throw new Error(`not a note: ${name}`);
    }

    const chooseMidi = () =>
    {
        if (regExpExecArray[2] === '#')
        {
            return 1;
        }

        if (regExpExecArray[2] === 'b')
        {
            return -1;
        }

        return 0;
    };

    return 12 * (Number(regExpExecArray[3]) + 1) + STEPS[regExpExecArray[1]] + (chooseMidi());
}

// Bars of `per` eighths from their text; a bar that doesn't add up is a mistake in the tune, so it throws.
export function bars(text: string, per = 8): Bar[]
{
    return text.split('|').map((bar, index) =>
    {
        const out: Bar = [];
        let at         = 0;

        for (const tok of bar.trim().split(/\s+/).filter(Boolean))
        {
            const [name, label] = tok.split(':');
            const  len          = label ? Number(label) : 1;
            const  turn         = name.startsWith('~');

            if (name !== 'r')
            {
                out.push([at, midi(turn ? name.slice(1) : name), len, turn]);
            }

            at += len;
        }

        if (Math.abs(at - per) > BARS_THRESHOLD)
        {
            throw new Error(`bar ${index + 1} has ${at} eighths, not ${per}: ${bar}`);
        }

        return out;
    });
}
