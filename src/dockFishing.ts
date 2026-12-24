import { Group, type Material, type Mesh, type Object3D, type Plane } from 'three';
import { type Finished, copyOf, joined, meshesOf, partOf, pieceOf } from './dockModels';
import { dressFish, type FishLook, type FishView } from './fishing';
import { dressItems } from './items';
import { replaceLooks } from './oldLooks';

const TAIL_X    = -0.6;
const LYING     = -1.13;
const LYING_UP  = 0.14;
const HALF_BILL = 0.03;

export function dressFishingCorner()
{
    dressGun();
    replaceLooks('cleaver', ({ parent }) => parent.add(pieceOf('cleaver', 'blade')));
    dressItems({ fillet: lookOf(pieceOf('fishFillet', 'fillet')), bill: billLook() });
    dressTuna();
}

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

function dressGun()
{
    replaceLooks('gunBase', ({ parent }) => parent.add(pieceOf('harpoonTurret', 'body')));
    replaceLooks('gunHead', ({ parent }) => parent.add(gunHead()));
    replaceLooks('gunDart', ({ parent }) => parent.add(pieceOf('harpoonDart', 'dart')));
}

function gunHead()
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

function dressTuna()
{
    const whole = pieceOf('tunaFish', 'fish');
    const tail  = pieceOf('tunaFish', 'tail');
    // one set of cut materials, since only one fish is on the block at a time
    const cuts = cutMaterials(whole);
    dressFish(view => tunaFor({ view, body: whole.clone(), tail: tail.clone(), cuts }));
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

function tunaFor({ view, body, tail, cuts }: { view: FishView; body: Object3D; tail: Object3D; cuts: Cuts }): Pick<FishView, 'look' | 'tail'>
{
    const lying = new Group();
    const swing = new Group();
    swing.position.x = TAIL_X;
    swing.add(tail);
    lying.add(body, swing);
    view.g.clear();
    view.g.add(lying);

    return { look: tunaLook({ lying, body, swing, cuts }), tail: swing };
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
