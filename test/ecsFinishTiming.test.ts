import { expect, it } from 'vitest';
import { MOVES, EPIC, PUSH } from '../src/finishers';
import type { FinishMove } from '../src/finishRig';
import authored from '../src/ecs/finishTiming.json' with { type: 'json' };

it('keeps the simulation result times aligned with all rendered finishers', () => {
  function times(move: FinishMove) {
    return { lands: move.lands, hits: move.hits ?? move.lands };
  }
  const result = Object.fromEntries(
    (Object.keys(MOVES) as (keyof typeof MOVES)[]).map((k) => {
      const moves = MOVES[k];
      return [
        k,
        {
          tight: times(moves.tight.anim),
          heavy: times(moves.heavy.anim),
          champTight: times(moves.champTight.anim),
          champGrand: times(moves.champGrand.anim),
          epic: times(EPIC[k]),
        },
      ];
    }),
  );
  expect(result).toEqual(authored);
  expect(PUSH.lands).toBe(2.3);
});
