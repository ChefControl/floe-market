// Striking the gong: the coin tossed over a fix, and the blow that knocks the player back.
import { canRing, ringGong } from './bout';
import type { Cellar } from './cellar';
import { GONG, GONG_PAD } from './cellarPlan';
import { easeOut } from './ease';
import { CELLAR_STAGE } from './floorPlan';
import type { Player } from './player';
import { fixOn } from './rush';

// Seconds in: the coin says what it means, and it can be put away.
export const SAYS  = 4.95;
export const READY = 5.3;

const KNOCK   = 0.3;
const KNOCK_S = 0.3;

export interface Coin {
    t:         number;
    isPressed: boolean;
}

export interface GongWatch {
    tossed?:  () => void;
    putAway?: () => void;
    knocked?: () => void;
}

export interface Gong {
    // The coin in the air, or lying there to be read. Everything else holds still.
    coin:  Coin | null;
    // The blow: which way it throws them, how long ago, and how far they've gone.
    knock: { x: number; z: number; t: number; gone: number } | null;
    watch: GongWatch;
}

export const newGong = (): Gong => ({ coin: null, knock: null, watch: {} });

export interface Ringing {
    gong:   Gong;
    cellar: Cellar;
    player: Player;
}

export const isAtGong = ({ places: { stage, level }, player: { x, z } }: Cellar) =>
    stage.n === CELLAR_STAGE && level.down && (x - GONG_PAD.x) ** 2 + (z - GONG_PAD.z) ** 2 < GONG_PAD.r ** 2;

// True if there was anybody to call in. A player who prefers less motion sees the coin land at once.
export function strikeGong({ gong, cellar, player }: Ringing, { isHurried }: { isHurried: boolean })
{
    if (!isAtGong(cellar) || !canRing(cellar.fight))
    {
        return false;
    }

    // (the coin's up before he's called in, so his banner waits for it)
    if (fixOn(cellar.fight))
    {
        gong.coin = { t: isHurried ? SAYS : 0, isPressed: false };
        player.holds.add('coin');
        player.moving = false;
        gong.watch.tossed?.();
    }

    ringGong(cellar);
    knockBack(gong, player);

    return true;
}

function knockBack(gong: Gong, player: Player)
{
    const distance = Math.hypot(player.x - GONG.x, player.z - GONG.z) || 1;
    gong.knock = { x: (player.x - GONG.x) / distance, z: (player.z - GONG.z) / distance, t: 0, gone: 0 };
    player.h = Math.atan2(-gong.knock.x, -gong.knock.z);
}

export function moveKnocked({ gong, player }: Ringing, dt: number)
{
    const { knock } = gong;

    if (!knock)
    {
        return;
    }

    knock.t += dt;
    const share = Math.min(1, knock.t / KNOCK_S);
    const to    = KNOCK * easeOut(share);
    player.x += knock.x * (to - knock.gone);
    player.z += knock.z * (to - knock.gone);
    knock.gone = to;
    gong.watch.knocked?.();

    if (share >= 1)
    {
        gong.knock = null;
    }
}

// The coin can be put away once it's been read, with a new press of Buy.
export function runCoin(ringing: Ringing, buying: () => boolean, dt: number)
{
    const { coin } = ringing.gong;

    if (!coin)
    {
        return;
    }

    coin.t += dt;
    const isPressed = buying();

    if (isPressed && !coin.isPressed)
    {
        putCoinAway(ringing);
    }

    coin.isPressed = isPressed;
    moveKnocked(ringing, dt);
}

export function putCoinAway({ gong, player }: Ringing)
{
    if (!gong.coin || gong.coin.t < READY)
    {
        return;
    }

    gong.coin = null;
    player.holds.delete('coin');
    gong.watch.putAway?.();
}
