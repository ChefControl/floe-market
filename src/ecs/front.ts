import type { World } from '../vendor/koota/index';
import { Stage, Till, payments } from './progress';
export const TRICKLE = 0.2;
export function frontRules(w: World) {
  const tills = w.get(Till)!,
    front = tills,
    stage = w.get(Stage)!,
    { addMoney } = payments(w);
  /** The share of the restaurant's and the kiosk's takings that reaches their tills, 0 to 1. */
  function tillShare() {
    if (stage.n < 3 || front.boughtOut) return 1;
    return front.mode === 'trickle' ? TRICKLE : 0;
  }

  /** Bills for `values`, cut down to what reaches the till (none at all, while it's all rent). */
  const toTill = (values: number[]) => {
    for (const v of values) tills.taken += v;
    const k = tillShare();
    return k === 1 ? values : values.map((v) => Math.round(v * k)).filter((v) => v > 0);
  };

  // ---------- with the player down in the cellar ----------
  // While the player's down in the cellar, the world up top holds still and isn't drawn (game.ts, levelCull.ts), as the
  // cellar does while they're up there (ring.ts). What its tills would take comes in at a steady rate instead: what its
  // customers have paid a second, over the last few minutes it was running, of which the player's share (tillShare:
  // none while it's Mr. Fugu's rent, all of it once he's bought out). Not kept in the save: a game loaded in the cellar
  // pays from the tills once it's been up top for a while.
  /** Dollars paid at the tills up top since the last second's count; each second's, over the last WINDOW; and what's
   *  owed the player down below. */
  const WINDOW = 180;
  /** Dollars a second the tills up top take, by the last few minutes up there. */
  const tillRate = () =>
    tills.seconds.length ? tills.seconds.reduce((a, b) => a + b, 0) / tills.seconds.length : 0;
  /** Each frame, `away` while the world up top's holding still: counts what its tills take while it runs, or pays the
   *  player their share of that rate while it doesn't. */
  function updTills(dt: number, away: boolean) {
    if (!away) {
      tills.owed = 0;
      if ((tills.takenT += dt) < 1) return;
      tills.takenT -= 1;
      tills.seconds.push(tills.taken);
      tills.taken = 0;
      if (tills.seconds.length > WINDOW) tills.seconds.shift();
      return;
    }
    tills.owed += tillRate() * tillShare() * dt;
    if (tills.owed < 1) return;
    const whole = Math.floor(tills.owed);
    addMoney(whole);
    tills.owed -= whole;
  }

  return { tillShare, toTill, tillRate, updTills };
}
