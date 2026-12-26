import { BufferAttribute, BufferGeometry, Vector3 } from 'three';

export function roundSlice({ radius, height, second, seg = 14 }: { radius: number; height: number; second: number; seg?: number })
{
    const pos: number[] = [];
    const nor: number[] = [];
    const uv: number[]  = [];

    const vert = ({ x, y, z, nx, ny, nz, progress, value }: { x: number; y: number; z: number; nx: number; ny: number; nz: number; progress: number; value: number }) =>
    {
        pos.push(x, y, z);
        const distance = Math.hypot(nx, ny, nz);
        nor.push(nx / distance, ny / distance, nz / distance);
        uv.push(progress, value);

        return pos.length / 3 - 1;
    };

    // a ring of seg + 1 vertices (the last on top of the first, for the texture's seam)
    const ringAt = ({ rad, y, ny, side, cap }: { rad: number; y: number; ny: number; side: boolean; cap: number }) =>
    {
        const ids: number[] = [];

        for (let j = 0; j <= seg; j++)
        {
            const angle  = j / seg * Math.PI * 2;
            const cosine = Math.cos(angle);
            const sine   = Math.sin(angle);
            const out    = Math.abs(ny) < 1 ? 1 : 0;
            const ur     = side ? 0 : cap;

            const chooseValue = (): number =>
            {
                if (side)
                {
                    if (y > 0)
                    {
                        return 1;
                    }

                    return 0;
                }

                return 0.5 + sine * ur * Math.sign(y);
            };

            ids.push(vert({ x: rad * sine, y, z: rad * cosine, nx: sine * out, ny, nz: cosine * out, progress: side ? j / seg : 0.5 + cosine * ur, value: chooseValue() }));
        }

        return ids;
    };

    const groups: number[][] = [[], [], []];

    addQuad();

    const index: number[] = [];
    const geo             = new BufferGeometry();
    // each triangle turned to face outward (the way its vertices' normals point)
    const compute  = (i: number) => new Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    const compute2 = (i: number) => new Vector3(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]);
    groups.forEach((tris, index2) =>
    {
        const start = index.length;

        for (let index3 = 0; index3 < tris.length; index3 += 3)
        {
            const [first, b2, color] = [tris[index3], tris[index3 + 1], tris[index3 + 2]];
            const face               = compute(b2).sub(compute(first)).cross(compute(color).sub(compute(first)));

            if (face.dot(compute2(first).add(compute2(b2)).add(compute2(color))) < 0)
            {
                index.push(first, color, b2);
            }
            else
            {
                index.push(first, b2, color);
            }
        }

        geo.addGroup(start, index.length - start, index2);
    });
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(index);

    return geo;

    function addQuad()
    {
        const quad = (group: number, first: number[], b2: number[]) =>
        {
            for (let j = 0; j < seg; j++)
            {
                groups[group].push(first[j], b2[j], first[j + 1], first[j + 1], b2[j], b2[j + 1]);
            }
        };

        const capUv = (rad: number) => rad / radius * 0.5;
        const edge  = 0.47;
        // side: straight down between the roundings
        quad(0, ringAt({ rad: radius, y: height / 2 - second, ny: 0, side: true, cap: 0 }), ringAt({ rad: radius, y: -height / 2 + second, ny: 0, side: true, cap: 0 }));

        // top and bottom: the cap, then the rounding out to the side
        for (const [group, sy] of [[1, 1], [2, -1]] as const)
        {
            const mid   = vert({ x: 0, y: sy * height / 2, z: 0, nx: 0, ny: sy, nz: 0, progress: 0.5, value: 0.5 });
            const inner = ringAt({ rad: radius - second, y: sy * height / 2, ny: sy, side: false, cap: capUv(radius - second) });
            const outer = ringAt({ rad: radius, y: sy * (height / 2 - second), ny: sy * 0.9, side: false, cap: edge });

            for (let j = 0; j < seg; j++)
            {
                groups[group].push(mid, inner[j], inner[j + 1]);
            }

            quad(group, inner, outer);
        }
    }
}
