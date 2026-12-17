// Stars: what a customer leaves, what they add up to, and how many more customers a good rating brings.
import { expect, it } from 'vitest';
import { total } from '../../src/ecs/goods';
import { cashIn } from '../../src/ecs/money';
import { addReview, demandOf, ratingOf, starsFor, WINDOW } from '../../src/ecs/rating';
import { bought } from '../saves';
import { Playing } from './playing';

it('starts at three stars and averages the latest reviews, counting missing ones as three', () =>
{
    const reviews: number[] = [];
    const fill              = (stars: number) => Array.from({ length: WINDOW }).forEach(() => addReview(reviews, stars));
    expect([ratingOf(reviews), demandOf(reviews)]).toEqual([3, 1]);
    addReview(reviews, 5);
    expect(ratingOf(reviews)).toBe(3.1);
    fill(5);
    expect([reviews.length, ratingOf(reviews)]).toEqual([WINDOW, 5]);
    expect(demandOf(reviews)).toBeCloseTo(1.4);
    fill(1);
    expect(ratingOf(reviews)).toBe(1);
    expect(demandOf(reviews)).toBeCloseTo(0.6);
});

it('turns the patience a customer had left into stars', () =>
{
    expect([0.9, 0.6, 0.5, 0.35, 0.2, 0.1, 0.05].map(starsFor)).toEqual([5, 5, 4, 4, 3, 2, 2]);
});

it('a driver who waits too long pays for what they got and leaves one star, and those who got nothing pay nothing', () =>
{
    const play                         = new Playing({ tiles: bought('sled'), c2: 1 });
    const { trade, reviews }           = play.game;
    const { plan, queue, till, price } = trade.counters.sled;
    plan.patience = 3;
    play.runUntil(() => queue.length > 0);
    const [first] = queue;
    play.runUntil(() => reviews.length > 0, 10);
    expect([reviews[0], first.got, queue.includes(first)]).toEqual([1, 1, false]);
    play.runUntil(() => reviews.length > 1, 20);
    play.run(1);
    expect([cashIn(till.cash), total(till.cash)]).toEqual([price, 1]);
});
