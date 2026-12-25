import { loadModels } from './dockModels';
import { showErr } from './errors';
import { loadFonts } from './fonts';

export const started = Promise.all([loadFonts(), loadModels()]).then(() => import('./main'))
    .catch((error: Error) => showErr('Something broke: ' + error.message));
