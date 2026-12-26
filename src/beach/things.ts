import { Group } from 'three';
import { COOL_BOX, TOWER, UMBRELLAS } from '../ecs/beachPlan';
import { copyIn, copyOf } from '../models';
import { placed, standing, still } from '../models/places';

const ON_SAND   = 0.004;
const TOWEL_OFF = 0.75;

export const lifeguardTower = () => standing('lifeguardTower', [{ ...TOWER, y: 0 }]);

// What's put out in spring and summer: the umbrellas, a towel beside each, and the cool box.
export function outInFairWeather()
{
    const towels = [copyOf('beachTowel'), copyIn('beachTowel', 'tomato')];
    const things = [placed(copyOf('coolBox'), { ...COOL_BOX, y: ON_SAND })];

    for (const [i, { x, z }] of UMBRELLAS.entries())
    {
        things.push(placed(copyOf('beachUmbrella'), { x, y: 0, z }), placed(towels[i], { x: x + TOWEL_OFF, y: ON_SAND, z }));
    }

    return still(things);
}

// The paddle in the fist of someone whose arm is held out at `lean`, so that it stands upright there.
export function paddle(lean: number, turn: number)
{
    const held = new Group().add(copyOf('beachPaddle'));
    held.position.set(0, -0.315, 0.004);
    held.rotation.set(-lean, turn, 0);

    return held;
}

export function paddleBall()
{
    const ball = copyOf('paddleBall');
    ball.userData.noBatch = true;

    return ball;
}
