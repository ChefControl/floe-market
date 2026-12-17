// The rating of the game being played (src/ecs/rating.ts), for the parts that haven't moved to src/ecs.
import * as rules from './ecs/rating';
import { simulation } from './simulation';

export { starsFor, WINDOW } from './ecs/rating';

export const { reviews } = simulation;

export const addReview = (stars: number) => rules.addReview(reviews, stars);
export const rating    = () => rules.ratingOf(reviews);
export const demand    = () => rules.demandOf(reviews);
