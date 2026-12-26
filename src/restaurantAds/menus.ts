import type { Mesh, Object3D } from 'three';
import { quietly } from '../kit';
import { type Ad, picture, spot } from '../marketAds';
import { copyOf, partOf, without } from '../models';
import { inFrontOf, showing, still } from '../models/places';
import { adIcon } from '../propsAds';
import { FONT, write } from '../render';
import { FY } from '../util';

const CHALK      = '#F4F1E8';
const BOARD_LEAN = -0.2;
const DISHES     = [
    { icon: '🍣', name: 'Nigiri' },
    { icon: '🍙', name: 'Onigiri' },
    { icon: '🍤', name: 'Tempura' },
    { icon: '🍵', name: 'Green tea' },
];

const COVER_LEAN = -0.25;
const COVERS     = [
    { part: 'coverTopLeft', title: 'SUSHI', paper: '#FFFFFF', ink: '#C0392B', icon: '🍣' },
    { part: 'coverTopRight', title: 'GOURMET', paper: '#F2C14E', ink: '#23384A', icon: '🍱' },
    { part: 'coverLowLeft', title: 'TRAVEL', paper: '#2EC4B6', ink: '#FFFFFF', icon: '🏯' },
    { part: 'coverLowRight', title: 'CHEFS', paper: '#1B2430', ink: '#F2C14E', icon: '🔪' },
];

export function menuBoard(): Ad
{
    const group = spot({ x: -1.7, y: 0.02, z: 17.2 });
    group.add(quietly(() =>
    {
        const { m: chalk } = picture({ width: 0.6, height: 0.86, px: 256, draw: drawMenu });
        chalk.rotation.x = BOARD_LEAN;

        return showing('menuAFrame', chalk);
    }));

    return { g: group };
}

function drawMenu(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#2D3B36';
    context.fillRect(0, 0, width, height);
    write({ context, text: 'MENU', x: width / 2, y: 40, size: 44, color: CHALK });
    context.fillStyle = CHALK;
    context.fillRect(width * 0.25, 68, width * 0.5, 4);
    DISHES.forEach(({ icon, name }, i) =>
    {
        const y = 112 + i * 64;
        adIcon({ context, icon, x: 40, y, size: 44 });
        context.fillStyle = CHALK;
        context.font = `700 30px ${FONT}`;
        context.textAlign = 'left';
        context.fillText(name, 72, y + 2);
    });
}

export function magazines(): Ad
{
    const group = spot({ x: -4.9, y: FY, z: 14.9 });
    group.add(quietly(fullRack));

    return { g: group };
}

function fullRack()
{
    const model  = copyOf('magazineRack');
    const covers = COVERS.map(cover => coverOn(model, cover));
    const rack   = still([without(model, ...COVERS.map(({ part }) => part))]);
    rack.add(...covers);

    return rack;
}

function coverOn(model: Object3D, { part, ...look }: typeof COVERS[number]): Mesh
{
    const { m: cover } = picture({ width: 0.36, height: 0.46, px: 192, draw: (context, width, height) => drawCover(context, { width, height, ...look }) });
    cover.rotation.x = COVER_LEAN;

    return inFrontOf(partOf(model, part), cover);
}

interface Cover { width: number; height: number; title: string; paper: string; ink: string; icon: string }

function drawCover(context: CanvasRenderingContext2D, { width, height, title, paper, ink, icon }: Cover)
{
    context.fillStyle = paper;
    context.fillRect(0, 0, width, height);
    write({ context, text: title, x: width / 2, y: 32, size: 36, color: ink });
    adIcon({ context, icon, x: width / 2, y: height * 0.56, size: 104 });
    context.fillStyle = ink;
    context.fillRect(20, height - 32, width - 40, 8);
}
