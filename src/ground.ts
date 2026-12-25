import { PlaneGeometry } from 'three';
import { apart, dice } from './kit';
import { groundPaint } from './ground/paint';
import { mesh, scene } from './render';
import { PAL } from './season';

const ACROSS = 220;

const ground = apart(() => mesh({ geo: new PlaneGeometry(ACROSS, ACROSS), material: groundPaint(PAL.ground) }), dice(0x6A0E));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.02;
scene.add(ground);
