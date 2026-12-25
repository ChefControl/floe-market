import { type BufferGeometry, ConeGeometry, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { highBuilt } from './graphics';
import { dice } from './kit';
import { backdrop, FROM, merge, onHills, rad, smooth, TO } from './landscape';
import { PAL, seasonal } from './season';
import { village } from './village';

const FLAT_LAND = 0.5;

const matrix   = new Matrix4();
const rotation = new Quaternion();
const point    = new Vector3();
const vector   = new Vector3();
const up       = new Vector3(0, 1, 0);

export function addFarWoods()
{
    const roll                      = dice(0xB1C4D);
    const tiers                     = [0, 1].map(() => new ConeGeometry(1, 1, 5, 1, true).toNonIndexed());
    const parts: BufferGeometry[][] = [[], []];

    addPine();

    function addPine()
    {
        const pine = ({ x, y, z, size, turn, shadeOf }: { x: number; y: number; z: number; size: number; turn: number; shadeOf: number }) =>
        {
            // (none on a load that starts on Potato, which leaves the far pines out: below)
            if (!highBuilt)
            {
                return;
            }

            for (let time2 = 0; time2 < 2; time2++)
            {
                rotation.setFromAxisAngle(up, turn * 6 + time2);
                matrix.compose(point.set(x, y + size * (0.75 + time2 * 0.8), z), rotation, vector.set(size * (0.95 - time2 * 0.3), size * 1.5, size * (0.95 - time2 * 0.3)));
                parts[(shadeOf + time2) % 2].push(tiers[time2].clone().applyMatrix4(matrix));
            }
        };

        const grove = (first2: number) => 0.07 + 0.93 * smooth(0.4, 0.62, 0.5 + 0.35 * Math.sin(rad(first2) * 9 + 0.7) + 0.2 * Math.sin(rad(first2) * 23 + 2.1));

        { let angle = FROM + 8;

            const applyRoll = () =>
            {
                for (let  index2 = 0; angle < TO - 8; angle += 0.16, index2++)
                {
                    if (roll() > grove(angle) * 0.8)
                    {
                        continue;
                    }

                    // somewhere up the slopes, more of them low down; none where the land's flat (the roads' dips, the foot)
                    const time2     = 0.1 + Math.pow(roll(), 1.3) * 0.82;
                    const aa        = angle + (roll() - 0.5) * 0.6;
                    const [x, y, z] = onHills(aa, time2);
                    const size      = 0.5 + roll() * roll() * 0.9;

                    if (y < FLAT_LAND)
                    {
                        continue;
                    }

                    pine({ x, y: y - 0.1, z, size, turn: roll(), shadeOf: index2 });

                    // (and often a smaller one beside it)
                    if (index2 % 3 === 0)
                    {
                        const [x2, y2, z2] = onHills(aa + 0.5, time2 + 0.03);

                        if (y2 > FLAT_LAND)
                        {
                            pine({ x: x2, y: y2 - 0.1, z: z2, size: size * 0.7, turn: (index2 * 0.37) % 1, shadeOf: index2 + 1 });
                        }
                    }
                }
            };

            applyRoll();
        }

        // ---------- the village, east past her house (village.ts) ----------
        let nth = 0;
        backdrop.town.add(village((x, z, size) => pine({ x, y: 0, z, size, turn: (nth * 0.37) % 1, shadeOf: nth++ })));
        // (the pines' own seasonal colours, as world.ts' trees: their needles turn red and orange in autumn)
        [PAL.pine, PAL.pine2].forEach((color3, i) =>
        {
            if (parts[i].length)
            {
                backdrop.pines.add(new Mesh(merge(parts[i]), seasonal(color3)));
            }
        });
    }
}
