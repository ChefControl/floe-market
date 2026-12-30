import type { Person } from './person';
import type { Season } from './season';
import { ALL } from './characterMeshes';
import { type Mood, MOODS } from './moods';
import type { Cheeks, Eyes, Mouth, Style } from './wardrobe';

const GOLD = 0xF0C85A;

const HEADS: Record<Cheeks, string> = { plain: 'head', rosy: 'headRosy', freckles: 'headFreckles' };

const EYES: Record<Eyes, string> = {
    dot: 'eyesDot', round: 'eyesRound', sparkle: 'eyesSparkle', happy: 'eyesHappy', sleepy: 'eyesSleepy', lashes: 'eyesLashes', angry: 'eyesAngry', wink: 'eyesWink',
};

const MOUTHS: Record<Mouth, string> = {
    none: 'mouthNone', smile: 'mouthSmile', grin: 'mouthGrin', tongue: 'mouthTongue', o: 'mouthO', flat: 'mouthFlat', smirk: 'mouthSmirk', frown: 'mouthFrown',
};

const MOOD_FACES: Record<Mood, { eyes: string; mouth: string }> = {
    happy:     { eyes: 'eyesHappy', mouth: 'mouthSmile' },
    excited:   { eyes: 'eyesSparkle', mouth: 'mouthLaugh' },
    sad:       { eyes: 'eyesSad', mouth: 'mouthFrown' },
    bored:     { eyes: 'eyesBored', mouth: 'mouthFlat' },
    angry:     { eyes: 'eyesCross', mouth: 'mouthGrit' },
    surprised: { eyes: 'eyesWide', mouth: 'mouthGape' },
};

export const ON_FACE = new Set([...Object.values(HEADS), ...Object.values(EYES), ...Object.values(MOUTHS), 'moustache', 'beard', 'goatee', 'earrings', 'glasses', 'shades', 'browsSad']);

const without = (seasons: Season[]) => ALL.filter(season => !seasons.includes(season));

export function face(person: Person, { cheeks, skin, eyes, mouth, hasMoods }: Style)
{
    person.put(HEADS[cheeks], skin);

    if (!hasMoods)
    {
        person.put(EYES[eyes]);
        person.put(MOUTHS[mouth]);

        return;
    }

    person.putFace(EYES[eyes], 'own');
    person.putFace(MOUTHS[mouth], 'own');

    for (const mood of MOODS)
    {
        person.putFace(MOOD_FACES[mood].eyes, mood);
        person.putFace(MOOD_FACES[mood].mouth, mood);
    }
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
