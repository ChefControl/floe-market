import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { Control, Locomotion } from './motion';
import { personal } from './personal';
import { Stage, Till, Wallet, payments } from './progress';

type Milestone = 'sushi' | 'dohyo' | 'buyout';
export function startStage(session: Session, player: Entity, kind: Milestone) {
  const { world } = session;
  const transition = personal(world).transition;
  transition.t = 0;
  transition.duration = kind === 'sushi' ? 6.6 : 6.2;
  transition.cross = kind === 'dohyo';
  if (transition.cross) {
    const wallet = world.get(Wallet)!;
    world.get(Till)!.till += wallet.money;
    payments(world).restoreBalance(0);
    player.get(Control)!.held = true;
    player.get(Locomotion)!.moving = false;
  }
}

export function returnTill(session: Session) {
  const front = session.world.get(Till)!;
  const amount = front.till;
  front.boughtOut = true;
  if (amount) {
    payments(session.world).addMoney(amount);
    front.till = 0;
  }
  return amount;
}

// Visual cues observe this clock. Crossing a threshold once also handles a
// large step over several milestones, including a complete reduced-motion show.
export function advanceStage(
  session: Session,
  player: Entity,
  dt: number,
  handover: () => void,
  descend: () => void,
) {
  const { world } = session;
  const transition = personal(world).transition;
  const before = transition.t;
  if (!transition.duration) return before;
  const now = (transition.t += dt * (session.reducedMotion ? 3 : 1));
  if (world.get(Stage)!.n === 2 && before < 1 && now >= 1) handover();
  if (transition.cross) {
    if (before < 1.7 && now >= 1.7) {
      descend();
      player.get(Locomotion)!.h = 0;
      personal(world).ladder.armed = false;
    }
    if (before < 5.6 && now >= 5.6) player.get(Control)!.held = false;
  }
  if (now >= transition.duration) transition.duration = 0;
  return now;
}
