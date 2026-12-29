import { CY, parts } from './cellar';
import { saxophonist, trumpeter } from './band/brass';
import { drummer } from './band/drummer';
import type { Moment, Player } from './band/player';
import { bassist, pianist } from './band/strings';
import { BAND, BANDSTAND } from './ecs/cellarPlan';
import { quietly } from './kit';
import { noirHeard } from './music';
import { eighth, NOIR_STEPS, noirScore } from './noir';

const SINCE_BACK_LIMIT = 10;
const TAP_X_S_VALUE    = 6;

type Score = ReturnType<typeof noirScore>;

const trumpet = onStand(trumpeter, BAND.trumpet);
const sax     = onStand(saxophonist, BAND.sax);
const piano   = onStand(pianist, BAND.piano);
const bass    = onStand(bassist, BAND.bass);
const drums   = onStand(drummer, BAND.drums);
const players = [trumpet, sax, piano, bass, drums];

export const band = { trumpet: trumpet.hood, sax: sax.hood, piano: piano.hood, bass: bass.hood, drums: drums.hood };

function onStand(make: () => Player, at: { x: number; z: number; face: number })
{
    const player = quietly(make);
    player.hood.position.set(at.x, CY + BANDSTAND.h, at.z);
    player.hood.rotation.y = at.face;
    parts.den.add(player.hood);

    return player;
}

const moment: Moment = { eighths: 0, beat: 0, sway: 0, note: 0, chord: 0, tap: 0, pluck: 0, strikes: [0, 0], blow: 0, sax: 0, vibes: 0 };

// Where the band's got to, in eighths: the music's own place while it's heard, or their own count.
let own = 0;

const state            = { bar: 0, s: 0, trumpet: false, sax: false, bridge: false };
export const bandState = () => ({ ...state, sax: moment.sax, vibes: moment.vibes });

export const groove = { beat: 0, sway: 0, bar: 0 };

// Seconds since the last eighth (this one or up to a bar back) that `has` what's asked for: Infinity if none.
function since(has: (score: Score) => boolean)
{
    const i = Math.floor(own);

    for (let back = 0; back < SINCE_BACK_LIMIT; back++)
    {
        if (has(noirScore((i - back + NOIR_STEPS) % NOIR_STEPS)))
        {
            return (own - i + back) * eighth();
        }
    }

    return Infinity;
}

const struck = (secs: number) => Math.exp(-secs * 14);

export function updBand(dt: number)
{
    own = noirHeard() ?? (own + dt / eighth()) % NOIR_STEPS;
    const score = noirScore(Math.floor(own) % NOIR_STEPS);
    Object.assign(state, { bar: score.bar, s: score.s, trumpet: score.trumpet, sax: score.sax, bridge: score.bridge });
    easeInto(score, dt);
    keepTime();
    Object.assign(groove, { beat: moment.beat, sway: moment.sway, bar: score.bar });
    hearStrikes();

    for (const player of players)
    {
        player.hood.update(dt);
        player.play(moment);
    }
}

// The sax comes up a beat before the last A, and the vibes arms reach over a beat before the bridge.
function easeInto(score: Score, dt: number)
{
    const soon = noirScore((Math.floor(own) + 2) % NOIR_STEPS);
    moment.sax += (Number(score.sax || soon.sax) - moment.sax) * Math.min(1, dt * 4);
    moment.vibes += (Number(score.bridge || soon.bridge) - moment.vibes) * Math.min(1, dt * 4);
    moment.blow += (Number(score.trumpet) - moment.blow) * Math.min(1, dt * 10);
}

// Lowest on the beat, up between (a beat's two eighths), and once round a bar for the sway.
function keepTime()
{
    moment.eighths = own;
    moment.beat = (Math.cos(Math.PI * (own % 2)) + 1) / 2;
    moment.sway = Math.sin(Math.PI * 2 * own / 10);
}

function hearStrikes()
{
    moment.note = struck(since(score => score.trumpet));
    moment.chord = struck(since(score => score.chord));
    moment.tap = struck(since(score => score.chick || (score.swirl && score.s === TAP_X_S_VALUE)));
    moment.pluck = struck(since(score => score.beat));

    // The two mallets take turns, and the one that rests only dips.
    const mallet = struck(since(score => score.vibes));
    const turn   = Math.floor(own) & 1;
    moment.strikes[turn] = mallet;
    moment.strikes[1 - turn] = mallet * 0.3;
}
