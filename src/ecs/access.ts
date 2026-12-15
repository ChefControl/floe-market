import type { Session } from './session';
import type { Entity } from '../vendor/koota/index';
import { Control, Pose, Locomotion, approach } from './motion';
import type { fightSystem } from './fight';
import { cellarPlan, type Booth } from './cellarPlan';
/** What each says, a line at a time (a few words each: his panel has the numbers). */
export const INTRO: Record<Booth, string[]> = {
  eddie: [
    "Well, well. Fugu's new chef.",
    'Slick Eddie. I fix boss fights.',
    'Pay me, and his fans stay home.',
    'Bigger fix, bigger chance we get caught.',
    "Sit. Let's talk business.",
  ],
  harry: [
    'Close the door, kid. Sit.',
    "Hammerhead Harry. Samehada's my nephew.",
    'Short on chips? I lend.',
    'You pay back a quarter more.',
    "I take 30% of sales till it's paid.",
  ],
  tommy: [
    'Hey, new face! Step right up.',
    'Three-Card Tommy. Find the queen.',
    'I shuffle. You point. Simple.',
    'Find her, I pay half again.',
    'Three rounds a fight. Ready?',
  ],
};

export const accessState = () => ({
  meeting: null as Booth | null,
  lines: 0,
  scene: null as 'door' | 'book' | 'pocket' | null,
  elapsed: 0,
  open: 0,
  want: 0,
  evening: 0,
  greeted: false,
  walking: false,
  armed: true,
});
type Cue = 'greet' | 'bolt' | 'close' | 'buzz' | 'lift' | 'fugu' | 'door';
/** The same access timeline runs with or without dialogue and camera effects.
 * Only completed milestones are durable. Re-entering the room restarts an interrupted scene. */
export function clubAccess(
  session: Session,
  player: Entity,
  fight: ReturnType<typeof fightSystem>,
  state: ReturnType<typeof accessState>,
) {
  const { layout } = session;
  const { CLUB_DOOR, STALL, BOOTHS, BOOTH_PADS } = cellarPlan(layout);
  const { OFFICE_ROOM, gates, level } = layout;
  const deskX = (OFFICE_ROOM.x0 + OFFICE_ROOM.x1) / 2;
  const doorX = CLUB_DOOR.x,
    z = (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2;
  const front = STALL.x1 + 0.25,
    inside = { x: doorX + 0.95, z };
  const p = player.get(Pose)!,
    motion = player.get(Locomotion)!,
    controls = player.get(Control)!;
  const near = (x: number, y: number, r: number) => Math.hypot(p.x - x, p.z - y) < r;
  function begin(done: 'door' | 'book') {
    state.scene = done;
    state.elapsed = 0;
    controls.held = true;
    motion.moving = false;
  }
  function enterClub() {
    if (!session.active || !level.down || controls.held || state.scene || state.meeting) return false;
    const { den, beaten, called, rush } = fight.F;
    if (beaten < 2 || called || rush || den.way) return false;
    if (!den.book) {
      if (!near(deskX, -7.9 + 2.35, 0.8)) return false;
      begin('book');
    } else {
      if (!state.armed || !near(front, z, 0.7)) return false;
      state.armed = false;
      begin('door');
    }
    return true;
  }
  function pocket() {
    if (!session.active || state.scene !== 'book' || state.elapsed < 0.8) return false;
    state.scene = 'pocket';
    state.elapsed = 0;
    return true;
  }
  function doorTurn(dt: number, canStart: boolean, cue?: (kind: Cue) => void) {
    const { den } = fight.F;
    if (!near(front, z, 2)) state.armed = true;
    if (canStart && enterClub()) cue?.(state.scene === 'book' ? 'fugu' : 'door');
    if (state.scene) {
      state.elapsed += dt;
      if (state.scene === 'door') {
        if (state.elapsed >= 0.4) gates.torn = true;
        if (state.elapsed >= 0.8 && state.elapsed - dt < 0.8) state.walking = true;
        if (state.walking) {
          const speed = motion.speed;
          motion.speed = 1.6;
          if (approach(p, motion, inside, dt)) state.walking = false;
          motion.speed = speed;
        }
        if (state.elapsed >= 6.7) {
          state.want = 1;
          layout.found.den = den.way = den.door = true;
        }
        if (state.elapsed >= 9.3) {
          state.scene = null;
          controls.held = false;
        }
      } else if (state.scene === 'pocket' && state.elapsed >= 0.35) {
        den.book = true;
        state.scene = null;
        controls.held = false;
      }
    } else if (den.way && level.down) {
      const d = Math.hypot(p.x - doorX, p.z - z);
      if (d < 1.5 && !state.want && state.evening <= 0) {
        if (p.x > doorX) cue?.('buzz');
        if (p.x > doorX && !state.greeted) {
          state.greeted = true;
          state.evening = 0.9;
          cue?.('greet');
        } else {
          state.want = 1;
          cue?.('bolt');
        }
      }
      if (state.evening > 0 && (state.evening -= dt) <= 0) {
        state.want = 1;
        cue?.('bolt');
      }
      if (state.want && !den.door) {
        den.door = true;
        cue?.('lift');
      }
      if (d > 2.2 && state.want) {
        state.want = 0;
        cue?.('close');
      }
      if (d > 6) state.greeted = false;
    }
    state.open += (state.want - state.open) * Math.min(1, dt * (state.want ? 4 : 2.5));
    gates.doorOpen = state.open >= 0.6;
  }
  function meetTurn(dt: number, canStart: boolean) {
    const { den } = fight.F;
    if (canStart && level.down && layout.found.den && !controls.held && !state.scene && !state.meeting) {
      for (const k of Object.keys(BOOTH_PADS) as Booth[]) {
        const pad = BOOTH_PADS[k];
        if (!den.met[k] && near(pad.x, pad.z, pad.r)) {
          state.meeting = k;
          state.lines = state.elapsed = 0;
          controls.held = true;
          motion.moving = false;
          motion.h = Math.atan2(BOOTHS[k].x - p.x, BOOTHS[k].z - p.z);
          break;
        }
      }
    }
    if (state.meeting) state.elapsed += dt;
    return state.meeting;
  }
  function advanceMeet() {
    const k = state.meeting;
    if (!session.active || !k || state.elapsed < 0.8) return false;
    if (++state.lines === INTRO[k].length) {
      fight.F.den.met[k] = true;
      state.meeting = null;
      controls.held = false;
    }
    return true;
  }
  return { state, enterClub, pocket, doorTurn, meetTurn, advanceMeet };
}
