import { type Bone, Box3, BufferAttribute, type BufferGeometry, Color, DetachedBindMode, type Material, Matrix4, MeshDepthMaterial, Object3D, Skeleton, SkinnedMesh, type Sphere } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { copyOf, meshesOf, partOf } from '../models';
import { tintGlow } from '../models/glow';
import { stayAsSoftAs } from '../models/underground';

const WHITE     = 0xFFFFFF;
const FULL      = 255;
const SLOTS     = 4;
const TOO_SMALL = 'Eye';

export interface Piece {
    model:      string;
    part:       string;
    bone:       Object3D;
    offset?:    Matrix4;
    colour?:    number;
    hasShadow?: boolean;
}

interface Look {
    shapes:    BufferGeometry[];
    hasShadow: boolean;
}

// A whole crowd's pieces of models, as one mesh for each material. Each piece moves with its bone, wherever that is in the scene.
export function together(pieces: Piece[], within: Sphere)
{
    const bones    = [...new Set(pieces.map(({ bone }) => bone))];
    const skeleton = new Skeleton(bones as Bone[], bones.map(() => new Matrix4()));
    const shadow   = new MeshDepthMaterial();

    return [...byMaterial(pieces, bones)].map(([material, { shapes, hasShadow }]) =>
    {
        const mesh = skinOf(mergeGeometries(shapes), material, skeleton);
        mesh.castShadow = hasShadow;
        mesh.customDepthMaterial = shadow;
        mesh.boundingSphere = within;
        mesh.boundingBox = within.getBoundingBox(new Box3());

        return mesh;
    });
}

function byMaterial(pieces: Piece[], bones: Object3D[])
{
    const models = new Map<string, Object3D>();
    const looks  = new Map<Material, Look>();

    for (const piece of pieces)
    {
        const model = models.get(piece.model) ?? copyOf(piece.model);
        models.set(piece.model, model);

        for (const { geometry, material } of meshesOf(partOf(model, piece.part)))
        {
            const look = looks.get(material) ?? { shapes: [], hasShadow: false };
            looks.set(material, look);
            look.shapes.push(shapeOf(geometry, piece, bones.indexOf(piece.bone)));
            look.hasShadow ||= !!piece.hasShadow && material.name !== TOO_SMALL;
        }
    }

    return looks;
}

function shapeOf(geometry: BufferGeometry, { offset, colour = WHITE }: Piece, bone: number)
{
    const shape       = geometry.clone();
    const { count }   = shape.attributes.position;
    const { r, g, b } = new Color(colour);

    if (offset)
    {
        shape.applyMatrix4(offset);
    }

    shape.setAttribute('color', new BufferAttribute(new Uint8Array(repeated([r * FULL, g * FULL, b * FULL], count)), 3, true));
    shape.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(repeated([bone, 0, 0, 0], count)), SLOTS));
    shape.setAttribute('skinWeight', new BufferAttribute(new Uint8Array(repeated([FULL, 0, 0, 0], count)), SLOTS, true));

    return shape;
}

const repeated = (values: number[], count: number) => Array.from({ length: count * values.length }, (_, i) => values[i % values.length]);

function skinOf(shape: BufferGeometry, material: Material, skeleton: Skeleton)
{
    const skin = new SkinnedMesh(shape, paintOf(material));
    skin.bindMode = DetachedBindMode;
    skin.skeleton = skeleton;
    skin.receiveShadow = true;
    skin.userData.noBatch = true;
    // Its bind matrices never change, so it's placed as anything else is (render.ts).
    skin.updateMatrixWorld = Object3D.prototype.updateMatrixWorld;

    return skin;
}

function paintOf(material: Material)
{
    const paint = material.clone();
    paint.vertexColors = true;
    paint.customProgramCacheKey = () => `together ${material.customProgramCacheKey()}`;

    paint.onBeforeCompile = shader =>
    {
        tintGlow(shader);
        stayAsSoftAs(material, shader);
    };

    return paint;
}
