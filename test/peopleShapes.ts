// Boxes in place of the people's models, which this repo doesn't have, and what someone's wearing by its name.
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { vi } from 'vitest';
import type { Person } from '../src/characters';

const PARTS = [
    'apron', 'bareArm', 'beanie', 'beanieFold', 'beard', 'beret', 'blank', 'bobble', 'boot', 'bow', 'bowler', 'browsSad', 'cap', 'coat', 'collar',
    'cookCap', 'cuff', 'dress', 'earrings', 'eyesAngry', 'eyesBored', 'eyesCross', 'eyesDot', 'eyesHappy', 'eyesLashes', 'eyesRound', 'eyesSad',
    'eyesSleepy', 'eyesSparkle', 'eyesWide', 'eyesWink', 'farmerHat', 'flatcap', 'glasses', 'goatee', 'hairBald', 'hairBob', 'hairBun', 'hairCurly',
    'hairLong', 'hairPonytail', 'hairQuiff', 'hairShort', 'hairSlick', 'hand', 'hatRibbon', 'head', 'headband', 'headFreckles', 'headRosy', 'hips',
    'hood', 'hoodFur', 'jacket', 'knot', 'lapels', 'medal', 'mitt', 'moustache', 'mouthFlat', 'mouthFrown', 'mouthGape', 'mouthGrin', 'mouthGrit',
    'mouthLaugh', 'mouthNone', 'mouthO', 'mouthPout', 'mouthSmile', 'mouthSmirk', 'mouthTongue', 'muffBand', 'muffs', 'overalls', 'patchBack',
    'patchFront', 'pearls', 'pillbox', 'pillFeather', 'plume', 'ruff', 'sash', 'scarf', 'scarfTail', 'shades', 'shin', 'shirtFront', 'shoe', 'shorts',
    'shortSleeve', 'skirt', 'sleeve', 'strawhat', 'stripe', 'suit', 'sunhat', 'tee', 'tie', 'toggles', 'topBand', 'tophat', 'toqueBand', 'toquePuff',
    'trapper', 'trapperFur', 'trouser', 'whites', 'wideBand', 'widehat', 'people',
];
const ON_ARM = ['sleeve', 'cuff', 'mitt', 'shortSleeve', 'bareArm', 'hand', 'stripe'];
const ON_LEG = ['trouser', 'shorts', 'shin', 'boot', 'shoe'];

const FINE   = 3;
const COARSE = 1;

function shapeFor(name: string, detail: number)
{
    if (ON_ARM.includes(name))
    {
        return new BoxGeometry(0.1, 0.3, 0.1, detail, detail, detail).translate(0.1, -0.15, 0);
    }

    if (ON_LEG.includes(name))
    {
        return new BoxGeometry(0.1, 0.3, 0.1, detail, detail, detail).translate(0, -0.15, 0);
    }

    if (name === 'toqueBand')
    {
        return new BoxGeometry(0.3, 1, 0.3, detail, detail, detail);
    }

    if (name === 'toquePuff' || name === 'headband')
    {
        return new BoxGeometry(0.4, 0.1, 0.4, detail, detail, detail);
    }

    if (name === 'farmerHat')
    {
        return new BoxGeometry(0.94, 0.49, 0.83, detail, detail, detail).translate(0, 1.085, 0);
    }

    return new BoxGeometry(0.4, 1.1, 0.4, detail, detail, detail).translate(0, 0.55, 0);
}

function model(detail: number)
{
    const scene = new Group();

    for (const name of PARTS)
    {
        const part = new Mesh(shapeFor(name, detail), new MeshStandardMaterial({ map: new Texture() }));
        part.name = name;
        scene.add(part);
    }

    return { scene };
}

// Everyone made or dressed from here on has a shape.
export async function withPeople()
{
    const spy             = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async url => model(url.includes('light') ? COARSE : FINE) as never);
    const { peopleFiles } = await import('../src/models/people');
    await Promise.all(peopleFiles.map(file => file.load()));
    spy.mockRestore();
}

export const wearing = (person: Person, part: string) => person.worn().filter(piece => piece.part === part);

export const countOf = (person: Person, part: string) => wearing(person, part).length;

export const colourOf = (person: Person, part: string) => wearing(person, part)[0]?.c;
