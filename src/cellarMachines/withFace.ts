import type { Mesh } from 'three';
import { copyOf, partOf, without } from '../models';
import { inFrontOf } from '../models/places';

// A model with the game's own writing where its empty face was.
export function withFace(name: string, words: Mesh)
{
    const model = copyOf(name);
    inFrontOf(partOf(model, 'face'), words);

    return without(model, 'face').add(words);
}
