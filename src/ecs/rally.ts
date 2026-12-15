import type { Session } from './session';
import type { Entity } from '../vendor/koota/index';
import { Control, Locomotion, Pose, teleport } from './motion';
import { SeasonState } from './progress';
import { personal, returnBall } from './personal';

export const PAD = { x: 10.6, z: -11.3 },
  HIM = { x: 10.6, z: -15.3 },
  REACH = 0.95;
/** The umbrellas, by the water (their towels before them, to the east), and who's sitting under them. */
export const UMBRELLAS = [
  { x: 8.75, z: -9.3 },
  { x: 8.65, z: -16.7 },
];
/** The lifeguard's tower at the north end, and the cool box by the court. */
export const TOWER = { x: 11.0, z: -18.1 },
  COOL = { x: 9.35, z: -15.9 };
export const LATE = 0.07,
  OVER = 1.4;

/** The caller draws at the current pose. A cue never decides the next state. */
export function rallySystem(
  session: Session,
  player: Entity,
  cue?: (kind: 'serve' | 'drop' | 'release', best: number) => void,
) {
  const { world, layout } = session;
  const r = personal(world).rally,
    p = player.get(Pose)!,
    control = player.get(Control)!;
  const season = world.get(SeasonState)!;
  function play() {
    if (
      !session.active ||
      control.held ||
      layout.stage.n < 2 ||
      layout.level.down ||
      !(season.i === 1 || season.i === 2) ||
      r.state !== 'idle' ||
      Math.hypot(p.x - PAD.x, p.z - PAD.z) >= REACH
    )
      return false;
    teleport(session, player, { ...PAD, y: p.y });
    Object.assign(player.get(Locomotion)!, { moving: false, h: Math.PI });
    Object.assign(r, { state: 'serve', n: 0, T: 1.15, t: 0, over: 0 });
    control.held = true;
    return true;
  }
  function miss() {
    const best = layout.beach.best;
    layout.beach.best = Math.max(best, r.n);
    r.state = 'missed';
    r.t = 0;
    cue?.('drop', best);
  }
  function swing() {
    if (!session.active || r.state !== 'toYou') return false;
    if (!returnBall(world)) {
      miss();
      return false;
    }
    r.state = 'toHim';
    r.t = 0;
    return true;
  }
  function cancelRally() {
    if (!session.active || r.state === 'idle') return false;
    if (r.state !== 'missed') miss();
    r.over = OVER;
    return true;
  }
  function beach(dt: number) {
    layout.beach.open = layout.stage.n >= 2;
    if (r.state === 'idle') return;
    r.t += dt;
    if ((r.state === 'serve' && r.t >= 0.8) || (r.state === 'toHim' && r.t >= r.T)) {
      r.state = 'toYou';
      r.t = 0;
      cue?.('serve', layout.beach.best);
    } else if (r.state === 'toYou' && r.T - r.t < -LATE) miss();
    else if (r.state === 'missed' && (r.over += dt) >= OVER) {
      r.state = 'idle';
      control.held = false;
      cue?.('release', layout.beach.best);
    }
  }
  return { play, swing, cancelRally, beach };
}
