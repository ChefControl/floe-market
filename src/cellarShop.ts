import { Mesh, MeshLambertMaterial, PlaneGeometry, TorusGeometry } from 'three';
import { BENCH } from './ecs/cellarPlan';
import { CRAFT } from './layout';
import { canvasTex, FONT, mesh } from './render';
import { CY, add, box, cellar, later } from './cellarFloor';
import { FRAME_H, lantern } from './cellarWalls';
import { door } from './cellarStand';
import { INDIGO, PORCELAIN } from './cellarMachines';
import { shopGoods } from './cellarShop/goods';

later(() =>
{
    cellar.add(...shopGoods());
    hangCurtain();
    lantern({ parent: cellar, x: BENCH.x + 0.5, y: CY + 2.6, z: BENCH.z, red: false });

    function hangCurtain()
    {
        const time = door('craft');
        const span = time.x1 - time.x0 + 0.6;
        const x    = (time.x0 + time.x1) / 2;
        const z    = (time.z0 + time.z1) / 2 + 0.06;
        const ny   = CY + FRAME_H - 0.27;

        for (let i = -1; i <= 1; i++)
        {
            const mesh2 = box({ parent: cellar, color: INDIGO, x: x + i * span / 3, y: ny, z, sx: span / 3 - 0.04, sy: 0.34, sz: 0.02, cast: false });
            mesh2.receiveShadow = false;
        }

        add(cellar, mesh({ geo: new TorusGeometry(0.075, 0.02, 4, 16), material: PORCELAIN, x, y: ny, z: z + 0.015 }));

        writeOnCurtain();

        function writeOnCurtain()
        {
            for (const [i, factor] of [[-1, '道'], [1, '具']] as const)
            {
                const letter = canvasTex(64, 64, (context, width2, height) =>
                {
                    context.fillStyle = '#F4F1EA';
                    context.font = `800 46px ${FONT}`;
                    context.textAlign = 'center';
                    context.textBaseline = 'middle';
                    context.fillText(factor, width2 / 2, height / 2 + 2);
                });
                const mesh3 = add(cellar, new Mesh(new PlaneGeometry(0.22, 0.22), new MeshLambertMaterial({ map: letter.tex, transparent: true })));
                mesh3.position.set(x + i * span / 3, ny, z + 0.012);
            }

            lantern({ parent: cellar, x: time.x1 + 0.6, y: CY + 2.2, z: CRAFT.z0 + 0.15, red: true });
            // (its back doorway's, from Mama Moray's dining wing, is hers: resto.ts)
        }
    }
});
