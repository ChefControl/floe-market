import { AdditiveBlending, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, Vector3 } from 'three';
import { CY, WALL } from './cellar';
import { CLUB_DOOR, MAMA, MAMA_COUNTER as kitShapes, RISE, STALL_DOOR, STALLS, TABLES, TILL } from './ecs/cellarPlan';
import { belowGround, crowdModel } from './characters';
import { flatten, mama } from './family';
import { ARENA, CRAFT, LOO, RESTO, WING } from './layout';
import { castNone, standing } from './models/places';
import { bubble } from './speech';
import { crowdStyle } from './wardrobe';
import { BUILD_STEP_COUNT_2, LX0, ORDER, SEATS, add, bowlModel, compute, cyl, lantern, matrix, panelling, plane, resto, sag, type Built, type Diner, wire } from './diningRoom';
import { buildLoo, buildRuin } from './diningFixtures';
import { counterThings, lacqueredFront, woodenFront } from './dining/counter';
import { CRATE_TABLES, counterStools, meals, PROPER_TABLES, tableCloths, tablesAt } from './dining/hall';
import { stallDoor, tornTape, wholeTape } from './dining/restroom';
import { familyPhotos, fishBanners, menuStand } from './dining/walls';
import { mamasCurtains, shopBackCurtains } from './cellarWalls/namedCurtains';
import { stallBulb } from './diningFixtures/bulbs';

export function build(): Built
{
    const base  = add(resto, new Group());
    const still = add(base, new Group());
    const looks = [0, 1, 2].map(() =>
    {
        const group = add(resto, new Group());
        group.visible = false;

        return group;
    });
    const [, l2, l3] = looks;

    // ---- the front door, from the arena: a red lantern either side ----
    const DOOR = { x0: -1.9, x1: -0.7 };

    const norens = mamasCurtains();
    base.add(...norens);

    return furnishDiningRoom();

    function furnishDiningRoom()
    {
        for (const x of [DOOR.x0 - 0.35, DOOR.x1 + 0.35])
        {
            lantern({ object: base, material: matrix.red, x, y: 1.75, z: RESTO.z0 + 0.12, cord: 0.25 });
        }

        const shopNorens = shopBackCurtains();
        base.add(...shopNorens);

        return finishKitShapes();

        function finishKitShapes()
        {
            const BZ        = ARENA.z1 + 0.1;
            const plain     = woodenFront();
            const lacquered = lacqueredFront();
            base.add(plain.group, menuStand());
            l3.add(lacquered.group);
            base.add(counterThings(), castNone(standing('bowlStack', [{ x: LX0 + 0.45, y: CY + kitShapes.h + 0.04, z: TILL.z }])));
            // Mama Moray, behind her counter
            const mm = mama();

            return finishTables();

            function finishTables()
            {
                mm.position.set(MAMA.x, CY, MAMA.z);
                base.add(mm);
                const stools = add(base, counterStools());
                const tables = { proper: add(base, tablesAt(PROPER_TABLES)), others: add(base, tablesAt(CRATE_TABLES)), meals: add(base, meals(bowlModel)) };

                for (const point2 of TABLES)
                {
                    // (a paper lantern over each)
                    lantern({ object: base, material: matrix.paper, x: point2.x, y: 2.25, z: point2.z, cord: 0.5 });
                }

                return finishStallB();

                function finishStallB()
                {
                    for (const x of [0.4, 2.4])
                    {
                        lantern({ object: base, material: matrix.paper, x, y: 2.35, z: (kitShapes.z0 + kitShapes.z1) / 2, cord: 0.5 });
                    }

                    // ---- the restroom ----
                    buildLoo(base);
                    const stallB = add(base, new Group());
                    stallB.position.set(STALLS.x, CY, STALL_DOOR.z0);
                    stallB.add(stallDoor());

                    return installStallTape();

                    function installStallTape()
                    {
                        const tapeWhole = add(base, wholeTape());
                        const tapeTorn  = add(base, tornTape());

                        // the bare bulb over the out-of-order stall, on its wire
                        return finishPanel();

                        function finishPanel()
                        {
                            const BX    = (LOO.x0 + STALLS.x) / 2;
                            const BZ2   = (CLUB_DOOR.z0 + CLUB_DOOR.z1) / 2;
                            const light = stallBulb({ x: BX, y: CY + 2.36, z: BZ2 });
                            base.add(light.holder);
                            // a pink light leaking out under the stall's back, once there's something behind it
                            const leak = add(base, new Mesh(new PlaneGeometry(0.16, CLUB_DOOR.z1 - CLUB_DOOR.z0 - 0.1), new MeshBasicMaterial({ color: 0xFF5FA8, transparent: true, opacity: 0.6, blending: AdditiveBlending, depthWrite: false })));
                            leak.rotation.x = -Math.PI / 2;
                            drawPhoto();

                            // ---- level 6, the Family's front: dark panelling, purple banners, the lacquered board and counter, the curtain ----
                            const panel = ({ x0, x1, z0, z1 }: { x0: number; x1: number; z0: number; z1: number }) =>
                            {
                                const alongX = Math.abs(x1 - x0) > Math.abs(z1 - z0);
                                const len    = alongX ? x1 - x0 : z1 - z0;
                                plane({ object: l3, material: new MeshLambertMaterial({ map: panelling(Math.max(1, Math.round(len / 1.2)), 1) }), x: (x0 + x1) / 2, y: (WALL - 0.16) / 2 + 0.16, z: (z0 + z1) / 2, width: len, height: WALL - 0.16, ry: alongX ? 0 : Math.PI / 2 });
                            };

                            panel({ x0: RESTO.x0, x1: DOOR.x0 - 0.1, z0: BZ + 0.075, z1: BZ + 0.075 });
                            panel({ x0: DOOR.x1 + 0.1, x1: RISE.x - 0.32, z0: BZ + 0.075, z1: BZ + 0.075 });
                            panel({ x0: RESTO.x0 - 0.032, x1: RESTO.x0 - 0.032, z0: RESTO.z0, z1: RESTO.z1 });

                            // (either side of the doorway to the cookware shop)
                            return finishBack();

                            function drawPhoto()
                            {
                                leak.position.set(CLUB_DOOR.x + 0.14, CY + 0.014, BZ2);
                                leak.visible = false;

                                // ---- level 3, Mama's touch: photos, red lanterns strung along the walls, checked cloths ----
                                l2.add(familyPhotos(), tableCloths());

                                const strings: [Vector3, Vector3][] = [[compute(CRAFT.x0 - 0.2, CY + 1.85, WING.z0 - 0.28), compute(WING.x1 - 0.1, CY + 1.85, WING.z0 - 0.28)], [compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z0 + 0.2), compute(RESTO.x0 - 0.1, CY + 1.85, RESTO.z1 - 0.1)]];

                                for (const [vector, second] of strings)
                                {
                                    for (const vector2 of [vector, second])
                                    {
                                        cyl({ object: l2, material: matrix.woodDark, x: vector2.x, y: (vector2.y - CY + WALL) / 2, z: vector2.z, radius: 0.025, height: vector2.y - CY - WALL + 0.1, cast: false });
                                    }

                                    const pts = sag({ vector, second, drop: 0.18, count: 12 });
                                    wire({ object: l2, pts, radius: 0.008, color: 0x1B1A1E });

                                    for (let i = 1; i < BUILD_STEP_COUNT_2; i += 1.5)
                                    {
                                        const vector3 = sag({ vector, second, drop: 0.18, count: 24 })[Math.round(i * 2)];
                                        lantern({ object: l2, material: matrix.red, x: vector3.x, y: vector3.y - CY - 0.24, z: vector3.z, cord: 0.05 });
                                    }
                                }
                            }

                            function finishBack()
                            {
                                panel({ x0: CRAFT.x0 - 0.2, x1: 5.6, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
                                panel({ x0: 7.0, x1: WING.x1, z0: WING.z0 - 0.233, z1: WING.z0 - 0.233 });
                                l3.add(fishBanners());

                                // ---- the diners: your fans, in from the arena, as many as there's been chanko lately ----
                                const diners = ORDER.slice(0, 14).map((si, i): Diner =>
                                {
                                    const person = belowGround(crowdModel(crowdStyle(300_000 + i), i % 2 ? 'hooligan' : 'yakuza'));
                                    person.restyle(0xFF6B4A, person.style);
                                    const seat = SEATS[si];
                                    person.position.set(seat.x, CY + seat.top - 0.3, seat.z);
                                    person.rotation.y = seat.face;

                                    for (const left of person.legs)
                                    {
                                        left.rotation.x = -1.45;
                                    }

                                    person.visible = false;
                                    base.add(person);

                                    return { p: person, seat, eat: seat.counter ? 0 : 1e9, t: i * 0.7 };
                                });

                                // the bowls riding the belt
                                const bowls = Array.from({ length: 16 }, () =>
                                {
                                    const group = bowlModel();
                                    group.visible = false;
                                    base.add(group);

                                    return { o: group, d: -1 };
                                });
                                flatten(still);
                                const ruin = buildRuin(base);
                                // what she says, over her
                                const says = bubble(base, 2.2);
                                says.sprite.position.set(MAMA.x, CY + 2.35, MAMA.z);
                                const middle = add(base, new Group());
                                middle.position.set(3.2, CY, 12.0);

                                return { middle, says, opened: false, diners, mama: mm, bowls, looks, plain, stallB, tapeWhole, tapeTorn, bulb: light.bulb, bulbOn: light.on, bulbOff: light.off, leak, tables, stools, norens, shopNorens, ruin };
                            }
                        }
                    }
                }
            }
        }
    }
}
