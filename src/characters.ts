import { Group, Object3D } from 'three';
import { onQuality } from './graphics';
import { sledOf } from './dock/pieces';
import { leaveSteps } from './ground/footprints';
import { scene } from './render';
import { current, onSeason, type Season } from './season';
import type { Style } from './wardrobe';
import { characterMeshesState, quietly, type Look } from './characterMeshes';
import { copyOf } from './models';
import { seaStyle } from './seaCustomer';

export { PARKAS } from './parkas';
export { SUITS, type Look, shade, type Piece, updBakes, bakesKept } from './characterMeshes';
import { Person } from './person';

export { Person } from './person';

// A vehicle's part with seasons of its own (skis in winter, wheels the rest of the year) shows only in those.
function inSeason(part: Object3D)
{
    const seasons = part.userData.seasons as Season[] | undefined;
    part.visible = seasons?.includes(current()) ?? part.visible;
}

// Everyone changes clothes when the season does, and the snowmobiles swap their skis for wheels and back.
onSeason(() => scene.traverse(object =>
{
    if (object instanceof Person)
    {
        object.wear();
    }
    else
    {
        inSeason(object);
    }
}));
// Everyone on the scene redrawn in the new graphics' detail; anyone off it is when they're next walked (animPerson).
onQuality(() =>
{
    const people: Person[] = [];
    scene.traverse(object =>
    {
        if (object instanceof Person && !object.upToDate)
        {
            people.push(object);
        }
    });

    for (const person of people)
    {
        person.redress();
    }
});

export function allYear<Item extends Person>(point: Item)
{
    point.season = 'spring';
    point.wear();

    return point;
}

export const belowGround = allYear;
export const SHIRT       = 0xFF00FF;

export function crowdModel(style: Style, look: Look)
{
    const count3 = characterMeshesState.dressed;
    const person = new Person(SHIRT, look, style).inCrowd();
    characterMeshesState.dressed = count3;

    return person;
}

const LEAN   = 0.07;
const ROCK   = 0.035;
const BREATH = 0.012;

export function animPerson({ person, moving, dt, carrying }: { person: Person; moving: boolean; dt: number; carrying: boolean })
{
    applyPerson();

    person.breath += dt;
    const sine  = Math.sin(person.phase);
    const swing = sine * 0.7;
    person.legs[0].rotation.x = swing;
    person.legs[1].rotation.x = -swing;

    if (carrying)
    {
        person.arms[0].rotation.x = person.arms[1].rotation.x = -1.25;
    }
    else
    {
        person.arms[0].rotation.x = -sine * 0.5;
        person.arms[1].rotation.x = sine * 0.5;
    }

    person.arms[0].rotation.z = -0.08;
    person.arms[1].rotation.z = 0.08;
    const second = person.body;
    second.position.y = -0.3 * (1 - Math.cos(swing));
    second.rotation.x += ((moving ? LEAN : 0) - second.rotation.x) * Math.min(1, dt * 8);
    second.rotation.z = moving ? sine * ROCK : 0;
    second.scale.y = moving || person.still ? 1 : 1 + Math.sin(person.breath * 2.4) * BREATH;

    function applyPerson()
    {
        if (!person.upToDate)
        {
            person.redress();
        } // back on the scene after the graphics changed

        if (moving)
        {
            person.phase += dt * 11;
            leaveSteps(person);
        }
        else
        {
            person.phase = 0;
        }
    }
}

// `color` is the coat they'd have had as a person, which whoever comes next mustn't have.
export function newSeaCustomer(color: number, style: Style)
{
    const customer = new Person(color, 'sea', seaStyle(style));
    customer.body.add(quietly(() => copyOf('seaCustomer')));

    return customer;
}

export function makeSled(color: number, driverColor: number, style?: Style)
{
    const group = new Group();
    const sled  = sledOf(color);
    group.add(sled);

    for (const part of sled.children)
    {
        inSeason(part);
    }

    const person = new Person(driverColor, 'parka', style);
    person.scale.setScalar(0.85 * person.style.height);
    person.position.set(0, 0.28, 0.1);
    person.arms.forEach(first => first.rotation.x = -1.1);
    group.add(person);

    return group;
}
