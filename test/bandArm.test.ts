import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PlayingArm } from '../src/band/arm';

const SHOULDER = new Vector3(0.3, 0.9, 0);
const HAND     = new Vector3(0.1, 0.8, 0.4);

function arm()
{
    const shoulder = new Group();
    shoulder.position.copy(SHOULDER);
    const handNow = () => HAND.clone().sub(SHOULDER).applyQuaternion(shoulder.quaternion).add(SHOULDER);

    return { playing: new PlayingArm(shoulder, HAND), handNow };
}

describe("a player's arm (band/arm.ts)", () =>
{
    it('points its hand at the place, however far that is', () =>
    {
        const { playing, handNow } = arm();
        const place                = new Vector3(-0.2, 1.4, 0.3);
        playing.reachFor(place);
        const wanted = place.clone().sub(SHOULDER).normalize();
        expect(handNow().sub(SHOULDER).normalize().distanceTo(wanted)).toBeCloseTo(0, 5);
    });

    it('slides its hand along the string, so it never lets go', () =>
    {
        const { playing, handNow } = arm();
        const along                = new Vector3(0, 1, 0);

        for (const x of [0.08, 0.1, 0.12])
        {
            const place = new Vector3(x, 0.85, 0.38);
            playing.slideTo(place, along);
            const hand = handNow();
            expect(hand.x).toBeCloseTo(x, 5);
            expect(hand.z).toBeCloseTo(0.38, 5);
            // (of the two places on the string within its reach, the one nearer to where it was)
            expect(hand.y).toBeLessThan(SHOULDER.y);
        }
    });

    it('stays whole when the string is out of its reach', () =>
    {
        const { playing, handNow } = arm();
        playing.slideTo(new Vector3(3, 0.9, 3), new Vector3(0, 1, 0));
        expect(handNow().distanceTo(SHOULDER)).toBeCloseTo(HAND.distanceTo(SHOULDER), 5);
    });
});
