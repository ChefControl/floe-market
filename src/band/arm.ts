import { type Object3D, Vector3 } from 'three';

const way = new Vector3();

// An arm made in one piece, as it plays. It turns round the shoulder, so its hand keeps to its place in the same frame.
export class PlayingArm
{
    private readonly length: number;
    private readonly rest:   Vector3;

    constructor(private readonly shoulder: Object3D, hand: Vector3)
    {
        this.rest = hand.clone().sub(shoulder.position);
        this.length = this.rest.length();
        this.rest.normalize();
    }

    reachFor(place: Vector3)
    {
        way.copy(place).sub(this.shoulder.position).normalize();
        this.shoulder.quaternion.setFromUnitVectors(this.rest, way);
    }

    // As above, but the hand may slide along a line (a unit long) through its place, so it never lets go.
    slideTo(place: Vector3, along: Vector3)
    {
        way.copy(place).sub(this.shoulder.position);
        const middle = -way.dot(along);
        const spare  = middle * middle - way.lengthSq() + this.length * this.length;
        const half   = Math.sqrt(Math.max(0, spare));
        const near   = middle > 0 ? middle - half : middle + half;
        this.reachFor(place.addScaledVector(along, near));
    }
}
