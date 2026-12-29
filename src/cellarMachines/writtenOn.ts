import type { Mesh, Object3D } from 'three';
import { partOf, without } from '../models';
import { inFrontOf } from '../models/places';

// The game's own writing, where the empty face was of a model that's been put down.
export function writtenOn(model: Object3D, words: Mesh)
{
    inFrontOf(partOf(model, 'face'), words);
    words.position.add(model.position);
    words.receiveShadow = true;
    without(model, 'face');

    return words;
}
