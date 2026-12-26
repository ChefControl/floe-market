import { UMBRELLAS } from './ecs/beachPlan';
import { Group, type Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry, Vector3 } from 'three';
import { drySand, flatSand } from './beach/sand';
import { lifeguardTower, outInFairWeather, paddle, paddleBall } from './beach/things';
import { crowdModel, type Person } from './characters';
import { sandEdge } from './beachEdge';
import { decal, drawPad } from './decals';
import { apart, dice, fadeWithSeasons, K } from './kit';
import { HIM, PAD } from './ecs/rally';
import { groundPaint } from './ground/paint';
import { BEACH } from './layout';
import { C } from './palette';
import { player } from './player';
import { mesh, scene } from './render';
import { PAL, SNOWY } from './season';
import { bubble } from './speech';
import { V } from './util';
import { crowdStyle } from './wardrobe';

const BLUE   = 0x0038B8;
const SAND_Y = 0.004;
const SNOW_Y = 0.008;
const TURN   = 0.7;
// The paddle's angle in the arm at its ready pose, so it stands upright there (a paddle held up in front).
export const READY = -0.9;
export const SWING = 0.25;
export const DROP  = 0.6;

// ---------- the beach ----------
export interface Built {

    g: Group;

    fair: Group;

    snow: Mesh;
    him:  Person;

    his: Group; yours: Group; ball: Object3D; shadow: Mesh; shadowMat: MeshBasicMaterial;
    pad:  Mesh;
    says: ReturnType<typeof bubble>;
}

export function build(): Built
{
    const group = new Group();
    const fair  = new Group();
    group.visible = false;
    group.add(fair);
    scene.add(group);

    const sand = flatSand(BEACH, SAND_Y, drySand());
    const snow = drifts();
    group.add(sand, snow, lifeguardTower());

    const him = regular();
    const pad = decal(1.9, (context, width, height) => drawPad({ context, width, height, icon: '🏓' })).mesh;
    pad.position.set(PAD.x, 0.012, PAD.z);
    fair.add(outInFairWeather(), sunbather(0), sunbather(1), him, pad);
    const game = things(him);
    group.add(apart(() => sandEdge(sand), dice(0x5A4DF)));

    return { g: group, fair, snow, him, pad, ...game, says: bubble(scene, 2.0) };
}

function drifts()
{
    const paint = groundPaint(PAL.ground);
    const snow  = fadeWithSeasons(mesh({ geo: new PlaneGeometry(BEACH.x1 - BEACH.x0, BEACH.z1 - BEACH.z0), material: paint }), paint, SNOWY);
    snow.rotation.x = -Math.PI / 2;
    snow.position.set((BEACH.x0 + BEACH.x1) / 2, SNOW_Y, (BEACH.z0 + BEACH.z1) / 2);

    return snow;
}

// Dressed for the beach, whatever the season is.
function inSummerClothes(color: number, style: ReturnType<typeof crowdStyle>)
{
    const person = crowdModel(style, 'parka');
    person.restyle(color, style);
    person.season = 'summer';
    person.wear();

    return person;
}

// Sitting it out on a towel, under an umbrella.
function sunbather(i: number)
{
    const { x, z } = UMBRELLAS[i];
    const style    = crowdStyle(271_200 + i * 13);
    Object.assign(style, { summer: i ? 'shades' : 'straw', skirt: null });
    const person = inSummerClothes(i ? C.lacquer : C.shallows, style);
    person.position.set(x + 0.65, -0.2, z + (i ? 0.2 : -0.2));
    person.rotation.y = Math.PI / 2 + (i ? 0.3 : -0.3);

    for (const leg of person.legs)
    {
        leg.rotation.x = -1.5;
    }

    for (const arm of person.arms)
    {
        arm.rotation.x = 0.3;
    }

    return person;
}

// Tanned, in a sun hat and his beach clothes.
function regular()
{
    const style = crowdStyle(271_301);
    Object.assign(style, { woman: false, skirt: null, skin: 0xC68B5E, summer: 'sunhat', summerC: BLUE, hat: 'bare', glasses: null, legs: C.navy, height: 1.02 });
    const him = inSummerClothes(C.snow, style);
    him.position.set(HIM.x, 0, HIM.z);

    return him;
}

// A paddle for each of them, and the ball with its shadow.
function things(him: Person)
{
    const his   = paddle(READY, TURN);
    const yours = paddle(READY, -TURN);
    him.grips[0].add(his);
    yours.visible = false;
    player.g.grips[0].add(yours);

    const ball = paddleBall();
    ball.position.set(HIM.x, 1.4, HIM.z + 0.5);
    const shadowMat = new MeshBasicMaterial({ color: C.ink, transparent: true, opacity: 0.25, depthWrite: false });
    const shadow    = mesh({ geo: K.dot, material: shadowMat });
    shadow.scale.set(0.06, 0.002, 0.06);
    shadow.userData.noBatch = true;
    scene.add(ball, shadow);

    return { his, yours, ball, shadow, shadowMat };
}

export const from     = new Vector3();
export const to       = new Vector3();
export const on       = new Vector3();
export const beachCam = { k: 0, pos: V(0, 0, 0), look: V(0, 0, 0) };
