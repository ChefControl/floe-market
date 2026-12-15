import { settleFloorChange } from './casino';
import { beginTick, type Session } from './session';
import { Calm, Stage } from './progress';
import { cellarGeometry } from './cellarGeometry';
import { frontRules } from './front';
import type { workers } from './workers';
import type { createTraffic } from './traffic';
import type { fishery } from './fishing';
import { obstacleRules } from './obstacles';
import { seasonTurn } from './season';
import { SeasonState } from './progress';
import { Control, movePlayer, Pose } from './motion';
import type { Entity } from '../vendor/koota/index';
import { advance } from './inventory';

type Step = (dt: number) => void;
type Flag = () => boolean;
interface Systems {
  showing?: Flag;
  paused?: Flag;
  coinUp?: Flag;
  offerPlaying?: Flag;
  accelerated?: Flag;
  staging?: Flag;
  show?: Step;
  actor: Entity;
  coin?: Step;
  player: Step;
  input: () => Parameters<typeof movePlayer>[3];
  fleet: ReturnType<typeof fishery>;
  crew: ReturnType<typeof workers>;
  traffic: ReturnType<typeof createTraffic>;
  casino: Step;
  korki?: Step;
  house?: Step;
  beach: Step;
  auto: Step;
  rice: Step;
  restaurant: Step;
  needs?: Step;
  garden: Step;
  cellar: (dt: number, live: boolean) => void;
  postCustomers?: Step;
  stars: Step;
  flightView?: Parameters<typeof advance>[2];
  effects?: Step;
  scenery?: (dt: number, time: number) => void;
  season?: (dt: number, turn: boolean, blending: boolean) => void;
  farm?: Step;
  stage: Step;
  spotlight?: Step;
  shop?: Step;
  tutorial: Step;
  looks?: Step;
  roof?: Step;
  offer: Step;
  audio?: Step;
}
const idle = () => false;

// Keep the eligibility decisions at their original points. Accelerated balance
// runs deliberately skip surface work. Omitting renderers never enables that mode.
export function simulate(session: Session, s: Systems) {
  const { world, layout } = session;
  const { actor, fleet, crew, traffic } = s;
  const resolve = obstacleRules(session);
  const collide = () => resolve(actor.get(Pose)!);
  const { updTills } = frontRules(world);
  const { atFlap } = cellarGeometry(layout);
  const gates = layout.gates;
  function step(dt: number) {
    if (!session.active) return;
    if (!Number.isFinite(dt) || dt < 0) throw RangeError('Invalid time step');
    if (session.paused) return;
    if (s.showing?.()) {
      s.show?.(dt);
      return;
    }
    if (s.paused?.()) return;
    const coin = s.coinUp?.() ?? false,
      held = !!s.offerPlaying?.() || coin;
    const live = !s.accelerated?.();
    const { time, away, surface } = beginTick(session, dt, live, s.staging ?? idle);
    updTills(dt, away);
    if (coin) s.coin?.(dt);
    movePlayer(session, actor, dt, actor.get(Control)!.held ? null : s.input(), collide);
    s.player(dt);
    if (surface) {
      fleet.fish(dt, time);
      fleet.hooks(dt);
    }
    if (!held) {
      if (surface) {
        s.casino(dt);
        s.korki?.(dt);
        s.house?.(dt);
        s.beach(dt);
      }
      if (!away) s.auto(dt);
      if (surface) {
        fleet.chopper(dt);
        crew.step(dt);
        s.rice(dt);
        s.restaurant(dt);
        s.needs?.(dt);
        s.garden(dt);
      }
      if (world.get(Stage)!.n === 3) {
        gates.flap =
          layout.level.down && atFlap(s.actor.get(Pose)!)
            ? Math.min(1, gates.flap + dt / 0.3)
            : Math.max(0, gates.flap - dt / 0.45);
        s.cellar(dt, live);
      }
    }
    session.world.get(Calm)!.on = held;
    if (surface) {
      traffic.step(dt);
      s.postCustomers?.(dt);
    }
    s.stars(dt);
    advance(world, dt, s.flightView);
    if (live) s.effects?.(dt);
    if (surface) s.scenery?.(dt, time);
    if (!held) {
      const blending = world.get(SeasonState)!.k < 1;
      const turn = seasonTurn(world, dt);
      s.season?.(dt, turn, blending);
      if (surface) s.farm?.(dt);
    }
    s.stage(dt);
    settleFloorChange(session);
    if (live) s.spotlight?.(dt);
    s.shop?.(dt);
    if (!held) s.tutorial(dt);
    if (live) s.looks?.(dt);
    if (surface) s.roof?.(dt);
    s.offer(dt);
    if (live) s.audio?.(dt);
  }
  return step;
}
