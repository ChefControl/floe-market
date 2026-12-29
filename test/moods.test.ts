// The faces customers, diners and fans pull.
import { describe, expect, it } from 'vitest';
import { Expression, type Feeling, type Look, MOODS } from '../src/moods';
import { FACE } from '../src/characterMeshes';
import { Person } from '../src/person';
import { crowdStyle } from '../src/wardrobe';
import { KINDS } from '../src/swarm/kinds';
import { numberOf } from '../src/swarm/shape';

const TICK    = 0.1;
const MINUTES = 3000;

function looksOver(feeling: Feeling)
{
    const face    = new Expression();
    const looks   = new Set<Look>();
    let   changes = 0;
    face.update(feeling, TICK);

    for (let i = 0; i < MINUTES; i++)
    {
        changes += face.update(feeling, TICK) ? 1 : 0;
        looks.add(face.look);
    }

    return { looks: [...looks].sort(), changes };
}

describe('An expression', () =>
{
    it('goes round the faces that suit what is happening', () =>
    {
        expect(looksOver('served').looks).toEqual(['excited', 'happy']);
        expect(looksOver('lost').looks).toEqual(['angry', 'sad']);
        expect(looksOver('impatient').looks).toEqual(['angry', 'bored', 'sad']);
        expect(looksOver('calm').changes).toBeGreaterThan(10);
    });

    it('changes at once when something happens', () =>
    {
        const face = new Expression();
        face.update('lost', TICK);
        face.update('won', TICK);
        expect(['excited', 'happy']).toContain(face.look);
    });
});

describe('Somebody with moods', () =>
{
    const shown = ({ bones }: Person) => bones.slice(FACE).map(bone => bone!.scale.x);

    it('shows one face at a time', () =>
    {
        const person = new Person(0x5B8DEF, 'parka', { ...crowdStyle(3), hasMoods: true });
        expect(shown(person)).toEqual([1, 0, 0, 0, 0, 0, 0]);
        person.showFace('sad');
        expect(shown(person).indexOf(1)).toBe(1 + MOODS.indexOf('sad'));
        expect(shown(person).filter(size => size === 1)).toHaveLength(1);
    });

    it('wears only their own face where they stand still for good', () =>
    {
        const style  = crowdStyle(3);
        const corner = (hasMoods: boolean) => new Person(0x5B8DEF, 'parka', { ...style, hasMoods }).baked().body.map(shape => shape.attributes.position.count);
        expect(corner(true)).toEqual(corner(false));
    });
});

describe('A fan', () =>
{
    it('has every mood but surprise if they are a person, and none if they are a fish', () =>
    {
        expect(MOODS.map(numberOf)).toEqual([1, 2, 3, 4, 5, 0]);
        expect(KINDS.filter(kind => kind.faces)).toHaveLength(6);
        expect(KINDS.filter(kind => kind.faces && kind.hands === 'fin')).toEqual([]);
    });
});
