import { Vector3 } from 'three';
import { decal, drawPad } from './decals';
import { stage, type StageN } from './layout';
import { simulation } from './simulation';
import { newSeat, sitDown, updSeat, type Seat } from './ecs/seats';
import { clack } from './sfx';
import { info, panel as kitPanel, state, usable, type State } from './uiKit';
import { FY, type XZ } from './util';
import { wallet } from './wallet';
import type { Seated } from './casinoKit';

export const casinoStakesState = {
    get seated()
    {
        return seated;
    },
};
const CHIP_LABEL_VALUE_LIMIT              = 1000;
export const TABLE_VIEW_SEAT_K_THRESHOLD  = 0.001;
export const EASE_IN_OUT_FACTOR_THRESHOLD = 0.5;
export const SETTLE_TWEENS_STEP_COUNT     = 50;
export const SIDE_STEP_COUNT              = 6;
export const CHIP_STACK_KINDS_LENGTH      = 12;
export const { losses }                   = simulation.casino.account;
export const { visits }                   = simulation.casino;

// Where the camera sits while they play.
export interface TableView { at: Vector3; from: Vector3; wide: number; tall: number }
interface Game {
    opened(): void;
    greet(): void;
    say(text: string): void;
    away:  string;
    ask?:  HTMLElement;
    info?: { who: string; lines: readonly string[] };
}

// The pad and the card of a game. Who sits there, and for how long a round waits, is decided in src/ecs/seats.ts.
export function gamePad({ seat, at, icon, panel, game, view }: { seat: Seat; at: XZ & { y?: number }; icon: string; panel: HTMLElement; game: Game; view: TableView })
{
    const decal2 = decal(1.9, (context, width2, ht) => drawPad({ context, width: width2, height: ht, icon }));
    decal2.mesh.position.set(at.x, (at.y ?? FY) + 0.01, at.z);
    decal2.mesh.visible = false;
    const card  = kitPanel(panel, { place: 'card', skin: 'casino' });
    const about = game.info ? info(panel, `What ${game.info.who} does`, game.info.lines) : null;
    seat.watch.card = wanted => card.near(wanted);

    if (game.ask)
    {
        askFirst(seat, game.ask);
    }

    seat.watch.sat = ({ first, back }) =>
    {
        panel.hidden = false;
        seated = { ...view, panel };
        game.opened();

        if (first)
        {
            game.greet();
        }
        else if (back)
        {
            game.say('Welcome back!');
        }
    };

    seat.watch.gotUp = () =>
    {
        panel.hidden = true;
        about?.show(false);

        if (seated?.panel === panel)
        {
            seated = null;
        }
    };

    seat.watch.missed = () => game.say(game.away);

    return {
        mark: decal2.mesh,
        enable()
        {
            decal2.mesh.visible = true;
        },
    };
}

interface Booth extends Game {
    closed(): void;
    live(): boolean;
}

// The same for the booths and the bar down in the club, whose own work hasn't moved to src/ecs.
export function boothPad({ at, icon, panel, game, view, here, reach }: { at: XZ; icon: string; panel: HTMLElement; game: Booth; view: TableView; here: () => boolean; reach?: number })
{
    const seat = newSeat({ at, reach, here, asks: !!game.ask, isLive: () => game.live(), finish: () => game.closed() });
    seat.open = true;

    return {
        ...gamePad({ seat, at, icon, panel, game, view }),
        upd(dt: number)
        {
            updSeat(seat, { player: simulation.player, visit: visits.n }, dt);

            return seat.taken;
        },
    };
}

function askFirst(seat: Seat, ask: HTMLElement)
{
    const card = kitPanel(ask, { place: 'card', skin: 'casino' });
    ask.querySelector<HTMLButtonElement>('.k-main')?.addEventListener('click', () =>
    {
        sitDown(seat);
        ask.hidden = true;
        clack();
    });

    seat.watch.question = asking =>
    {
        const hidden = !card.near(asking);

        if (hidden !== ask.hidden)
        {
            ask.hidden = hidden;
        }
    };
}

// The chips for each stage: each earns about ten times as much as the one before, so its chips are ten times bigger.
export const CHIPS: Record<StageN, number[]> = { 1: [5, 25, 100, 500], 2: [50, 250, 1000, 5000], 3: [500, 2500, 10_000, 50_000] };
const chipLabel                              = (value2: number) => value2 >= CHIP_LABEL_VALUE_LIMIT ? `$${value2 / 1000}k` : `$${value2}`;

export interface StakeRules {
    chips(): number[]; limit(): number; chip(value2: number): string; label(value2: number): string;

    hideOver?: boolean;
}
const BOAT: StakeRules = {
    chips: () => CHIPS[stage.n], limit: () => Infinity, chip: chipLabel, label: value2 => '$' + value2.toLocaleString('en-US'),
};
export const HOLD = { wait: 400, first: 180, fastest: 45 };
const HOLD_KEY    = 'floe-market-hold-undo';

export const holdTip = { learnt: (() =>
{
    try
    {
        return localStorage.getItem(HOLD_KEY) === '1';
    }
    catch
    {
        return false;
    }
})() };

export function forgetHold()
{
    holdTip.learnt = false;

    try
    {
        localStorage.removeItem(HOLD_KEY);
    }
    catch
    {
        // nothing kept
    }
}

interface Down { pile: number[]; all: boolean }

export class Stakes
{

    pile = [0, 1, 0, 0];
    // All in: everything the player has, instead of the pile.
    all = false;

    private past: Down[] = [{ pile: [0, 0, 0, 0], all: false }];

    private held: HTMLButtonElement | null = null;
    private timer = 0;

    private owed: HTMLButtonElement | null = null;

    private rules:  StakeRules;
    private picked: () => void;
    private busy:   () => boolean;
    readonly el:    HTMLElement;
    constructor({ el, busy, picked, rules = BOAT }: { el: HTMLElement; busy: () => boolean; picked: () => void; rules?: StakeRules })
    {
        this.rules = rules;
        this.picked = picked;
        this.busy = busy;
        this.el = el;

        el.addEventListener('pointerdown', event =>
        {
            const second = this.button(event);
            this.owed = null;

            if (!second || second.dataset.stake === 'all' || !usable(second) || busy())
            {
                return;
            }

            this.release();
            this.held = this.owed = second;

            try
            {
                second.setPointerCapture(event.pointerId);
            }
            catch
            {
                // pointer already gone
            }

            this.press(second);
            this.repeat(second, HOLD.wait, HOLD.first);
        });
        // Undo's key held down, as with a finger (uiKit.ts)
        el.addEventListener('k-hold', event =>
        {
            const second = this.button(event);

            if (second?.dataset.stake === 'undo' && usable(second) && !busy())
            {
                this.clear();
            }
        });

        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'])
        {
            el.addEventListener(ev, () => this.release());
        }

        // a long press shouldn't bring up the browser's menu
        el.addEventListener('contextmenu', event =>
        {
            if (this.button(event))
            {
                event.preventDefault();
            }
        });

        el.addEventListener('click', event =>
        {
            const second = this.button(event);

            if (second && second === this.owed && (event as MouseEvent).detail > 0)
            {
                this.owed = null;

                return;
            }

            if (second && !busy())
            {
                this.press(second);
            }
        });
    }

    private button(event: Event)
    {
        return (event.target as HTMLElement).closest<HTMLButtonElement>('[data-stake]');
    }

    private press(second: HTMLButtonElement)
    {
        const value2 = second.dataset.stake!;

        if (value2 === 'undo')
        {
            const last = this.past.pop();

            if (!last)
            {
                return;
            }

            this.pile = last.pile;
            this.all = last.all;
        }
        else
        {
            if (value2 === 'all' && this.all)
            {
                return;
            }

            this.past.push({ pile: [...this.pile], all: this.all });

            // all in starts from nothing, and so does a chip after all in
            if (value2 === 'all' || this.all)
            {
                this.all = value2 === 'all';
                this.pile = [0, 0, 0, 0];
            }

            if (value2 !== 'all')
            {
                this.pile[Number(value2)]++;
            }
        }

        this.picked();
    }

    private clear()
    {
        this.past = [];
        this.pile = [0, 0, 0, 0];
        this.all = false;
        clack();

        if (!holdTip.learnt)
        {
            holdTip.learnt = true;

            try
            {
                localStorage.setItem(HOLD_KEY, '1');
            }
            catch
            {
                // kept for this visit
            }
        }

        this.picked();
    }

    private repeat(second: HTMLButtonElement, wait: number, every: number)
    {
        this.timer = window.setTimeout(() =>
        {
            if (this.held !== second || !usable(second) || this.busy())
            {
                return;
            }

            if (second.dataset.stake === 'undo')
            {
                this.clear();

                return;
            }

            this.press(second);
            this.repeat(second, every, Math.max(HOLD.fastest, every * 0.85));
        }, wait);
    }

    private release()
    {
        clearTimeout(this.timer);
        this.held = null;
    }

    get most()
    {
        return Math.min(wallet.money, this.rules.limit());
    }

    get value()
    {
        return this.all ? this.most : this.pile.reduce((total, count, i) => total + count * this.rules.chips()[i], 0);
    }

    get ok()
    {
        return this.value > 0 && this.value <= this.most;
    }
    // The stake to the dollar, never shortened: $10,250 isn't $10.2k when it's made of chips.
    get label()
    {
        return this.rules.label(this.value);
    }

    play({ busy }: { busy: boolean }): State
    {
        if (busy || this.value <= 0)
        {
            return 'busy';
        }

        if (this.value > wallet.money)
        {
            return 'broke';
        }

        return this.value > this.rules.limit() ? 'busy' : 'ok';
    }

    refresh(busy: boolean)
    {
        this.el.querySelectorAll<HTMLButtonElement>('[data-stake]').forEach(second =>
        {
            const value2 = second.dataset.stake!;

            if (value2 === 'all')
            {
                second.setAttribute('aria-pressed', String(this.all));

                const chooseState = (): State =>
                {
                    if (busy)
                    {
                        return 'busy';
                    }

                    if (wallet.money <= 0)
                    {
                        return 'broke';
                    }

                    if (this.most <= 0)
                    {
                        return 'busy';
                    }

                    return 'ok';
                };

                state(second, chooseState());
            }
            else if (value2 === 'undo')
            {
                const state2: State = busy || !this.past.length ? 'busy' : 'ok';
                state(second, state2);

                // (the HOLD tag, till the player's cleared a stake by holding it once; only while there's something to take back)
                if (!holdTip.learnt && state2 === 'ok')
                {
                    second.dataset.hold = 'Hold';
                }
                else
                {
                    delete second.dataset.hold;
                }
            }
            else
            {
                const amount = this.rules.chips()[Number(value2)];
                const count  = this.all ? 0 : this.pile[Number(value2)];
                second.textContent = this.rules.chip(amount);

                const applyAfter = () =>
                {
                    if (count)
                    {
                        second.dataset.n = `×${count}`;
                        second.setAttribute('aria-label', `${this.rules.chip(amount)} ×${count}`);
                    }
                    else
                    {
                        delete second.dataset.n;
                        second.removeAttribute('aria-label');
                    }

                    second.setAttribute('aria-pressed', String(count > 0));
                    const after = (this.all ? 0 : this.value) + amount;

                    const chooseState2 = (): State =>
                    {
                        if (busy)
                        {
                            return 'busy';
                        }

                        if (after > wallet.money)
                        {
                            return 'broke';
                        }

                        if (after > this.rules.limit())
                        {
                            return 'busy';
                        }

                        return 'ok';
                    };

                    state(second, chooseState2());
                    second.hidden = !!this.rules.hideOver && amount > this.rules.limit();
                };

                applyAfter();
            }
        });
    }
}
let seated: Seated | null = null;

export function takeSeat(view: TableView, panel: HTMLElement)
{
    seated = { ...view, panel };
}

export function leaveSeat(panel: HTMLElement)
{
    if (seated?.panel === panel)
    {
        seated = null;
    }
}
