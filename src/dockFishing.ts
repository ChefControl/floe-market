import { Group, type Material, type Mesh, type Object3D, type Plane } from 'three';
import { type Finished, copyOf, joined, meshesOf, partOf, pieceOf } from './dockModels';
import { quietly } from './kit';

// How a fish is drawn whole, turned onto the block, and sliced.
export interface FishLook {
    whole(): void;
    turn(flown: number): void;
    slice(plane: Plane): void;
    cutTo(x: number): void;
}

const TAIL_X    = -0.6;
const LYING     = -1.13;
const LYING_UP  = 0.14;
const HALF_BILL = 0.03;

export const itemLooks = () => ({ fillet: lookOf(pieceOf('fishFillet', 'fillet')), bill: billLook() });

function lookOf(piece: Object3D)
{
    const { geometry, material } = piece as Mesh;

    return { geo: geometry, mat: material as Material };
}

// (the game stacks banknotes by their middle, and the model stands on its bottom)
function billLook()
{
    const { geo, mat } = lookOf(pieceOf('banknote', 'body'));

    return { geo: geo.clone().translate(0, -HALF_BILL, 0), mat };
}

export const gunHead = () => quietly(turningPart);

function turningPart()
{
    const gun  = copyOf('harpoonTurret');
    const head = partOf(gun, 'head');
    const reel = partOf(gun, 'reel');
    gun.updateMatrixWorld(true);
    head.attach(reel);
    head.removeFromParent();
    head.position.set(0, 0, 0);

    return joined(head);
}

// One set of cut materials, since only one fish is on the block at a time.
let cuts: Cuts | undefined;

export function newTuna()
{
    return quietly(() =>
    {
        const body  = pieceOf('tunaFish', 'fish');
        const lying = new Group();
        const tail  = new Group();
        cuts ??= cutMaterials(body);
        tail.position.x = TAIL_X;
        tail.add(pieceOf('tunaFish', 'tail'));
        lying.add(body, tail);

        return { g: new Group().add(lying), tail, look: tunaLook({ lying, body, swing: tail, cuts }) };
    });
}

type Cuts = Map<Material, Finished>;

function cutMaterials(body: Object3D)
{
    const cuts: Cuts = new Map();

    for (const { material } of meshesOf(body))
    {
        cuts.set(material, (material as Finished).clone());
    }

    return cuts;
}

function tunaLook({ lying, body, swing, cuts }: { lying: Group; body: Object3D; swing: Group; cuts: Cuts }): FishLook
{
    const skins = new Map<Mesh, Material>();

    for (const mesh of meshesOf(body))
    {
        skins.set(mesh, mesh.material);
    }

    const turn = (flown: number) =>
    {
        lying.rotation.x = LYING * flown;
        lying.position.y = LYING_UP * flown;
    };

    return {
        turn,
        whole()
        {
            turn(0);
            swing.visible = true;

            for (const [mesh, skin] of skins)
            {
                mesh.material = skin;
            }
        },
        slice(plane: Plane)
        {
            for (const [mesh, skin] of skins)
            {
                const cut = cuts.get(skin)!;
                cut.clippingPlanes = [plane];
                mesh.material = cut;
            }
        },
        cutTo(x)
        {
            swing.visible = TAIL_X > x;
        },
    };
}
