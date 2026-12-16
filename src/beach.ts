import { apart, dice } from './kit';
import { BEACH, beach, level, stage } from './layout';
import { C } from './palette';
import { player, placePlayer } from './player';
import { cameraScale } from './render';
import { save } from './save';
import { thud, tock } from './sfx';
import { panel as kitPanel, state } from './uiKit';
import { gapLogs, treeSpots } from './world';
import { beachCam, build, COOL, DROP, from, MISS_RALLY_N_LIMIT, MISS_RALLY_N_LIMIT_2, on, READY, SWING, to, TOWER, UMBRELLAS, type Built } from './beachCourt';
import { canHit, earlyFor, HIM, hitBall, isHeOut, isOnCourt, isPlaying, leaveRally, PAD, startRally, T0, T_MIN } from './ecs/rally';
import { simulation } from './simulation';
import { type Box } from './ecs/obstacles';

export { beachCam } from './beachCourt';
export { HIM, PAD } from './ecs/rally';

export const { rally } = simulation;
export const early     = () => earlyFor(rally.T);

let sands: Built | null = null;

export function beachScene()
{
    return sands;
}

function card()
{
    const el = document.createElement('div');
    el.id = 'matkot';
    el.hidden = true;
    const title = document.createElement('p');
    title.className = 'k-title';
    title.textContent = '🏓 Paddle';
    const msg = document.createElement('p');
    msg.className = 'k-msg';
    const row = document.createElement('div');
    row.className = 'k-row';

    const button = (label: string) =>
    {
        const second = document.createElement('button');
        second.type = 'button';
        second.className = 'k-btn k-main';
        second.textContent = label;
        row.append(second);

        return second;
    };

    const play = button('🏓 Play');
    const hit  = button('🏓 Hit');
    el.append(title, msg, row);
    document.body.append(el);

    return { el, msg, play, hit, kit: kitPanel(el, { place: 'card', close: () =>
    {
        leaveRally(simulation);
        court!.kit.shut = true;
    } }) };
}

let court: ReturnType<typeof card> | null = null;

function lay()
{
    if (sands)
    {
        return;
    }

    sands = apart(build, dice(0xBEAC4));
    court = card();
    court.play.addEventListener('click', () => start());
    court.hit.addEventListener('click', () => swing());
}

// Seconds since each of them last swung.
let mine   = SWING;
let theirs = SWING;
let idle   = 0;

const start = () => startRally(simulation);

rally.isTalking = () => !!sands?.says.text;

rally.watch = {
    started()
    {
        placePlayer(PAD);
        player.g.rotation.y = player.h;
        sands!.yours.visible = true;
        sands!.says.say('Here it comes!');
    },
    hit(by)
    {
        const { his, yours, ball } = sands!;
        const at                   = by === 'him' ? yours : his;

        if (by === 'him')
        {
            theirs = 0;
        }

        tock(by === 'him' ? { at: HIM, yours: false } : { at: PAD, yours: true });
        from.copy(ball.position);
        at.updateWorldMatrix(true, false);
        at.localToWorld(to.set(0, 0.2, 0));
    },
    missed(best)
    {
        // (on the way it was going, a little further, from where it is)
        on.subVectors(to, from).setY(0).setLength(0.7);
        from.copy(sands!.ball.position);

        if (rally.n > best)
        {
            save();
        }

        sands!.says.say(wordOn(rally.n, best));
    },
    ended()
    {
        idle = 0;
        sands!.yours.visible = false;
    },
};

function wordOn(hits: number, best: number)
{
    if (hits > best && best > 0)
    {
        return 'New best!';
    }

    if (hits >= MISS_RALLY_N_LIMIT)
    {
        return 'What a rally!';
    }

    return hits >= MISS_RALLY_N_LIMIT_2 ? 'Nice rally!' : 'Again! Watch the ball.';
}

// Their arm swings whether or not the ball's there.
function swing()
{
    if (isPlaying(rally) && rally.state !== 'missed')
    {
        mine = 0;
    }

    hitBall(simulation);
}

export function updBeach(dt: number)
{
    const up = stage.n >= 2 && !level.down;

    // the old drive-up window's gap in the dock's fence, open onto the sand
    if (stage.n >= 2)
    {
        for (const gapLog of gapLogs)
        {
            if (gapLog.visible)
            {
                gapLog.visible = false;
            }
        }
    }

    if (up)
    {
        lay();
    }

    if (!sands || !court)
    {
        return;
    }

    const built = sands;
    built.g.visible = up;
    // the regular's out in spring and summer: a rally under way, and his word on it, play out before he goes
    const fair = isHeOut(simulation);
    showFair({ built, fair });

    const activeCourt = court;

    return finishBall2();

    function finishBall2()
    {
        if (!fair)
        {
            activeCourt.el.hidden = !activeCourt.kit.near(false);

            return;
        }

        built.says.upd(dt);
        built.says.sprite.position.set(HIM.x, 2.45, HIM.z);
        const playing = makePlaying();

        // the ball
        const ball = built.ball.position;

        applyRally();

        // its shadow on the sand, gold while it's there to be hit
        built.shadow.position.set(ball.x, 0.014, ball.z);
        const ready = canHit(rally);
        built.shadowMat.color.setHex(ready ? C.gold : C.ink);

        built.shadowMat.opacity = ready ? 0.8 : 0.25;
        built.shadow.scale.set(0.06 + 0.04 * Math.max(0, 1.4 - ball.y), 0.002, 0.06 + 0.04 * Math.max(0, 1.4 - ball.y));
        // the camera in on the court while they play
        beachCam.k = Math.max(0, Math.min(1, beachCam.k + (playing ? dt : -dt) / 0.6));

        function makePlaying()
        {
            const near = isOnCourt(simulation.player);
            // the card: Play, or Hit while the ball's in play
            const open = activeCourt.kit.near(near || rally.state !== 'idle');
            activeCourt.el.hidden = !open;
            const playing = rally.state !== 'idle';
            activeCourt.play.hidden = playing;
            activeCourt.hit.hidden = !playing;
            state(activeCourt.hit, rally.state === 'missed' ? 'busy' : 'ok');

            placeSwingOf();

            return playing;

            function placeSwingOf()
            {
                const chooseTextContent = (): string | null =>
                {
                    if (playing)
                    {
                        return `Rally ${rally.n}${rally.state === 'missed' ? ` · Best ${beach.best}` : ''}`;
                    }

                    if (beach.best)
                    {
                        return `Best rally ${beach.best}`;
                    }

                    return 'Keep the ball in the air';
                };

                activeCourt.msg.textContent = chooseTextContent();
                // their arms: his up with the paddle flat while he bounces it, upright in play; a swing on each hit
                const swingOf  = (time: number) => time < SWING ? -0.6 * Math.sin(Math.PI * time / SWING) : 0;
                const bouncing = rally.state === 'idle';
                mine += dt;
                theirs += dt;
                built.him.arms[0].rotation.set(bouncing ? -1.25 + 0.05 * Math.sin(idle * 7.2) : READY + swingOf(theirs), 0, 0.1);
                built.his.rotation.x = -READY + (bouncing ? Math.PI / 2 - 0.35 : 0);
                built.him.rotation.y = bouncing ? 0.25 : 0;

                if (built.yours.visible)
                {
                    player.g.arms[0].rotation.set(READY + swingOf(mine), 0, -0.1);
                }
            }
        }

        function applyRally()
        {
            if (rally.state === 'idle')
            {
                // he bounces it on his paddle, held flat
                idle += dt;
                built.his.updateWorldMatrix(true, false);
                built.his.localToWorld(ball.set(0, 0.2, 0.06));
                ball.y += 0.08 + 0.3 * Math.abs(Math.sin(idle * 3.6));
            }
            else if (rally.state === 'serve')
            {
                built.his.updateWorldMatrix(true, false);
                built.his.localToWorld(ball.set(0, 0.2, 0.08));
            }
            else if (rally.state === 'toYou' || rally.state === 'toHim')
            {
                const factor = Math.min(1.25, rally.t / rally.T);
                const arc    = 0.3 + 0.35 * (rally.T - T_MIN) / (T0 - T_MIN);
                ball.lerpVectors(from, to, factor);
                ball.y += Math.sin(Math.PI * Math.min(1, factor)) * arc - (factor > 1 ? (factor - 1) * 3 : 0);
            }
            else
            {
                // missed: it drops in the sand past whoever missed it, and lies there; then back to his bouncing
                const factor2 = Math.min(1, rally.t / DROP);
                ball.set(from.x + on.x * factor2, from.y + (0.07 - from.y) * factor2 * factor2, from.z + on.z * factor2);

                if (factor2 >= 1 && rally.t - dt < DROP)
                {
                    thud(ball);
                }
            }
        }
    }
}

export function drawBeach()
{
    if (!sands || beachCam.k <= 0)
    {
        return;
    }

    const back = cameraScale() > 1 ? 1.6 : 1;
    const mx   = (HIM.x + PAD.x) / 2;
    const mz   = (HIM.z + PAD.z) / 2;
    beachCam.pos.set(mx + 4.8 * back, 2.1 * back, mz + 0.5 * back);
    beachCam.look.set(mx - 0.3, 1.2, mz - 0.1);
}

function showFair({ built, fair }: { built: NonNullable<typeof sands>; fair: boolean })
{
    const { boxes } = simulation.obstacles;

    if (fair !== built.fair.visible || !boxes.beach.length)
    {
        boxes.beach = beachBoxes({ fair });
    }

    built.fair.visible = fair;
    built.ball.visible = fair;
    built.shadow.visible = fair;
}

function beachBoxes({ fair }: { fair: boolean })
{
    const boxes: Box[] = [];

    if (fair)
    {
        boxes.push({ x: HIM.x, z: HIM.z, hx: 0.45, hz: 0.45 });

        for (const { x, z } of UMBRELLAS)
        {
            boxes.push({ x, z, hx: 0.3, hz: 0.3 }, { x: x + 0.75, z, hx: 0.6, hz: 0.85 });
        }

        boxes.push({ x: COOL.x, z: COOL.z, hx: 0.5, hz: 0.42 });
    }

    boxes.push({ x: TOWER.x, z: TOWER.z, hx: 0.95, hz: 1.2 });

    for (const { x, z, two } of treeSpots)
    {
        if (two && x > BEACH.x0 && z < BEACH.z1)
        {
            boxes.push({ x, z, hx: 0.45, hz: 0.45 });
        }
    }

    return boxes;
}
