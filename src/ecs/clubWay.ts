// The way into the Undertow: Mr. Fugu's matchbook, the door in the out-of-order stall, and meeting its three hosts.
import type { Cellar } from './cellar';
import { BOOTH_PADS, BOOTHS, CLUB_DOOR, DESK_PAD, STALL, type Booth, type Pad } from './cellarPlan';
import type { Spot } from './marketPlan';
import { isReading } from './resultCard';
import { isChanging, type StageShow } from './stageShow';
import { updWalk } from './walk';

// He has friends for them to meet once this many bosses are beaten.
const BOOK_BEATEN = 2;

const DOOR: Spot   = { x: CLUB_DOOR.x, z: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 };
const FRONT: Spot  = { x: STALL.x1 + 0.25, z: DOOR.z };
const INSIDE: Spot = { x: DOOR.x + 0.95, z: DOOR.z };

// At the stall: how near to knock, how far to walk off before knocking again, and how long a knock takes.
const KNOCK_AT  = 0.7;
const AWAY      = 2.0;
const KNOCKED_S = 3.6;

// The door once they've been let in: it opens as they come near, shuts behind them, and they're greeted again after a while away.
const OPENS_AT = 1.5;
const SHUTS_AT = 2.2;
const FORGETS  = 6;
const GREETING = 0.9;
const OPENING  = 4;
const CLOSING  = 2.5;
const PASSABLE = 0.6;

// The doorman's scene, in seconds: they step into the stall, he opens up, and they're let go.
export const TORN_AT = 0.4;

const STEP_IN = 0.8;
const OPEN_UP = 6.7;
const LET_GO  = 9.3;
const STROLL  = 1.6;

// Seconds the matchbook takes to slide into their pocket.
export const POCKET_S = 0.35;

export type ClubScene = 'fugu' | 'door';

export interface ClubWatch {
    // Mr. Fugu wants a word.
    calls?:    () => void;
    scene?:    (kind: ClubScene) => void;
    knocked?:  () => void;
    buzzed?:   () => void;
    greeted?:  () => void;
    slotShut?: () => void;
    unlocked?: () => void;
    shuts?:    () => void;
    // The club's found: the first time its door opens.
    found?:    () => void;
    // The matchbook's in their pocket.
    booked?:   () => void;
    letGo?:    (scene: ClubWay['scene']) => void;
    meets?:    (booth: Booth) => void;
}

export interface ClubWay {
    isCalling:  boolean;
    // They have to walk off between two knocks.
    isArmed:    boolean;
    // Seconds since they knocked, and whether the doorman's there to ask for the password.
    knock:      { t: number; asks: boolean } | null;
    hasGreeted: boolean;
    greeting:   number;
    // Whether the door's on its way open, and how far it is, 0 to 1.
    opens:      boolean;
    open:       number;
    // `pocketed` is how long the matchbook has been on its way into their pocket.
    scene:      { kind: ClubScene; t: number; isInside: boolean; pocketed: number | null } | null;
    meeting:    Booth | null;
    watch:      ClubWatch;
}

export const newClubWay = (): ClubWay => ({
    isCalling: false, isArmed: true, knock: null, hasGreeted: false, greeting: 0, opens: false, open: 0, scene: null, meeting: null, watch: {},
});

export interface ClubParts {
    clubWay: ClubWay;
    cellar:  Cellar;
    show:    StageShow;
}

// Out of order, till the password's been given: the tape's torn down a moment into the doorman's scene.
export const isTapeUp  = ({ clubWay: { scene }, cellar }: Pick<ClubParts, 'clubWay' | 'cellar'>) => !cellar.fight.den.way && !(scene?.kind === 'door' && scene.t >= TORN_AT);
export const isShut    = ({ open }: ClubWay) => open < PASSABLE;
export const isInScene = ({ scene, meeting }: ClubWay) => !!scene || !!meeting;

const isOwedBook = ({ fight: { beaten, den } }: Cellar) => beaten >= BOOK_BEATEN && !den.book;
const away       = ({ player }: Cellar, { x, z }: Spot) => Math.hypot(player.x - x, player.z - z);
const isOn       = (cellar: Cellar, pad: Pad) => away(cellar, pad) < pad.r;

// As the cellar's loaded or opened: the door's shut, and whatever Mr. Fugu still has to say, he says.
export function resetClubWay({ clubWay, cellar }: ClubParts)
{
    clubWay.isCalling = isOwedBook(cellar);
    clubWay.opens = false;
    clubWay.open = 0;
}

// Whether the player could be stopped for a scene now.
export function isFree({ cellar, show }: ClubParts)
{
    const { places, player } = cellar;

    return places.level.down && !player.holds.size && !isChanging(show) && !isReading(cellar);
}

export function callForBook(parts: ClubParts)
{
    const { clubWay, cellar } = parts;

    if (!clubWay.isCalling && isOwedBook(cellar) && !cellar.fight.rush && isFree(parts))
    {
        clubWay.isCalling = true;
        clubWay.watch.calls?.();
    }
}

// ---------- the hosts ----------
export function meetHosts(parts: ClubParts)
{
    const { clubWay, cellar } = parts;

    if (clubWay.meeting || clubWay.scene || !cellar.places.found.den || !isFree(parts))
    {
        return;
    }

    const booth = Object.keys(BOOTHS).find((name): name is Booth => !cellar.fight.den.met[name as Booth] && isOn(cellar, BOOTH_PADS[name as Booth]));

    if (booth)
    {
        startMeeting(parts, booth);
    }
}

function startMeeting({ clubWay, cellar: { player } }: ClubParts, booth: Booth)
{
    clubWay.meeting = booth;
    player.holds.add('meet');
    player.moving = false;
    player.h = Math.atan2(BOOTHS[booth].x - player.x, BOOTHS[booth].z - player.z);
    clubWay.watch.meets?.(booth);
}

// He's said all he had to say. Left before that, he says it again the next time.
export function endMeeting({ clubWay, cellar: { fight, player } }: ClubParts)
{
    if (clubWay.meeting)
    {
        fight.den.met[clubWay.meeting] = true;
        clubWay.meeting = null;
        player.holds.delete('meet');
    }
}

// ---------- the matchbook and the door ----------
export function runClubWay(parts: ClubParts, dt: number)
{
    const { clubWay, cellar } = parts;
    const toDoor              = away(cellar, DOOR);
    clubWay.isArmed ||= away(cellar, FRONT) > AWAY;

    if (!clubWay.scene && !cellar.fight.rush && isFree(parts))
    {
        lookForThem(parts);
    }

    waitKnocked(clubWay, dt);
    openForThem(parts, toDoor, dt);
    playScene(parts, dt);
}

function lookForThem(parts: ClubParts)
{
    const { clubWay, cellar } = parts;
    const { den }             = cellar.fight;

    if (isOwedBook(cellar) && isOn(cellar, DESK_PAD))
    {
        clubWay.isCalling = false;
        startScene(parts, 'fugu');
    }
    else if (!den.way && clubWay.isArmed && !clubWay.knock && away(cellar, FRONT) < KNOCK_AT)
    {
        clubWay.isArmed = false;

        if (den.book)
        {
            startScene(parts, 'door');
        }
        else
        {
            clubWay.knock = { t: 0, asks: isOwedBook(cellar) };
            clubWay.watch.knocked?.();
        }
    }
}

function startScene({ clubWay, cellar: { player } }: ClubParts, kind: ClubScene)
{
    clubWay.scene = { kind, t: 0, isInside: false, pocketed: null };
    player.holds.add('stall');
    player.moving = false;
    clubWay.watch.scene?.(kind);
}

function endScene({ clubWay, cellar: { player } }: ClubParts)
{
    clubWay.scene = null;
    player.holds.delete('stall');
}

// They've looked the matchbook over, and it goes into their pocket.
export function pocketBook({ clubWay: { scene } }: ClubParts)
{
    if (scene?.kind === 'fugu')
    {
        scene.pocketed ??= 0;
    }
}

function takeBook(parts: ClubParts)
{
    parts.cellar.fight.den.book = true;
    endScene(parts);
    parts.clubWay.watch.booked?.();
}

function waitKnocked(clubWay: ClubWay, dt: number)
{
    const { knock } = clubWay;

    if (!knock)
    {
        return;
    }

    knock.t += dt;

    if (knock.t > KNOCKED_S)
    {
        clubWay.knock = null;
    }
}

function openForThem(parts: ClubParts, toDoor: number, dt: number)
{
    const { clubWay, cellar: { fight: { den }, places } } = parts;

    if (den.way && !clubWay.scene && places.level.down)
    {
        watchTheDoor(parts, toDoor, dt);
    }

    clubWay.open += ((clubWay.opens ? 1 : 0) - clubWay.open) * Math.min(1, dt * (clubWay.opens ? OPENING : CLOSING));
}

function watchTheDoor(parts: ClubParts, toDoor: number, dt: number)
{
    const { clubWay } = parts;

    if (toDoor < OPENS_AT && !clubWay.opens && clubWay.greeting <= 0)
    {
        welcome(parts);
    }

    finishGreeting(parts, dt);

    if (toDoor > SHUTS_AT && clubWay.opens)
    {
        clubWay.opens = false;
        clubWay.watch.shuts?.();
    }

    if (toDoor > FORGETS)
    {
        clubWay.hasGreeted = false;
    }
}

// From the stall they're buzzed in, with a word the first time. From the club it just opens.
function welcome(parts: ClubParts)
{
    const { clubWay, cellar: { player } } = parts;
    const isOutside                       = player.x > DOOR.x;

    if (isOutside)
    {
        clubWay.watch.buzzed?.();
    }

    if (isOutside && !clubWay.hasGreeted)
    {
        clubWay.hasGreeted = true;
        clubWay.greeting = GREETING;
        clubWay.watch.greeted?.();
    }
    else
    {
        unlock(parts);
    }
}

function finishGreeting(parts: ClubParts, dt: number)
{
    const { clubWay } = parts;

    if (clubWay.greeting <= 0)
    {
        return;
    }

    clubWay.greeting -= dt;

    if (clubWay.greeting <= 0)
    {
        clubWay.watch.slotShut?.();

        if (!clubWay.opens)
        {
            unlock(parts);
        }
    }
}

function unlock({ clubWay, cellar: { fight: { den } } }: ClubParts)
{
    clubWay.opens = true;
    clubWay.watch.unlocked?.();

    if (!den.door)
    {
        den.door = true;
        clubWay.watch.found?.();
    }
}

function playScene(parts: ClubParts, dt: number)
{
    const { clubWay: { scene, watch }, cellar } = parts;

    if (!scene)
    {
        return;
    }

    const was = scene.t;
    scene.t += dt;

    if (scene.kind !== 'door')
    {
        slideIn(parts, scene, dt);

        return;
    }

    if (scene.t >= STEP_IN && !scene.isInside)
    {
        stepIn(cellar, scene, dt);
    }

    if (was < OPEN_UP && scene.t >= OPEN_UP)
    {
        letIn(parts);
    }

    if (scene.t >= LET_GO)
    {
        endScene(parts);
        watch.letGo?.(scene);
    }
}

function slideIn(parts: ClubParts, scene: NonNullable<ClubWay['scene']>, dt: number)
{
    if (scene.pocketed === null)
    {
        return;
    }

    scene.pocketed += dt;

    if (scene.pocketed >= POCKET_S)
    {
        takeBook(parts);
    }
}

function stepIn({ player }: Cellar, scene: NonNullable<ClubWay['scene']>, dt: number)
{
    const usual = player.speed;
    player.speed = STROLL;
    scene.isInside = updWalk(player, player, INSIDE, dt);
    player.speed = usual;
}

// From here on the way's open to them for good.
function letIn({ clubWay, cellar: { fight: { den }, places } }: ClubParts)
{
    clubWay.opens = true;
    den.way = true;
    den.door = true;
    places.found.den = true;
    clubWay.watch.found?.();
}
