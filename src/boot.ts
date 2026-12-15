

import { showErr } from './errors';
import { loadFonts } from './fonts';

export const started = loadFonts().then(() => import('./main'))
  .catch((error: Error) => showErr('Something broke: ' + error.message));
