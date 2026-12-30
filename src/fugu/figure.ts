import { type BufferGeometry, type Color, Group, type Material, MeshPhongMaterial, type Object3D } from 'three';
import { copyOf, type Finished, isMissing, meshesOf, partOf } from '../models';
import { sharpened } from './spikes';

const MODEL = 'mrFugu';

// The pufferfish is Mr. Fugu's head: everything that hangs on it grows when he puffs up. `Left` is the side at -x.
export function figureOf(lens: Material)
{
    const model = copyOf(MODEL);
    const whole = new Group().add(model);

    const hung = (name: string, parent: Object3D) =>
    {
        const part = partOf(model, name);
        parent.attach(part);

        return part;
    };

    const head = hung('head', whole);
    glaze(hung('lenses', head), lens);

    return {
        whole,
        head,
        hat:    hung('hat', whole),
        arms:   [hung('armLeft', whole), hung('armRight', whole)],
        spikes: sharpened(hung('spines', head), MODEL),
        fins:   [hung('finLeft', head), hung('finRight', head)],
        lips:   hung('lips', head),
        gape:   hung('gape', head),
        pick:   hung('pick', head),
    };
}

function glaze(lenses: Object3D, lens: Material)
{
    for (const mesh of meshesOf(lenses))
    {
        mesh.material = lens;

        if (!isMissing(MODEL))
        {
            mesh.geometry = acrossEachPane(mesh.geometry);
        }
    }
}

// So the streak of light crosses each pane from its left edge to its right.
function acrossEachPane(geometry: BufferGeometry)
{
    const panes            = geometry.clone();
    const { position, uv } = panes.attributes;
    const { min, max }     = boundsOf(panes);
    const inner            = innerEdge(panes);

    for (let i = 0; i < position.count; i++)
    {
        const x    = position.getX(i);
        const left = x < 0 ? min.x : inner;
        uv.setXY(i, (x - left) / (max.x - inner), (position.getY(i) - min.y) / (max.y - min.y));
    }

    return panes;
}

function boundsOf(geometry: BufferGeometry)
{
    geometry.computeBoundingBox();

    return geometry.boundingBox!;
}

function innerEdge(geometry: BufferGeometry)
{
    const { position } = geometry.attributes;
    let nearest        = Infinity;

    for (let i = 0; i < position.count; i++)
    {
        nearest = Math.min(nearest, Math.abs(position.getX(i)));
    }

    return nearest;
}

export interface OwnPaint {
    material: Material;
    // What makes it bright, and how bright each is in full light.
    lights:   { colour: Color; full: Color }[];
}

// One Fugu goes dark while the other doesn't, so each has materials of his own.
export function ownPaints(figure: Object3D, lens: Material)
{
    const paints = new Map<Material, OwnPaint>();

    for (const mesh of meshesOf(figure))
    {
        if (mesh.material !== lens)
        {
            const paint = paints.get(mesh.material) ?? ownPaint(mesh.material as Finished);
            paints.set(mesh.material, paint);
            mesh.material = paint.material;
        }
    }

    return [...paints.values()];
}

function ownPaint(from: Finished): OwnPaint
{
    const material = from.clone();
    const colours  = [material.color, material.emissive];

    if (material instanceof MeshPhongMaterial)
    {
        colours.push(material.specular);
    }

    return { material, lights: colours.map(colour => ({ colour, full: colour.clone() })) };
}
