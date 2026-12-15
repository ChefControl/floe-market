import { apart, dice } from './kit';
import { BEACH, beach, level, pushOutOfBox, stage } from './layout';
import { C } from './palette';
import { player } from './player';
import { cameraScale } from './render';
import { save } from './save';
import { thud, tock } from './sfx';
import { panel as kitPanel, state } from './uiKit';
import { d2xz, type XZ } from './util';
import { gapLogs, treeSpots } from './world';
import { COOL, DROP, FASTER, HIM, LATE, MISS_RALLY_N_LIMIT, MISS_RALLY_N_LIMIT_2, OVER, PAD, REACH, READY, SERVE, SWING, T0, TOWER, T_MIN, UMBRELLAS, beachCam, beachSeason, build, early, from, on, rally, to, type Built } from './beachCourt';

export { HIM, PAD, beachSeason, rally, early, beachCam } from './beachCourt';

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
        stop();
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

function send(toYou: boolean)
{
    const built = sands!;
    const at    = toYou ? built.yours : built.his;
    from.copy(built.ball.position);
    at.updateWorldMatrix(true, false);
    at.localToWorld(to.set(0, 0.2, 0));
    rally.state = toYou ? 'toYou' : 'toHim';
    rally.t = 0;
}

function start()
{
    if (!sands || rally.state !== 'idle' || !beachSeason())
    {
        return;
    }

    Object.assign(rally, { state: 'serve', n: 0, T: T0, t: 0, over: 0 });
    player.held = true;
    player.moving = false;
    player.g.position.set(PAD.x, player.g.position.y, PAD.z);
    player.h = Math.atan2(HIM.x - PAD.x, HIM.z - PAD.z);
    player.g.rotation.y = player.h;
    sands.yours.visible = true;
    sands.says.say('Here it comes!');
}

function swing()
{
    if (!sands || rally.state === 'idle' || rally.state === 'missed')
    {
        return;
    }

    mine = 0;

    if (rally.state !== 'toYou')
    {
        return;
    }

    const left = rally.T - rally.t;

    if (left > early())
    {
        miss();

        return;
    }

    rally.n++;
    tock({ at: PAD, yours: true });
    rally.T = Math.max(T_MIN, rally.T * FASTER);
    send(false);
}

function miss()
{
    rally.state = 'missed';
    rally.t = 0;
    // (on the way it was going, a little further, from where it is)
    on.subVectors(to, from).setY(0).setLength(0.7);
    from.copy(sands!.ball.position);
    const best = beach.best;

    if (rally.n > best)
    {
        beach.best = rally.n;
        save();
    }

    const chooseSay = (): string =>
    {
        if (rally.n > best && best > 0)
        {
            return 'New best!';
        }

        if (rally.n >= MISS_RALLY_N_LIMIT)
        {
            return 'What a rally!';
        }

        if (rally.n >= MISS_RALLY_N_LIMIT_2)
        {
            return 'Nice rally!';
        }

        return 'Again! Watch the ball.';
    };

    sands!.says.say(chooseSay());
}

function stop()
{
    if (rally.state === 'serve' || rally.state === 'toYou' || rally.state === 'toHim')
    {
        miss();
    }

    if (rally.state === 'missed')
    {
        rally.over = OVER;
    }
}

export function updBeach(dt: number)
{
    const up = stage.n >= 2 && !level.down;
    beach.open = stage.n >= 2;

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
    const fair = up && (beachSeason() || rally.state !== 'idle' || built.says.text !== '');
    built.fair.visible = fair;
    built.ball.visible = fair;
    built.shadow.visible = fair;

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

        function makePlaying()
        {
            const point = player.g.position;
            const near  = d2xz(point, PAD) < REACH * REACH;
            // the card: Play, or Hit while the ball's in play
            const open = activeCourt.kit.near(near || rally.state !== 'idle');
            activeCourt.el.hidden = !open;
            const playing = rally.state !== 'idle';
            activeCourt.play.hidden = playing;
            activeCourt.hit.hidden = !playing;
            state(activeCourt.hit, rally.state === 'missed' ? 'busy' : 'ok');

            placeSwingOf();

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
                rally.t += dt;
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

            return playing;
        }

        // the ball
        const ball = built.ball.position;

        const ready = makeReady();

        function makeReady()
        {
            applyRally();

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

                    if (rally.t >= SERVE)
                    {
                        theirs = 0;
                        tock({ at: HIM, yours: false });
                        send(true);
                    }
                }
                else if (rally.state === 'toYou' || rally.state === 'toHim')
                {
                    const advanceRally = () =>
                    {
                        const factor = Math.min(1.25, rally.t / rally.T);
                        const arc    = 0.3 + 0.35 * (rally.T - T_MIN) / (T0 - T_MIN);
                        ball.lerpVectors(from, to, factor);
                        ball.y += Math.sin(Math.PI * Math.min(1, factor)) * arc - (factor > 1 ? (factor - 1) * 3 : 0);

                        if (rally.state === 'toHim' && rally.t >= rally.T)
                        {
                            theirs = 0;
                            tock({ at: HIM, yours: false });
                            send(true);
                        }
                        else if (rally.state === 'toYou' && rally.T - rally.t < -LATE)
                        {
                            miss();
                        }
                    };

                    advanceRally();
                }
                else
                {
                    // missed: it drops in the sand past whoever missed it, and lies there; then back to his bouncing
                    const advanceRally2 = () =>
                    {
                        const factor2 = Math.min(1, rally.t / DROP);
                        ball.set(from.x + on.x * factor2, from.y + (0.07 - from.y) * factor2 * factor2, from.z + on.z * factor2);

                        if (factor2 >= 1 && rally.t - dt < DROP)
                        {
                            thud(ball);
                        }

                        rally.over += dt;

                        if (rally.over >= OVER)
                        {
                            rally.state = 'idle';
                            idle = 0;
                            player.held = false;
                            built.yours.visible = false;
                        }
                    };

                    advanceRally2();
                }
            }

            // its shadow on the sand, gold while it's there to be hit
            built.shadow.position.set(ball.x, 0.014, ball.z);
            const ready = rally.state === 'toYou' && rally.T - rally.t <= early() && rally.T - rally.t >= -LATE;
            built.shadowMat.color.setHex(ready ? C.gold : C.ink);

            return ready;
        }

        built.shadowMat.opacity = ready ? 0.8 : 0.25;
        built.shadow.scale.set(0.06 + 0.04 * Math.max(0, 1.4 - ball.y), 0.002, 0.06 + 0.04 * Math.max(0, 1.4 - ball.y));
        // the camera in on the court while they play
        beachCam.k = Math.max(0, Math.min(1, beachCam.k + (playing ? dt : -dt) / 0.6));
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

export function collideBeach(point: XZ)
{
    if (!sands || stage.n < 2 || level.down || point.x < BEACH.x0)
    {
        return;
    }

    if (sands.fair.visible)
    {
        pushOutOfBox({ point, cx: HIM.x, cz: HIM.z, hx: 0.45, hz: 0.45 });

        for (const point2 of UMBRELLAS)
        {
            pushOutOfBox({ point, cx: point2.x, cz: point2.z, hx: 0.3, hz: 0.3 });
            pushOutOfBox({ point, cx: point2.x + 0.75, cz: point2.z, hx: 0.6, hz: 0.85 });
        }

        pushOutOfBox({ point, cx: COOL.x, cz: COOL.z, hx: 0.5, hz: 0.42 });
    }

    pushOutOfBox({ point, cx: TOWER.x, cz: TOWER.z, hx: 0.95, hz: 1.2 });

    for (const treeSpot of treeSpots)
    {
        if (treeSpot.two && treeSpot.x > BEACH.x0 && treeSpot.z < BEACH.z1)
        {
            pushOutOfBox({ point, cx: treeSpot.x, cz: treeSpot.z, hx: 0.45, hz: 0.45 });
        }
    }
}
