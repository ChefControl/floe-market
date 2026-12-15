import type { Entity } from '../vendor/koota/index';
import type { Session } from './session';
import { type Lesson, personal, Unlock } from './personal';
import { contents, occupancy } from './inventory';
import { Wallet, Upgrades } from './progress';
import { MODS } from './economy';
import { backpack } from './crew';
import { Lineup, Chopping } from './service';
import { Activity } from './activity';
import type { fightSystem } from './fight';
type Fight = ReturnType<typeof fightSystem>;

// Automatic lessons use simulation observations. Reading a prompt is an explicit UI acknowledgement.
export function automaticLessons(
  session: Session,
  player: Entity,
  pile: Entity,
  windowStock: Entity,
  walkCash: Entity,
  f: Fight,
  staging: () => boolean,
) {
  const { world: w, layout } = session;
  const learnt = personal(w).learnt,
    pack = backpack(player),
    wallet = w.get(Wallet)!;
  const a = w.get(Activity)!,
    mods = w.get(Upgrades)!;
  let current: Lesson | undefined,
    cash0 = 0,
    practised = false;
  const carried = (key: string) => contents(pack).filter((c) => c.kind === key).length;
  const anyTile = (test: (t: { key: string; done: boolean; paid: number }) => boolean) =>
    w.query(Unlock).some((e) => test(e.get(Unlock)!));
  function achieved(id: Lesson) {
    const F = f.F;
    switch (id) {
      case 'fish':
        return w.get(Chopping)!.incoming > 0 || occupancy(pile) > 0;
      case 'pick':
        return occupancy(pack) > 0;
      case 'sell':
        return (
          occupancy(windowStock) > 0 ||
          windowStock.get(Lineup)!.customers.some((e) => occupancy(backpack(e)) > 0)
        );
      case 'cash':
        return wallet.money + wallet.inFlight > cash0;
      case 'buy':
        return anyTile((t) => t.paid > 0);
      case 'shop':
        return MODS.some((m) => mods[m.id] > 0);
      case 'harpoon':
        return anyTile((t) => t.key === 'turret' && t.done);
      case 'bins':
        return !!(carried('rice') || carried('fish'));
      case 'prep':
        return (
          (carried('rrice') + F.pantry.rice >= f.PER_BATCH &&
            carried('cfish') + F.pantry.fish >= f.PER_BATCH) ||
          F.cooked.length > 0
        );
      case 'pot':
        return F.cooked.length > 0 || F.pot.length + F.counter.length + F.stall.length > 0;
      case 'bowls':
        return F.stall.length > 0 || f.sold.n > 0;
      case 'scoop':
        return a.scooped.bar > 0;
      case 'mamaChips':
        return a.scooped.mama > 0;
      case 'cook':
        return f.showsDone.n > 0;
      case 'gong':
        return (F.beaten > 0 || (practised && !F.practice)) && !f.resultCard.open;
      case 'bench':
        return (
          MODS.some((m) => m.stage === 3 && mods[m.id] > 0) ||
          F.lines.rice.n > 1 ||
          F.lines.fish.n > 1 ||
          Object.values(F.hires).some(Boolean) ||
          F.tier > 0
        );
      default:
        return false;
    }
  }
  function select(id?: Lesson) {
    if (id === 'cash' && current !== 'cash') cash0 = wallet.money + wallet.inFlight;
    current = id;
  }
  function turn(completed?: (id: Lesson) => void) {
    function finish(id: Lesson) {
      if (learnt.has(id)) return;
      learnt.add(id);
      completed?.(id);
    }
    if (f.F.practice) practised = true;
    if (current && achieved(current)) finish(current);
    const down = layout.stage.n === 3 && layout.level.down && !staging();
    const due = (id: Lesson, after: Lesson) => {
      if (!learnt.has(id) && learnt.has(after) && achieved(id)) finish(id);
    };
    due('buy', 'cash');
    due('shop', 'buy');
    due('harpoon', 'shop');
    if (down) {
      due('bins', 'arrive');
      due('prep', 'bins');
      due('pot', 'prep');
      due('bowls', 'pot');
      due('scoop', 'fed');
      due('mamaChips', 'scoop');
      due('cook', 'fed');
      due('gong', 'fed');
      due('bench', 'gong');
    }
    select(
      layout.stage.n === 1 && !staging()
        ? (['fish', 'pick', 'sell', 'cash'] as const).find(
            (id) => !learnt.has(id) && (id !== 'cash' || occupancy(walkCash) > 0),
          )
        : undefined,
    );
  }
  function acknowledge(id: Lesson) {
    if (id !== 'arrive' && id !== 'fed' && id !== 'stars' && id !== 'chips' && id !== 'grow') return false;
    if (!session.active || learnt.has(id) || staging()) return false;
    if (
      id === 'stars' ? layout.stage.n !== 1 || !learnt.has('buy') : layout.stage.n !== 3 || !layout.level.down
    )
      return false;
    if (
      (id === 'fed' && (!learnt.has('bowls') || f.sold.n <= 0)) ||
      (id === 'chips' && !learnt.has('scoop')) ||
      (id === 'grow' && !learnt.has('gong'))
    )
      return false;
    learnt.add(id);
    return true;
  }
  return { achieved, select, turn, acknowledge };
}
