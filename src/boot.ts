// The page's game script: it waits for the game's fonts (fonts.ts), so the textures the game paints as it loads use
// them and not a stand-in, then starts the game (main.ts).
import { gameSession } from './ecs/session';
import { showErr } from './errors';
import { loadFonts } from './fonts';

gameSession(crypto.getRandomValues(new Uint32Array(1))[0]);
export const started = loadFonts().then(() => import('./main'))
  .catch((e: Error) => showErr('Something broke: ' + e.message));
