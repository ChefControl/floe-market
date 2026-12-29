import { CircleGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import { BAND } from '../ecs/cellarPlan';
import { quietly } from '../kit';
import { copyOf, partOf, without } from '../models';
import { inFrontOf, placed, standing, still } from '../models/places';
import type { CanvasTex } from '../render';

const DRUM_SKIN = 0.25;

// Those that stay where they are on the bandstand, whose top is at `y`.
export function instrumentsOn(y: number, words: CanvasTex)
{
    const { piano, vibes } = BAND;

    return quietly(() => new Group().add(
        standing('grandPiano', [{ x: piano.x, y, z: piano.z }]),
        standing('vibraphone', [{ x: vibes.x, y, z: vibes.z, turn: vibes.face }]),
        drumsAt(y, words),
    ));
}

function drumsAt(y: number, words: CanvasTex)
{
    const model          = copyOf('drumKit');
    const skin           = inFrontOf(partOf(model, 'words'), new Mesh(new CircleGeometry(DRUM_SKIN, 24), new MeshLambertMaterial({ map: words.tex })));
    const kit            = still([without(model, 'words')]).add(skin);
    const { x, z, face } = BAND.drums;

    return placed(kit, { x, y, z, turn: face });
}
