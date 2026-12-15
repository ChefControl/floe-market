import { boss, cellar, CY, OFFICE, swimTank } from './cellar';
import { decal, drawPad } from './decals';
import { currentFight, nextBoss } from './fight';
import { level } from './layout';
import { player } from './player';
import { bubble } from './speech';
import { d2xz } from './util';

export const DESK_PAD = { x: OFFICE.x, z: OFFICE.z + 2.35, r: 0.8 };
const mark            = decal(1.3, (context, width, height) => drawPad({ context, width, height, icon: '💬' }));
mark.mesh.position.set(DESK_PAD.x, CY + 0.035, DESK_PAD.z);
cellar.add(mark.mesh);

export function fuguLines(): string[]
{
    if (currentFight().boughtOut)
    {
        return [
            'Your house now, Chef. I just sit here.',
            "Fans ask for me? Say I'm on holiday.",
            'No cut, no boss. Just you and stew.',
        ];
    }

    const next = nextBoss();
    const out  = ['30% of every bowl, Chef. House eats first.'];

    // (once the Undertow's found: he answers to the Family too)
    if (currentFight().beaten >= 2)
    {
        out.unshift('Met the Family? Guess who I pay.');
    }

    if (currentFight().beaten === 0)
    {
        out.push('Hungry fans cheer for the other guy.');
    }
    else
    {
        out.push("Mushroom bowls pay double. Don't spread it around.");
    }

    out.push(next ? `${next.name} ${next.face} is next. His fans come hungry.` : 'Every champion beaten. Afford my chair yet?');
    out.push(currentFight().tier > 0 ? 'Bigger stands, bigger crowds. I like it.' : 'Build stands, Chef. Seated fans pay better.');

    return out;
}

// ---------- his bubble ----------
const talk = bubble(cellar);

let near   = false;
let  next  = 0;
let  shown = '';

let upTo     = 0;
let  beat    = 0;
const LETTER = 0.042;
const  COMMA = 0.09;
const  STOP  = 0.75;

function mouth(dt: number)
{
    beat -= dt;

    while (beat <= 0 && upTo < shown.length)
    {
        const ch     = shown[upTo++];
        const  after = shown[upTo];

        if ('.!?'.includes(ch) && !'.!?'.includes(after ?? 'x'))
        {
            boss.point();
            beat += STOP;
        }
        else
        {
            beat += ch === ',' || ch === ':' ? COMMA : LETTER;

            if (ch.trim())
            {
                boss.syllable();
            }
            else
            {
                boss.word();
            }
        }
    }
}

// What he's saying now ('' while he's quiet), for tests.
export const fuguSays = () => shown;

export function updOffice(dt: number)
{
    swimTank(dt);
    const here = level.down && d2xz(player.g.position, DESK_PAD) < DESK_PAD.r * DESK_PAD.r;

    // (Mr. Fugu with his matchbook for the doorman has more to say than a line: southDoor.ts)
    if (here && !near && !(currentFight().beaten >= 2 && !currentFight().den.book))
    {
        const all = fuguLines();
        shown = all[next % all.length];
        next++;
        upTo = 0;
        beat = 0;
        talk.say(shown);
    }

    near = here;

    if (talk.upd(dt))
    {
        talk.place({ x: boss.position.x, y: boss.position.y + 2.75, z: boss.position.z });
        mouth(dt);
    }
    else
    {
        shown = '';
    }

    boss.talking = talk.sprite.visible && upTo < shown.length;
}
