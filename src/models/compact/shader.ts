export const COVER = `#version 300 es
void main()
{
    gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0);
}`;

// Each pixel it draws is a block of 4 x 4: two colours, and how far each pixel lies between them (BC7, mode 6).
export const PACK = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;

uniform sampler2D picture;
uniform int level;
uniform ivec2 corner;
out uvec4 block;

const int STEPS[16] = int[16](0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64);

struct Packed { ivec3 from; ivec3 to; int steps[16]; float error; };

vec3 pixels[16];

void readPixels()
{
    ivec2 last = textureSize(picture, level) - 1;
    ivec2 at   = (ivec2(gl_FragCoord.xy) - corner) * 4;

    for (int i = 0; i < 16; i++)
    {
        pixels[i] = texelFetch(picture, min(at + ivec2(i & 3, i >> 2), last), level).rgb * 255.0;
    }
}

vec3 middle()
{
    vec3 sum = vec3(0.0);

    for (int i = 0; i < 16; i++)
    {
        sum += pixels[i];
    }

    return sum / 16.0;
}

// The direction in which the block's colours differ most.
vec3 direction(vec3 centre)
{
    mat3 spread = mat3(0.0);

    for (int i = 0; i < 16; i++)
    {
        vec3 off = pixels[i] - centre;
        spread += outerProduct(off, off);
    }

    vec3 along = spread[0][0] > spread[1][1] ? spread[0] : spread[1];
    along = spread[2][2] > max(spread[0][0], spread[1][1]) ? spread[2] : along;

    for (int i = 0; i < 8; i++)
    {
        along = spread * (along / max(length(along), 1e-6));
    }

    return along / max(length(along), 1e-6);
}

ivec3 stored(vec3 colour)
{
    return clamp(ivec3(round((colour - 1.0) / 2.0)), 0, 127);
}

vec3 between(ivec3 from, ivec3 to, int part)
{
    return vec3(((64 - STEPS[part]) * (from * 2 + 1) + STEPS[part] * (to * 2 + 1) + 32) >> 6);
}

Packed packedAs(vec3 from, vec3 to)
{
    Packed made;
    made.from  = stored(from);
    made.to    = stored(to);
    made.error = 0.0;

    vec3 start = vec3(made.from * 2 + 1);
    vec3 way   = vec3(made.to * 2 + 1) - start;

    for (int i = 0; i < 16; i++)
    {
        int near    = int(round(clamp(dot(pixels[i] - start, way) / max(dot(way, way), 1e-6), 0.0, 1.0) * 15.0));
        float least = 1e9;

        for (int part = max(near - 1, 0); part <= min(near + 1, 15); part++)
        {
            vec3 off    = pixels[i] - between(made.from, made.to, part);
            float error = dot(off, off);

            if (error < least)
            {
                least         = error;
                made.steps[i] = part;
            }
        }

        made.error += least;
    }

    return made;
}

// The two colours that fit these steps best.
Packed refined(Packed made)
{
    float ends    = 0.0;
    float mixed   = 0.0;
    float others  = 0.0;
    vec3 fromSum  = vec3(0.0);
    vec3 toSum    = vec3(0.0);

    for (int i = 0; i < 16; i++)
    {
        float share = float(STEPS[made.steps[i]]) / 64.0;
        ends    += (1.0 - share) * (1.0 - share);
        mixed   += share * (1.0 - share);
        others  += share * share;
        fromSum += (1.0 - share) * pixels[i];
        toSum   += share * pixels[i];
    }

    float scale = ends * others - mixed * mixed;

    if (abs(scale) < 1e-4)
    {
        return made;
    }

    Packed better = packedAs((fromSum * others - toSum * mixed) / scale, (toSum * ends - fromSum * mixed) / scale);

    if (better.error < made.error)
    {
        return better;
    }

    return made;
}

Packed best()
{
    vec3 centre = middle();
    vec3 along  = direction(centre);
    float low   = 0.0;
    float high  = 0.0;

    for (int i = 0; i < 16; i++)
    {
        float place = dot(pixels[i] - centre, along);
        low  = min(low, place);
        high = max(high, place);
    }

    return refined(refined(packedAs(centre + along * low, centre + along * high)));
}

// The first pixel's step is written with one bit less, so it has to lie in the lower half.
Packed turned(Packed made)
{
    if (made.steps[0] < 8)
    {
        return made;
    }

    ivec3 from = made.from;
    made.from  = made.to;
    made.to    = from;

    for (int i = 0; i < 16; i++)
    {
        made.steps[i] = 15 - made.steps[i];
    }

    return made;
}

uvec4 written(Packed made)
{
    uvec3 from = uvec3(made.from);
    uvec3 to   = uvec3(made.to);
    uvec4 bits = uvec4(
        64u | from.r << 7 | to.r << 14 | from.g << 21 | to.g << 28,
        to.g >> 4 | from.b << 3 | to.b << 10 | 127u << 17 | 127u << 24 | 1u << 31,
        1u | uint(made.steps[0]) << 1,
        0u
    );

    for (int i = 1; i < 8; i++)
    {
        bits.z |= uint(made.steps[i]) << (i * 4);
    }

    for (int i = 8; i < 16; i++)
    {
        bits.w |= uint(made.steps[i]) << ((i - 8) * 4);
    }

    return bits;
}

void main()
{
    readPixels();
    block = written(turned(best()));
}`;
