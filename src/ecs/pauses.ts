// What makes everybody wait, and whether the player's in the cellar.
import { CELLAR_STAGE, type Places } from './floorPlan';
import type { Gong } from './gong';
import type { Offer } from './offer';
import { isChanging, type StageShow } from './stageShow';

// Mr. Fugu's up, or there's a coin to read at the gong. Nobody works, and nobody new comes.
export const isHeldUp = ({ offer, gong }: { offer: Offer; gong: Gong }) => offer.isPlaying || gong.coin !== null;

// In the cellar with no show on: the market earns what it usually does.
export const isBelow = ({ places: { stage, level }, show }: { places: Places; show: StageShow }) => stage.n === CELLAR_STAGE && level.down && !isChanging(show);
