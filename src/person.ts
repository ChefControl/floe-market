import { type BufferGeometry, Group, type Mesh, Object3D } from 'three';
import { isHigh } from './graphics';
import { mesh } from './render';
import { current, type Season } from './season';
import { plain, type Style } from './wardrobe';
import { ALL, BODY, BONES, FACE, Jointed, NOTHING, PUFF, TIED, TOQUE, baked, casts, characterMeshesState, indices, inMood, isLimb, lend, lifted, quietly, slight, type Look, type Piece } from './characterMeshes';
import { type Detail, mirrorOf, peoplePaint, shapeOf } from './models/people';
import { chefWhites, dressUp, everyday, farmerClothes, hooligan, seaClothes, serverClothes, singerClothes, yakuza } from './characterClothes';
import { face, features, ON_FACE } from './characterFeatures';
import { type Look as FaceLook, MOODS } from './moods';

const WHITE = 0xFFFFFF;

const SIDES = [-1, 1];

// Where each part hangs from, as it was modelled.
const SHOULDER = { x: 0.185, y: 0.69 };
const HIP      = { x: 0.112, y: 0.3 };
const BAND_AT  = { y: 1.0725, z: -0.0234 };

// A hood sits round the head, so the head comes forward to its edge.
const HOODED = { y: -0.0128, z: 0.0394 };

// A headband goes over a hat, and is as wide as one.
const OVER_HAT = 1.14;

// The toque leans back with the head, and grows along that lean.
const TOQUE_LEAN = -0.36;
const TOQUE_FOOT = { y: 1.115, z: -0.075 };
const TOQUE_LOW  = 0.12;
const TOQUE_STEP = 0.06;
const PUFF_ABOVE = 0.07;

// The middle of a hand as its arm hangs down, against where things in it expect one: (0, -0.315, 0.004).
const GRIP = { x: 0.15, y: -0.035, z: 0.062 };

const ON_ARM = new Set(['sleeve', 'cuff', 'mitt', 'shortSleeve', 'bareArm', 'hand', 'stripe']);
const ON_LEG = new Set(['trouser', 'shorts', 'shin', 'boot', 'shoe']);
const FLAT   = new Set(['toggles', 'lapels', 'shirtFront', 'pearls', 'bow', 'tie', 'knot', 'hatRibbon', 'topBand', 'wideBand', 'sash', 'headband', 'patchFront', 'patchBack', 'medal', 'collar']);

// A woman's build is a little slimmer from the shoulders down.
const SLIM     = 0.92;
const ON_TRUNK = new Set([
    'coat', 'toggles', 'jacket', 'tee', 'suit', 'whites', 'hips', 'skirt', 'dress', 'sash', 'apron', 'shirtFront', 'lapels', 'overalls',
    'scarfTail', 'knot', 'pearls', 'bow', 'tie', 'patchFront', 'patchBack', 'medal',
]);

const castsShadow = (part: string) => !FLAT.has(part) && (!ON_FACE.has(part) || part.startsWith('head'));

const SHOWN  = quietly(() => new Object3D());
const HIDDEN = quietly(() => new Object3D());
HIDDEN.scale.setScalar(0);
HIDDEN.updateMatrix();

const boneOf = (look: FaceLook) => (look === 'own' ? FACE : FACE + 1 + MOODS.indexOf(look));

interface Extra { part: string; color: number }

export class Person extends Group
{
    readonly body          = new Group();
    readonly legs:  Group[] = [];
    readonly arms:  Group[] = [];
    // What someone holds goes in here, one for each hand.
    readonly grips: Group[] = [];
    phase                  = 0;
    // Seconds of breathing, from somewhere different for each of them, so a queue doesn't breathe as one.
    breath:         number;

    still = false;

    toqueLevel = 0;
    // A headband, once one's been tied on: what it hangs from (popped in, looks.ts), and its colour while it's on.
    band?:             Group;
    private bandColor: number | null = null;

    private readonly extras: Extra[] = [];

    disguised = false;

    season: Season | null = null;

    private pieces: Piece[] = [];

    readonly bones:         (Object3D | undefined)[] = [];
    // Everything they wear in one mesh, while they move;
    private readonly joint: Jointed;
    // and while they stand still for good, the body's two meshes and the arms' and legs' (one on each pivot).
    private readonly shell         = mesh({ geo: NOTHING, material: peoplePaint, x: 0, y: 0, z: 0, cast: true });
    private readonly trim          = mesh({ geo: NOTHING, material: peoplePaint });
    private readonly limbs: Mesh[] = [];

    style: Style;

    color: number;

    high = true;

    private detail: Detail = 'full';

    constructor(color: number, readonly look: Look = 'parka', style?: Style)
    {
        // (the fields' meshes are made as super() returns, so the dice go in first)
        const luck = lend();
        super();

        try
        {
            const index = characterMeshesState.dressed++;
            this.userData.noBatch = true; // always on the move (batch.ts)
            this.color = color;
            this.style = style ?? plain(index);
            this.breath = index * 1.37;
            this.add(this.body);
            this.joinLimbs();
            this.bones.push(this.body, ...this.arms, ...this.legs);
            this.bones.length = BONES;
            this.showFace('own');
            this.joint = new Jointed(this.bones);
            this.body.add(this.shell, this.trim, this.joint);
            this.dress();
        }
        finally
        {
            Math.random = luck;
        }
    }

    private joinLimbs()
    {
        for (const side of SIDES)
        {
            this.legs.push(this.limbAt(HIP.y));
            const arm  = this.limbAt(SHOULDER.y);
            const grip = new Group();
            grip.position.set(side * GRIP.x, GRIP.y, GRIP.z);
            arm.add(grip);
            this.arms.push(arm);
            this.grips.push(grip);
        }

        for (const limb of [...this.arms, ...this.legs])
        {
            const drawn = mesh({ geo: NOTHING, material: peoplePaint, x: 0, y: 0, z: 0, cast: true });
            limb.add(drawn);
            this.limbs.push(drawn);
        }
    }

    private limbAt(height: number)
    {
        const limb = new Group();
        limb.position.y = height;
        this.body.add(limb);

        return limb;
    }

    standStill()
    {
        this.still = true;
        delete this.userData.noBatch;
        this.wear();

        return this;
    }

    get limbShadows()
    {
        return this.joint.limbShadows;
    }
    set limbShadows(on: boolean)
    {
        this.joint.limbShadows = on;
    }

    restyle(color: number, style: Style)
    {
        this.color = color;
        this.style = style;
        this.redress();
    }

    redress()
    {
        quietly(() => this.dress());
    }

    get upToDate()
    {
        return this.high === isHigh();
    }

    private dress()
    {
        this.pieces = [];
        this.high = isHigh();

        if (this.disguised)
        {
            singerClothes(this);
        }
        else
        {
            this.ownClothes();
        }

        this.scale.setScalar(this.style.height);
        this.setBuild();
        this.wear();
    }

    private get slimness()
    {
        return this.style.woman ? SLIM : 1;
    }

    private setBuild()
    {
        for (const [i, side] of SIDES.entries())
        {
            this.arms[i].position.x = side * SHOULDER.x * this.slimness;
            this.legs[i].position.x = side * HIP.x * this.slimness;
        }
    }

    private ownClothes()
    {
        const { style } = this;

        if (this.look !== 'sea')
        {
            face(this, style);
            features(this, style, this.shaded());
        }

        this.outfit();

        for (const { part, color } of this.extras)
        {
            this.put(part, color);
        }

        if (this.bandColor !== null)
        {
            this.tied(this.bandColor);
        }
    }

    // The seasons in which dark glasses hide their eyes.
    private shaded(): Season[]
    {
        const { summer } = this.style;

        if (this.look === 'yakuza')
        {
            return summer === 'sunhat' ? [] : ALL;
        }

        return this.look === 'parka' && summer === 'shades' ? ['summer'] : [];
    }

    private outfit()
    {
        const { style, color } = this;

        switch (this.look)
        {
            case 'parka': return everyday(this, style, color);
            case 'fancy': return dressUp(this, style, color);
            case 'chef': return chefWhites(this, style, color);
            case 'waiter': return serverClothes(this, style, color);
            case 'farmer': return farmerClothes(this, style, color);
            case 'yakuza': return yakuza(this, style, color);
            case 'hooligan': return hooligan(this, style, color);
            case 'sea': return seaClothes(this, style);
        }
    }

    // The seasons in which they have a hood up.
    private hooded(): Season[]
    {
        if (this.disguised || this.style.winter !== 'hood')
        {
            return [];
        }

        if (this.look === 'hooligan')
        {
            return ALL;
        }

        return this.look === 'parka' ? ['winter'] : [];
    }

    // Puts on one part of the models, in its colour, for `seasons`: an arm's or a leg's on both sides.
    put(part: string, color = WHITE, seasons = ALL)
    {
        if (!seasons.length)
        {
            return;
        }

        if (ON_ARM.has(part) || ON_LEG.has(part))
        {
            this.putOnLimbs(part, color, seasons);

            return;
        }

        if (ON_FACE.has(part))
        {
            this.putOnHead({ part, color, seasons, bone: BODY });

            return;
        }

        const at = this.piece({ part, color, seasons, bone: BODY });

        if (ON_TRUNK.has(part))
        {
            at.scale.set(this.slimness, 1, this.slimness);
        }

        if (part === 'headband')
        {
            at.position.set(0, BAND_AT.y, BAND_AT.z);
        }
    }

    private putOnLimbs(part: string, color: number, seasons: Season[])
    {
        const first = ON_ARM.has(part) ? 1 : 1 + this.arms.length;
        this.piece({ part, color, seasons, bone: first, mirrored: true });
        this.piece({ part, color, seasons, bone: first + 1 });
    }

    // One of the faces they can pull (showFace).
    putFace(part: string, look: FaceLook)
    {
        this.putOnHead({ part, color: WHITE, seasons: ALL, bone: boneOf(look) });
    }

    showFace(look: FaceLook)
    {
        this.bones.fill(HIDDEN, FACE);
        this.bones[boneOf(look)] = SHOWN;
    }

    private putOnHead({ part, color, seasons, bone }: { part: string; color: number; seasons: Season[]; bone: number })
    {
        const hooded = this.hooded();
        const under  = seasons.filter(season => hooded.includes(season));
        const bare   = seasons.filter(season => !hooded.includes(season));

        if (bare.length)
        {
            this.piece({ part, color, seasons: bare, bone });
        }

        if (under.length)
        {
            this.piece({ part, color, seasons: under, bone }).position.set(0, HOODED.y, HOODED.z);
        }
    }

    private piece({ part, color, seasons, bone, mirrored = false }: { part: string; color: number; seasons: Season[]; bone: number; mirrored?: boolean })
    {
        const shape = shapeOf(part, this.high && !inMood(bone) ? this.detail : 'light');
        const at    = new Object3D();
        at.castShadow = castsShadow(part);
        this.pieces.push({ part, geo: mirrored ? mirrorOf(shape) : shape, c: lifted(color), o: at, seasons, bone });

        return at;
    }

    baked()
    {
        const { shell, trim, limbs } = quietly(() => this.inPieces(this.worn()));

        return {
            body:  [shell, trim].filter(shape => shape !== NOTHING), arms:  limbs.slice(0, SIDES.length), leg:   limbs[3],
            // (what of the body casts a shadow: the trim, the small things on it, doesn't)
            casts: shell,
        };
    }

    // Puts on the clothes for the season, and bakes what's worn.
    wear()
    {
        quietly(() => this.bake());
    }

    private bake()
    {
        const worn  = this.worn();
        const parts = this.still ? this.inPieces(worn) : { shell: NOTHING, trim: NOTHING, limbs: this.limbs.map(() => NOTHING) };
        show(this.shell, parts.shell);
        show(this.trim, parts.trim);
        this.limbs.forEach((limb, i) => show(limb, parts.limbs[i]));
        this.bakeAsOne(this.still ? [] : worn);
    }

    // What casts no shadow first, then the slight pieces, then the rest: a shadow can start after either.
    private bakeAsOne(worn: Piece[])
    {
        const flat  = worn.filter(piece => !casts(piece));
        const small = worn.filter(piece => casts(piece) && slight(piece.bone));
        const large = worn.filter(piece => casts(piece) && !slight(piece.bone));
        show(this.joint, baked({ pieces: [...flat, ...small, ...large], skin: true }));

        if (this.joint.visible)
        {
            Object.assign(this.joint.geometry.userData, { casts: indices(flat), bodyCasts: indices(flat) + indices(small) });
        }

        this.joint.castShadow = worn.length > flat.length;
    }

    private inPieces(worn: Piece[])
    {
        const body = worn.filter(piece => !isLimb(piece.bone) && !inMood(piece.bone));
        const lift = (piece: Piece) => (piece.bone > BODY ? this.bones[piece.bone] : undefined);

        return {
            shell: baked({ pieces: body.filter(piece => piece.o.castShadow), lift }),
            trim:  baked({ pieces: body.filter(piece => !piece.o.castShadow), lift }),
            limbs: [1, 2, 3, 4].map(bone => baked({ pieces: worn.filter(piece => piece.bone === bone) })),
        };
    }

    worn()
    {
        const now = this.season ?? current();

        return this.pieces.filter(piece => piece.seasons.includes(now));
    }

    // The toque's band, which grows taller, and its puff on top each hang from one of their own, which toque() moves.
    toqueOn()
    {
        if (!this.bones[TOQUE])
        {
            const band = new Object3D();
            const puff = new Object3D();
            band.rotation.x = puff.rotation.x = TOQUE_LEAN;
            this.body.add(band, puff);
            this.bones[TOQUE] = band;
            this.bones[PUFF] = puff;
            this.growToque();
        }

        this.piece({ part: 'toqueBand', color: WHITE, seasons: ALL, bone: TOQUE });
        this.piece({ part: 'toquePuff', color: WHITE, seasons: ALL, bone: PUFF });
    }

    private growToque()
    {
        const band = this.bones[TOQUE];
        const puff = this.bones[PUFF];

        if (band && puff)
        {
            const height = TOQUE_LOW + this.toqueLevel * TOQUE_STEP;
            band.scale.y = height;
            alongToque(band, height / 2);
            alongToque(puff, height + PUFF_ABOVE);
        }
    }

    toque({ level }: { level: number })
    {
        if (level === this.toqueLevel)
        {
            return;
        }

        this.toqueLevel = level;
        this.growToque();

        // (one standing still is baked as they stand, toque and all)
        if (this.still && this.bones[TOQUE])
        {
            this.wear();
        }
    }

    // The headband's colour, while one's on.
    get bandOn()
    {
        return this.bandColor;
    }

    headband(color: number | null)
    {
        this.bandColor = color;

        if (!this.band && color !== null)
        {
            this.band = quietly(() => new Group());
            this.band.position.set(0, BAND_AT.y, BAND_AT.z);
            this.body.add(this.band);
            this.bones[TIED] = this.band;
        }

        if (this.band)
        {
            this.band.visible = color !== null;
        }

        this.redress();
    }

    // Over a woolly hat it's wider, and under a hood it's round the head.
    private tied(color: number)
    {
        const hooded  = this.hooded();
        const hatted  = this.look === 'parka' ? this.hatSeasons() : [];
        const outside = hatted.filter(season => !hooded.includes(season));
        const plainly = ALL.filter(season => !hooded.includes(season) && !hatted.includes(season));
        this.piece({ part: 'headband', color, seasons: plainly, bone: TIED });
        this.piece({ part: 'headband', color, seasons: outside, bone: TIED }).scale.setScalar(OVER_HAT);
        this.piece({ part: 'headband', color, seasons: hooded, bone: TIED }).position.set(0, HOODED.y, HOODED.z);
    }

    private hatSeasons(): Season[]
    {
        return this.style.winter === 'earmuffs' ? ['fall'] : ['winter', 'fall'];
    }

    // One of hundreds, seen from far off.
    inCrowd()
    {
        this.detail = 'light';
        this.redress();

        return this;
    }

    // Sewn on over their clothes, and kept through every change of them.
    sew(part: string, color: number)
    {
        this.extras.push({ part, color });
        this.redress();
    }
}

function show(drawn: Mesh, shape: BufferGeometry)
{
    drawn.geometry = shape;
    drawn.visible = shape !== NOTHING;
}

function alongToque(object: Object3D, distance: number)
{
    object.position.set(0, TOQUE_FOOT.y + distance * Math.cos(TOQUE_LEAN), TOQUE_FOOT.z + distance * Math.sin(TOQUE_LEAN));
}
