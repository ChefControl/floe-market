import { Group, type Object3D, Vector3 } from 'three';
import { Hood } from '../family';
import { wear } from '../family/wear';
import { isMissing, pieceOf } from '../models';
import { jointed } from '../models/jointed';
import { PlayingArm } from './arm';
import { hop, intoBody, type Moment, nod, type Player } from './player';

// Straight up from the small drum's skin, which is tilted towards him.
const OFF_SKIN = new Vector3(0, 0.989, 0.149);
const DOWN     = new Vector3(0, -1, 0);

// Where each of his sticks is held, and where its end is as it strikes.
const BRUSH_LEFT   = { grip: new Vector3(-0.332, 0.824, 0.264), tip: new Vector3(-0.3, 0.67, 0.37) };
const BRUSH_RIGHT  = { grip: new Vector3(-0.002, 0.799, 0.301), tip: new Vector3(-0.13, 0.672, 0.36) };
const MALLET_FRONT = { grip: new Vector3(0.725, 0.987, 0.444), tip: new Vector3(0.795, 0.857, 0.494) };
const MALLET_BACK  = { grip: new Vector3(0.776, 0.987, 0.128), tip: new Vector3(0.846, 0.857, 0.158) };

// The arms that hang round his stool, by the way each points.
const HANGING = { legFrontRight: 20, legSideRight: 105, legFrontLeft: -65, legBackLeft: -145 };
const DEGREE  = Math.PI / 180;

const place = new Vector3();
const along = new Vector3();

export function drummer(): Player
{
    const hood                = new Hood();
    const [armLeft, armRight] = hood.arms;
    const vibesBack           = new Group();
    const vibesFront          = new Group();
    const hanging             = Object.entries(HANGING).map(([name, degrees]) => hangingArm(name, degrees * DEGREE));
    hood.add(vibesBack, vibesFront, ...hanging.map(({ bone }) => bone));
    wear(hood, 'octopusDrummer', { head: hood.head, armLeft, armRight, vibesBack, vibesFront, ...Object.fromEntries(hanging.map(({ name, bone }) => [name, bone])) });
    giveSticks(hood, { armLeft, armRight, vibesBack, vibesFront });
    const left  = new PlayingArm(armLeft, BRUSH_LEFT.tip);
    const right = new PlayingArm(armRight, BRUSH_RIGHT.tip);

    return { hood, play(moment)
    {
        nod(hood, moment.beat * 0.1);
        hood.body.rotation.z = 0;
        sweep(hood, left, moment);
        tapSkin(hood, right, moment);
        strikeBars(vibesBack, moment.vibes, moment.strikes[0]);
        strikeBars(vibesFront, moment.vibes, moment.strikes[1]);

        for (let i = 0; i < hanging.length; i++)
        {
            hanging[i].bone.quaternion.setFromAxisAngle(hanging[i].axis, -0.08 * Math.sin(Math.PI * 2 * moment.eighths / 10 + i * 1.3));
        }
    } };
}

function hangingArm(name: string, angle: number)
{
    return { name, bone: new Group(), axis: new Vector3(Math.cos(angle), 0, -Math.sin(angle)) };
}

function giveSticks(hood: Hood, { armLeft, armRight, vibesBack, vibesFront }: Record<'armLeft' | 'armRight' | 'vibesBack' | 'vibesFront', Object3D>)
{
    const sticks = new Group();
    sticks.userData.isEmpty = isMissing('drumMallets');
    sticks.add(stick('brush', 'brushLeft'), stick('brush', 'brushRight'), stick('mallet', 'malletBack'), stick('mallet', 'malletFront'));

    jointed(sticks, {
        brushLeft:   heldIn(armLeft, BRUSH_LEFT),
        brushRight:  heldIn(armRight, BRUSH_RIGHT),
        malletBack:  heldIn(vibesBack, MALLET_BACK),
        malletFront: heldIn(vibesFront, MALLET_FRONT),
    }, { home: hood });
}

function stick(part: string, name: string)
{
    const piece = pieceOf('drumMallets', part);
    piece.name = name;

    return piece;
}

function heldIn(arm: Object3D, { grip, tip }: { grip: Vector3; tip: Vector3 })
{
    const held = new Group();
    held.position.copy(grip).sub(arm.position);
    held.quaternion.setFromUnitVectors(DOWN, tip.clone().sub(grip).normalize());
    arm.add(held);

    return held;
}

// The left brush goes round and round on the skin.
function sweep(hood: Hood, arm: PlayingArm, { eighths }: Moment)
{
    const shoulder = hood.arms[0].position;
    place.copy(BRUSH_LEFT.tip).sub(shoulder).applyAxisAngle(OFF_SKIN, Math.sin(Math.PI * 2 * eighths / 5) * 0.18).add(shoulder);
    slideOnSkin(hood, arm, shoulder);
}

function tapSkin(hood: Hood, arm: PlayingArm, { tap }: Moment)
{
    place.copy(BRUSH_RIGHT.tip);
    place.y += 0.11 * hop(tap);
    place.z -= 0.03 * hop(tap);
    slideOnSkin(hood, arm, hood.arms[1].position);
}

function slideOnSkin(hood: Hood, arm: PlayingArm, shoulder: Vector3)
{
    along.copy(place).sub(shoulder);
    along.y = -OFF_SKIN.z / OFF_SKIN.y * along.z;
    along.normalize();
    intoBody(hood, place, along);
    arm.slideTo(place, along);
}

// Aside while he only drums, over the bars for the bridge.
function strikeBars(arm: Object3D, vibes: number, strike: number)
{
    const aside = 1 - vibes;
    arm.rotation.set(0, 0.4 * aside, 0.6 * aside + 0.1 * vibes * (1 - strike));
}
