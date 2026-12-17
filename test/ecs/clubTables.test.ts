// The Undertow's tables and its bar in the simulation alone, with nothing to draw them.
import { beforeEach, describe, expect, it } from 'vitest';
import { setFight } from '../../src/ecs/cellar';
import { BOSSES, CHIP } from '../../src/ecs/cellarNumbers';
import { BOOTH_PADS, DRINK_PAD, GUS, LADDER_FOOT, type Booth, type Pad } from '../../src/ecs/cellarPlan';
import { canFix, dealMonte, deskOf, DRINKS, GUS_DRINK, limitOf, orderDrink, payForFix, pickMonte, roundsLeft, treatGus } from '../../src/ecs/clubTables';
import { blank } from '../../src/ecs/fightRecord';
import { createGame, type Game } from '../../src/ecs/game';
import { borrow, canRepay, maxLoan, payBack, repay, stakeOf } from '../../src/ecs/loan';
import { ROUNDS, WIN } from '../../src/ecs/monte';
import { fixFee } from '../../src/ecs/rush';
import { sitDown } from '../../src/ecs/seats';
import { IDLE } from './idle';

const TICK  = 1 / 60;
const PURSE = 10_000;

let game: Game;

beforeEach(() =>
{
    game = createGame(() => 0.5);
    game.places.stage.n = 3;
    game.places.level.down = true;
    const fight = { ...blank(), beaten: 2, practice: false, quiet: true };
    Object.assign(fight.den, { book: true, way: true, door: true, met: { eddie: true, harry: true, tommy: true } });
    setFight(game.cellar, fight);
    Object.assign(game.player, LADDER_FOOT);
    game.wallet.money = PURSE * CHIP;
});

const club  = () => game.club;
const chips = () => game.wallet.money / CHIP;

function run(seconds: number)
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, IDLE);
    }
}

function sitAt({ x, z }: Pad)
{
    Object.assign(game.player, { x, z });
    run(0.5);
}

const goTo = (booth: Booth) => sitAt(BOOTH_PADS[booth]);

function playTommy()
{
    goTo('tommy');
    sitDown(club().seats.tommy);
    run(0.1);
}

describe("Tommy's table", () =>
{
    it('takes the stake, deals, waits for a card to be picked, and pays a find once', () =>
    {
        goTo('tommy');
        const stake = 10 * CHIP;
        expect(dealMonte(club(), stake)).toBe(false); // asked to play, and no answer yet
        playTommy();
        expect(dealMonte(club(), stake)).toBe(true);
        expect(chips()).toBe(PURSE - 10);
        expect(pickMonte(club(), 1)).toBe(false);
        expect(dealMonte(club(), stake)).toBe(false);
        run(20);
        expect(club().monte!.phase).toBe('pick');
        expect(pickMonte(club(), club().monte!.round.queen)).toBe(true);
        expect(pickMonte(club(), club().monte!.round.queen)).toBe(false);
        run(2);
        expect(club().monte).toBe(null);
        expect(chips()).toBeCloseTo(PURSE - 10 + 10 * WIN);
        expect(roundsLeft(club())).toBe(ROUNDS - 1);
    });

    it('keeps the stake of somebody who walks off, after a moment to come back in', () =>
    {
        let ending = '';

        club().watch.over = (_, how) =>
        {
            ending = how;
        };

        playTommy();
        dealMonte(club(), 10 * CHIP);
        Object.assign(game.player, LADDER_FOOT);
        run(1);
        expect(club().monte).not.toBe(null);
        run(15);
        expect(club().monte).toBe(null);
        expect(ending).toBe('walked');
        expect(chips()).toBe(PURSE - 10);
    });

    it('has a limit, and so many rounds to a fight', () =>
    {
        playTommy();
        expect(limitOf(club())).toBe(BOSSES[2].stake * CHIP);
        expect(dealMonte(club(), limitOf(club()) + CHIP)).toBe(false);

        for (let i = 0; i < ROUNDS; i++)
        {
            expect(dealMonte(club(), CHIP)).toBe(true);
            run(20);
            pickMonte(club(), 0);
            run(2);
        }

        expect(dealMonte(club(), CHIP)).toBe(false);
        game.cellar.fight.bout.n++;
        expect(dealMonte(club(), CHIP)).toBe(true);
    });
});

describe("Harry's desk", () =>
{
    const desk = () => deskOf(club());

    it('lends by the stake they walked in on, whatever happens upstairs meanwhile', () =>
    {
        goTo('harry');
        const stake = stakeOf(desk());
        expect(stake).toBe(BOSSES[2].stake);
        game.cellar.fight.beaten++;
        run(1);
        expect(stakeOf(desk())).toBe(stake);
        sitAt({ ...LADDER_FOOT, r: 0 });
        goTo('harry');
        expect(stakeOf(desk())).toBe(BOSSES[3].stake);
    });

    it('is paid back with his share on top, all at once, before he lends again', () =>
    {
        expect(borrow(desk(), maxLoan(desk()))).toBe(0); // from across the cellar
        goTo('harry');
        const most = maxLoan(desk());
        expect(borrow(desk(), most + 1)).toBe(0);
        expect(borrow(desk(), most)).toBe(most);
        expect(chips()).toBe(PURSE + most);
        expect(borrow(desk(), most)).toBe(0);
        game.wallet.money = (payBack(most) - 1) * CHIP;
        expect(canRepay(desk())).toBe(false);
        expect(repay(desk())).toBe(0);
        game.wallet.money = payBack(most) * CHIP;
        expect(repay(desk())).toBe(payBack(most));
        expect(chips()).toBe(0);
        expect(borrow(desk(), most)).toBe(most);
    });
});

describe("Eddie's room", () =>
{
    it('takes his fee once for a fight, and settles there and then whether he will be caught', () =>
    {
        const fee = fixFee(BOSSES[2], 1);
        expect(payForFix(club(), 1, () => 0)).toBe(false); // from across the cellar
        goTo('eddie');
        expect(payForFix(club(), 1, () => 0)).toBe(true);
        expect(chips()).toBe(PURSE - fee);
        expect(game.cellar.fight.den.eddie).toMatchObject({ cut: 1, caught: true });
        expect(payForFix(club(), 1, () => 0.99)).toBe(false);
        expect(chips()).toBe(PURSE - fee);
    });

    it('does nothing for somebody who cannot pay', () =>
    {
        goTo('eddie');
        game.wallet.money = (fixFee(BOSSES[2], 1) - 1) * CHIP;
        expect(canFix(club(), 1)).toBe(false);
        expect(payForFix(club(), 1)).toBe(false);
        expect(game.cellar.fight.den.eddie.cut).toBe(0);
    });
});

describe('the bar', () =>
{
    it('pours one drink at a time: the special goes to their legs, the tonic clears the head', () =>
    {
        sitAt(DRINK_PAD);
        expect(orderDrink(club(), 'house')).toBe(true);
        expect(orderDrink(club(), 'tonic')).toBe(false);
        expect(chips()).toBe(PURSE - DRINKS.house.cost);
        run(2);
        expect(game.player.tipsy.left).toBeGreaterThan(5);
        expect(orderDrink(club(), 'tonic')).toBe(true);
        run(2);
        expect(game.player.tipsy.left).toBe(0);
    });

    it('serves nobody who cannot pay, or who is not there', () =>
    {
        expect(orderDrink(club(), 'tonic')).toBe(false);
        expect(treatGus(club())).toBe(false);
        sitAt(DRINK_PAD);
        game.wallet.money = 0;
        expect(orderDrink(club(), 'tonic')).toBe(false);
        expect(treatGus(club())).toBe(false);
        Object.assign(game.player, { x: GUS.x, z: GUS.z + 0.6 });
        game.wallet.money = GUS_DRINK * CHIP;
        expect(treatGus(club())).toBe(true);
        expect(chips()).toBe(0);
    });
});
