import { BoxGeometry, Group, Mesh, MeshBasicMaterial, type Object3D, PlaneGeometry } from 'three';
import { BOLLARDS_X } from './casinoQuay';
import { buildRestroom } from './casinoRestroom';
import { buildSalon } from './casinoSalon';
import { piece, put } from './harborPiece';
import { dice, quietly } from './kit';
import { DECKS, hullHalf, QUAY, SHIP, UPPER } from './layout';
import { inFrontOf } from './modelPlaces';
import { copyOf, joined, partOf, without } from './models';
import { bake, canvasTex, FONT, G, mesh, scene, type Part } from './render';
import { oblong, slab, strut } from './salonWalls';
import { FY, V } from './util';
import { buildShame } from './wallOfShame';

const GOLD = 0xE3B23C;
const TEAK = 0xA8693F;

const HULL_LUCK = 0x1ADE;

// The salon puts these in itself: they fade or turn.
const APART = ['wallQuay', 'wallBow', 'roof', 'radar', 'flag'];

// How far the name plates turn in towards the bow.
const NAME_TURN = 0.405;

// The yacht's own marks: where the ropes come out, and a bollard's rope.
const FAIRLEADS   = { xs: [-7.3, 2.3], y: 0.95, z: 3.3 };
const BOLLARD_TOP = 0.49;

const NAME = canvasTex(512, 96, (context, width, height) =>
{
    context.font = `italic 800 64px Georgia, ${FONT}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#E3B23C';
    context.fillText('LADY LUCK', width / 2, height / 2 + 4);
});
const ledMat = new MeshBasicMaterial({ color: 0xFFD98A });

export function buildShip()
{
    const group = new Group();
    group.position.set(SHIP.x, 0, SHIP.z);
    scene.add(group);
    group.add(quietly(hull, dice(HULL_LUCK)), deckLight());
    buildSalon(group);
    buildRestroom(group);
    buildShame(group);

    return { g: group };
}

function hull()
{
    const yacht = copyOf('yachtHull');
    const words = nameOn(yacht);
    without(yacht, ...APART);

    return joined(yacht).add(...words);
}

function nameOn(yacht: Object3D)
{
    const gold = new MeshBasicMaterial({ map: NAME.tex, transparent: true, depthWrite: false });

    return [
        inFrontOf(partOf(yacht, 'nameQuay'), nameTurned(gold, NAME_TURN)),
        inFrontOf(partOf(yacht, 'nameSea'), nameTurned(gold, Math.PI - NAME_TURN)),
    ];
}

function nameTurned(gold: MeshBasicMaterial, turn: number)
{
    const name = new Mesh(new PlaneGeometry(1.3, 0.24), gold);
    name.rotation.y = turn;

    return name;
}

// A line of light under the edge of the upper deck, rounded like its corners.
function deckLight()
{
    const { stern, front } = DECKS;
    const line             = oblong({ x0: stern + 0.04, x1: front - 0.04, half: SHIP.beam - 0.09, rb: 0.2, rf: 0.3 });
    const light            = slab({ shape: line, height: 0.04, y: UPPER - 0.2, material: ledMat });
    light.castShadow = false;

    return light;
}

export function buildGangway()
{
    const x     = SHIP.x + DECKS.gangway;
    const z0    = SHIP.z + hullHalf(DECKS.gangway) - 0.2;
    const z1    = QUAY.z0 + 0.4;
    const cz    = (z0 + z1) / 2;
    const group = piece(x, cz);
    const plank = put({ group, object: new Group(), x, y: 0, z: z0 });
    plank.add(mesh({ geo: new BoxGeometry(0.9, 0.08, z1 - z0), material: TEAK, x: 0, y: FY + 0.12, z: (z1 - z0) / 2, cast: true }));
    const rails: Part[] = [];

    for (const scale2 of [-1, 1])
    {
        rails.push(strut(V(scale2 * 0.45, FY + 0.75, 0), V(scale2 * 0.45, FY + 0.75, z1 - z0), 0.025));

        for (const z of [z0, z1])
        {
            rails.push({ geo: G.cyl, at: [scale2 * 0.45, FY + 0.45, z - z0], scale: [0.03, 0.66, 0.03] });
        }
    }

    plank.add(mesh({ geo: bake(rails), material: GOLD, x: 0, y: 0, z: 0, cast: true }));
    const tied = ropesFrom(x, cz);
    group.add(tied);

    return { g: group, plank, ropes: tied };
}

// Each rope runs from its fairlead on the bulwark out to the bollard nearest a little way past it.
function ropesFrom(x: number, z: number)
{
    const ropes: Part[] = [];

    for (const dx of FAIRLEADS.xs)
    {
        const want    = SHIP.x + dx + Math.sign(dx) * 0.9;
        const bx      = BOLLARDS_X.reduce((total, second) => Math.abs(second - want) < Math.abs(total - want) ? second : total);
        const bollard = V(bx - x, BOLLARD_TOP, QUAY.z0 + 0.17 - z);
        const lead    = V(SHIP.x + dx - x, FAIRLEADS.y, SHIP.z + FAIRLEADS.z - z);
        ropes.push(strut(bollard, lead, 0.025));
    }

    return mesh({ geo: bake(ropes), material: 0xE3C26B });
}
