// The page's game script: it waits for the game's fonts (fonts.ts), so the textures the game paints as it loads use
// them and not a stand-in, then starts the game (main.ts).
import { showErr } from './errors';
import { loadFonts } from './fonts';
import { loadVisualPacks } from './visualPacks';

export const started = Promise.all([loadFonts(), loadVisualPacks()]).then(() => import('./main'))
  .catch((e: Error) => showErr('Something broke: ' + e.message));
