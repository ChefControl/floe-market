import { type BufferAttribute, type BufferGeometry, MeshLambertMaterial, type Object3D, Vector3 } from 'three';
import { meshesOf, partOf } from '../models';
import { canvasTex, type Draw, FONT } from '../render';

const TINY   = 1e-6;
const DISHES = ['Chanko', 'Chanko', 'Big chanko', 'Ask Mama'];

interface Sheet { part: string; across: number; down: number; draw: Draw }
interface BoardColours { back: string; name: string; line: string }

const WOODEN: BoardColours    = { back: '#5A3422', name: '#F2E2B0', line: '#E0B860' };
const LACQUERED: BoardColours = { back: '#1A0E0A', name: '#E8C46A', line: '#C9A23A' };

export const woodenName    = (): Sheet => ({ part: 'name', across: 453, down: 105, draw: nameIn(WOODEN) });
export const lacqueredName = (): Sheet => ({ part: 'name', across: 453, down: 105, draw: nameIn(LACQUERED) });
export const menu          = (): Sheet => ({ part: 'menu', across: 144, down: 192, draw: drawMenu });

// The game's own writing on the model's empty sheet.
export function writeOn(model: Object3D, { part, across, down, draw }: Sheet)
{
    const [sheet] = meshesOf(partOf(model, part));
    sheet.geometry = sheet.geometry.clone();
    fillWithPicture(sheet.geometry);
    sheet.material = new MeshLambertMaterial({ map: canvasTex(across, down, draw).tex });
    sheet.castShadow = false;

    return model;
}

function fillWithPicture(geometry: BufferGeometry)
{
    const corners = geometry.attributes.position;
    const picture = geometry.attributes.uv as BufferAttribute;
    geometry.computeBoundingBox();
    const { min } = geometry.boundingBox!;
    const size    = geometry.boundingBox!.getSize(new Vector3()).addScalar(TINY);

    for (let i = 0; i < corners.count; i++)
    {
        picture.setXY(i, (corners.getX(i) - min.x) / size.x, (corners.getY(i) - min.y) / size.y);
    }
}

function nameIn({ back, name, line }: BoardColours): Draw
{
    return (context, width, height) =>
    {
        context.fillStyle = back;
        context.fillRect(0, 0, width, height);
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillStyle = name;
        context.font = `800 ${Math.round(height * 0.52)}px ${FONT}`;
        context.fillText('HONEST CHANKO', width / 2, height * 0.41);
        context.fillStyle = line;
        context.font = `700 ${Math.round(height * 0.2)}px ${FONT}`;
        context.fillText("MAMA MORAY'S · SINCE YESTERDAY", width / 2, height * 0.83);
    };
}

function drawMenu(context: CanvasRenderingContext2D, width: number, height: number)
{
    context.fillStyle = '#1F2A24';
    context.fillRect(0, 0, width, height);
    context.fillStyle = '#E8E4D8';
    context.textAlign = 'center';
    context.font = `800 ${Math.round(height * 0.15)}px ${FONT}`;
    context.fillText('MENU', width / 2, height * 0.19);
    context.font = `600 ${Math.round(height * 0.1)}px ${FONT}`;

    for (const [i, dish] of DISHES.entries())
    {
        context.fillText(dish, width / 2, height * (0.4 + i * 0.16));
    }
}
