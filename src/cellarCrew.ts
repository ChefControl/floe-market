import { AdditiveBlending, CircleGeometry, Group, Mesh, MeshBasicMaterial } from 'three';
import { CY, WALL } from './cellar';
import type { Role } from './fight';
import { detail } from './kit';
import { KITCHEN, PREP } from './layout';
import { canvasTex } from './render';
import { add, compute, look, tracks } from './cellarMaterials';
import { stoneFloor } from './cellarCrew/stoneFloor';
import { backPanels, everyRoomsPanels, hallPanels } from './cellarCrew/wainscot';
import { litUp } from './cellarWalls/lamplight';
import { withoutShadow } from './cellarWalls/pieces';
import { pieceOf } from './models';
import { placed, standing } from './models/places';

const LAMPS = [13.8, 16.1, 18.4].map(x => compute(x, CY + 2.7, (PREP.z0 + PREP.z1) / 2 + 0.2));

export function buildCrew()
{
    const cellarcrew2 = tracks.cellarcrew;
    const NX          = (PREP.x0 + PREP.x1) / 2;

    addPrep();

    // 5–: three warm pendant lamps on long cords (High: the light pooled on the floor under each)
    drawLook();

    // 7–: a stone floor, a border of dark wood round it
    look({ track: cellarcrew2, from: 7, to: 99, x: NX, y: CY, z: (PREP.z0 + PREP.z1) / 2 }).add(...stoneFloor());

    function addPrep()
    {
        look({ track: cellarcrew2, from: 3, to: 8, x: NX, y: CY, z: PREP.z0 }).add(hallPanels(), backPanels());
        look({ track: cellarcrew2, from: 8, to: 99, x: KITCHEN.x1, y: CY, z: KITCHEN.z1 }).add(everyRoomsPanels('dark'), backPanels('dark'));

        {
            const group = look({ track: cellarcrew2, from: 4, to: 99, x: NX, y: CY + WALL, z: PREP.z0 - 0.3 });
            const z     = PREP.z0 - 0.3;

            for (const x of [PREP.x0 + 1.5, PREP.x0 + 4.5])
            {
                group.add(withoutShadow(placed(pieceOf('crewCrestCloth', 'body'), { x, y: CY + WALL + 0.08, z })));
            }
        }
    }

    function drawLook()
    {
        {
            const group2 = look({ track: cellarcrew2, from: 5, to: 99, x: NX, y: CY + 2.7, z: LAMPS[0].z });
            group2.add(withoutShadow(litUp(standing('prepPendantLamp', LAMPS))));
            const pool = canvasTex(64, 64, (context, width, height) =>
            {
                const gr = context.createRadialGradient(width / 2, height / 2, 2, width / 2, height / 2, width / 2);
                gr.addColorStop(0, 'rgba(255,200,120,.55)');
                gr.addColorStop(1, 'rgba(255,200,120,0)');
                context.fillStyle = gr;
                context.fillRect(0, 0, width, height);
            });
            const material = new MeshBasicMaterial({ map: pool.tex, transparent: true, depthWrite: false, blending: AdditiveBlending });
            const pools    = new Group();

            for (const left of LAMPS)
            {
                const mesh2 = add(pools, new Mesh(new CircleGeometry(1.1, 20), material));
                mesh2.rotation.x = -Math.PI / 2;
                mesh2.position.set(left.x, CY + 0.02, left.z);
                mesh2.renderOrder = 2;
            }

            detail(null, add(group2, pools));
        }
    }
}

export const RAGS: Record<Role, [number, number]> = {
    washer:    [0x7A6650, 0x9A8A6A], salter:    [0x6B6F5E, 0xA8977A], picker:    [0x857257, 0x8A7A62],
    cook:      [0x6E5E52, 0x9C8A6A], attendant: [0x7C6A5C, 0xA8977A],
};
