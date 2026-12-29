import { GUS } from './ecs/cellarPlan';
import { CylinderGeometry, Group, MeshBasicMaterial, MeshLambertMaterial, type Object3D, SphereGeometry } from 'three';
import { CY } from './cellar';
import { BARMAN, COAT_SPOT, DEN_BAR, LEDGER, SNUG, STAGE } from './ecs/cellarPlan';
import { angler } from './angler';
import { Hood } from './family';
import { wear, wearing } from './family/wear';
import { quietly } from './kit';
import { jellyfish } from './regulars/velvet';
import { G, mesh } from './render';

const STOOL_TOP = 0.85;
const INKY_ARMS = ['armLeft1', 'armRight1', 'armLeft2', 'armRight2', 'armLeft3', 'armRight3'];

export type Regular = 'al' | 'gus' | 'coat' | 'doc' | 'velvet' | 'inky';

const put = <Item extends Object3D>(parent: Object3D, model: Item) =>
{
    parent.add(model);

    return model;
};

const glowing = (color: number, emissive: number, opacity = 1) =>
    new MeshLambertMaterial({ color, emissive, emissiveIntensity: 1, transparent: opacity < 1, opacity });
const halfBall = new SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);

const GLINT = new MeshBasicMaterial({ color: 0xFFFFFF });

export function eye({ object, x, y, z, radius, object2 }: { object: Object3D; x: number; y: number; z: number; radius: number; object2: { skin: number; white?: number; iris?: number; lid?: number; tilt?: number; look?: number; bar?: boolean } })
{
    const scale2 = Math.sign(x) || 1;
    const ly     = y + (object2.look ?? 0) * radius;
    put(object, mesh({ geo: G.sphere, material: object2.white ?? 0xF2EEE2, x, y, z })).scale.setScalar(radius);

    if (object2.iris !== undefined)
    {
        put(object, mesh({ geo: G.sphere, material: object2.iris, x, y: ly, z: z + radius * 0.72 })).scale.set(radius * 0.62, radius * 0.62, radius * 0.3);
    }

    // (an octopus's pupil is a bar across)
    put(object, mesh({ geo: G.sphere, material: 0x111111, x, y: ly, z: z + radius * 0.84 })).scale.set(radius * (object2.bar ? 0.5 : 0.32), radius * (object2.bar ? 0.16 : 0.38), radius * 0.2);
    put(object, mesh({ geo: G.sphere, material: GLINT, x: x + radius * 0.22, y: ly + radius * 0.22, z: z + radius * 0.93 })).scale.setScalar(radius * 0.12);
    const lid = put(object, mesh({ geo: halfBall, material: object2.skin, x, y, z }));
    lid.scale.setScalar(radius * 1.18);
    lid.rotation.set(object2.lid ?? -0.4, 0, -scale2 * (object2.tilt ?? 0));
}

// Gus breathes round the stool he sits on, not round the floor under it.
const blob = () => quietly(() =>
{
    const hood = new Hood();
    hood.body.position.y = STOOL_TOP;

    return wear(hood, 'gusBlobfish');
});

const clerk = () => quietly(() =>
{
    const hood = new Hood();
    const arms = INKY_ARMS.map(() => new Group());
    hood.body.add(...arms);
    wear(hood, 'inkyOctopus', { head: hood.head, ...Object.fromEntries(INKY_ARMS.map((name, i) => [name, arms[i]])) });

    return { g: hood, arms };
});

// ---------- in the room ----------
const al     = angler();
const gus    = blob();
const coat   = wearing('sardineCoat');
const doc    = wearing('docSquid');
const velvet = quietly(jellyfish);
const inky   = clerk();

const SING_Y = STAGE.h + 1.05;
// Al stands on the duckboard behind his bar (cellar.ts), so he's seen over his counter; and he's a big fish.
export const DUCKBOARD = 0.22;
al.g.position.set(BARMAN.x, CY + DUCKBOARD, BARMAN.z);
gus.position.set(GUS.x, CY, GUS.z);
coat.position.set(COAT_SPOT.x, CY, COAT_SPOT.z);
coat.rotation.y = COAT_SPOT.face;
doc.position.set(SNUG.x, CY, SNUG.z);
doc.rotation.y = SNUG.face;
velvet.g.position.set(STAGE.x, CY + SING_Y, STAGE.z + 0.3);

inky.g.position.set(LEDGER.clerk.x, CY, LEDGER.clerk.z);
inky.g.rotation.y = Math.PI / 2;

// Over Doc's flask, which stands on his table with the rest of the club's things.
const flask = new Group();
flask.position.set(SNUG.table.x + 0.12, CY + 0.745, SNUG.table.z - 0.18);
const bubbles = Array.from({ length: 4 }, (_, i) =>
{
    const second = put(flask, mesh({ geo: G.sphere, material: glowing(0xD8FFE0, 0x5AE080, 0.8), x: 0, y: 0.2, z: 0 }));
    second.scale.setScalar(0.012);
    second.userData.t = i / 4;

    return second;
});

export const glass = mesh({ geo: new CylinderGeometry(0.04, 0.035, 0.11, 10), material: glowing(0xFFC86A, 0x7A4010, 0.85), x: 0, y: 0, z: 0 });
glass.visible = false;
glass.position.set(BARMAN.x, CY + DEN_BAR.h + 0.06, DEN_BAR.front - 0.2);

export const regulars: Record<Exclude<Regular, 'velvet'>, Hood> = { al: al.g, gus, coat, doc, inky: inky.g };
export const regularParts: Object3D[]                           = [al.g, gus, coat, doc, velvet.g, flask, glass, inky.g];

export const BUBBLE_Y: Record<Regular, number> = { al: 2.1, gus: 2.15, coat: 2.4, doc: 2.0, velvet: 0.75, inky: 1.95 };

export const where = (regular: Regular) => (regular === 'velvet' ? velvet.g : regulars[regular]).position;

export const velvetAt = velvet.g;

// Al's blinks: how long one takes, and the gaps between them (a few seconds, never quite the same, going round).
const BLINK      = 0.18;
const BLINK_GAPS = [3.4, 5.1, 2.6, 6.2, 4.0, 1.1, 4.6];

// How far his lids turn to shut, and his cloth goes round in his glass.
const LIDS_DOWN = 1.22;
const RUB       = 0.035;
// The two of Inky's arms nearest his book have room to swing wider.
const INNER_ARMS = 2;

let time    = 0;
let blinkIn = BLINK_GAPS[0];
let blinkN  = 0;

export function updRegulars(dt: number)
{
    time += dt;

    for (const hood of Object.values(regulars))
    {
        hood.update(dt);
    }

    al.lure.rotation.x = Math.sin(time * 1.3) * 0.12;
    al.g.arms[1].rotation.x = Math.sin(time * 5) * RUB;
    al.g.arms[1].rotation.z = Math.cos(time * 5) * RUB;

    // (his lids down over his eyes and up again)
    if ((blinkIn -= dt) <= -BLINK)
    {
        blinkIn = BLINK_GAPS[++blinkN % BLINK_GAPS.length];
    }

    const shut = blinkIn < 0 ? Math.sin(-blinkIn / BLINK * Math.PI) : 0;
    al.lids.rotation.x = LIDS_DOWN * shut;
    velvet.g.position.y = CY + SING_Y + Math.sin(time * 0.9) * 0.07;
    velvet.bell.scale.set(1 + Math.sin(time * 1.8) * 0.04, 1 - Math.sin(time * 1.8) * 0.05, 1 + Math.sin(time * 1.8) * 0.04);
    velvet.ribbons.forEach((group, i) =>
    {
        group.rotation.x = Math.sin(time * 1.4 + i) * 0.18;
        group.rotation.z = Math.cos(time * 1.1 + i * 0.7) * 0.15;
    });
    inky.arms.forEach((group, i) =>
    {
        group.rotation.y = Math.sin(time * (3.1 + i * 0.4) + i) * (i < INNER_ARMS ? 0.12 : 0.07);
    });

    for (const bubble of bubbles)
    {
        bubble.userData.t = (bubble.userData.t + dt * 0.6) % 1;
        bubble.position.set(Math.sin(bubble.userData.t * 9 + bubble.id) * 0.015, 0.2 + bubble.userData.t * 0.3, 0);
        bubble.scale.setScalar(0.012 * (1 - bubble.userData.t * 0.5));
    }
}
