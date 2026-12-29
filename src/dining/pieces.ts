import type { Object3D } from 'three';
import { CY } from '../cellar';
import type { Spot as Place } from '../ecs/marketPlan';
import { quietly } from '../kit';
import { pieceOf } from '../models';
import { placed, type Spot, still } from '../models/places';

export const QUARTER = Math.PI / 2;

export interface Piece { name: string; part: string }

export const onFloor = ({ x, z }: Place, height = 0): Spot => ({ x, y: CY + height, z });

export const joinedPieces = (make: () => Object3D[]) => quietly(() => still(make()));

export const pieceAt = ({ name, part }: Piece, spot: Spot) => placed(pieceOf(name, part), spot);

// The same part of a model in every spot, as one mesh.
export const piecesAt = (piece: Piece, spots: Spot[]) => joinedPieces(() => spots.map(spot => pieceAt(piece, spot)));
