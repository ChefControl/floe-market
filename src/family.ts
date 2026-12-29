import { wearing } from './family/wear';
import type { Hood, Host } from './familyModels';

export { type Host, QUEEN, Hood } from './familyModels';

export const family: Record<Host, Hood> = { eddie: wearing('eddieEel'), harry: wearing('harryShark'), tommy: wearing('tommyCatfish') };

export const mama = () => wearing('mamaMoray');
