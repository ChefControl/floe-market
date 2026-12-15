import { AdditiveBlending, DoubleSide, Mesh, MeshBasicMaterial, NormalBlending, RingGeometry, Vector3 } from 'three';
import { cellar, CY, gongMaterial, gongDisc } from './cellar';
import { GONG, GONG_PAD, WATCH } from './cellarPlan';
import { decal, drawPad } from './decals';
import { dustFx } from './fx';
import { type Boss, bossOf, canShow, type Carry, type Forecast, forecast, type Ing, type Rush, toBeat, you } from './fight';
import { kindOf } from './items';
import { level } from './layout';
import { player } from './player';
import { chime, lose, win } from './sfx';
import { d2xz } from './util';

export const gongStrokeState = {
    get bannerT()
    {
        return bannerT;
    },
    set bannerT(value)
    {
        bannerT = value;
    },
    get since()
    {
        return since;
    },
};
const VERDICT_RADIUS_THRESHOLD             = 1.2;
const VERDICT_RADIUS_THRESHOLD_2           = 0.85;
const VERDICT_RADIUS_THRESHOLD_3           = 0.6;
export const SHOW_STAGE_N_VALUE            = 3;
export const SHOW_WATCH_THRESHOLD          = 0.5;
export const RENDER_BOUT_BOUT2_T_THRESHOLD = 0.5;
export const GONG_DY_LIMIT                 = 40;
export const WATCH_OFFERED_STAGE_N_VALUE   = 3;
export const UPD_WATCH_THRESHOLD           = 0.002;
export const WATCHING_WATCH_THRESHOLD      = 0.5;
const UPD_STROKE_TIME_LIMIT                = 6;
const UPD_STROKE_TIME_THRESHOLD            = 0.08;
export const AT_GONG_STAGE_N_VALUE         = 3;
export const UPD_GONG_SINCE_THRESHOLD      = 0.6;
export const elementById                   = (id: string) => document.getElementById(id)!;
export const amount                        = (value: number) => Math.floor(value).toLocaleString('en-US');

export function fit(el: HTMLElement, least = Number(el.dataset.least) || 0.7)
{
    el.style.fontSize = '';
    el.classList.remove('two');

    if (!el.isConnected || el.clientWidth <= 0)
    {
        return;
    }

    const base = parseFloat(getComputedStyle(el).fontSize) || 16;

    for (let index = 1; index >= least - 1e-9 && el.scrollWidth > el.clientWidth + 0.5; index -= 0.05)
    {
        el.style.fontSize = `${(base * index).toFixed(1)}px`;
    }

    if (el.scrollWidth > el.clientWidth + 0.5)
    {
        el.style.fontSize = '';
        el.classList.add('two');
    }
}

export const fitted: HTMLElement[] = [];
const refit                        = () => fitted.forEach(el => fit(el));
document.fonts?.ready?.then(refit).catch(() =>
{});
document.fonts?.addEventListener?.('loadingdone', refit);
window.addEventListener('resize', refit);
// ---------- the pads ----------
const pads = [
    { at: GONG_PAD, d: decal(GONG_PAD.r * 2, (context, width2, height) => drawPad({ context, width: width2, height, icon: '🔔' })) },
    { at: WATCH, d: decal(WATCH.r * 2, (context, width2, height) => drawPad({ context, width: width2, height, icon: '👁️' })) },
];

for (const pad of pads)
{
    pad.d.mesh.position.set(pad.at.x, CY + 0.012, pad.at.z);
    cellar.add(pad.d.mesh);
}

export const on = (point: { x: number; z: number; r: number }) => level.down && d2xz(player.g.position, point) < point.r * point.r;

function carried(): Carry | null
{
    const all   = player.back.all();
    const of    = (key2: string) => all.filter(mesh2 => kindOf(mesh2) === key2);
    const bowls = of('bowl');

    if (bowls.length)
    {
        return { k: 'bowl', bowls: bowls.map(second => !!second.userData.mush) };
    }

    const ready: [Ing, number][] = [['rice', of('rrice').length], ['fish', of('cfish').length], ['mush', of('mush').length]];
    const [ing, count]           = ready.sort((first, second) => second[1] - first[1])[0];

    return count ? { k: ing, ready: true, n: count } : null;
}

function room(carry2: Carry | null)
{
    const chooseLoad = () =>
    {
        if (!carry2)
        {
            return 0;
        }

        if (carry2.k === 'bowl')
        {
            return carry2.bowls.length;
        }

        return carry2.n;
    };

    const count = player.back.all().length;
    const load  = chooseLoad();

    return Math.max(1, player.back.cap - (count - load));
}

you.now = () =>
{
    if (!level.down)
    {
        return null;
    }

    const carry2 = carried();

    return { x: player.g.position.x, z: player.g.position.z, speed: player.speed, cap: room(carry2), carry: carry2 };
};

// ---------- your chances ----------
export type Verdict = 'win' | 'likelywin' | 'maybe' | 'likelylose' | 'lose';
export const VERDICT: Record<Verdict, string> = { win: 'Win', likelywin: 'Likely win', maybe: 'Maybe', likelylose: 'Likely lose', lose: 'Lose' };

export function verdict({ boss, forecast2, crowd2 = boss.crowd, cooked }: { boss: Boss; forecast2: Forecast; crowd2?: number; cooked?: { at35: Forecast; at50: Forecast } }): Verdict
{
    const need   = toBeat(boss, crowd2);
    const radius = forecast2.turned / need;

    if (radius >= 1)
    {
        return radius >= VERDICT_RADIUS_THRESHOLD || forecast2.turned >= crowd2 ? 'win' : 'likelywin';
    }

    if (cooked)
    {
        if (cooked.at35.turned >= need)
        {
            return 'maybe';
        }

        if (cooked.at50.turned >= need)
        {
            return 'likelylose';
        }

        return 'lose';
    }

    {
        if (radius >= VERDICT_RADIUS_THRESHOLD_2)
        {
            return 'maybe';
        }

        if (radius >= VERDICT_RADIUS_THRESHOLD_3)
        {
            return 'likelylose';
        }

        return 'lose';
    }
}

export function cookedAt(kept = 0)
{
    if (!canShow())
    {
        return undefined;
    }

    const at35 = forecast(kept, { bonus: 35 });
    const at50 = forecast(kept, { bonus: 50 });

    return at35 && at50 ? { at35, at50 } : undefined;
}

// ---------- the gong's panel ----------
export const panel   = elementById('gong');
export const vsEl    = panel.querySelector<HTMLElement>('.vs')!;
export const bossEl  = elementById('gongBoss');
export const chipsEl = elementById('gongCrowd');
export const castEl  = elementById('gongCast');
export const go      = elementById('gongGo') as HTMLButtonElement;
export const youP    = elementById('gongYouP');
export const themP   = elementById('gongThemP');
fitted.push(bossEl);
export const mini = (face: 'Grin' | 'Grimace') => `<svg class="mini" viewBox="-60 -60 120 120" aria-hidden="true"><use href="#coinRim"/><use href="#coinEddie"/><use href="#coin${face}"/></svg>`;
export interface Row { face?: 'Grin' | 'Grimace'; say: string; v?: Verdict }
// ---------- the banner: a boss walks in ----------
export const bannerEl = elementById('fightBanner');
const bannerWho       = elementById('bannerWho');
const bannerGoal      = elementById('bannerGoal');
const bannerFace      = elementById('bannerFace');
const bannerTag       = elementById('bannerTag');
let bannerT           = 0;

export function banner(rush2: Rush)
{
    const boss = bossOf(rush2.boss);
    bannerFace.textContent = boss.face;
    bannerTag.textContent = rush2.boss < 0 ? 'PRACTICE' : `BOSS ${rush2.boss + 1}`;
    bannerWho.textContent = `${boss.name} · ${rush2.n}\u00a0fans`; // (on a narrow phone it breaks after the ·)
    bannerGoal.textContent = `💪 ${toBeat(boss, rush2.n)} TO WIN`;
    bannerEl.classList.remove('on');
    bannerEl.hidden = false;
    void bannerEl.offsetWidth; // (so the animation starts over)
    bannerEl.classList.add('on');
    bannerT = 2.8;
}

export const coinEl   = elementById('coin');
export const coinHead = elementById('coinHead');
export const coinSub  = elementById('coinSub');
export const EDGE     = 1.4;
export const DROP     = 3.71;
export const SAYS     = 4.95;
export const READY    = 5.3;

export const sting = ({ caught }: { caught: boolean }) =>
{
    if (caught)
    {
        lose();
    }
    else
    {
        win();
        chime();
    }
};

export const lessMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: false };
let since               = Infinity;
// The player's stroke: which way they're knocked (away from the gong) and how far they've gone so far.
let recoil: { x: number; z: number; gone: number } | null = null;
const KNOCK                                               = 0.3;
const POSE                                                = 0.9;
const waveMat                                             = ({ color, add }: { color: number; add: boolean }) => new MeshBasicMaterial({
    color, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide, blending: add ? AdditiveBlending : NormalBlending,
});

export const waves: [Mesh, number, number, number][] = [
    [new Mesh(new RingGeometry(0.92, 1, 48), waveMat({ color: 0xFFE2A0, add: true })), 0, 0.45, 1.2],
    [new Mesh(new RingGeometry(0.94, 1, 48), waveMat({ color: 0xFFE2A0, add: true })), 0.13, 0.5, 1.6],
    [new Mesh(new RingGeometry(0.85, 1, 48), waveMat({ color: 0xC9B48C, add: false })), 0.03, 0.6, 2.3],
];
const feet = new Vector3();

export function struck()
{
    since = 0;
    feet.set(GONG.x, CY + 0.05, GONG.z);

    for (const scale2 of [-1, 1])
    {
        dustFx({ at: feet.setX(GONG.x + scale2 * 0.85), count: 5, big: 0.8 });
    }

    if (!on(GONG_PAD))
    {
        return;
    }

    const point    = player.g.position;
    const distance = Math.hypot(point.x - GONG.x, point.z - GONG.z) || 1;
    recoil = { x: (point.x - GONG.x) / distance, z: (point.z - GONG.z) / distance, gone: 0 };
    player.h = Math.atan2(-recoil.x, -recoil.z);
}

const ease = (factor: number) => 1 - (1 - factor) ** 3;

export function updStroke(dt: number)
{
    if (since === Infinity)
    {
        return;
    }

    since += dt;
    const time = since;
    // the disc: thrown back away from the striker, and swinging slow (a heavy pendulum) and shivering as it rings
    gongDisc.rotation.x = 0.2 * Math.exp(-time * 0.9) * Math.sin(time * 4.6) + 0.012 * Math.exp(-time * 3) * Math.sin(time * 70);
    const bronze = gongMaterial();

    if (bronze)
    {
        bronze.emissiveIntensity = 1 + 2.4 * Math.exp(-time * 3.5);
    }

    placeEase();

    function placeEase()
    {
        for (const [mesh2, at, life, far] of waves)
        {
            const factor = (time - at) / life;
            mesh2.visible = factor > 0 && factor < 1;

            if (!mesh2.visible)
            {
                continue;
            }

            mesh2.scale.setScalar(0.7 + far * ease(factor));
            (mesh2.material as MeshBasicMaterial).opacity = (1 - factor) ** 1.5 * (mesh2 === waves[2][0] ? 0.4 : 0.75);
        }

        if (time > UPD_STROKE_TIME_LIMIT)
        {
            since = Infinity;
            gongDisc.rotation.x = 0;

            if (bronze)
            {
                bronze.emissiveIntensity = 1;
            }
        }
    }

    // the player: knocked back (easing out), leaning away and squashed by the blow, their striking arm flung up
    return finishArm();

    function finishArm()
    {
        if (!recoil)
        {
            return;
        }

        const point = player.g.position;
        const to    = KNOCK * ease(Math.min(1, time / 0.3));
        const step  = to - recoil.gone;
        point.x += recoil.x * step;
        point.z += recoil.z * step;
        recoil.gone = to;
        const second = player.g.body;
        const width2 = Math.max(0, 1 - time / POSE) ** 2;
        second.rotation.x = -0.3 * Math.exp(-time * 5) * Math.cos(time * 9) * (time < UPD_STROKE_TIME_THRESHOLD ? time / 0.08 : 1);
        second.scale.y *= 1 - 0.07 * Math.exp(-time * 9);
        const arm = player.g.arms[0];
        arm.rotation.x += (-2.3 - arm.rotation.x) * width2;
        arm.rotation.z += (-0.5 - arm.rotation.z) * width2;

        if (time >= POSE)
        {
            recoil = null;
        }
    }
}
