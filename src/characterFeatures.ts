import type { Person } from './person';
import type { Season } from './season';
import { ALL } from './characterMeshes';
import type { Cheeks, Eyes, Mouth, Style } from './wardrobe';

const GOLD = 0xF0C85A;

const HEADS: Record<Cheeks, string> = { plain: 'head', rosy: 'headRosy', freckles: 'headFreckles' };

const EYES: Record<Eyes, string> = {
    dot: 'eyesDot', round: 'eyesRound', sparkle: 'eyesSparkle', happy: 'eyesHappy', sleepy: 'eyesSleepy', lashes: 'eyesLashes', angry: 'eyesAngry', wink: 'eyesWink',
};

const MOUTHS: Record<Mouth, string> = {
    none: 'mouthNone', smile: 'mouthSmile', grin: 'mouthGrin', tongue: 'mouthTongue', o: 'mouthO', flat: 'mouthFlat', smirk: 'mouthSmirk', frown: 'mouthFrown',
};

export const ON_FACE = new Set([...Object.values(HEADS), ...Object.values(EYES), ...Object.values(MOUTHS), 'moustache', 'beard', 'goatee', 'earrings', 'glasses', 'shades', 'browsSad']);

const without = (seasons: Season[]) => ALL.filter(season => !seasons.includes(season));

export function face(person: Person, { cheeks, skin, eyes, mouth }: Style)
{
    person.put(HEADS[cheeks], skin);
    person.put(EYES[eyes]);
    person.put(MOUTHS[mouth]);
}

export function features(person: Person, { face: kind, hair, glasses }: Style, shaded: Season[])
{
    if (kind === 'mustache' || kind === 'beard')
    {
        person.put('moustache', hair);
    }

    if (kind === 'beard' || kind === 'goatee')
    {
        person.put(kind, hair);
    }

    if (kind === 'earrings')
    {
        person.put('earrings', GOLD);
    }

    if (shaded.length)
    {
        person.put('shades', undefined, shaded);
    }

    if (glasses !== null)
    {
        person.put('glasses', glasses, without(shaded));
    }
}
