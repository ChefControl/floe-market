import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { parts } from './cellar';
import { CLUB_DOOR, CLUB_WAY, STALL } from './ecs/cellarPlan';
import { updFog } from './clubFog';
import { CARDS, DEN, found, level, LOANS, LOO, VIP } from './layout';
import { club } from './noir';
import { player } from './player';
import { simulation } from './simulation';
import { G, mesh } from './render';
import { bubble } from './speech';
import { staging, view } from './stageView';
import type { Vector3 } from 'three';

const DOORWAY_STEP_COUNT               = 16;
const UPD_DOORWAY_VIEW_CLOSE_THRESHOLD = 0.995;
const UPD_DOORWAY_THRESHOLD            = 0.005;

const MID = { x: CLUB_DOOR.x, z: (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2 };

const slot     = new Group();
const slotBack = new Mesh(new BoxGeometry(0.015, 0.13, 0.4), new MeshBasicMaterial({ color: 0x050405 }));
slot.add(slotBack);
const cover = new Mesh(new BoxGeometry(0.02, 0.16, 0.42), new MeshBasicMaterial({ color: 0x23282C }));
cover.position.x = 0.012;
slot.add(cover);
const eyes = new Group();
eyes.position.x = 0.01;
slot.add(eyes);

for (const scale2 of [-1, 1])
{
    const mesh2 = mesh({ geo: G.sphere, material: new MeshBasicMaterial({ color: 0xF2D27A }), x: 0, y: 0, z: scale2 * 0.085 });
    mesh2.scale.set(0.012, 0.03, 0.042);
    eyes.add(mesh2);
    const pupil = mesh({ geo: G.sphere, material: new MeshBasicMaterial({ color: 0x0A0A0A }), x: 0.008, y: 0, z: scale2 * 0.085 });
    pupil.scale.set(0.008, 0.022, 0.016);
    eyes.add(pupil);
    const brow = mesh({ geo: G.box, material: 0x1A1416, x: 0.006, y: 0.042, z: scale2 * 0.085 });
    brow.scale.set(0.01, 0.014, 0.08);
    brow.rotation.x = scale2 * 0.35;
    eyes.add(brow);
}

eyes.visible = false;

const says = bubble(parts.den, 2.1);

for (let i = 0; i < DOORWAY_STEP_COUNT; i++)
{
    Math.random();
}

export const doorman = { slot, cover, eyes, says };

// ---------- the screen: the dark closing in, in the stall ----------
const shade = document.getElementById('tunnelShade')!;

let closer = false;

export const CLOSE = { loo: 0.78, club: 0.55 };
const inside       = (point: { x: number; z: number }, radius: { x0: number; x1: number; z0: number; z1: number }, model = 0.3) => point.x > radius.x0 - model && point.x < radius.x1 + model && point.z > radius.z0 - model && point.z < radius.z1 + model;

const inClub = (vector: Vector3) => [DEN, LOANS, CARDS, VIP, CLUB_WAY].some(radius => inside(vector, radius));

export const stallDoor = { open: 0, torn: false, flicker: 0 };

export function updDoorway(dt: number)
{
    const point = player.g.position;
    const down  = level.down;
    updFog(dt);
    // the dark closing in in the out-of-order stall, once there's something behind it (not while it's open on the club)
    const inStall = down && found.den && inside(point, STALL, 0);
    shade.style.opacity = String(inStall ? 0.55 * (1 - stallDoor.open * 0.6) : 0);

    // the view coming in closer in the restroom, closer still in the club (not while an upgrade has the camera)
    const chooseClose = () =>
    {
        if (down && inside(point, LOO, 0))
        {
            return CLOSE.loo;
        }

        if (down && found.den && inClub(point))
        {
            return CLOSE.club;
        }

        return 0;
    };

    const close = chooseClose();

    // (only ever pulling it back out from where it pulled it in: an upgrade's spotlight has it otherwise)
    advanceStride();

    const heard = clubHeard(point);
    club.k = heard.k;
    club.muffle = heard.muffle;
    club.vol = heard.vol;

    function advanceStride()
    {
        if (close && !staging())
        {
            closer = true;
            view.close += (close - view.close) * Math.min(1, dt * 2.5);
        }
        else if (closer)
        {
            view.close += (1 - view.close) * Math.min(1, dt * 2.5);

            if (view.close > UPD_DOORWAY_VIEW_CLOSE_THRESHOLD)
            {
                view.close = 1;
                closer = false;
            }
        }

        // the player's stride shortened as the view comes in (eased alongside it), so a room's as big on foot as it looks
        const stride = close || 1;
        const walker = simulation.player;
        walker.stride += (stride - walker.stride) * Math.min(1, dt * 2.5);

        if (Math.abs(walker.stride - stride) < UPD_DOORWAY_THRESHOLD)
        {
            walker.stride = stride;
        }
    }
}

export function clubHeard(point: { x: number; z: number })
{
    if (!level.down || !found.den)
    {
        return { k: 0, muffle: 1, vol: 1 };
    }

    // (the club reaches right up to the stall's back: no step between them where neither hears it)
    return finishDen();

    function finishDen()
    {
        if (point.x > DEN.x0 - 0.5 && point.x < LOO.x0 && point.z > DEN.z0 - 0.5 && point.z < DEN.z1 + 0.5)
        {
            return { k: 1, muffle: 0, vol: 1 };
        }

        if (point.x > LOANS.x0 - 0.5 && point.x <= DEN.x0 - 0.5 && point.z > LOANS.z0 - 0.5 && point.z < CARDS.z1 + 0.5)
        {
            return { k: 1, muffle: 0.45, vol: 0.8 };
        }

        if (point.x > VIP.x0 - 0.5 && point.x < VIP.x1 + 0.5 && point.z >= DEN.z1 + 0.5 && point.z < VIP.z1 + 0.5)
        {
            return { k: 1, muffle: 0.45, vol: 0.8 };
        }

        if (!inside(point, LOO, 0.3))
        {
            return { k: 0, muffle: 1, vol: 1 };
        }

        // (in the restroom: from its far side to right at the stall's back)
        const first = Math.max(0, Math.min(1, 1 - (Math.hypot(point.x - MID.x, point.z - MID.z) - 0.6) / 3.4));

        return { k: 0.25 + 0.65 * first * first, muffle: 1 - stallDoor.open, vol: 1 };
    }
}
