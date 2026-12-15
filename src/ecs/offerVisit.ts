import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { Control, Locomotion, Pose, teleport } from './motion';
import { OFFER, personal, Unlock } from './personal';
import catalogue from './upgrades.json' with { type: 'json' };

// Dialogue is paced by the reader. The world owns the approach, rearming,
// earliest legal answer time, control hold and consequences of each answer.
export function offerVisit(session: Session, player: Entity) {
  const { layout, world } = session;
  const stage = layout.stage,
    owner = personal(world);
  const control = player.get(Control)!,
    p = player.get(Pose)!;
  const goals = world
    .query(Unlock)
    .map((t) => t.get(Unlock)!)
    .filter((t) => catalogue.some((def) => def.id === t.key && def.stage === 2 && !def.gold && !def.always));
  const ensure = () => {
    if (!session.active) throw Error('Session ended');
  };
  const enc = owner.encounter;
  function tick(dt: number, free = true) {
    if (enc.exit > 0) {
      enc.elapsed += dt;
      enc.exit = enc.exit <= dt + 1e-10 ? 0 : enc.exit - dt;
      if (!enc.exit) control.held = false;
      return;
    }
    if (enc.asking) {
      const prev = enc.elapsed;
      enc.elapsed += dt;
      if (prev < OFFER.stand && enc.elapsed >= OFFER.stand) {
        teleport(session, player, { x: layout.HATCH_AT.x - 0.5, z: layout.HATCH_AT.z + 2.1, y: 0.15 });
        player.get(Locomotion)!.h = Math.atan2(0.5, -2.1);
      }
      return;
    }
    if (stage.n !== 2 || owner.transition.duration || owner.offer.answer === 2 || control.held) return;
    if (!enc.waiting && !owner.offer.answer && goals.some((t) => !t.done)) return;
    const d = Math.hypot(p.x - layout.HATCH_AT.x, p.z - layout.HATCH_AT.z);
    if (d > (owner.offer.answer === 0 ? 2.6 : 1)) enc.armed = true;
    enc.waiting = owner.offer.answer === 0;
    if (!enc.armed || !free) return;
    if (enc.waiting) {
      if (d >= 1.7) return;
    } else if (d >= 0.6) {
      enc.standT = 0;
      return;
    } else if ((enc.standT += dt) <= 0.8) return;
    enc.elapsed = 0;
    enc.peek = owner.offer.answer === 0;
    enc.talkAt = OFFER.begin + (enc.peek ? OFFER.peek : OFFER.night + OFFER.talk);
    enc.waiting = false;
    player.get(Locomotion)!.moving = false;
    enc.asking = control.held = true;
    return enc.peek ? 'peek' : 'meet';
  }
  function nightfall(wait: boolean) {
    ensure();
    if (!enc.asking || !enc.peek || enc.elapsed < enc.talkAt) return false;
    enc.peek = false;
    if (wait) enc.talkAt = enc.elapsed + OFFER.night + OFFER.talk;
    else {
      enc.waiting = true;
      enc.exit = 1;
      enc.asking = enc.armed = false;
    }
    return true;
  }
  function answer(yes: boolean) {
    ensure();
    if (!enc.asking || enc.peek || enc.elapsed < enc.talkAt || owner.offer.answer === 2 || stage.n !== 2)
      return false;
    owner.offer.answer = yes ? 2 : 1;
    enc.asking = enc.armed = enc.waiting = false;
    enc.exit = yes ? OFFER.accept : OFFER.decline;
    enc.standT = 0;
    return true;
  }
  return { tick, playing: () => enc.asking || enc.exit > 0, nightfall, answer };
}
