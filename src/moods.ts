// The faces a customer or a fan pulls: which moods go with what's happening to them, and for how long.
import { seededLuck } from './ecs/luck';

export const MOODS = ['happy', 'excited', 'sad', 'bored', 'angry', 'surprised'] as const;
export type Mood = typeof MOODS[number];
// The face they were given, or a mood.
export type Look = Mood | 'own';

export type Feeling = 'calm' | 'waiting' | 'impatient' | 'served' | 'letDown' | 'hungry' | 'cheering' | 'won' | 'lost';

const LOOKS: Record<Feeling, Look[]> = {
    calm:      ['own', 'own', 'own', 'happy', 'bored', 'surprised'],
    waiting:   ['own', 'own', 'happy', 'bored', 'surprised'],
    impatient: ['angry', 'angry', 'bored', 'sad'],
    served:    ['happy', 'happy', 'excited'],
    letDown:   ['angry', 'sad'],
    hungry:    ['own', 'bored', 'bored', 'sad', 'angry'],
    cheering:  ['own', 'excited', 'excited', 'happy', 'angry'],
    won:       ['excited', 'excited', 'happy'],
    lost:      ['sad', 'sad', 'angry'],
};

const SHORTEST = 2.5;
const LONGEST  = 6;
const LUCK     = 0xFACE;

const luck = seededLuck(LUCK);

export class Expression
{
    look:            Look = 'own';
    private feeling: Feeling = 'calm';
    private left             = luck() * LONGEST;

    // Whether the face changed.
    update(feeling: Feeling, dt: number)
    {
        this.left -= dt;

        if (this.left > 0 && feeling === this.feeling)
        {
            return false;
        }

        const before = this.look;
        const looks  = LOOKS[feeling];
        this.feeling = feeling;
        this.left = SHORTEST + luck() * (LONGEST - SHORTEST);
        this.look = looks[Math.floor(luck() * looks.length)];

        return this.look !== before;
    }
}
