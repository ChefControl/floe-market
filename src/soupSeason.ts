import { Group, Mesh, type Object3D, Vector3 } from 'three';
import { cellar, CY, lights, potMesh } from './cellar';
import { POT } from './ecs/cellarPlan';
import { endPour, isStepDone, openShow, startPour, starsOf, STEPS, totalStars, type Show } from './ecs/cooking';
import { PIECES, SEASONINGS, STIR_GRACE, STIR_S } from './ecs/cookingPlan';
import { simulation } from './simulation';
import { batchBowls, BONUS_S, BONUS_TIERS, canShow, currentFight } from './fight';
import { pourFx } from './fx';
import { player } from './player';
import { potMusic } from './potMusic';
import { V } from './util';
import { viewSize } from './viewSize';
import { BACK_ASP_THRESHOLD, FINISH_TIER_PCT_LIMIT, FINISH_TIER_PCT_LIMIT_2, SHOTS, START_SHOW_RUN_STEP_LIMIT, STEW_Y, bits, clamp, clearShot, cleared, drawn, effectOrigin, end2, lerp, seasoned, showCam, soupSurfaceState, type Shot, wave, waves } from './soupSurface';
import { boil, callout, elementById, hops, soupStirState, stirStep, ui, updStew } from './soupStir';
import { build, cutStep } from './soupCut';
import { meter, throwStep } from './soupThrow';

const { watch } = simulation.cooking;

export function aim(shot: Shot)
{
    const asp  = viewSize.w / Math.max(1, viewSize.h);
    const back = asp < BACK_ASP_THRESHOLD ? 1 + (1.25 - asp) * 0.95 : 1;
    showCam.look.set(POT.x + shot.at[0], CY + shot.at[1], POT.z + shot.at[2]);
    showCam.pos.set(POT.x + shot.eye[0], CY + shot.eye[1], POT.z + shot.eye[2]).sub(showCam.look).multiplyScalar(back).add(showCam.look);

    if (showing())
    {
        clearShot();
    }
}

// ---------- what's cut ----------
export interface TopCut { pts: Float32Array; tri: Uint16Array; mid: Float32Array; foamFrom: number; h: Float32Array }

// ---------- the set ----------
export interface Set {
    g: Group; knife: Group; row: Group; pieces: Object3D[]; guides: Group[];
    target: Group; shakers: Group[]; mouths: Vector3[]; ladle: Group; bubbles: Mesh[]; mush: Object3D; rice: Object3D; broth: Mesh; fat: Mesh[];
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

// One step as it's drawn and played. What counts, and for how much, is in src/ecs/cookingSteps.ts.
export interface Step {
    kanji: string; cap: string; shot: keyof typeof SHOTS;
    // Holds started while the step's name is up carry on into it.
    hold?: boolean;
    start(): void; draw(dt: number): void;
    down?(x: number, y: number): void; move?(x: number, y: number): void; up?(x: number, y: number): void;
    // Space or E (instead of the pointer).
    key?(): void;
    // Puts the set as it's left once the step's done.
    settle?(): void;
}

const SEASONING_LOOKS = { Salt: { color: 0xFFFFFF, size: 0.014, count: 3 }, Soy: { color: 0x3A1E14, size: 0.02, count: 2 }, Miso: { color: 0xB8772F, size: 0.03, count: 2 } };
const POURED          = [{ least: 1, text: 'Perfect!' }, { least: 0.5, text: 'Good' }, { least: 0.1, text: 'A bit off' }];
const DRIP_EVERY      = 0.08;

function seasonStep(values: Set, { season }: Show): Step
{
    const HANG   = V(POT.x + 0.12, CY + 1.95, POT.z + 0.2);
    let drawn2   = season.i;
    let tilt     = 0;
    let drip     = 0;
    let isPoured = false;

    const gauge = () => meter(season.i < SEASONINGS.length ? { name: SEASONINGS[season.i], line: season.lines[season.i], level: season.levels[season.i] } : null);

    const show = () =>
    {
        values.shakers.forEach((group, j) =>
        {
            group.visible = j === season.i;
            group.position.copy(HANG);
            group.rotation.set(0, 0, 0);
        });
        gauge();
    };

    watch.poured = () =>
    {
        isPoured = true;
    };

    watch.seasoned = ({ score, over }) =>
    {
        const missed = over ? 'Too much!' : 'Too little';
        callout({ text: POURED.find(({ least }) => score >= least)?.text ?? missed, at: V(POT.x, STEW_Y + 0.35, POT.z), score, big: score === 1 });
    };

    return {
        kanji: '味', cap: 'Hold to pour, let go in the band', shot: 'season', hold: true,
        start()
        {
            values.target.visible = false;
            show();
        },
        draw(dt)
        {
            const group = values.shakers[drawn2];
            tilt = lerp(tilt, isPoured ? 1 : 0, Math.min(1, dt * 12));
            group.rotation.z = tilt * 2.3;
            group.position.y = HANG.y + tilt * 0.08;

            if (isPoured)
            {
                isPoured = false;
                drawPour(dt);
            }

            if (season.i !== drawn2)
            {
                drawn2 = season.i;
                tilt = 0;
                show();
            }

            gauge();
        },
        down()
        {
            if (startPour(simulation.cooking))
            {
                // (the colour spreads out from under the pour: what it was so far is what it is now)
                if (end2.dye)
                {
                    end2.was.copy(end2.now);
                }

                const at = mouth();
                end2.dye = { x: at.x - 0.05, z: at.z, t: end2.t };
            }
        },
        up: () => endPour(simulation.cooking),
    };

    function mouth()
    {
        const group = values.shakers[drawn2];

        return effectOrigin.copy(values.mouths[drawn2]).applyEuler(group.rotation).add(group.position);
    }

    function drawPour(dt: number)
    {
        const at = mouth();
        pourFx({ at, ...SEASONING_LOOKS[SEASONINGS[drawn2]] });
        // (where it goes in, the stew rings and takes its colour, the more the more's poured)
        seasoned(season.levels, end2.now);
        drip -= dt;

        if (drip <= 0)
        {
            drip = DRIP_EVERY;
            wave({ x: at.x - 0.05, z: at.z, first2: 0.007 });
        }
    }
}

export function scoreboard()
{
    const { show } = simulation.cooking;

    if (!show)
    {
        return;
    }

    const isUp = show.phase === 'banner' || show.phase === 'play';

    ui.steps.innerHTML = STEPS.map((name, j) =>
    {
        const isDone = isStepDone(show, j);
        const count  = starsOf(show, j);

        return `<li class="${isUp && j === show.i ? 'on' : ''}${isDone ? ' done' : ''}"><span class="k">${views[j].kanji}</span><span class="n">${name}</span><span class="st">${'★'.repeat(count)}${'☆'.repeat(3 - count)}</span></li>`;
    }).join('');
}

export function bannerFor(i: number)
{
    ui.banner.querySelector('.k')!.textContent = views[i].kanji;
    ui.banner.querySelector('.w')!.textContent = `${STEPS[i]}!`;
    ui.banner.classList.remove('show');
    void ui.banner.offsetWidth;
    ui.banner.classList.add('show');
}

// ---------- the run ----------
const keyWas = V(0, 0, 0);
// The steps of the show on screen, as they're drawn.
let views: Step[] = [];

export const viewOf  = (i: number) => views[i];
export const showing = () => !!simulation.cooking.show;

export function startShow()
{
    const was = currentFight().show;

    if (showing() || !canShow())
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
        // (building the set uses up luck, so the show opens after it)
        openShow(simulation.cooking);
        const show                  = simulation.cooking.show!;
        const { run, season, stir } = show;
        Object.assign(end2, { whirl: 0, swirl: 0, boil: 0.15, dye: null, rise: run.step > START_SHOW_RUN_STEP_LIMIT ? 1 : clamp(stir.got[0] / (STIR_GRACE + STIR_S) * 1.4, 0, 1) });
        addSteps();

        function addSteps()
        {
            seasoned(season.levels, end2.was);
            end2.now.copy(end2.was);
            soupStirState.stirring = false;
            views = [cutStep(values, show), throwStep(values, show), seasonStep(values, show), stirStep(values, show)];
            // (carrying on: the set as the steps already played left it)
            views.slice(0, run.step).forEach(view => view.settle?.());
            aim(SHOTS.wide);

            potMesh.getObjectByName('potFill')!.visible = false;
            updStew(0);

            for (const label of ['potLadle', 'potTally'])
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
                ui.intro.querySelector('.sub')!.textContent = was
                    ? `★ ${totalStars(show)} so far · ${STEPS[Math.min(run.step, STEPS.length - 1)]} next`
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

export function drawResult(show: Show)
{
    const total = totalStars(show);
    const tier  = show.prize!;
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

    for (const label of ['potLadle', 'potTally'])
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
}
