import type { Object3D } from 'three';
import type { Person } from './characters';
import { quietly } from './kit';
import { copyOf, pieceOf, without } from './models';

const SLEEVES = ['sleeveLeft', 'sleeveRight'];

// In his fist, hanging down and forward.
const HELD = { y: -0.32, z: 0.01, lean: 2.37 };

// How far out the shoulders are that the outfit was made for.
const SHOULDER_X = 0.185;

// The singer's look: worn over a Person in place of their own clothes, and taken off again.
export function singerLook(person: Person)
{
    const outfit = quietly(() => dressed(person));
    show(outfit.all, { worn: false });

    return (on: boolean) =>
    {
        person.disguised = on;
        person.redress();
        fit(outfit.clothes, person);
        show(outfit.all, { worn: on });
    };
}

function dressed(person: Person)
{
    const clothes = without(copyOf('singerClothes'), ...SLEEVES);
    person.body.add(clothes);
    const sleeves = SLEEVES.map(name => pieceOf('singerClothes', name));

    for (const [i, sleeve] of sleeves.entries())
    {
        person.arms[i].add(sleeve);
    }

    const flowers = copyOf('serenadeFlowers');
    flowers.position.set(0, HELD.y, HELD.z);
    flowers.rotation.x = HELD.lean;
    person.grips[1].add(flowers);

    return { clothes, all: [clothes, ...sleeves, flowers] };
}

// A slimmer build has its shoulders closer together.
function fit(clothes: Object3D, person: Person)
{
    const slimness = person.arms[1].position.x / SHOULDER_X;
    clothes.scale.set(slimness, 1, slimness);
}

function show(pieces: Object3D[], { worn }: { worn: boolean })
{
    for (const piece of pieces)
    {
        piece.visible = worn;
    }
}
