import { Group, Vector3 } from 'three';
import { Hood } from '../family';
import { wear } from '../family/wear';
import { PlayingArm } from './arm';
import { hop, instrument, intoBody, nod, type Player } from './player';

// On the bass, in its own frame.
const NECK    = new Vector3(0, 1.16, 0.02);
const STRINGS = new Vector3(0.02, 0.76, 0.13);

const place = new Vector3();
const along = new Vector3();

export function bassist(): Player
{
    const hood                = new Hood();
    const bass                = new Group().add(instrument('uprightBass'));
    const [armLeft, armRight] = hood.arms;
    bass.position.set(-0.12, 0, 0.36);
    hood.add(bass);
    wear(hood, 'crabBassist', { head: hood.head, armLeft, armRight });
    const left  = new PlayingArm(armLeft, new Vector3(-0.25, 1.153, 0.356));
    const right = new PlayingArm(armRight, new Vector3(-0.157, 0.763, 0.466));

    return { hood, play({ beat, sway, pluck })
    {
        nod(hood, beat * 0.1);
        hood.body.rotation.z = sway * 0.03;
        bass.rotation.set(-0.05, 0.25, 0.12 + sway * 0.03);
        bass.updateMatrix();

        intoBody(hood, place.copy(NECK).applyMatrix4(bass.matrix), along.set(0, 1, 0).transformDirection(bass.matrix));
        left.slideTo(place, along);

        place.copy(STRINGS).applyMatrix4(bass.matrix);
        place.x += 0.03 * hop(pluck);
        place.z += 0.06 * hop(pluck);
        intoBody(hood, place);
        right.reachFor(place);
    } };
}

export function pianist(): Player
{
    const hood                = new Hood();
    const [armLeft, armRight] = hood.arms;
    wear(hood, 'turtlePianist', { head: hood.head, armLeft, armRight });
    const onKeys = [new Vector3(-0.17, 0.82, 0.21), new Vector3(0.17, 0.82, 0.21)];
    const arms   = hood.arms.map((arm, i) => new PlayingArm(arm, onKeys[i]));
    const jumps  = [0.07, 0.049];

    return { hood, play({ beat, chord })
    {
        nod(hood, beat * 0.08);
        hood.body.rotation.z = 0;

        for (let i = 0; i < arms.length; i++)
        {
            place.copy(onKeys[i]);
            place.y += jumps[i] * hop(chord);
            intoBody(hood, place, along.set(0, 0, 1));
            arms[i].slideTo(place, along);
        }
    } };
}
