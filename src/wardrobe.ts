import { crowdStyle } from './ecs/wardrobe';
export * from './ecs/wardrobe';

let people = 0;
/** The next person in the crowd: a man or a woman, mixed from their wardrobe. */
export const crowd = () => crowdStyle(++people);
