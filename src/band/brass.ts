import { Group, Vector3 } from 'three';
import { Hood } from '../family';
import { wear } from '../family/wear';
import { PlayingArm } from './arm';
import { instrument, nod, type Player } from './player';

const LIPS = new Vector3(0, 0.12, 0.27);
// The saxophone while he waits: aslant across his stomach.
const SLUNG = new Vector3(-0.09, 0.91, 0.28);

const place = new Vector3();
const along = new Vector3();

export function trumpeter(): Player
{
    const hood                = new Hood();
    const horn                = new Group().add(instrument('trumpet'));
    const cheeks              = [new Group(), new Group()];
    const [armLeft, armRight] = hood.arms;
    hood.head.add(horn, ...cheeks);
    horn.position.set(0, 0.16, 0.25);
    wear(hood, 'seahorsePlayer', { head: hood.head, armLeft, armRight, cheekLeft: cheeks[0], cheekRight: cheeks[1] });
    const holds = [new Vector3(-0.035, -0.03, 0.12), new Vector3(0.035, 0.015, 0.165)];
    const left  = new PlayingArm(armLeft, new Vector3(-0.035, 1.016, 0.356));
    const right = new PlayingArm(armRight, new Vector3(0.035, 1.046, 0.412));

    return { hood, play({ beat, sway, note, blow })
    {
        nod(hood, beat * 0.1);
        hood.body.rotation.y = sway * 0.1;
        horn.rotation.x = 0.3 - note * 0.12;
        horn.updateMatrix();
        hood.head.updateMatrix();

        for (const cheek of cheeks)
        {
            cheek.scale.setScalar(1 + blow * 0.5);
        }

        left.reachFor(place.copy(holds[0]).applyMatrix4(horn.matrix).applyMatrix4(hood.head.matrix));
        right.reachFor(place.copy(holds[1]).applyMatrix4(horn.matrix).applyMatrix4(hood.head.matrix));
    } };
}

export function saxophonist(): Player
{
    const hood                = new Hood();
    const horn                = new Group().add(instrument('saxophone'));
    const [armLeft, armRight] = hood.arms;
    hood.body.add(horn);
    wear(hood, 'grouperPlayer', { head: hood.head, armLeft, armRight });
    const keys = [new Vector3(0, -0.22, 0.12), new Vector3(0, -0.42, 0.12)];
    const arms = [
        new PlayingArm(armLeft, new Vector3(0.052, 0.731, 0.383)),
        new PlayingArm(armRight, new Vector3(0.181, 0.578, 0.367)),
    ];

    return { hood, play({ beat, sway, sax })
    {
        nod(hood, beat * 0.1);
        hood.body.rotation.z = sway * 0.05;
        hood.head.updateMatrix();
        horn.position.lerpVectors(SLUNG, place.copy(LIPS).applyMatrix4(hood.head.matrix), sax);
        horn.rotation.set(0.1 * (1 - sax), 0, 0.7 - 0.4 * sax);
        horn.updateMatrix();

        for (let i = 0; i < arms.length; i++)
        {
            along.set(0, 1, 0).transformDirection(horn.matrix);
            arms[i].slideTo(place.copy(keys[i]).applyMatrix4(horn.matrix), along);
        }
    } };
}
