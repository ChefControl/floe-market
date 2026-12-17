// The casino's games in the simulation alone, with no table, panel or button.
import { beforeEach, describe, expect, it } from 'vitest';
import { Shoe, type Card } from '../../src/ecs/blackjack';
import { dealHand, hit, isPlaying, split, stand } from '../../src/ecs/blackjackTable';
import { cutShoe } from '../../src/ecs/blackjackShuffle';
import { SAIL } from '../../src/ecs/casinoBoat';
import { GAMES } from '../../src/ecs/floorPlan';
import { createGame, type Game } from '../../src/ecs/game';
import { give } from '../../src/ecs/purchase';
import { spinWheel, SPIN_TIME } from '../../src/ecs/roulette';
import { saveGame } from '../../src/ecs/save';
import { GRACE } from '../../src/ecs/seats';
import { pullLever, REEL } from '../../src/ecs/slots';
import { upgradeOf } from '../../src/ecs/upgrades';
import { IDLE } from './idle';

const TICK = 1 / 60;
// The reels' only seven is the ninth of twenty.
const THREE_SEVENS = 8.5 / REEL.length;
const FULL         = Array.from({ length: 80 }, (): Card => ({ rank: 5, suit: '♣' }));

let game: Game;
let luck: number;

beforeEach(() =>
{
    luck = 0.5;
    game = createGame(() => luck);
    game.wallet.money = 1000;

    for (const id of ['roulette', 'blackjack', 'slots'] as const)
    {
        give(game, upgradeOf(game.upgrades, id), { silent: true });
    }
});

function run(seconds: number, input: Partial<typeof IDLE> = {})
{
    for (let i = 0; i < Math.round(seconds / TICK); i++)
    {
        game.tick(TICK, { ...IDLE, ...input });
    }
}

function sitAt(name: keyof typeof GAMES)
{
    Object.assign(game.player, GAMES[name]);
    run(TICK);
    game.casino[name].seat.playing = true;
    run(TICK);
    expect(game.casino[name].seat.taken).toBe(true);
}

function stepOff()
{
    game.player.x += 1.4;
    run(TICK);
}

const deal = (...ranks: number[]) =>
{
    game.casino.blackjack.shoe = Shoe.of([...ranks.map((rank): Card => ({ rank, suit: '♠' })), ...FULL], () => luck);
    dealHand(game.casino, 100);
};

const money = () => [game.wallet.money, game.wallet.inFlight];

it('deals no cards, and takes no bet, from somebody who is not sitting there', () =>
{
    deal(10, 9, 8, 7);
    expect([isPlaying(game.casino.blackjack), ...money()]).toEqual([false, 1000, 0]);
});

describe('a spin', () =>
{
    it('takes the stake, owes the win at once, and pays it once when the wheel stops', () =>
    {
        sitAt('roulette');
        luck = 1.5 / 37; // 32, red
        spinWheel(game.casino, { bet: 'red', stake: 100 });
        expect(money()).toEqual([900, 200]);
        expect(spinWheel(game.casino, { bet: 'red', stake: 100 })).toBeNull();
        run(SPIN_TIME - 0.1);
        expect(money()).toEqual([900, 200]);
        run(0.2);
        expect(money()).toEqual([1100, 0]);
        run(20);
        expect(money()).toEqual([1100, 0]);
    });

    it('waits while they are down in the cellar, and still pays only once', () =>
    {
        sitAt('roulette');
        luck = 1.5 / 37;
        spinWheel(game.casino, { bet: 'red', stake: 100 });
        run(1);
        game.places.stage.n = 3;
        game.places.level.down = true;
        run(60);
        expect(money()).toEqual([900, 200]);
        game.places.level.down = false;
        run(SPIN_TIME);
        expect(money()).toEqual([1100, 0]);
    });

    it('keeps count of what they are down, which a win takes back off', () =>
    {
        const { losses } = game.casino.account;
        sitAt('roulette');
        luck = 0; // green
        spinWheel(game.casino, { bet: 'red', stake: 100 });
        run(6);
        expect([losses.down, ...money()]).toEqual([100, 900, 0]);
        luck = 1.5 / 37;
        spinWheel(game.casino, { bet: 'red', stake: 50 });
        run(6);
        expect([losses.down, ...money()]).toEqual([50, 950, 0]);
    });

    it('three lemons pay ten times the stake, once the last reel has stopped', () =>
    {
        sitAt('slots');
        pullLever(game.casino, 100);
        run(1.7);
        expect(money()).toEqual([900, 1000]);
        run(0.2);
        expect(money()).toEqual([1900, 0]);
    });
});

describe('a save in the middle of a round', () =>
{
    const savedMoney = () => saveGame(game, { savedAt: 0, look: null }).money;

    it('has the win of a wheel that is still spinning', () =>
    {
        sitAt('roulette');
        luck = 1.5 / 37; // 32, red
        spinWheel(game.casino, { bet: 'red', stake: 100 });
        expect([game.wallet.money, savedMoney()]).toEqual([900, 1100]);
        stepOff();
        run(1);
        expect(savedMoney()).toBe(1100);
        run(SPIN_TIME);
        expect(money()).toEqual([1100, 0]);
    });

    it('has the jackpot of a machine that is still turning, even for who has stepped off', () =>
    {
        sitAt('slots');
        luck = THREE_SEVENS;
        pullLever(game.casino, 100);
        const won = savedMoney();
        expect(won).toBe(10_900);
        stepOff();
        run(0.5);
        expect(savedMoney()).toBe(won);
        run(5);
        expect(money()).toEqual([won, 0]);
    });

    it('has what standing on the hand would win', () =>
    {
        sitAt('blackjack');
        deal(10, 10, 9, 7); // 19 against 17
        expect([game.wallet.money, savedMoney()]).toEqual([900, 1100]);
        run(4);
        stand(game.casino);
        expect(savedMoney()).toBe(1100);
    });
});

it('a pair split in two is pulled apart first, and then each half gets a card', () =>
{
    const dealtTo: unknown[] = [];
    sitAt('blackjack');
    deal(8, 10, 8, 7, 3, 10);
    run(4);

    game.casino.blackjack.watch.beat = beat =>
    {
        if (beat.does === 'card')
        {
            dealtTo.push(beat.hand);
        }
    };

    game.casino.blackjack.watch.splitUp = () => dealtTo.push('pulled apart');
    split(game.casino);
    expect(game.wallet.money).toBe(800);
    run(0.45);
    expect(dealtTo).toEqual(['pulled apart']);
    run(0.1);
    expect(dealtTo).toEqual(['pulled apart', 0]);
    run(1);
    expect(dealtTo).toEqual(['pulled apart', 0, 1]);
});

describe('a hand left on the table', () =>
{
    it('waits ten seconds, then stands and pays out, once', () =>
    {
        sitAt('blackjack');
        deal(10, 6, 10, 10, 10); // 20 against 16, which draws a ten
        run(4);
        expect(money()).toEqual([900, 200]);
        stepOff();
        run(GRACE - 0.2);
        expect(isPlaying(game.casino.blackjack)).toBe(true);
        run(0.3);
        expect([isPlaying(game.casino.blackjack), ...money()]).toEqual([false, 1100, 0]);
        run(30);
        expect(money()).toEqual([1100, 0]);
    });

    it('is theirs to play on when they come back in time, without being asked again', () =>
    {
        sitAt('blackjack');
        deal(5, 10, 5, 9, 10); // 10 against 19
        run(4);
        stepOff();
        run(5);
        Object.assign(game.player, GAMES.blackjack);
        run(0.1);
        expect(game.casino.blackjack.seat.taken).toBe(true);
        run(2);
        hit(game.casino);
        run(1);
        stand(game.casino);
        run(5);
        expect(money()).toEqual([1100, 0]);
    });

    it('turns down the insurance for them', () =>
    {
        sitAt('blackjack');
        deal(10, 1, 9, 10); // the dealer has blackjack
        run(4);
        expect(game.casino.blackjack.round!.phase).toBe('ask');
        stepOff();
        run(GRACE + 0.1);
        expect([game.casino.blackjack.round!.insurance, ...money()]).toEqual([0, 900, 0]);
    });
});

describe('the yacht', () =>
{
    const FULL_SAIL = SAIL.in + SAIL.alongside + SAIL.gangway;

    function buyTicket(how = { silent: false })
    {
        game = createGame(() => luck);
        give(game, upgradeOf(game.upgrades, 'roulette'), how);
    }

    const isMoored = () => game.places.casinoBoat.docked;

    it('sails in before anybody can board', () =>
    {
        buyTicket();
        run(FULL_SAIL - 0.1);
        expect(isMoored()).toBe(false);
        run(0.2);
        expect(isMoored()).toBe(true);
    });

    it('is there at once for who would rather have less motion, and in a loaded game', () =>
    {
        buyTicket();
        run(TICK, { hurry: () => true });
        expect(isMoored()).toBe(true);
        buyTicket({ silent: true });
        expect(isMoored()).toBe(true);
    });

    it('is in at once when the stage changes round it', () =>
    {
        buyTicket();
        run(2);
        expect(isMoored()).toBe(false);
        give(game, upgradeOf(game.upgrades, 'sushi'));
        run(0.1);
        expect(isMoored()).toBe(true);
    });

    it('waits at sea while they are down in the cellar', () =>
    {
        buyTicket();
        game.places.stage.n = 3;
        game.places.level.down = true;
        run(FULL_SAIL + 5);
        expect(isMoored()).toBe(false);
    });
});

describe('the shoe', () =>
{
    it('is shuffled for whoever sits down, cut where they say, and then dealt from', () =>
    {
        const { blackjack } = game.casino;
        sitAt('blackjack');
        dealHand(game.casino, 100);
        expect(isPlaying(blackjack)).toBe(false);
        run(7);
        expect(blackjack.shuffle?.phase).toBe('cut');
        run(60);
        expect(blackjack.shuffle?.phase).toBe('cut');
        const before = blackjack.shoe.left;
        cutShoe(blackjack, 100);
        dealHand(game.casino, 100);
        expect(isPlaying(blackjack)).toBe(false);
        run(3.5);
        expect(blackjack.shuffle).toBe(null);
        expect(blackjack.shoe.left).toEqual([...before.slice(-100), ...before.slice(0, -100)].slice(0, -1));
        dealHand(game.casino, 100);
        expect(isPlaying(blackjack)).toBe(true);
    });

    it('is cut by the dealer and ready when they walk off for good', () =>
    {
        const { blackjack } = game.casino;
        sitAt('blackjack');
        run(3);
        stepOff();
        run(GRACE - 0.5);
        expect(blackjack.shuffle).not.toBe(null);
        run(1);
        expect([blackjack.shuffle, blackjack.shoe.due, blackjack.shoe.left.length]).toEqual([null, null, 311]);
    });

    it('waits for somebody with money', () =>
    {
        sitAt('blackjack');
        game.wallet.money = 0;
        run(20);
        expect(game.casino.blackjack.shuffle).toBe(null);
        game.wallet.money = 5;
        run(0.5);
        expect(game.casino.blackjack.shuffle?.phase).toBe('shuffle');
    });

    it('is shuffled again once its cut card comes out, after the round and a look at the card', () =>
    {
        const { blackjack } = game.casino;
        sitAt('blackjack');
        blackjack.shoe = Shoe.of([10, 10, 9, 7].map((rank): Card => ({ rank, suit: '♠' })).concat(FULL.slice(0, 50)), () => luck);
        dealHand(game.casino, 100);
        run(4);
        stand(game.casino);
        run(0.5);
        expect([isPlaying(blackjack), blackjack.shuffle]).toEqual([true, null]);
        run(3.5);
        expect([isPlaying(blackjack), blackjack.shoe.due, blackjack.shuffle]).toEqual([false, 'out', null]);
        run(3);
        expect(blackjack.shuffle?.phase).toBe('shuffle');
    });
});

it('a game that does not play at its card stops nothing: the round ends by itself', () =>
{
    sitAt('blackjack');
    deal(10, 10, 10, 7);
    run(4);
    game.casino.blackjack.seat.watch.card = () => false;
    run(GRACE + 1);
    expect([isPlaying(game.casino.blackjack), ...money()]).toEqual([false, 1100, 0]);
});

it('greets them once a visit', () =>
{
    const greeted: boolean[] = [];
    game.casino.slots.seat.watch.sat = ({ first }) => greeted.push(first);
    sitAt('slots');
    stepOff();
    sitAt('slots');
    Object.assign(game.player, { x: 0, z: 0 });
    run(TICK);
    sitAt('slots');
    expect(greeted).toEqual([true, false, true]);
});
