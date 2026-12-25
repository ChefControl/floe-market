import { loadModels } from './models';
import { showErr } from './errors';
import { loadFonts } from './fonts';
import { peopleFiles } from './models/people';

export const started = Promise.all([loadFonts(), loadModels(...peopleFiles)]).then(() => import('./main'))
    .catch((error: Error) => showErr('Something broke: ' + error.message));
