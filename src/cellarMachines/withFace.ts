import type { Mesh } from 'three';
import { copyOf, partOf, without } from '../models';
import { inFrontOf, placed, type Spot, still } from '../models/places';

// A model with the game's own writing where its empty face was.
export function withFace(name: string, words: Mesh, spot: Spot)
{
    const model = copyOf(name);
    inFrontOf(partOf(model, 'face'), words);
    words.receiveShadow = true;

    return placed(still([without(model, 'face')]).add(words), spot);
}
