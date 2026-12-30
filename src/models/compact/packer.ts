import { COVER, PACK } from './shader';

const BLOCK       = 4;
const BLOCK_BYTES = 16;
const CORNERS     = 3;

export interface Level { data: Uint8Array; width: number; height: number }

interface Place { x: number; y: number; across: number; down: number; width: number; height: number }

// Lets the graphics card pack a picture, at every size it's drawn in, into a quarter of the memory.
export class Packer
{
    private readonly program: WebGLProgram;

    constructor(private readonly gl: WebGL2RenderingContext)
    {
        this.program = programOf(gl);
        gl.useProgram(this.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer());
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    }

    // The card works on it while the game goes on. What comes back collects the result, and waits for it if need be.
    start(image: TexImageSource, width: number, height: number): () => Level[]
    {
        const places  = placesFor(width, height);
        const across  = places[0].across + (places[1]?.across ?? 0);
        const down    = Math.max(...places.map(place => place.y + place.down));
        const picture = this.upload(image);
        const sheet   = this.sheet(across, down);

        for (const [level, place] of places.entries())
        {
            this.draw(level, place);
        }

        const copy = this.copy(across, down);
        this.gl.deleteTexture(picture);
        this.gl.deleteRenderbuffer(sheet);

        return () =>
        {
            const blocks = this.collect(copy, across * down * BLOCK_BYTES);

            return places.map(place => cutOut({ blocks, sheetAcross: across, place }));
        };
    }

    end()
    {
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
    }

    private upload(image: TexImageSource)
    {
        const { gl }  = this;
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);

        return texture;
    }

    private sheet(across: number, down: number)
    {
        const { gl } = this;
        const sheet  = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, sheet);
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA32UI, across, down);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, sheet);

        return sheet;
    }

    private draw(level: number, { x, y, across, down }: Place)
    {
        const { gl, program } = this;
        gl.viewport(x, y, across, down);
        gl.uniform1i(gl.getUniformLocation(program, 'level'), level);
        gl.uniform2i(gl.getUniformLocation(program, 'corner'), x, y);
        gl.drawArrays(gl.TRIANGLES, 0, CORNERS);
    }

    private copy(across: number, down: number)
    {
        const { gl } = this;
        const copy   = gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, copy);
        gl.bufferData(gl.PIXEL_PACK_BUFFER, across * down * BLOCK_BYTES, gl.STREAM_READ);
        gl.readPixels(0, 0, across, down, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
        gl.flush();

        return copy;
    }

    private collect(copy: WebGLBuffer, size: number)
    {
        const { gl } = this;
        const blocks = new Uint8Array(size);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, copy);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, blocks);
        gl.deleteBuffer(copy);

        if (gl.isContextLost())
        {
            throw new Error('The graphics card stopped while it packed the pictures');
        }

        return blocks;
    }
}

// The biggest size on the left, and the smaller ones above each other beside it.
function placesFor(width: number, height: number)
{
    const places: Place[] = [];
    const levels          = Math.floor(Math.log2(Math.max(width, height))) + 1;

    for (let level = 0, y = 0; level < levels; level++)
    {
        const wide   = Math.max(1, width >> level);
        const high   = Math.max(1, height >> level);
        const across = Math.ceil(wide / BLOCK);
        const down   = Math.ceil(high / BLOCK);
        places.push({ x: level ? places[0].across : 0, y, across, down, width: wide, height: high });
        y += level ? down : 0;
    }

    return places;
}

function cutOut({ blocks, sheetAcross, place: { x, y, across, down, width, height } }: { blocks: Uint8Array; sheetAcross: number; place: Place }): Level
{
    const row  = across * BLOCK_BYTES;
    const data = new Uint8Array(row * down);

    for (let line = 0; line < down; line++)
    {
        const start = ((y + line) * sheetAcross + x) * BLOCK_BYTES;
        data.set(blocks.subarray(start, start + row), line * row);
    }

    return { data, width, height };
}

function programOf(gl: WebGL2RenderingContext)
{
    const program = gl.createProgram();
    gl.attachShader(program, shaderOf(gl, gl.VERTEX_SHADER, COVER));
    gl.attachShader(program, shaderOf(gl, gl.FRAGMENT_SHADER, PACK));
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    {
        throw new Error(`The picture packer didn't start: ${gl.getProgramInfoLog(program)}`);
    }

    return program;
}

function shaderOf(gl: WebGL2RenderingContext, kind: number, source: string)
{
    const shader = gl.createShader(kind)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
    {
        throw new Error(`The picture packer didn't start: ${gl.getShaderInfoLog(shader)}`);
    }

    return shader;
}
