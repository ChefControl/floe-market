// How the drawing sees the game: to read and to hand to a command, never to change.
import type { BlackjackRound, Card, Shoe } from './ecs/blackjack';
import type { Moves } from './ecs/rounds';

// A list, set or map that can be read, and still handed to a command, but not changed here: nothing is of type `never`.
interface SeenList<Item> extends Array<Item> {
    readonly [place: number]: Item;
    readonly length:          number;
    push:                     (this: never, ...items: Item[]) => number;
    unshift:                  (this: never, ...items: Item[]) => number;
    pop:                      (this: never) => Item | undefined;
    shift:                    (this: never) => Item | undefined;
    splice:                   (this: never, start: number, count?: number) => Item[];
    sort:                     (this: never) => this;
    reverse:                  (this: never) => Item[];
    fill:                     (this: never, value: Item) => this;
    copyWithin:               (this: never, target: number, start: number) => this;
}

interface SeenSet<Item> extends Set<Item> {
    add:    (this: never, item: Item) => this;
    delete: (this: never, item: Item) => boolean;
    clear:  (this: never) => void;
}

interface SeenMap<Key, Value> extends Map<Key, Value> {
    set:    (this: never, key: Key, value: Value) => this;
    delete: (this: never, key: Key) => boolean;
    clear:  (this: never) => void;
}

interface SeenShoe extends Shoe {
    readonly due: Shoe['due'];
    shuffle:      (this: never) => void;
    cut:          (this: never, at: number) => number;
    draw:         (this: never) => Card;
    roundOver:    (this: never) => void;
}

interface SeenRound extends BlackjackRound {
    readonly phase:  BlackjackRound['phase'];
    readonly active: number;
    afterDeal:       (this: never, cash: number) => Moves;
    answer:          (this: never, how: { yes: boolean }) => Moves;
    hit:             (this: never) => Moves;
    stand:           (this: never) => Moves;
    double:          (this: never, cash: number) => Moves;
    split:           (this: never, cash: number) => Moves;
    walkAway:        (this: never) => Moves;
    settle:          (this: never) => Moves;
}

// The game as the drawing sees it: it may read everything and listen (`watch`), but only the rules change it.
export type Seen<Part> = Part extends (...given: never[]) => unknown ? Part
    : Part extends Shoe ? SeenShoe
    : Part extends BlackjackRound ? SeenRound
    : Part extends Set<infer Item> ? SeenSet<Item>
    : Part extends Map<infer Key, infer Value> ? SeenMap<Key, Value>
    : Part extends unknown[] ? SeenItems<Part>
    : Part extends object ? { readonly [Name in keyof Part]: Name extends 'watch' ? Part[Name] : Seen<Part[Name]> }
    : Part;

// A list of a fixed length stays one.
type SeenItems<Part extends unknown[]> = number extends Part['length'] ? SeenList<Seen<Part[number]>> : { [Place in keyof Part]: Seen<Part[Place]> };
