import { Vector3 } from 'three';
import { decal, drawPad } from './decals';
import { level, stage, type StageN } from './layout';
import { player } from './player';
import type { Moves } from './round';
import { clack } from './sfx';
import { info, panel as kitPanel, state, usable, type State } from './uiKit';
import { d2xz, FY, type XZ } from './util';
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
const REACH                               = 0.95;
// Visits to the boat: it goes up each time the player steps off it, so each game greets them once a visit.
export const visits = { n: 0 };
export const losses = { down: 0 };

export function tally(moves: Moves)
{
    losses.down = Math.max(0, losses.down + (moves.take ?? 0) - (moves.pay ?? 0));
}

export interface Seat { at: Vector3; from: Vector3; wide: number; tall: number }
// Seconds a round waits for a player who stepped off its pad mid-play, before it's played out without them.
export const GRACE = 10;

export function gamePad(
    { at, icon, panel, height, view, here = () => !level.down, reach = REACH }: { at: XZ & { y?: number }; icon: string; panel: HTMLElement; height: {
        opened(): void; closed(): void; greet(): void; live(): boolean; say(text: string): void; away: string; ask?: HTMLElement;
        info?: { who: string; lines: readonly string[] };
    }; view: Seat; here?: () => boolean; reach?: number },
)
{
    const decal2 = decal(1.9, (context, width2, ht) => drawPad({ context, width: width2, height: ht, icon }));
    decal2.mesh.position.set(at.x, (at.y ?? FY) + 0.01, at.z);
    decal2.mesh.visible = false;
    const card  = kitPanel(panel, { place: 'card', skin: 'casino' });
    const ask   = height.ask ? kitPanel(height.ask, { place: 'card', skin: 'casino' }) : null;
    const about = height.info ? info(panel, `What ${height.info.who} does`, height.info.lines) : null;

    let enabled = false;
    let open    = false;
    let greeted = -1;
    let wait    = 0;
    let playing = !ask;
    height.ask?.querySelector<HTMLButtonElement>('.k-main')?.addEventListener('click', () =>
    {
        playing = true;
        height.ask!.hidden = true;
        clack();
    });

    return {

        mark: decal2.mesh,
        enable()
        {
            enabled = true;
            decal2.mesh.visible = true;
        },
        upd(dt: number)
        {
            if (!enabled)
            {
                return false;
            }

            const on = here() && d2xz(player.g.position, at) < reach * reach;

            advanceAsk();

            const near = card.near(on && playing);

            if (near !== open)
            {
                open = near;
                panel.hidden = !open;

                const advanceVisits = () =>
                {
                    if (!open)
                    {
                        about?.show(false);
                    }

                    if (open)
                    {
                        seated = { ...view, panel };
                    }
                    else if (seated?.panel === panel)
                    {
                        seated = null;
                    }

                    if (open)
                    {
                        const back = wait > 0;
                        wait = 0;
                        height.opened();

                        if (greeted !== visits.n)
                        {
                            greeted = visits.n;
                            height.greet();
                        }
                        else if (back)
                        {
                            height.say('Welcome back!');
                        }
                    }
                    else if (height.live())
                    {
                        wait = GRACE;
                        height.say(height.away);
                    }
                    else
                    {
                        height.closed();
                    }
                };

                advanceVisits();
            }
            else if (wait > 0 && (!height.live() || (wait -= dt) <= 0))
            {
                wait = 0;
                height.closed();
            }

            return open;

            function advanceAsk()
            {
                if (ask)
                {
                    if (!on)
                    {
                        playing = false;
                    }
                    else if (wait > 0)
                    {
                        playing = true;
                    }

                    const asking = ask.near(on && !playing);

                    if (asking !== !height.ask!.hidden)
                    {
                        height.ask!.hidden = !asking;
                    }
                }
            }
        },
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

export function takeSeat(view: Seat, panel: HTMLElement)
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
