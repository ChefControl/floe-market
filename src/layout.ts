// The floor plan of the game being played (src/ecs/floorPlan.ts), for the parts that haven't moved to src/ecs.
import * as floorPlan from './ecs/floorPlan';
import type { Spot } from './ecs/marketPlan';
import { simulation } from './simulation';

export {
    FARM_DOOR, HALL_BOX, PATH_X, CELLAR_STAGE, type StageN, CELLAR_Y, HATCH_AT, ARENA, OFFICE_ROOM, LANDING, KITCHEN, CRAFT, PREP, GROW, LIFT_ROOM, RESTO, WING, LOO, DEN, LOANS, VIP, CARDS, type CellarRoom, ROOMS, DOORS, inUndertow, type Area, PIER, GATE_W, TERRACES, TERRACE_Z, CHANNEL_X, SHED_YARD, HOUSE_PATH_Z, YARD, EAST_DOOR, KIOSK_BOOTH, KIOSK_Z, BAY, QUAY, SHIP, hullHalf, UPPER, DECKS, SALON, GAMES, BEACH, inHall, keepOnFloor,
} from './ecs/floorPlan';

const { places } = simulation;

export const { stage, level, found, casinoBoat, shedYard, kioskBooth, beach } = places;

export const walkable = () => floorPlan.walkable(places);
export const groundY  = (at: { point: Spot; down?: boolean }) => floorPlan.groundY(places, at);
export const onHarbor = (point: Spot) => floorPlan.onHarbor(places, point);
export const onBeach  = (point: Spot) => floorPlan.onBeach(places, point);
// Aboard the yacht (never from down in the cellar, wherever under it the player is).
export const aboard  = (point: Spot) => floorPlan.aboard(places, point);
export const inSalon = (point: Spot & { y: number }) => floorPlan.inSalon(places, point);
