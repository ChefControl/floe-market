// Mr. Fugu's offer: when he knocks under the dock, when he comes up to talk, and what the player answered.
import { FY, HATCH_AT, type Places } from './floorPlan';
import type { Home } from './home';
import type { Player } from './player';
import { isChanging, type StageShow } from './stageShow';
import { isBuilt, type Upgrades } from './upgrades';

const NOT_YET = 0;
const TAKEN   = 2;

// Where his restaurant is.
const STAGE = 2;

// How near the hatch brings him up the first time, and how near when he's been turned down: right on it, for a moment.
const NEAR     = 1.7;
const ON_HATCH = 0.6;
const STAND_S  = 0.8;

// How far they have to walk off before he'll come up again.
const CLEAR    = 2.6;
const STEP_OFF = ON_HATCH + 0.4;

// They're stood in front of him once he's up, in seconds.
export const STAND    = { x: HATCH_AT.x - 0.5, z: HATCH_AT.z + 2.1 };
export const STAND_AT = 0.75;

// How long he takes to go back down, in seconds, from the player's last word.
export const GOES = { later: 1.0, no: 1.2, deal: 2.2 };

export interface OfferWatch {
    called?:   () => void;
    // Every tick he's waiting under the hatch.
    knocking?: (dt: number) => void;
    // He comes up: for a peek the first time, or to say it all again.
    comes?:    (how: 'first' | 'again') => void;
    // He's gone back down.
    gone?:     () => void;
}

export interface Offer {
    // 0: not answered yet. 1: turned down. 2: taken.
    answer:    0 | 1 | 2;
    // Whether this game has a stage 3 to offer.
    isOpen:    boolean;
    isWaiting: boolean;
    // He comes up once a visit: they have to walk off and come back.
    isArmed:   boolean;
    isPlaying: boolean;
    stoodFor:  number;
    // Seconds since he came up.
    up:        number;
    // When he'll be gone, on that same clock, once they've told him.
    goesAt:    number | null;
    watch:     OfferWatch;
}

export const newOffer = (): Offer => ({ answer: 0, isOpen: true, isWaiting: false, isArmed: true, isPlaying: false, stoodFor: 0, up: 0, goesAt: null, watch: {} });

// Whether there's a hatch to take him up on it at.
export function setHatch(offer: Offer, { isOpen }: { isOpen: boolean })
{
    offer.isOpen = isOpen;
}

export const isTaken = ({ answer }: Offer) => answer === TAKEN;

interface Scene {
    offer:    Offer;
    places:   Places;
    player:   Player;
    upgrades: Upgrades;
    show:     StageShow;
    home:     Home;
}

// `listening` says whether nothing else has the player's attention.
export function runOffer(scene: Scene, listening: () => boolean, dt: number)
{
    const { offer, player } = scene;

    if (offer.isPlaying)
    {
        standBefore(offer, player, dt);

        if (offer.goesAt !== null && offer.up >= offer.goesAt)
        {
            endOffer(offer, player);
        }

        return;
    }

    if (!offer.isOpen)
    {
        return;
    }

    const distance = Math.hypot(player.x - HATCH_AT.x, player.z - HATCH_AT.z);
    offer.isArmed ||= distance > (offer.answer === NOT_YET ? CLEAR : STEP_OFF);

    if (offer.answer === NOT_YET)
    {
        waitForThem(scene, dt);
    }

    if (!offer.isArmed || !isWithin(offer, distance) || !canMeet(scene) || !listening())
    {
        offer.stoodFor = 0;

        return;
    }

    offer.stoodFor += dt;

    if (offer.answer === NOT_YET || offer.stoodFor > STAND_S)
    {
        comeUp(offer, player);
    }
}

function isWithin({ answer, isWaiting }: Offer, distance: number)
{
    if (answer === NOT_YET)
    {
        return isWaiting && distance < NEAR;
    }

    return answer !== TAKEN && distance < ON_HATCH;
}

const canMeet = ({ places, show, home }: Scene) => places.stage.n === STAGE && !isChanging(show) && home.rain === 0;

function comeUp(offer: Offer, player: Player)
{
    offer.isWaiting = false;
    offer.isPlaying = true;
    offer.up = 0;
    offer.goesAt = null;
    player.holds.add('offer');
    player.moving = false;
    offer.watch.comes?.(offer.answer === NOT_YET ? 'first' : 'again');
}

function standBefore(offer: Offer, player: Player, dt: number)
{
    const isUp = offer.up >= STAND_AT;
    offer.up += dt;

    if (!isUp && offer.up >= STAND_AT)
    {
        Object.assign(player, { ...STAND, y: FY, h: Math.atan2(HATCH_AT.x - STAND.x, HATCH_AT.z - STAND.z) });
    }
}

// He hears one answer, once he's up.
const isAsking = ({ isPlaying, up, goesAt }: Offer) => isPlaying && up >= STAND_AT && goesAt === null;

export function answerOffer(offer: Offer, answer: 1 | 2)
{
    if (isAsking(offer))
    {
        offer.answer = answer;
        offer.goesAt = offer.up + (answer === TAKEN ? GOES.deal : GOES.no);
    }
}

// Not now: he keeps knocking.
export function putOffOffer(offer: Offer)
{
    if (isAsking(offer))
    {
        offer.goesAt = offer.up + GOES.later;
    }
}

// The next stage's show may have started by now, and they can walk about in it.
function endOffer(offer: Offer, player: Player)
{
    offer.isPlaying = false;
    offer.isArmed = false;
    offer.stoodFor = 0;
    offer.goesAt = null;
    offer.isWaiting = offer.answer === NOT_YET;
    player.holds.clear();
    offer.watch.gone?.();
}

export function loadAnswer(offer: Offer, answer: number)
{
    offer.answer = Math.floor(Math.min(TAKEN, Math.max(NOT_YET, answer))) as Offer['answer'];
}

// He knocks once the restaurant's all built.
function waitForThem({ offer, places, show, upgrades }: Scene, dt: number)
{
    if (!offer.isWaiting && places.stage.n === STAGE && !isChanging(show) && isBuilt(upgrades, STAGE))
    {
        offer.isWaiting = true;
        offer.watch.called?.();
    }

    if (offer.isWaiting)
    {
        offer.watch.knocking?.(dt);
    }
}
