import { BufferAttribute, type Material, type Mesh, type Object3D } from 'three';

// A picture with several words on it, laid out in cells.
export interface Cells { first: number; across: number; down: number }

const WHOLE: Cells = { first: 0, across: 1, down: 1 };

// The corners of every flat part made for words, in the order they come in the model.
const CORNERS = [[0, 0], [1, 0], [1, 1], [0, 1]];

// The game's own words on a model's flat part, which keeps its place and its lean. Each of its squares shows the next cell.
export function written(part: Object3D, ink: Material, cells = WHOLE)
{
    const mesh = part as Mesh;
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.setAttribute('uv', cornersOf(mesh.geometry.attributes.position.count, cells));
    mesh.material = ink;
    mesh.castShadow = false;

    return mesh;
}

function cornersOf(count: number, { first, across, down }: Cells)
{
    const corners = new BufferAttribute(new Float32Array(count * 2), 2);

    for (let i = 0; i < count; i++)
    {
        const [right, up] = CORNERS[i % CORNERS.length];
        const cell        = first + Math.floor(i / CORNERS.length);
        const column      = cell % across;
        const row         = Math.floor(cell / across);
        corners.setXY(i, (column + right) / across, 1 - (row + 1 - up) / down);
    }

    return corners;
}
