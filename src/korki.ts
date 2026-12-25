import { statueWith } from './dock/pieces';
import { KORKI_PAD, KORKI_STATUE } from './ecs/upgradePlan';
import { Group } from 'three';
import { decal, drawPad } from './decals';
import { apart, dice } from './kit';
import { level } from './layout';
import { player } from './player';
import { CAM_YAW, canvasTex, FONT, rr, scene } from './render';
import { collarShape, snowOf } from './ground/driftShapes';
import { d2xz, FY } from './util';

export const STATUE = { ...KORKI_STATUE.market, y: FY, h: CAM_YAW - 0.35 };

export const KORKI = { y: FY, ...KORKI_PAD.market };

export const GARDEN_SPOT = { statue: KORKI_STATUE.garden, pad: KORKI_PAD.garden };

// ---------- materials ----------

const plaque = canvasTex(512, 128, (context, width, height) =>
{
    context.fillStyle = '#2B3A46';
    rr({ context, x: 0, y: 0, width, height, radius: 18 });
    context.fill();
    context.strokeStyle = '#E3A92B';
    context.lineWidth = 6;
    rr({ context, x: 8, y: 8, width: width - 16, height: height - 16, radius: 12 });
    context.stroke();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#F2C14E';
    context.font = `800 62px ${FONT}`;
    context.fillText('KORKI', width / 2, 52);
    context.font = `600 24px ${FONT}`;
    context.fillText('NAMI Klima One · 5,000 km · Tel Aviv', width / 2, 98);
});

function buildStatue()
{
    const group = new Group();
    group.position.set(STATUE.x, STATUE.y, STATUE.z);
    group.rotation.y = STATUE.h;
    group.add(statueWith(plaque.tex));
    group.add(snowAtFoot());
    scene.add(group);

    return group;
}

// On the ground, which the statue stands a little above.
function snowAtFoot()
{
    const snow = apart(() => snowOf([collarShape({ x: 0, z: 0, reach: 1.3, tall: 0.3 })]), dice(0x5A07));
    snow.position.y = -STATUE.y;

    return snow;
}

// ---------- state ----------
const pad = decal(1.9, (context, width, height) => drawPad({ context, width, height, icon: '🛴' }));
pad.mesh.position.set(KORKI.x, KORKI.y + 0.01, KORKI.z);
pad.mesh.visible = false;

const panel              = document.getElementById('korki')!;
const memo               = panel.querySelector('.memo')!;
let statue: Group | null = null;
let open                 = false;
// The player closed the memoir with its ✕ while on the pad: it stays shut until they step off and back on.
let shut = false;
document.getElementById('korkiClose')!.addEventListener('click', () =>
{
    shut = true;
    open = false;
    panel.hidden = true;
});

export const korkiStatue = () => statue;

export function moveKorki()
{
    Object.assign(STATUE, GARDEN_SPOT.statue, { y: 0 });
    Object.assign(KORKI, GARDEN_SPOT.pad);
    pad.mesh.position.set(KORKI.x, KORKI.y + 0.01, KORKI.z);
    statue?.position.set(STATUE.x, STATUE.y, STATUE.z);
}

export function enableKorki()
{
    statue = buildStatue();
    pad.mesh.visible = true;

    return statue;
}

const LINGER = 3;

const FADE_IN  = 6;
const FADE_OUT = 2.5;

let stood = 0;

let tuneK = 0;

export const korkiK = () => tuneK;

// Shows the memoir while the player stands on the pad, and plays his tune if they stay.
export function updKorki(dt: number)
{
    if (!statue)
    {
        return;
    }

    const near = !level.down && d2xz(player.g.position, KORKI) < 0.95 * 0.95;

    if (!near)
    {
        shut = false;
    }

    // on a phone the memoir covers much of the view, so its ✕ lets the player stay on the pad (and hear the tune) without it
    const show = near && !shut;

    if (show !== open)
    {
        open = show;
        panel.hidden = !open;

        if (open)
        {
            memo.scrollTop = 0;
        }
    }

    stood = near ? stood + dt : 0;
    tuneK = stood >= LINGER ? Math.min(1, tuneK + dt / FADE_IN) : Math.max(0, tuneK - dt / FADE_OUT);
}
