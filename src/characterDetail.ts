import { BufferGeometry, ConeGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { coarser } from './characterMeshes';

export function coarse(geo: BufferGeometry)
{
    let geometry2 = coarser.get(geo);

    if (geometry2)
    {
        return geometry2;
    }

    const less = (count3: number, min: number) => Math.max(min, Math.round(count3 * 0.6));

    if (geo instanceof SphereGeometry)
    {
        const point = geo.parameters;
        geometry2 = new SphereGeometry(point.radius, less(point.widthSegments, 5), less(point.heightSegments, 3), point.phiStart, point.phiLength, point.thetaStart, point.thetaLength);
    }
    else if (geo instanceof TorusGeometry)
    {
        const parameters2 = geo.parameters;
        geometry2 = new TorusGeometry(parameters2.radius, parameters2.tube, less(parameters2.radialSegments, 3), less(parameters2.tubularSegments, 6), parameters2.arc);
    }
    else if (geo instanceof ConeGeometry)
    {
        geometry2 = geo;
    }
    else if (geo instanceof CylinderGeometry)
    {
        const parameters3 = geo.parameters;
        geometry2 = new CylinderGeometry(parameters3.radiusTop, parameters3.radiusBottom, parameters3.height, less(parameters3.radialSegments, 6), parameters3.heightSegments, parameters3.openEnded);
    }
    else
    {
        geometry2 = geo;
    }

    coarser.set(geo, geometry2);

    return geometry2;
}
