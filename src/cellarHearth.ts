import { Group } from 'three';
import { COUNTER } from './ecs/cellarPlan';
import { add, cellar, CY, later } from './cellarFloor';
import { kitchenCurtain } from './cellarWalls/curtains';
import { greatPot } from './cellarHearth/pot';
import { hearth } from './cellarHearth/stove';
import { pieceOf } from './models';

// ---------- the hearth room: the hearth and its pot, the ledge, the bowl counter ----------
later(() =>
{
    cellar.add(kitchenCurtain('landing'), hearth());
});
export const { pot: potMesh, paint: potStew } = greatPot();
cellar.add(potMesh);

export const bowlTable: { g: Group | null } = { g: null };
later(() =>
{
    bowlTable.g = add(cellar, new Group().add(pieceOf('bowlCounter', 'body')));
    bowlTable.g.position.set(COUNTER.x, CY, COUNTER.z);
});
