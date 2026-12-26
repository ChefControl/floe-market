import { CatmullRomCurve3, DoubleSide, Mesh, MeshLambertMaterial, PlaneGeometry, TubeGeometry } from 'three';
import { HALL_BOX } from './layout';
import { flagPegs, rippled } from './propsAds';
import { bake, canvasTex, type Draw, mesh, type Part } from './render';
import { FY, V } from './util';
import { FLAGS_STEP_COUNT, FLAGS_STEP_COUNT_2, ITEM_X_THRESHOLD, highIn, spot, type Ad } from './marketAds';

export { type Ad } from './marketAds';
import { marketAds } from './restaurantAds';
import { critic, gourmetGuide } from './restaurantAds/critic';
import { magazines, menuBoard } from './restaurantAds/menus';
import { cookingShow, ringLight } from './restaurantAds/show';
import { lanternSigns } from './restaurantAds/sushiSigns';

export { marketAds } from './restaurantAds';

function worldFlags(): Ad
{
    const group         = spot({ x: 0, y: FY, z: 13.0, height: 0 });
    const winner        = 64;
    const height2       = 42;
    const flags: Draw[] = [
        context =>
        {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#C0392B';
            context.beginPath();
            context.arc(winner / 2, height2 / 2, 11, 0, 7);
            context.fill();
        },
        context =>
        {
            ['#1F4E9C', '#FFFFFF', '#D63A2A'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2);
            });
        },
        context =>
        {
            ['#2F8F46', '#FFFFFF', '#D63A2A'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(i * winner / 3, 0, winner / 3 + 1, height2);
            });
        },
        context =>
        {
            ['#1B1B1B', '#D63A2A', '#F2C14E'].forEach((label, i) =>
            {
                context.fillStyle = label;
                context.fillRect(0, i * height2 / 3, winner, height2 / 3 + 1);
            });
        },
        context =>
        {
            context.fillStyle = '#2F8F46';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#F2C14E';
            context.beginPath();
            context.moveTo(winner / 2, 4);
            context.lineTo(winner - 6, height2 / 2);
            context.lineTo(winner / 2, height2 - 4);
            context.lineTo(6, height2 / 2);
            context.fill();
            context.fillStyle = '#1F4E9C';
            context.beginPath();
            context.arc(winner / 2, height2 / 2, 9, 0, 7);
            context.fill();
        },
        context =>
        {
            for (let i = 0; i < FLAGS_STEP_COUNT; i++)
            {
                context.fillStyle = i % 2 ? '#FFFFFF' : '#C0392B';
                context.fillRect(0, i * height2 / 7, winner, height2 / 7 + 1);
            }

            context.fillStyle = '#1F3A7A';
            context.fillRect(0, 0, winner * 0.42, height2 * 0.57);
        },
        context =>
        {
            context.fillStyle = '#D63A2A';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#FFFFFF';
            context.fillRect(winner / 4, 0, winner / 2, height2);
            context.fillStyle = '#D63A2A';
            context.fillRect(winner / 2 - 6, height2 / 2 - 8, 12, 16);
        },
        context =>
        {
            context.fillStyle = '#1F5FA8';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = '#F2C14E';
            context.fillRect(winner * 0.3, 0, 9, height2);
            context.fillRect(0, height2 / 2 - 4, winner, 9);
        },
        // Israel's: two blue stripes and the Star of David between them, two triangles
        context =>
        {
            context.fillStyle = '#FFFFFF';
            context.fillRect(0, 0, winner, height2);
            context.fillStyle = context.strokeStyle = '#0038B8';

            for (const factor of [-1, 1])
            {
                context.fillRect(0, height2 / 2 + factor * height2 * 0.335 - height2 * 0.075, winner, height2 * 0.15);
            }

            context.lineWidth = height2 * 0.045;
            context.lineJoin = 'miter';

            for (const turn of [0, Math.PI])
            {
                context.beginPath();

                for (let i = 0; i < FLAGS_STEP_COUNT_2; i++)
                {
                    const angle = turn - Math.PI / 2 + i * Math.PI * 2 / 3;
                    context.lineTo(winner / 2 + Math.cos(angle) * height2 * 0.2, height2 / 2 + Math.sin(angle) * height2 * 0.2);
                }

                context.closePath();
                context.stroke();
            }
        },
    ];

    const ROUND  = 8;
    const ISRAEL = 8;
    const atlas  = canvasTex(winner * 4, height2 * 3, context => flags.forEach((draw2, i) =>
    {
        context.save();
        context.translate((i % 4) * winner, Math.floor(i / 4) * height2);
        context.beginPath();
        context.rect(0, 0, winner, height2);
        context.clip();
        draw2(context, winner, height2);
        context.restore();
    })).tex;

    // each flag design is a little plane whose texture coordinates pick its cell of the atlas
    const cell = (planeGeometry: PlaneGeometry, i: number) =>
    {
        const uv = planeGeometry.attributes.uv;
        const u0 = (i % 4) / 4;
        const v0 = 1 - (Math.floor(i / 4) + 1) / 3;

        for (let j = 0; j < uv.count; j++)
        {
            uv.setXY(j, u0 + uv.getX(j) / 4, v0 + uv.getY(j) / 3);
        }

        return planeGeometry;
    };

    const cells         = flags.map((_, i) => cell(new PlaneGeometry(0.32, 0.21), i));
    const offsetX       = HALL_BOX.x1 - 0.3;
    const y             = (x: number) => 3.2 - 0.5 * (1 - (x / offsetX) ** 2);
    const parts: Part[] = [];
    let i               = 0;

    const order: number[] = [];

    addStrung();

    return { g: group };

    function addStrung()
    {
        for (let x = -offsetX + 0.3; x < offsetX - 0.2; x += 0.44, i++)
        {
            const item = Math.abs(x) < ITEM_X_THRESHOLD ? ISRAEL : (i * 3) % ROUND;
            order.push(item);
            parts.push({ geo: cells[item], at: [x, y(x) - 0.12, 0] });
        }

        const strung = new Mesh(bake(parts), new MeshLambertMaterial({ map: atlas, side: DoubleSide }));
        group.add(strung);
        const string = new CatmullRomCurve3([-offsetX, -offsetX / 2, 0, offsetX / 2, offsetX].map(x => V(x, y(x), 0)));
        group.add(mesh({ geo: new TubeGeometry(string, 40, 0.012, 4), material: 0xF4F1E8 }));
        // High: the same flags rippling, pegged to the string, which is tied off on a bracket at each wall
        highIn(group, strung, () =>
        {
            const waving = flags.map((_, index) => rippled(cell(new PlaneGeometry(0.32, 0.21, 8, 2), index), 0.32));
            const mesh2  = new Mesh(bake(parts.map((point, index) => ({ ...point, geo: waving[order[index]] }))), strung.material);
            mesh2.add(flagPegs({ at: parts.map(point => [point.at[0], point.at[1] + 0.105]), offsetX, y: y(offsetX), wall: HALL_BOX.x1 }).mesh({ cast: false }));

            return mesh2;
        });
    }
}

export const restaurantAds: Ad[] = [menuBoard(), lanternSigns(), ringLight(), critic(), magazines(), cookingShow(), gourmetGuide(), worldFlags()];
let time                         = 0;

export function updAds(dt: number)
{
    time += dt;

    for (const ad of [...marketAds, ...restaurantAds])
    {
        if (ad.upd && ad.g.visible && ad.g.parent?.visible)
        {
            ad.upd(dt, time);
        }
    }
}
