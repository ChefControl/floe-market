import { Group, type Material, MeshBasicMaterial, MeshLambertMaterial, type Object3D } from 'three';
import { clubWalls } from '../cellarWalls/club';
import { copyOf, type Finished, meshesOf, partOf, pieceOf } from '../models';
import { inOnePicture } from '../models/onePicture';
import { castAsOne, castNone, placed, still } from '../models/places';
import { written } from '../models/words';
import { FURNITURE, RUGS, onFloor, PLACES_FOR_WORDS, type Row } from './places';
import { CELLS, clubWriting, type Sheet, SHEETS, vipSign } from './writing';

// How much of a tube's colour comes from the lamps, and how much is its own.
const NEON = { lit: 0.3, own: 0.85 };

export function clubFurniture()
{
    return new Group().add(
        castAsOne(inOnePicture(still([...clubWalls(), ...FURNITURE.flatMap(piecesOf), ...boards(), vipNeon()]))),
        castNone(still(RUGS.flatMap(piecesOf))),
    );
}

function piecesOf({ model, part, at }: Row)
{
    return at.map(place =>
    {
        const { wide = 1, tall = 1 } = place;
        const piece                  = part ? pieceOf(model, part) : copyOf(model);
        piece.scale.set(wide, tall, wide);
        brighten(piece);

        return placed(piece, onFloor(place));
    });
}

const tubes = new Map<Material, Finished>();

// The neon tubes shine by themselves, more than a lamp's shade does.
function brighten(piece: Object3D)
{
    const neon = piece.getObjectByName('neon');

    for (const mesh of neon ? meshesOf(neon) : [])
    {
        const tube = tubes.get(mesh.material) ?? (mesh.material as Finished).clone();
        tubes.set(mesh.material, tube);
        tube.name = 'Neon';
        tube.color.setScalar(NEON.lit);
        tube.emissive.setScalar(NEON.own);
        mesh.material = tube;
    }
}

// Their words are all on one picture, so they're drawn in one go.
function boards()
{
    const ink    = new MeshLambertMaterial({ map: clubWriting(), transparent: true, depthWrite: false });
    const sheets = Object.keys(SHEETS) as Sheet[];

    return sheets.map((sheet, first) => withWords(PLACES_FOR_WORDS[sheet], part => written(part, ink, { ...CELLS, first })));
}

function vipNeon()
{
    const ink = new MeshBasicMaterial({ map: vipSign(), transparent: true, depthWrite: false });

    return withWords(PLACES_FOR_WORDS.vip, part => written(part, ink));
}

function withWords({ model: name, words, at }: (typeof PLACES_FOR_WORDS)[keyof typeof PLACES_FOR_WORDS], write: (part: Object3D) => void)
{
    const model = placed(copyOf(name), onFloor(at));
    write(partOf(model, words));

    return model;
}
