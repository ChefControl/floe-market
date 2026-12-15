import type { fightSystem, Ing } from './fight';
export interface ShopTile {
  id: string;
  gold?: boolean;
  line?: Ing;
  paid: number;
  done: boolean;
  cost: number;
}
export function cellarShop(
  system: ReturnType<typeof fightSystem>,
  hooks: { machine: () => void; venue: (n: number) => void } = { machine() {}, venue() {} },
) {
  const {
    MAX_MACHINES,
    machineCost,
    CHIP,
    hire,
    addMachine,
    upgradeLine,
    buyMama,
    buyHall,
    buySlide,
    buyFastSlide,
    setTier,
    on,
  } = system;
  function ringUnlock(t: ShopTile) {
    const id = t.id;
    if (t.line) {
      addMachine(t.line);
      syncRingTile(t);
      hooks.machine();
      on.built({ line: t.line });
      return;
    }
    if (id === 'washer' || id === 'salter' || id === 'picker' || id === 'cook' || id === 'attendant') {
      hire(id);
      on.built({ role: id });
    }
    // (an upgrade swaps every machine of its line)
    const up = ({ steam: 'rice', smoke: 'fish', shelves: 'mush' } as const)[
      id as 'steam' | 'smoke' | 'shelves'
    ];
    if (up) {
      upgradeLine(up);
      on.built({ line: up, all: true });
    }
    if (id === 'slide' || id === 'fastslide') {
      if (id === 'slide') buySlide();
      else buyFastSlide();
      on.built({ slide: true });
    }
    if (id === 'mama') buyMama();
    if (id === 'hall') buyHall();
    if (id === 'tier1' || id === 'tier2' || id === 'tier3') {
      const n = Number(id.slice(4));
      setTier(n);
      hooks.venue(n);
      on.built({ tier: n });
    }
  }
  /** Puts a cellar tile in line with the cellar: a line's tile at its next machine's price, or gone once it has six;
   *  the rest bought or not as the cellar says (after loading a save). */
  function syncRingTile(t: ShopTile) {
    const F = system.F;
    if (t.line) {
      const full = F.lines[t.line].n >= MAX_MACHINES;
      t.done = full;
      if (!full) {
        const c = machineCost(t.line) * CHIP;
        if (c !== t.cost) {
          t.cost = c;
          t.paid = Math.min(t.paid, c - 1);
        }
      }
      if (t.done || t.paid >= t.cost) t.paid = 0;
    } else if (!t.gold) {
      const id = t.id;
      t.done =
        id === 'washer' || id === 'salter' || id === 'picker' || id === 'cook' || id === 'attendant'
          ? !!F.hires[id]
          : id === 'steam'
            ? F.lines.rice.up === 1
            : id === 'smoke'
              ? F.lines.fish.up === 1
              : id === 'shelves'
                ? F.lines.mush.up === 1
                : id === 'slide'
                  ? F.slide
                  : id === 'fastslide'
                    ? F.fast
                    : id === 'mama'
                      ? F.mama
                      : id === 'hall'
                        ? F.hall
                        : id.startsWith('tier')
                          ? F.tier >= Number(id.slice(4))
                          : t.done;
    }
  }
  return { ringUnlock, syncRingTile };
}
