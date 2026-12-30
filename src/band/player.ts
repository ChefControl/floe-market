import { Matrix4, type Vector3 } from 'three';
import type { Hood } from '../family';
import { quietly } from '../kit';
import { copyOf, joined } from '../models';

// Where the music has got to. What was struck is 1 on its beat and dies away after it.
export interface Moment {
    eighths: number;
    beat:    number;
    sway:    number;
    note:    number;
    chord:   number;
    tap:     number;
    pluck:   number;
    strikes: [number, number];
    // How far each has got into what they do for a part of the tune, 0 to 1.
    blow:    number;
    sax:     number;
    vibes:   number;
}

export interface Player {
    hood: Hood;
    play(moment: Moment): void;
}

// A hand that has struck is down on the beat, jumps up at once and falls back.
export const hop = (struck: number) => 4 * struck * (1 - struck);

export function nod({ head, body }: Hood, much: number)
{
    head.rotation.x += much;
    body.rotation.x = much / 4;
}

export function instrument(name: string)
{
    return quietly(() =>
    {
        const whole = joined(copyOf(name));
        whole.userData.noBatch = true;

        return whole;
    });
}

const back = new Matrix4();

// From the player's own frame into his body's, which nods and breathes, along with a direction there.
export function intoBody({ body }: Hood, place: Vector3, along?: Vector3)
{
    body.updateMatrix();
    back.copy(body.matrix).invert();
    place.applyMatrix4(back);
    along?.transformDirection(back);
}
