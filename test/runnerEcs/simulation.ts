// No game bootstrap or renderer. Movement arrives on demand, but cargo takes a quarter second to land.
import { createCrew, type Counts, type Stock, type World } from '../../src/runnerEcs/index.ts';

export function simulation() {
  const bin = (cap: number): Counts => ({ cap, n: 0, incoming: 0 });
  const bins: Record<Stock, Counts> = {
    0: bin(8), 1: bin(8), 2: bin(8), pile: bin(54), stack: bin(40),
    tray: bin(48), pot: bin(48), counter: bin(48), sled: bin(48),
  };
  const flights: { bin: Counts; age: number }[] = [];
  const point = () => ({ x: 0, z: 0 });
  const world: World = {
    restaurant: () => true, farmer: () => true, boost: () => 1, enabled: () => true,
    stock: key => bins[key], point, route: () => [point()], bound: () => true,
    move: () => true, setSpeed() {}, face() {}, finish() {},
    transfer(from, to) {
      const source = bins[from];
      if (source.n <= source.incoming) throw new Error('Took cargo before it landed');
      if (to !== 'discard') {
        const dest = bins[to];
        if (dest.n >= dest.cap) throw new Error('Overfilled ' + to);
        dest.n++; dest.incoming++;
        flights.push({ bin: dest, age: 0 });
      }
      source.n--;
    },
  };
  const crew = createCrew(world);
  function tick(dt = 1 / 60) {
    crew.step(dt);
    for (const f of flights) f.age += dt;
    while (flights.length && flights[0].age >= 0.25) flights.shift()!.bin.incoming--;
  }
  return { bins, world, crew, tick };
}
