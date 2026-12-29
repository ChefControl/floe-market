import { Hood } from './family';
import { wear } from './family/wear';
import { quietly } from './kit';

export const guards = [doorman('headEarpiece'), doorman('headScar')];

function doorman(head: string)
{
    return quietly(() =>
    {
        const hood = new Hood();

        return wear(hood, 'sharkDoormen', { [head]: hood.head });
    });
}
