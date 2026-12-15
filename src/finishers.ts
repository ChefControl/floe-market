// The finishers (stage 3): how a boss's fight ends, by how the vote went. A push-out to the straw most nights; but a
// tight one (within a tenth of the fans needed, either way) ends at the straw, the man about to go out turning it, and
// a heavy one with a big move: each boss has his own for a tight win and for a heavy one, and the champion has his own
// against each, for a tight win and a grand one; and a grand one whose finish was pushed all the way (fight.ts's FINISH) is the epic, the
// champion's grand move gone wild. Who wins never changes: the bigger side does. Each boss's moves are in his own file
// (finishers/), made with finishRig.ts; dohyo.ts plays them, and the strip (gong.ts) names them.
import type { Kind } from './creatures';
import { bossOf, type Finish, finishers, type Rush } from './fight';
import type { FinishMove } from './finishRig';
import * as catfish from './finishers/catfish';
import * as crab from './finishers/crab';
import * as octopus from './finishers/octopus';
import * as partner from './finishers/partner';
import * as puffer from './finishers/puffer';
import { push } from './finishers/push';
import * as shark from './finishers/shark';

export interface Move {
  /** What it's called, over the ring and on the strip (three words at most). */
  name: string;
  anim: FinishMove;
}
/** A boss's finishers (his tight win, his heavy one) and the champion's against him (a tight win, a grand one). */
export interface Moves { tight: Move; heavy: Move; champTight: Move; champGrand: Move }
type Anims = Record<keyof Moves | 'epic', FinishMove>;
const named = ({ anims, tight, heavy, champTight, champGrand }: { anims: Anims; tight: string; heavy: string; champTight: string; champGrand: string }): Moves => ({
  tight: { name: tight, anim: anims.tight }, heavy: { name: heavy, anim: anims.heavy },
  champTight: { name: champTight, anim: anims.champTight }, champGrand: { name: champGrand, anim: anims.champGrand },
});
export const MOVES: Record<Kind | 'partner', Moves> = {
  octopus: named({ anims: octopus, tight: 'INK ESCAPE', heavy: 'EIGHT-ARM WRAP', champTight: 'TENTACLE TWIST', champGrand: 'BELT THROW' }),
  crab: named({ anims: crab, tight: 'SIDE STEP', heavy: 'CRAB SHUFFLE', champTight: 'SHELL FLIP', champGrand: 'LIFT-OUT' }),
  catfish: named({ anims: catfish, tight: 'SLIPPERY ESCAPE', heavy: 'EARTHQUAKE', champTight: 'MUD ROLL', champGrand: 'BELLY BOMB' }),
  shark: named({ anims: shark, tight: 'DEATH ROLL', heavy: 'SHARK RUSH', champTight: 'FIN GRAB', champGrand: 'SPIN THROW' }),
  puffer: named({ anims: puffer, tight: 'LAST PUFF', heavy: 'PUFF BOUNCE', champTight: 'POP!', champGrand: 'BIG SQUEEZE' }),
  // (the practice fight: the champion's own sparring partner, a wrestler like him)
  partner: named({ anims: partner, tight: 'UTCHARI', heavy: 'OSHIDASHI', champTight: 'UTCHARI', champGrand: 'BELT THROW' }),
};
/** The epic: the champion's grand move against each, after a perfect slam (it goes by the grand move's name). */
export const EPIC: Record<Kind | 'partner', FinishMove> = { octopus: octopus.epic, crab: crab.epic, catfish: catfish.epic, shark: shark.epic, puffer: puffer.epic, partner: partner.epic };
export { push as PUSH };

/** The finisher a boss's fight ends with (none for a push-out, or a local's). */
export function moveOf(rush: Rush | null, finish: Finish): Move | null {
  if (!rush || finish === 'push') return null;
  const kind2 = bossOf(rush.boss).kind ?? 'partner', moves = MOVES[kind2];
  // (the epic for a win's finish pushed all the way, fight.ts's FINISH, which makes it grand; or, from before it, a
  // perfect slam)
  if (finish === 'grand') return (rush.fin ? rush.fin.pushed === 2 : rush.slam === 2) ? { name: moves.champGrand.name, anim: EPIC[kind2] } : moves.champGrand;
  if (finish === 'heavy') return moves.heavy;
  return rush.win ? moves.champTight : moves.tight;
}
/** How the fight's result plays: its finisher, or the push-out. */
export const animOf = (rush: Rush | null, finish: Finish) => moveOf(rush, finish)?.anim ?? push;
/** Seconds into the result that the loser's down (the card waits for it). */
export const landsOf = (rush: Rush | null, finish: Finish) => animOf(rush, finish).lands;
/** Seconds into the result of his big impact (where a win's slam lands, fight.ts's FINISH). */
export const hitsOf = (rush: Rush | null, finish: Finish) => { const finishMove = animOf(rush, finish); return finishMove.hits ?? finishMove.lands; };
finishers.hitsOf = hitsOf;
