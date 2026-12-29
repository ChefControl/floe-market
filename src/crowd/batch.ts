import { BatchedMesh, Color, Matrix4, MeshDepthMaterial, type Material, type Object3D, type Sphere } from 'three';
import { copyOf, meshesOf, partOf, type Solid } from '../models';
import { tintGlow } from '../models/glow';

const WHITE     = 0xFFFFFF;
const TOO_SMALL = 'Eye';

export interface Piece {
    model:      string;
    part:       string;
    bone:       Object3D;
    offset?:    Matrix4;
    colour?:    number;
    hasShadow?: boolean;
}

interface Drawn {
    batch:   BatchedMesh;
    index:   number;
    bone:    Object3D;
    offset?: Matrix4;
}

interface Shape {
    piece: Piece;
    mesh:  Solid;
}

// Pieces of models that hang on bones, as one drawing for each material.
export function batched(pieces: Piece[], within: Sphere)
{
    const drawn: Drawn[]         = [];
    const batches: BatchedMesh[] = [];
    const shadow                 = new MeshDepthMaterial();

    for (const [material, shapes] of byMaterial(pieces))
    {
        const batch = batchOf(shapes, material);
        batch.customDepthMaterial = shadow;
        batch.boundingSphere = within;
        batches.push(batch);
        drawn.push(...putIn(batch, shapes));
    }

    return { batches, follow: () => follow(drawn) };
}

function byMaterial(pieces: Piece[])
{
    const models = new Map<string, Object3D>();
    const shapes = new Map<Material, Shape[]>();

    for (const piece of pieces)
    {
        const model = models.get(piece.model) ?? copyOf(piece.model);
        models.set(piece.model, model);

        for (const mesh of meshesOf(partOf(model, piece.part)))
        {
            const list = shapes.get(mesh.material) ?? [];
            shapes.set(mesh.material, list);
            list.push({ piece, mesh });
        }
    }

    return shapes;
}

function batchOf(shapes: Shape[], material: Material)
{
    const geometries = new Set(shapes.map(({ mesh }) => mesh.geometry));
    let corners      = 0;
    let indices      = 0;

    for (const { attributes, index } of geometries)
    {
        corners += attributes.position.count;
        indices += index!.count;
    }

    const batch = new BatchedMesh(shapes.length, corners, indices, paintOf(material));
    // Checking each of 300 small pieces costs more than drawing them.
    batch.perObjectFrustumCulled = false;
    batch.sortObjects = false;
    batch.castShadow = material.name !== TOO_SMALL && shapes.some(({ piece }) => piece.hasShadow);
    batch.receiveShadow = true;
    batch.userData.noBatch = true;

    return batch;
}

function paintOf(material: Material)
{
    const paint = material.clone();
    paint.onBeforeCompile = tintGlow;
    paint.customProgramCacheKey = () => 'batched';

    return paint;
}

function putIn(batch: BatchedMesh, shapes: Shape[]): Drawn[]
{
    const known = new Map<object, number>();

    return shapes.map(({ piece: { bone, offset, colour = WHITE }, mesh: { geometry } }) =>
    {
        const shape = known.get(geometry) ?? batch.addGeometry(geometry);
        known.set(geometry, shape);
        const index = batch.addInstance(shape);
        batch.setColorAt(index, new Color(colour));

        return { batch, index, bone, offset };
    });
}

const place = new Matrix4();

function follow(drawn: Drawn[])
{
    for (const { batch, index, bone, offset } of drawn)
    {
        batch.setMatrixAt(index, offset ? place.multiplyMatrices(bone.matrixWorld, offset) : bone.matrixWorld);
    }
}
