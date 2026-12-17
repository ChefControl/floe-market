// The forecast on the gong's card, for the game being played.
import type { Night } from './ecs/forecast';
import { keepForecasts } from './ecs/keptForecast';
import { simulation } from './simulation';

const ask = keepForecasts(simulation.cellar);

export const forecast = (home = 0, night: Omit<Night, 'kept'> = {}) => ask({ ...night, kept: home });
