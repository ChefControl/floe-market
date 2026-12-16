import { Group, Mesh, type Object3D, Vector3 } from 'three';
import { cellar, CY, lights, potMesh } from './cellar';
import { POT } from './ecs/cellarPlan';
import { batchBowls, BONUS_S, BONUS_TIERS, canShow, currentFight, showResult, type ShowRun } from './fight';
import { pourFx } from './fx';
import { player } from './player';
import { potMusic } from './potMusic';
import { V } from './util';
import { viewSize } from './viewSize';
import { BACK_ASP_THRESHOLD, CUT_V, FINISH_TIER_PCT_LIMIT, FINISH_TIER_PCT_LIMIT_2, LINES, PIECES, SEASON_STEP_LINES_COUNT, SHOTS, STARS, START_SHOW_RUN_STEP_LIMIT, STEW_Y, STIR_GRACE, STIR_S, STOP_DISTANCE_THRESHOLD, STOP_DISTANCE_THRESHOLD_2, STOP_DISTANCE_THRESHOLD_3, STOP_SEASON2_SCORE_THRESHOLD, bits, clamp, clearShot, cleared, drawn, effectOrigin, end2, lerp, rnd, seasoned, showCam, soupSurfaceState, type Shot, wave, waves } from './soupSurface';
import { boil, callout, elementById, hops, soupStirState, stirStep, ui, updStew } from './soupStir';
import { ROW_FROM, build, cutStep } from './soupCut';
import { meter, throwStep } from './soupThrow';

export const soupSeasonState = {
    get state()
    {
        return state;
    },
};

export function aim(shot: Shot)
{
    const asp  = viewSize.w / Math.max(1, viewSize.h);
    const back = asp < BACK_ASP_THRESHOLD ? 1 + (1.25 - asp) * 0.95 : 1;
    showCam.look.set(POT.x + shot.at[0], CY + shot.at[1], POT.z + shot.at[2]);
    showCam.pos.set(POT.x + shot.eye[0], CY + shot.eye[1], POT.z + shot.eye[2]).sub(showCam.look).multiplyScalar(back).add(showCam.look);

    if (state)
    {
        clearShot();
    }
}

// ---------- what's cut ----------
export type Cut = 'cabbage' | 'carrot' | 'tofu' | 'fish';
export const cutTimes = () => LINES.map(left2 => (ROW_FROM + left2.x) / CUT_V);
export interface TopCut { pts: Float32Array; tri: Uint16Array; mid: Float32Array; foamFrom: number; h: Float32Array }

// ---------- the set ----------
export interface Set {
    g: Group; knife: Group; row: Group; pieces: Object3D[]; guides: Group[];
    target: Group; shakers: Group[]; ladle: Group; bubbles: Mesh[]; mush: Object3D; rice: Object3D; broth: Mesh; fat: Mesh[];
    // What's being thrown, held together; and the dotted arc it'll fly along, while it's aimed.
    hand: Group; dots: Mesh[];
}

export function updHops(dt: number)
{
    for (let j = hops.length - 1; j >= 0; j--)
    {
        const height = hops[j];
        height.t = Math.min(1, height.t + dt / height.dur);

        if (height.t < 0)
        {
            continue;
        }

        height.o.position.lerpVectors(height.a, height.b, height.t);
        height.o.position.y += Math.sin(height.t * Math.PI) * height.up;

        if (height.t >= 1)
        {
            hops.splice(j, 1);
            height.then?.();
        }
    }
}

// ---------- the steps ----------
export interface Step {
    name: string; kanji: string; cap: string; shot: keyof typeof SHOTS;
    stars: number; done: boolean;
    // Holds started while the step's name is up carry on into it.
    hold?: boolean;
    start(): void; update(dt: number): void;
    down?(x: number, y: number): void; move?(x: number, y: number): void; up?(x: number, y: number): void;
    // Space or E (instead of the pointer).
    key?(): void;

    leave?(): void;

    settle?(): void;
}
export interface Season { name: string; color: number; size: number; c: number; level: number; score: number | null }

function seasonStep(values: Set, got: number[], lines: number[]): Step
{
    for (let j = lines.length; j < SEASON_STEP_LINES_COUNT; j++)
    {
        lines.push(rnd(0.42, 0.78));
    }

    // (one poured before, the show left since: it went in about to its line)
    const kinds: Season[] = [['Salt', 0xFFFFFF, 0.014], ['Soy', 0x3A1E14, 0.02], ['Miso', 0xB8772F, 0.03]].map(([name, color, size], j) =>
        ({ name: name as string, color: color as number, size: size as number, c: lines[j], level: j < got.length ? lines[j] : 0, score: got[j] ?? null }));
    let i                             = got.length;
    let held                          = 0;
    let wait                          = 0;
    let tilt                          = 0;
    let drip                          = 0;
    let st: 'ready' | 'pour' | 'wait' = 'ready';
    const HANG                        = V(POT.x + 0.12, CY + 1.95, POT.z + 0.2);

    const show = () =>
    {
        values.shakers.forEach((group, j) =>
        {
            group.visible = j === i;
            group.position.copy(HANG);
            group.rotation.set(0, 0, 0);
        });
        meter(kinds[i]);
    };

    return {
        name: 'Season', kanji: '味', cap: 'Hold to pour, let go in the band', shot: 'season', stars: 0, done: false, hold: true,
        start()
        {
            values.target.visible = false;
            show();
        },
        update(dt)
        {
            const season2 = kinds[i];
            const group   = values.shakers[i];
            tilt = lerp(tilt, st === 'pour' ? 1 : 0, Math.min(1, dt * 12));
            group.rotation.z = tilt * 2.3;
            group.position.y = HANG.y + tilt * 0.08;

            const addPour = () =>
            {
                if (st === 'pour')
                {
                    const addMouth = () =>
                    {
                        held += dt;
                        season2.level = Math.min(1, season2.level + (0.16 + 0.6 * held) * dt);
                        const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(group.rotation).add(group.position);
                        pourFx({ at: mouth, color: season2.color, count: season2.name === 'Salt' ? 3 : 2, size: season2.size });
                        // (where it goes in, the stew rings and takes its colour, the more the more's poured)
                        seasoned(kinds.map(season3 => season3.level), end2.now);

                        if ((drip -= dt) <= 0)
                        {
                            drip = 0.08;
                            wave({ x: mouth.x - 0.05, z: mouth.z, first2: 0.007 });
                        }

                        if (season2.level >= 1)
                        {
                            stop();
                        }
                    };

                    addMouth();
                }
                else if (st === 'wait' && (wait -= dt) <= 0)
                {
                    i++;
                    held = 0;
                    tilt = 0;

                    if (i >= kinds.length)
                    {
                        this.stars = STARS[2](got);
                        this.done = true;
                        meter(null);
                        values.shakers.forEach(x =>
                        {
                            x.visible = false;
                        });
                    }
                    else
                    {
                        st = 'ready';
                        show();
                    }
                }
            };

            addPour();

            if (!this.done)
            {
                meter(kinds[i]);
            }
        },
        down()
        {
            if (st !== 'ready')
            {
                return;
            }

            st = 'pour';
            held = 0;
            // (the colour spreads out from under the pour: what it was so far is what it is now)
            const mouth = effectOrigin.set(0, 0.13, 0).applyEuler(values.shakers[i].rotation).add(values.shakers[i].position);

            if (end2.dye)
            {
                end2.was.copy(end2.now);
            }

            end2.dye = { x: mouth.x - 0.05, z: mouth.z, t: end2.t };
        },
        up: stop,
        leave()
        {
            stop();

            if (got.length >= kinds.length)
            {
                this.stars = STARS[2](got);
                this.done = true;
            }
        },
    };

    function stop()
    {
        if (st !== 'pour')
        {
            return;
        }

        const season2  = kinds[i];
        const distance = Math.abs(season2.level - season2.c);

        const chooseScore = (): number =>
        {
            if (distance < STOP_DISTANCE_THRESHOLD)
            {
                return 1;
            }

            if (distance < STOP_DISTANCE_THRESHOLD_2)
            {
                return 0.6;
            }

            if (distance < STOP_DISTANCE_THRESHOLD_3)
            {
                return 0.2;
            }

            return 0;
        };

        const scoreNow = chooseScore();
        season2.score = scoreNow;
        got.push(scoreNow);

        const chooseText3 = (): string =>
        {
            if (scoreNow === 1)
            {
                return 'Perfect!';
            }

            if (scoreNow > STOP_SEASON2_SCORE_THRESHOLD)
            {
                return 'Good';
            }

            if (scoreNow > 0)
            {
                return 'A bit off';
            }

            if (season2.level > season2.c)
            {
                return 'Too much!';
            }

            return 'Too little';
        };

        callout({ text:  chooseText3(),
            at:    V(POT.x, STEW_Y + 0.35, POT.z), score: scoreNow, big:   scoreNow === 1 });
        st = 'wait';
        wait = 0.6;
    }
}

export function scoreboard()
{
    if (!state)
    {
        return;
    }

    ui.steps.innerHTML = state.steps.map((st, j) =>
    {
        const on   = j === state!.i && (state!.phase === 'banner' || state!.phase === 'play');
        const done = st.done;

        return `<li class="${on ? 'on' : ''}${done ? ' done' : ''}"><span class="k">${st.kanji}</span><span class="n">${st.name}</span><span class="st">${'★'.repeat(done ? st.stars : 0)}${'☆'.repeat(done ? 3 - st.stars : 3)}</span></li>`;
    }).join('');
}

export function bannerFor(st: Step)
{
    ui.banner.querySelector('.k')!.textContent = st.kanji;
    ui.banner.querySelector('.w')!.textContent = `${st.name}!`;
    ui.banner.classList.remove('show');
    void ui.banner.offsetWidth;
    ui.banner.classList.add('show');
}

// ---------- the run ----------
const keyWas = V(0, 0, 0);
type Phase = 'in' | 'intro' | 'banner' | 'play' | 'after' | 'result' | 'out';
// The show on screen: where it is, its steps, and the run they keep their scores in (F.show once it's begun).
let state: { phase: Phase; t: number; i: number; steps: Step[]; downSent: boolean; run: ShowRun } | null = null;
export const showing                                                                                     = () => !!state;
const freshRun                                                                                           = (): ShowRun => ({ step: 0, got: [LINES.map(() => -1), [], [], []], lines: [] });

export function startShow()
{
    if (state || !canShow())
    {
        return false;
    }

    soupSurfaceState.set ??= build();
    const values = soupSurfaceState.set;
    values.g.visible = true;
    [values.knife, values.target, values.ladle, ...values.shakers, ...values.dots].forEach(group =>
    {
        group.visible = false;
    });
    // the row back on the board, whole, and the stew plain dashi with nothing in it (or as it was left)
    values.row.visible = true;
    values.pieces.forEach((object, i) =>
    {
        values.row.add(object);
        object.visible = true;
        object.position.set(PIECES[i].x, Number(object.userData.y), 0);
        object.rotation.set(0, 0, 0);
    });

    addRun();

    return true;

    function addRun()
    {
        for (const object of [values.mush, values.rice])
        {
            object.visible = false;
            object.rotation.set(0, Number(object.userData.ry), 0);
            object.scale.copy(object.userData.sc as Vector3);
        }

        bits.length = 0;
        waves.length = 0;
        hops.length = 0;
        drawn.rings.forEach(mesh2 =>
        {
            mesh2.visible = false;
        });
        const was  = currentFight().show;
        const run  = was ?? freshRun();
        const got2 = run.got;
        Object.assign(end2, { whirl: 0, swirl: 0, boil: 0.15, dye: null, rise: run.step > START_SHOW_RUN_STEP_LIMIT ? 1 : clamp((got2[3]?.[0] ?? 0) / (STIR_GRACE + STIR_S) * 1.4, 0, 1) });
        addSteps();

        function addSteps()
        {
            seasoned([0, 1, 2].map(j => (j < got2[2].length ? run.lines[j] : 0)), end2.was);
            end2.now.copy(end2.was);
            soupStirState.stirring = false;
            const steps = [cutStep(values, got2[0]), throwStep(values, got2[0], got2[1]), seasonStep(values, got2[2], run.lines), stirStep(values, got2[3])];
            // (carrying on: the steps already played are done, their stars as they were, the set as they left it)
            steps.forEach((st, j) =>
            {
                if (j < run.step)
                {
                    st.done = true;
                    st.stars = STARS[j](got2[j]);
                    st.settle?.();
                }
            });
            state = { phase: 'in', t: 0, i: run.step, steps, downSent: false, run };
            aim(SHOTS.wide);

            potMesh.getObjectByName('potFill')!.visible = false;
            updStew(0);

            for (const label of ['potLadle', 'potTally', 'potCord'])
            {
                const object2 = potMesh.getObjectByName(label);

                if (object2)
                {
                    object2.visible = false;
                }
            }

            const pad = cellar.getObjectByName('potPad');

            if (pad)
            {
                pad.visible = false;
            }

            // (and what would hang frozen in the air while the game holds still: bowls on their way to the counter, the steam)
            cellar.children.forEach(object3 =>
            {
                if (object3.name === 'potFlight' || object3.name === 'potSteam')
                {
                    object3.visible = false;
                }
            });
            player.g.visible = false;

            // (what's in their arms too: it stands in the scene, not on them, right in front of the board)
            addSofar();

            function addSofar()
            {
                for (const mesh2 of player.back.all())
                {
                    if (mesh2.visible)
                    {
                        mesh2.visible = false;
                        cleared.push(mesh2);
                    }
                }

                // (the hearth's fire light hangs right over the prep board: up and back it goes, as the show's key light)
                keyWas.copy(lights[3].position);
                lights[3].position.set(POT.x + 0.7, CY + 2.7, POT.z + 2.9);
                document.body.classList.add('show');
                ui.root.hidden = false;
                ui.card.hidden = true;
                ui.intro.hidden = false;
                ui.cap.textContent = 'The game waits while you cook';
                const sofar = steps.reduce((total2, st) => total2 + (st.done ? st.stars : 0), 0);
                ui.intro.querySelector('.sub')!.textContent = was
                    ? `★ ${sofar} so far · ${steps[Math.min(run.step, steps.length - 1)].name} next`
                    : '🔪 Cut · 🐟 Throw · 🧂 Season · 🥄 Stir';
                ui.intro.querySelector('.bonus')!.textContent = `Up to +${BONUS_TIERS[0].pct}% bowls for ${BONUS_S} s`;
                elementById('showGo').textContent = was ? 'Carry on' : 'Start';
                meter(null);
                boil(null);
                scoreboard();
                potMusic({ play: true });
            }
        }
    }
}

export function finish()
{
    if (!state)
    {
        return;
    }

    state.phase = 'result';
    state.t = 0;
    const total = state.steps.reduce((total2, st) => total2 + st.stars, 0);
    const tier  = showResult(total);
    aim(SHOTS.wide);
    ui.cap.textContent = `${total} of 12 stars`;
    ui.card.hidden = false;
    ui.card.querySelector('.stars')!.textContent = `★ ${total} / 12`;
    ui.card.querySelector('.tier')!.textContent = tier.name;
    ui.card.querySelector('.bonus')!.textContent = tier.pct ? `+${tier.pct}% bowls · ${BONUS_S} s` : 'No bonus this time';
    ui.card.querySelector('.sub')!.textContent = tier.pct ? `🍲 ${batchBowls()} a batch` : 'Cook again any time';
    const hanko = ui.card.querySelector('.hanko')!;

    const chooseTextContent = (): string | null =>
    {
        if (tier.pct >= FINISH_TIER_PCT_LIMIT)
        {
            return '極';
        }

        if (tier.pct >= FINISH_TIER_PCT_LIMIT_2)
        {
            return '旨';
        }

        if (tier.pct)
        {
            return '良';
        }

        return '薄';
    };

    hanko.textContent = chooseTextContent();
    hanko.classList.remove('show');
    void (hanko as HTMLElement).offsetWidth;
    hanko.classList.add('show');
    scoreboard();
}

export function gone()
{
    const values = soupSurfaceState.set!;
    values.g.visible = false;

    for (const label of ['potLadle', 'potTally', 'potCord'])
    {
        const object = potMesh.getObjectByName(label);

        if (object)
        {
            object.visible = true;
        }
    }

    const pad = cellar.getObjectByName('potPad');

    if (pad)
    {
        pad.visible = true;
    }

    cellar.children.forEach(object2 =>
    {
        if (object2.name === 'potFlight')
        {
            object2.visible = true;
        }
    });
    potMesh.getObjectByName('potFill')!.visible = true;
    soupStirState.stirring = false;
    player.g.visible = true;
    // (and what was put away for the camera)
    cleared.splice(0).forEach(object2 =>
    {
        object2.visible = true;
    });
    lights[3].position.copy(keyWas);
    showCam.k = 0;
    state = null;
}
