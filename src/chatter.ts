const LETTER = 0.045;
const COMMA  = 0.16;
const STOP   = 0.3;

export function chatter()
{
    let text  = '';
    let at    = 0;
    let wait  = 0;
    let since = 0;

    return {

        say(line: string)
        {
            text = line;
            at = 0;
            wait = 0.1;
            since = 0;
        },

        hush()
        {
            text = '';
            at = 0;
        },

        get talking()
        {
            return at < text.length;
        },

        upd(dt: number)
        {
            if (at >= text.length)
            {
                return false;
            }

            wait -= dt;
            let said = false;

            advanceIncludes();

            return said;

            function advanceIncludes()
            {
                while (wait <= 0 && at < text.length)
                {
                    const ch   = text[at++];
                    const next = text[at];

                    if ('.!?'.includes(ch))
                    {
                        wait += next && '.!?'.includes(next) ? 0.02 : STOP;
                        since = 0;
                        continue;
                    }

                    if (',:;'.includes(ch))
                    {
                        wait += COMMA;
                        since = 0;
                        continue;
                    }

                    wait += LETTER;

                    if (!/[a-z0-9]/i.test(ch))
                    {
                        if (ch === ' ')
                        {
                            since = Math.max(since, 1);
                        }

                        continue;
                    }

                    // (a syllable every other letter or so, and on a one-letter word)
                    if (++since < 2)
                    {
                        continue;
                    }

                    since = 0;
                    said = true;
                }
            }
        },
    };
}
