import { BufferAttribute, type BufferGeometry, type Bone, DetachedBindMode, Group, type Material, Matrix4, Object3D, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { quietly } from '../kit';
import { meshesOf, partOf, type Solid } from '../models';

const SLOTS  = 4;
const MIDDLE = 1;
const REACH  = 2.5;
const KEPT   = ['position', 'normal', 'uv'];

// Which bone each part of a model hangs on. The part's own origin is where the bone is.
export type Hung = Record<string, Object3D>;

// Gives a part its shape, for whoever paints or stretches it first. The shape is a copy, so it may be changed.
export type Fit = (shape: BufferGeometry, part: string) => BufferGeometry;

// A creature's parts as one mesh for each material, moved by the bones in `hung`, which are somewhere in `home`.
export function jointed(model: Object3D, hung: Hung, { home, fit, reach = REACH }: { home: Object3D; fit?: Fit; reach?: number })
{
    return quietly(() =>
    {
        const whole = new Group();
        home.add(whole);

        if (model.userData.isEmpty)
        {
            return whole;
        }

        const bones      = Object.values(hung);
        const skeleton   = new Joints(bones, whole);
        const byMaterial = shapesByMaterial(model, Object.keys(hung), fit);

        for (const [material, shapes] of byMaterial)
        {
            whole.add(skinOf(mergeGeometries(shapes), { material, skeleton, reach }));
        }

        return whole;
    });
}

// What only this creature holds: its joined shapes, and its bones as the graphics chip has them.
export function letGoOf(whole: Group)
{
    for (const skin of whole.children as SkinnedMesh[])
    {
        skin.geometry.dispose();
        skin.skeleton.dispose();
    }
}

function shapesByMaterial(model: Object3D, parts: string[], fit?: Fit)
{
    model.updateMatrixWorld(true);
    const byMaterial = new Map<Material, BufferGeometry[]>();

    for (const [index, name] of parts.entries())
    {
        const part = partOf(model, name);

        for (const mesh of ownMeshes(part, parts))
        {
            const shape = shapeOn(mesh, part);
            const list  = byMaterial.get(mesh.material) ?? [];
            byMaterial.set(mesh.material, list);
            list.push(onBone(fit ? fit(shape, name) : shape, index));
        }
    }

    return byMaterial;
}

// A part may hold other parts, which have bones of their own.
function ownMeshes(part: Object3D, parts: string[])
{
    return meshesOf(part).filter(mesh =>
    {
        let object: Object3D = mesh;

        while (object !== part && !parts.includes(object.name))
        {
            object = object.parent!;
        }

        return object === part;
    });
}

function shapeOn({ geometry, matrixWorld }: Solid, part: Object3D)
{
    const shape = geometry.clone();

    for (const name of Object.keys(shape.attributes))
    {
        if (!KEPT.includes(name))
        {
            shape.deleteAttribute(name);
        }
    }

    return shape.applyMatrix4(new Matrix4().copy(part.matrixWorld).invert().multiply(matrixWorld));
}

function onBone(shape: BufferGeometry, bone: number)
{
    const { count } = shape.attributes.position;
    const index     = new Uint8Array(count * SLOTS);
    const weight    = new Uint8Array(count * SLOTS);

    for (let i = 0; i < count; i++)
    {
        index[i * SLOTS] = bone;
        weight[i * SLOTS] = 255;
    }

    shape.setAttribute('skinIndex', new BufferAttribute(index, SLOTS));
    shape.setAttribute('skinWeight', new BufferAttribute(weight, SLOTS, true));

    return shape;
}

function skinOf(shape: BufferGeometry, { material, skeleton, reach }: { material: Material; skeleton: Joints; reach: number })
{
    const skin = new SkinnedMesh(shape, material);
    skin.bindMode = DetachedBindMode;
    skin.skeleton = skeleton;
    skin.castShadow = skin.receiveShadow = true;
    skin.boundingSphere = new Sphere(new Vector3(0, MIDDLE, 0), reach);
    skin.userData.noBatch = true;
    // Its bind matrices never change, so it's placed as anything else is (render.ts).
    skin.updateMatrixWorld = Object3D.prototype.updateMatrixWorld;

    return skin;
}

const back = new Matrix4();
const seat = new Matrix4();

// The bones are ordinary groups, wherever they hang, so the poses that move them stay as they are.
class Joints extends Skeleton
{
    constructor(private readonly at: Object3D[], private readonly home: Object3D)
    {
        super(at as Bone[], at.map(() => new Matrix4()));
        this.computeBoneTexture();
    }

    override update()
    {
        back.copy(this.home.matrixWorld).invert();

        for (let i = 0; i < this.at.length; i++)
        {
            seat.multiplyMatrices(back, this.at[i].matrixWorld).toArray(this.boneMatrices!, i * 16);
        }

        this.boneTexture!.needsUpdate = true;
    }
}
