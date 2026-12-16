import type { Kind } from './creatures';
import { bossOf, type Finish, type Rush } from './fight';
import type { FinishMove } from './finishRig';
import * as catfish from './finishers/catfish';
import * as crab from './finishers/crab';
import * as octopus from './finishers/octopus';
import * as partner from './finishers/partner';
import * as puffer from './finishers/puffer';
import { push } from './finishers/push';
import * as shark from './finishers/shark';
import { simulation } from './simulation';

export interface Move {

    name: string;
    anim: FinishMove;
}

export interface Moves { tight: Move; heavy: Move; champTight: Move; champGrand: Move }
type Anims = Record<keyof Moves | 'epic', FinishMove>;
const named = ({ anims, tight, heavy, champTight, champGrand }: { anims: Anims; tight: string; heavy: string; champTight: string; champGrand: string }): Moves => ({
    tight:      { name: tight, anim: anims.tight }, heavy:      { name: heavy, anim: anims.heavy },
    champTight: { name: champTight, anim: anims.champTight }, champGrand: { name: champGrand, anim: anims.champGrand },
});

export const MOVES: Record<Kind | 'partner', Moves> = {
    octopus: named({ anims: octopus, tight: 'INK ESCAPE', heavy: 'EIGHT-ARM WRAP', champTight: 'TENTACLE TWIST', champGrand: 'BELT THROW' }),
    crab:    named({ anims: crab, tight: 'SIDE STEP', heavy: 'CRAB SHUFFLE', champTight: 'SHELL FLIP', champGrand: 'LIFT-OUT' }),
    catfish: named({ anims: catfish, tight: 'SLIPPERY ESCAPE', heavy: 'EARTHQUAKE', champTight: 'MUD ROLL', champGrand: 'BELLY BOMB' }),
    shark:   named({ anims: shark, tight: 'DEATH ROLL', heavy: 'SHARK RUSH', champTight: 'FIN GRAB', champGrand: 'SPIN THROW' }),
    puffer:  named({ anims: puffer, tight: 'LAST PUFF', heavy: 'PUFF BOUNCE', champTight: 'POP!', champGrand: 'BIG SQUEEZE' }),
    // (the practice fight: the champion's own sparring partner, a wrestler like him)
    partner: named({ anims: partner, tight: 'UTCHARI', heavy: 'OSHIDASHI', champTight: 'UTCHARI', champGrand: 'BELT THROW' }),
};

export const EPIC: Record<Kind | 'partner', FinishMove> = { octopus: octopus.epic, crab: crab.epic, catfish: catfish.epic, shark: shark.epic, puffer: puffer.epic, partner: partner.epic };
export { push as PUSH };

export function moveOf(rush: Rush | null, finish: Finish): Move | null
{
    if (!rush || finish === 'push')
    {
        return null;
    }

    const kind2 = bossOf(rush.boss).kind ?? 'partner';
    const moves = MOVES[kind2];

    if (finish === 'grand')
    {
        return (rush.fin ? rush.fin.pushed === 2 : rush.slam === 2) ? { name: moves.champGrand.name, anim: EPIC[kind2] } : moves.champGrand;
    }

    if (finish === 'heavy')
    {
        return moves.heavy;
    }

    return rush.win ? moves.champTight : moves.tight;
}

export const animOf = (rush: Rush | null, finish: Finish) => moveOf(rush, finish)?.anim ?? push;

export const landsOf = (rush: Rush | null, finish: Finish) => animOf(rush, finish).lands;

export const hitsOf = (rush: Rush | null, finish: Finish) =>
{
    const finishMove = animOf(rush, finish);

    return finishMove.hits ?? finishMove.lands;
};

simulation.cellar.hitsAt = hitsOf;
