import type { Casino } from './casino';

// Busy with one of the games, a glass or a cry: nothing else is offered.
export const isSeated = ({ roulette, blackjack, slots, champagne, restroom }: Casino) =>
    roulette.seat.taken || blackjack.seat.taken || slots.seat.taken || !!champagne.glass || restroom.isCrying;
