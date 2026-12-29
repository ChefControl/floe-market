import { instrumentsOn } from './band/instruments';
import { clubFurniture } from './cellarClub/furniture';
import { spotlight } from './cellarClub/spotlight';
import { bandName } from './cellarClub/writing';
import { CY, later, parts } from './cellarFloor';
import { BANDSTAND } from './ecs/cellarPlan';

later(() =>
{
    parts.den.add(clubFurniture(), spotlight(), instrumentsOn(CY + BANDSTAND.h, bandName()));
});
