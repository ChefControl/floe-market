import { loadModels } from './dockModels';
import { showErr } from './errors';
import { loadFonts } from './fonts';
import { loadPeople } from './peopleModels';

export const started = Promise.all([loadFonts(), loadModels(loadPeople)]).then(() => import('./main'))
    .catch((error: Error) => showErr('Something broke: ' + error.message));
