import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, Object3D } from 'three';
import { highBuilt, onQuality } from './graphics';
import { pack, type Piece as KitPiece } from './kit';
import { detailMarked, sledParts, sledQuietly } from './propsMachines';
import { mesh, painted, scene } from './render';
import { current, onSeason, type Season } from './season';
import type { XZ } from './util';
import type { Style } from './wardrobe';
import { MOVE_ENT_DISTANCE_THRESHOLD, NOTHING, bakes, characterMeshesState, type Look } from './characterMeshes';

export { PARKAS, SUITS, type Look, shade, LIMBS, type Piece, updBakes, bakesKept } from './characterMeshes';
import './characterDetail';
import './characterClothes';
import './characterFeatures';
import { Person } from './person';

export { Person } from './person';

// Shows a vehicle part only in `seasons` (skis in winter, wheels the rest of the year).
function onlyIn(object: Object3D, seasons: Season[])
{
    object.userData.seasons = seasons;
    object.visible = seasons.includes(current());

    return object;
}

// Everyone changes clothes when the season does, and the snowmobiles swap their skis for wheels and back.
onSeason(() => scene.traverse(object =>
{
    if (object instanceof Person)
    {
        object.wear();
    }
    else if (object.userData.bySeason)
    {
        (object.userData.bySeason as () => void)();
    }
    else if (object.userData.seasons)
    {
        object.visible = (object.userData.seasons as Season[]).includes(current());
    }
}));
// Everyone on the scene redrawn in the new graphics' detail; anyone off it is when they're next walked (animPerson).
onQuality(() =>
{
    const people: Person[] = [];
    scene.traverse(object =>
    {
        if (object instanceof Person && !object.upToDate)
        {
            people.push(object);
        }
    });

    for (const person of people)
    {
        person.redress();
    }
});

export function allYear<Item extends Person>(point: Item)
{
    point.season = 'spring';
    point.wear();

    return point;
}

export const belowGround = allYear;
export const SHIRT       = 0xFF00FF;

export function crowdModel(style: Style, look: Look)
{
    const count3 = characterMeshesState.dressed;
    characterMeshesState.coarsening = true;
    const person = new Person(SHIRT, look, style);
    characterMeshesState.coarsening = false;
    characterMeshesState.dressed = count3;

    return person;
}

const LEAN   = 0.07;
const ROCK   = 0.035;
const BREATH = 0.012;

export function animPerson({ person, moving, dt, carrying }: { person: Person; moving: boolean; dt: number; carrying: boolean })
{
    applyPerson();

    person.breath += dt;
    const sine  = Math.sin(person.phase);
    const swing = sine * 0.7;
    person.legs[0].rotation.x = swing;
    person.legs[1].rotation.x = -swing;

    if (carrying)
    {
        person.arms[0].rotation.x = person.arms[1].rotation.x = -1.25;
    }
    else
    {
        person.arms[0].rotation.x = -sine * 0.5;
        person.arms[1].rotation.x = sine * 0.5;
    }

    person.arms[0].rotation.z = -0.08;
    person.arms[1].rotation.z = 0.08;
    const second = person.body;
    second.position.y = -0.3 * (1 - Math.cos(swing));
    second.rotation.x += ((moving ? LEAN : 0) - second.rotation.x) * Math.min(1, dt * 8);
    second.rotation.z = moving ? sine * ROCK : 0;
    second.scale.y = moving || person.still ? 1 : 1 + Math.sin(person.breath * 2.4) * BREATH;

    function applyPerson()
    {
        if (!person.upToDate)
        {
            person.redress();
        } // back on the scene after the graphics changed

        if (moving)
        {
            person.phase += dt * 11;
        }
        else
        {
            person.phase = 0;
        }
    }
}

const glass = new MeshLambertMaterial({ color: 0xBDEBFA, transparent: true, opacity: .65 });
const SKI   = new BoxGeometry(0.1, 0.06, 2.1);
const TYRE  = new CylinderGeometry(0.17, 0.17, 0.12, 14);
const HUB   = new CylinderGeometry(0.08, 0.08, 0.13, 10);
// shared by every sled: one built per sled stayed on the GPU after it drove off
const HULL                    = new BoxGeometry(0.9, 0.38, 1.5);
const NOSE                    = new BoxGeometry(0.86, 0.24, 0.5);
const SCREEN                  = new BoxGeometry(0.78, 0.36, 0.05);
const SEAT                    = new BoxGeometry(0.82, 0.08, 0.62);
const OUT_OF_WINTER: Season[] = ['spring', 'summer', 'fall'];

const tinted = (color2: number, factor: number) =>
{
    const ch = (scale2: number) => Math.round(((color2 >> scale2) & 255) * ((factor >> scale2) & 255) / 255);

    return ch(16) << 16 | ch(8) << 8 | ch(0);
};

function solidsOf(low: Object3D, winter: boolean)
{
    low.updateMatrixWorld(true);
    const out: { cast: KitPiece[]; off: KitPiece[] } = { cast: [], off: [] };
    low.traverse(object =>
    {
        if (!(object instanceof Mesh) || object.material === glass)
        {
            return;
        }

        for (let point: Object3D | null = object; point && point !== low; point = point.parent)
        {
            if ((point.userData.seasons as Season[] | undefined)?.includes(winter ? 'winter' : 'summer') === false)
            {
                return;
            }
        }

        (object.castShadow ? out.cast : out.off).push({ geo: (object as Mesh).geometry, c: (object.material as MeshLambertMaterial).color.getHex(), m: object.matrixWorld.clone() });
    });

    return out;
}

function sledBake({ key, pieces, copy }: { key: string; pieces: KitPiece[] | { cast: KitPiece[]; off: KitPiece[] }; copy: boolean })
{
    let geometry2 = bakes.get(key);

    if (geometry2)
    {
        return geometry2;
    }

    if (Array.isArray(pieces))
    {
        geometry2 = pack(pieces);
    }
    else
    {
        const all = [...pieces.cast, ...pieces.off];
        const own = pack.count(all);
        geometry2 = pack(copy ? [...all, ...pieces.cast] : all);

        if (copy)
        {
            geometry2.userData.own = own;
            geometry2.setDrawRange(0, own);
        }
    }

    bakes.set(key, geometry2);

    return geometry2;
}

function sledBody(bake: (winter: boolean) => BufferGeometry)
{
    const mesh2 = new Mesh(NOTHING, painted);
    mesh2.castShadow = mesh2.receiveShadow = true;

    const bySeason = () =>
    {
    // (baked on the sleds' own dice: a season changing never draws on the luck)
        const geometry2 = mesh2.geometry = sledQuietly(() => bake(current() === 'winter'));
        const own       = geometry2.userData.own as number | undefined;

        if (own === undefined)
        {
            return;
        }

        mesh2.userData.shadowFrom = own; // (where its shadow's copy starts, as kit.ts has it)
        mesh2.onBeforeShadow = () => geometry2.setDrawRange(own, Infinity);
        mesh2.onAfterShadow = () => geometry2.setDrawRange(0, own);
    };

    mesh2.userData.bySeason = bySeason;
    bySeason();

    return mesh2;
}

export function makeSled(color: number, driverColor: number, style?: Style)
{
    const group = new Group();
    const low   = sledQuietly(() => new Group());
    group.add(low);
    low.add(mesh({ geo: HULL, material: color, x: 0, y: 0.34, z: 0, cast: true }));
    low.add(mesh({ geo: NOSE, material: color, x: 0, y: 0.28, z: 0.95, cast: true }));

    addWinter();

    const ws = mesh({ geo: SCREEN, material: glass, x: 0, y: 0.68, z: 0.62 });
    ws.rotation.x = -0.45;
    low.add(ws);
    low.add(mesh({ geo: SEAT, material: 0x5B4636, x: 0, y: 0.56, z: -0.52 }));
    sledQuietly(() =>
    {

        const [winter, rest] = [true, false].map(enabled => solidsOf(low, enabled));
        low.clear();
        low.add(ws, sledBody(enabled => sledBake({ key: `sled low ${color} ${enabled}`, pieces: enabled ? winter : rest, copy: true })));
        // High's: the bodywork painted the sled's colour, the trim, and the skis or the wheels (not made on Potato, kit.ts letGo)
        const parts  = sledParts();
        const high   = new Group();
        const screen = mesh({ geo: parts.screen, material: glass, x: 0, y: 0.68, z: 0.62 });
        screen.rotation.x = -0.45;
        high.add(screen);
        const paint = parts.paint.map(point => ({ ...point, c: tinted(point.c, color) }));

        if (highBuilt)
        {
            high.add(sledBody(enabled => sledBake({ key: `sled high ${color} ${enabled}`, pieces: [...paint, ...parts.trim, ...(enabled ? parts.skis : parts.wheels)], copy: false })));
        }

        group.add(high);
        detailMarked(low, high);
    });
    const person = new Person(driverColor, 'parka', style);
    person.scale.setScalar(0.85 * person.style.height);
    person.position.set(0, 0.28, 0.1);
    person.arms.forEach(first => first.rotation.x = -1.1);
    group.add(person);

    return group;

    function addWinter()
    {
        for (const scale2 of [-1, 1])
        {
            low.add(onlyIn(mesh({ geo: SKI, material: 0x2C3A47, x: scale2 * 0.38, y: 0.05, z: 0.15 }), ['winter']));
        }

        for (const scale3 of [-1, 1])
        {
            for (const z of [-0.5, 0.85])
            {
                const group2 = new Group();
                group2.position.set(scale3 * 0.46, 0.17, z);
                group2.rotation.z = Math.PI / 2;
                group2.add(mesh({ geo: TYRE, material: 0x1F262E, x: 0, y: 0, z: 0, cast: true }), mesh({ geo: HUB, material: 0xC9D1D8 }));
                low.add(onlyIn(group2, OUT_OF_WINTER));
            }
        }
    }
}

export interface Walker {
    g:      Object3D;
    h:      number;
    speed:  number;
    moving: boolean;
}

export function moveEnt(walker: Walker, tgt: XZ, dt: number)
{
    const point    = walker.g.position;
    const dx       = tgt.x - point.x;
    const dz       = tgt.z - point.z;
    const distance = Math.hypot(dx, dz);

    if (distance < MOVE_ENT_DISTANCE_THRESHOLD)
    {
        walker.moving = false;

        return true;
    }

    const st = Math.min(distance, walker.speed * dt);
    point.x += dx / distance * st;
    point.z += dz / distance * st;
    walker.h = Math.atan2(dx, dz);
    walker.moving = true;

    return false;
}
