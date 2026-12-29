import { BENCH } from './ecs/cellarPlan';
import { CRAFT } from './layout';
import { CY, cellar, later } from './cellarFloor';
import { lantern } from './cellarWalls/lanterns';
import { shopDoorCurtain } from './cellarWalls/namedCurtains';
import { door } from './cellarStand';
import { shopGoods } from './cellarShop/goods';

later(() =>
{
    cellar.add(...shopGoods(), shopDoorCurtain());
    lantern({ parent: cellar, x: door('craft').x1 + 0.6, y: CY + 2.2, z: CRAFT.z0 + 0.15, red: true });
    lantern({ parent: cellar, x: BENCH.x + 0.5, y: CY + 2.6, z: BENCH.z, red: false });
});
