import { BufferAttribute, type BufferGeometry, RingGeometry } from 'three';
import { Build, K, shade } from './kit';
import { turned } from './streetBuildings';

export { pineTier, pineTrunk, bush } from './streetBuildings';

const FACTOR_DISTANCE_THRESHOLD = 1.14;

export function guideArrow(gold: number)
{
    const head = turned({ profile: [[0, 0], [0.05, 0.02], [0.12, 0.09], [0.3, 0.3], [0.41, 0.44], [0.4, 0.5], [0.3, 0.53], [0.15, 0.545]], seg: 8 })
        .toNonIndexed();
    head.computeVertexNormals();

    return new Build()
        .add({ geo: head, color: gold, x: 0, y: 0, z: 0 })
        .add({ geo: turned({ profile: [[0.15, 0.53], [0.15, 0.95], [0.11, 1.0], [0, 1.02]], seg: 16 }), color: gold, x: 0, y: 0, z: 0 })
        .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.475, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.4, 0.4, 0.3] })
        .add({ geo: K.ring, color: shade(gold, 0.88), x: 0, y: 0.56, z: 0, rot: [Math.PI / 2, 0, 0], scale: [0.155, 0.155, 0.25] });
}

export function softRing()
{
    const geometry  = new RingGeometry(0.94, 1.24, 48, 10);
    const position2 = geometry.attributes.position;
    const values    = new Float32Array(position2.count * 4);

    for (let i = 0; i < position2.count; i++)
    {
        const distance = Math.hypot(position2.getX(i), position2.getY(i));

        // solid across the Low ring's band (1 to 1.14), fading to nothing either side
        const chooseFactor = () =>
        {
            if (distance < 1)
            {
                return (distance - 0.94) / 0.06;
            }

            if (distance > FACTOR_DISTANCE_THRESHOLD)
            {
                return 1 - (distance - 1.14) / 0.1;
            }

            return 1;
        };

        const factor = chooseFactor();
        values.set([1, 1, 1, Math.max(0, Math.min(1, factor))], i * 4);
    }

    geometry.setAttribute('color', new BufferAttribute(values, 4));

    return geometry as BufferGeometry;
}
