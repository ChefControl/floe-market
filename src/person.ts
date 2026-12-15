import { BufferGeometry, Group, Mesh, MeshLambertMaterial, Object3D } from 'three';
import { isHigh } from './graphics';
import { G, mat, mesh, painted } from './render';
import { current, type Season } from './season';
import { KNITS, plain, type Style } from './wardrobe';
import { BAND, BODY, BONES, Jointed, NOTHING, PUFF, SUIT_LEGS, TIED, TOQUE, baked, bobGeo, casts, characterMeshesState, curlsGeo, dotGeo, fringeGeo, hairGeo, indices, isLimb, lend, quietly, shade, shoulderGeo, slight, type Look, type Piece } from './characterMeshes';
import { coarse } from './characterDetail';
import { chefWhites, dressUp, everyday, hooligan, scarf, serverClothes, yakuza } from './characterClothes';
import { face, features, limbsFor, overalls } from './characterFeatures';

export class Person extends Group
{

    readonly body = new Group();
    readonly legs: Group[] = [];
    readonly arms: Group[] = [];
    phase = 0;
    // Seconds of breathing, from somewhere different for each of them, so a queue doesn't breathe as one.
    breath:        number;

    still = false;

    toqueLevel = 0;
    // A headband, once one's been tied on: what it hangs from (popped in, looks.ts), and its colour while it's on.
    band?:             Group;
    private bandColor: number | null = null;
    // The toque's band and puff on High, when it's pleated (pleat()).
    pleats?:           [BufferGeometry, BufferGeometry];

    private extras: Mesh[] = [];

    disguised = false;

    season: Season | null = null;

    private pieces:     Piece[] = [];
    private limbPieces: Piece[][] = [[], [], [], []];

    readonly bones: (Object3D | undefined)[] = [];
    // Everything they wear in one mesh, while they move;
    private joint!: Jointed;
    // and while they stand still for good, the body's two meshes and the arms' and legs' (the first thing on each pivot).
    private shell = mesh({ geo: NOTHING, material: painted, x: 0, y: 0, z: 0, cast: true });
    private trim = mesh({ geo: NOTHING, material: painted });
    private limbs:  Mesh[] = [];

    style: Style;

    color: number;

    private readonly wardrobeIndex: number;

    private mixed: boolean;

    high = true;

    constructor(color: number, readonly look: Look = 'parka', style?: Style)
    {
    // (the fields' meshes are made as super() returns, so the dice go in first)
        const luck = lend();
        super();

        try
        {
            this.wardrobeIndex = characterMeshesState.dressed++;
            this.userData.noBatch = true; // always on the move (batch.ts)
            this.color = color;
            this.style = style ?? plain(this.wardrobeIndex);
            this.mixed = !!style;
            this.breath = this.wardrobeIndex * 1.37;
            this.add(this.body);

            const addBody = () =>
            {
                for (const scale2 of [-1, 1])
                {
                    const group = new Group();
                    group.position.set(scale2 * 0.1, 0.3, 0);
                    this.body.add(group);
                    this.legs.push(group);
                    const first = new Group();
                    first.position.set(scale2 * this.armSpread, 0.82, 0.02);
                    this.body.add(first);
                    this.arms.push(first);
                }

                for (const left of [...this.arms, ...this.legs])
                {
                    const mesh2 = mesh({ geo: NOTHING, material: painted, x: 0, y: 0, z: 0, cast: true });
                    left.add(mesh2);
                    this.limbs.push(mesh2);
                }
            };

            addBody();

            this.bones.push(this.body, ...this.arms, ...this.legs);
            this.bones.length = BONES;
            this.joint = new Jointed(this.bones);
            this.body.add(this.shell, this.trim, this.joint);
            this.dress();
        }
        finally
        {
            Math.random = luck;
        }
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

    get armSpread()
    {
        return this.style.woman ? 0.28 : 0.3;
    }

    restyle(color: number, style: Style)
    {
        this.color = color;
        this.style = style;
        this.mixed = true;

        // the singer's look sets the arms itself, and puts them back from armSpread
        if (!this.disguised)
        {
            this.arms.forEach(group =>
            {
                group.position.x = Math.sign(group.position.x) * this.armSpread;
            });
        }

        this.redress();
    }

    redress()
    {
        this.pieces = [];
        this.limbPieces = [[], [], [], []];
        quietly(() => this.dress());
    }

    get upToDate()
    {
        return this.high === isHigh();
    }

    private dress()
    {
        const { look, wardrobeIndex, color } = this;
        const st                             = this.style;
        // women are a little slimmer
        const slim = st.woman ? 0.9 : 1;
        const high = this.high = isHigh();
        const body = this.piece({ geo: G.body, color, x: 0, y: 0.6, z: 0, cast: true });
        body.scale.set(slim, 1, slim);
        body.userData.own = true;
        this.piece({ geo: G.head, color: st.skin, x: 0, y: 1.03, z: 0.05 }).userData.own = true;

        const placePiece3 = () =>
        {
            if (high)
            {
                limbsFor(this, st, color);
                const shoulders = this.piece({ geo: shoulderGeo, color, x: 0, y: 0.9, z: 0, cast: true });
                shoulders.scale.set(slim, 0.42, slim);
                shoulders.userData.own = true;

                // ears, and a nose a shade darker than the face
                for (const scale2 of [-1, 1])
                {
                    const ear = this.piece({ geo: dotGeo, color: st.skin, x: scale2 * 0.197, y: 1.02, z: 0.045 });
                    ear.scale.set(0.032, 0.048, 0.038);
                    ear.userData.own = true;
                }

                const nose = this.piece({ geo: dotGeo, color: shade(st.skin, 0.93), x: 0, y: 1.008, z: 0.247 });
                nose.scale.set(0.03, 0.026, 0.026);
                nose.userData.own = true;
            }
            else
            {
            // Low: blocks for arms and legs, in the shirt's colour and the trousers'
                for (const first of this.arms)
                {
                    this.piece({ geo: G.arm, color, x: 0, y: -0.15, z: 0, cast: true, on: first });
                }

                for (const left of this.legs)
                {
                    this.piece({ geo: G.leg, color: look === 'yakuza' ? SUIT_LEGS : st.legs, x: 0, y: -0.15, z: 0, cast: true, on: left });
                }
            }
        };

        placePiece3();

        face(this, st);

        const placeFancy = () =>
        {
            if (look === 'fancy')
            {
                dressUp(this, { st, color, hair: this.mixed });
            }

            if (look === 'waiter')
            {
                serverClothes(this);
            }

            if (look === 'chef')
            {
                chefWhites(this);
            }

            if (look === 'farmer')
            {
                this.piece({ geo: G.cone, color: 0xE3C26B, x: 0, y: 1.27, z: 0.03, cast: true }).scale.set(0.36, 0.17, 0.36);

                if (high)
                {
                    overalls(this);
                }
            }

            if (look === 'parka')
            {
                everyday(this, st, color);
            }

            if (look === 'yakuza')
            {
                yakuza(this, st);
            }

            if (look === 'hooligan')
            {
                hooligan(this, st, color);
            }

            if (this.mixed)
            {
                features(this, { st, shades: look === 'parka' && st.summer === 'shades', dark: look === 'yakuza' && st.summer !== 'sunhat' });
            }

            // a scarf for the cold, over the suit or the farmer's shirt
            if (look === 'fancy' || look === 'farmer')
            {
                scarf(this, ['winter', 'fall'], look === 'fancy' ? 0xF4EBDD : KNITS[wardrobeIndex % KNITS.length]);
            }
        };

        placeFancy();

        if (this.bandColor !== null)
        {
            this.tied(this.bandColor);
        }

        for (const extra of this.extras)
        {
            this.pieces.push({ geo: extra.geometry, c: (extra.material as MeshLambertMaterial).color.getHex(), o: extra, bone: BODY });
        }

        this.scale.setScalar(st.height);
        this.wear();
    }

    piece({ geo, color: color2, x, y, z, cast = false, on = this, seasons }: { geo: BufferGeometry; color: number; x: number; y: number; z: number; cast?: boolean; on?: Object3D; seasons?: Season[] })
    {
        const object = new Object3D();
        object.position.set(x, y, z);
        object.castShadow = cast;
        const bone = Math.max(BODY, this.bones.indexOf(on));
        (isLimb(bone) ? this.limbPieces[bone - 1] : this.pieces).push({ geo: characterMeshesState.coarsening ? coarse(geo) : geo, c: color2, o: object, seasons, bone });

        return object;
    }

    // A piece of clothing (which casts a shadow) worn in `seasons` only, on `parent` (the body, an arm or a leg).
    part({ seasons, geo, color: color2, x, y, z, parent = this }: { seasons: Season[]; geo: BufferGeometry; color: number; x: number; y: number; z: number; parent?: Object3D })
    {
        return this.piece({ geo, color: color2, x, y, z, cast: true, on: parent, seasons });
    }

    hairdo(st: Style, top: Season[], hang: Season[])
    {
        const hair2 = st.hair;

        if (st.cut === 'bald')
        {
            this.part({ seasons: top, geo: fringeGeo, color: hair2, x: 0, y: 1.03, z: 0.05 });

            return;
        }

        if (st.cut === 'curly')
        {
            this.part({ seasons: top, geo: curlsGeo, color: hair2, x: 0, y: 1.04, z: 0.04 }).rotation.x = -0.3;

            return;
        }

        if (st.cut === 'bob')
        {
            this.part({ seasons: top, geo: bobGeo, color: hair2, x: 0, y: 1.03, z: 0.04 }).rotation.x = -0.6;

            return;
        }

        this.part({ seasons: top, geo: hairGeo, color: hair2, x: 0, y: 1.03, z: 0.05 }).rotation.x = -0.35;

        if (st.cut === 'quiff')
        {
            const object = this.part({ seasons: top, geo: G.sphere, color: hair2, x: 0.03, y: 1.215, z: 0.15 });
            object.scale.set(0.12, 0.055, 0.09);
            object.rotation.z = -0.2;
        }

        const placePart = () =>
        {
            if (st.cut === 'bun')
            {
                this.part({ seasons: top, geo: G.sphere, color: hair2, x: 0, y: 1.2, z: -0.12 }).scale.setScalar(0.085);
            }

            if (st.cut === 'long')
            {
                const left = this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 0.93, z: -0.09 });
                left.scale.set(0.215, 0.21, 0.12);
                left.rotation.x = 0.15;
            }

            if (st.cut === 'ponytail')
            {
                const object2 = this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 0.94, z: -0.2 });
                object2.scale.set(0.06, 0.15, 0.06);
                object2.rotation.x = 0.4;
                this.part({ seasons: hang, geo: G.sphere, color: hair2, x: 0, y: 1.07, z: -0.17 }).scale.setScalar(0.05);
            }
        };

        placePart();
    }

    baked()
    {
        const { shell, trim, limbs } = quietly(() => this.inPieces(this.worn()));

        return {
            body:  [shell, trim].filter(geometry2 => geometry2 !== NOTHING), arm:   limbs[0], leg:   limbs[2],
            // (what of the body casts a shadow: the trim, the small things on it, doesn't)
            casts: shell,
        };
    }

    // Puts on the clothes for the season (none of them while disguised), and bakes what's worn.
    wear()
    {
        quietly(() => this.bake());
    }

    private bake()
    {
        const worn  = this.worn();
        const still = this.still;
        const parts = still ? this.inPieces(worn) : { shell: NOTHING, trim: NOTHING, limbs: this.limbs.map(() => NOTHING) };

        const put = (mesh2: Mesh, geometry2: BufferGeometry) =>
        {
            mesh2.geometry = geometry2;
            mesh2.visible = geometry2 !== NOTHING;
        };

        put(this.shell, parts.shell);
        put(this.trim, parts.trim);
        this.limbs.forEach((mesh2, i) => put(mesh2, parts.limbs[i]));

        const j     = this.joint;
        const off   = worn.filter(point => !casts(point));
        const limbs = worn.filter(point => casts(point) && slight(point.bone));
        const order = still ? [] : [...off, ...limbs, ...worn.filter(point => casts(point) && !slight(point.bone))];
        put(j, baked({ pieces: order, skin: true }));

        if (j.visible)
        {
            Object.assign(j.geometry.userData, { casts: indices(off), bodyCasts: indices(off) + indices(limbs) });
        }

        j.castShadow = order.length > off.length;
    }

    private inPieces(worn: Piece[])
    {
        const body = worn.filter(point => !isLimb(point.bone));
        const lift = (point: Piece) => (point.bone > BODY ? this.bones[point.bone] : undefined);

        return {
            shell: baked({ pieces: body.filter(point => point.o.castShadow), skin: false, lift }),
            trim:  baked({ pieces: body.filter(point => !point.o.castShadow), skin: false, lift }),
            limbs: [1, 2, 3, 4].map(second => baked({ pieces: worn.filter(point => point.bone === second) })),
        };
    }

    worn()
    {
        const season2 = this.season ?? current();

        return [...this.pieces, ...(this.disguised ? this.limbPieces.slice(2) : this.limbPieces).flat()].filter(point => point.o.userData.disguise
            ? this.disguised
            : !(this.disguised && (!!point.o.userData.own || point.seasons)) && (!point.seasons || point.seasons.includes(season2)));
    }

    pleat(band: BufferGeometry, puff: BufferGeometry)
    {
        this.pleats = [band, puff];

        if (this.high)
        {
            this.redress();
        } // (on Low, the graphics going High dresses them again)
    }

    toque({ level, now = false }: { level: number; now?: boolean })
    {
        if (level === this.toqueLevel && !now)
        {
            return;
        }

        this.toqueLevel = level;
        const band = this.bones[TOQUE];
        const puff = this.bones[PUFF];

        if (!band || !puff)
        {
            return;
        }

        const height2 = 0.12 + level * 0.06;
        band.scale.y = height2;
        band.position.y = 1.16 + height2 / 2;
        puff.position.y = 1.16 + height2 + 0.08;

        // (one standing still is baked as they stand, toque and all)
        if (this.still && !now)
        {
            this.wear();
        }
    }

    headband(color: number | null)
    {
        quietly(() => this.tie(color));
    }

    // The headband's colour, while one's on.
    get bandOn()
    {
        return this.bandColor;
    }

    private tie(color: number | null)
    {
        this.bandColor = color;
        this.pieces = this.pieces.filter(point => point.bone !== TIED);

        if (color === null)
        {
            if (this.band)
            {
                this.band.visible = false;
            }
        }
        else
        {
            if (!this.band)
            {
                this.band = new Group();
                this.band.position.set(0, 1.1, 0.0);
                this.body.add(this.band);
                this.bones[TIED] = this.band;
            }

            this.band.visible = true;
            mat(color); // (made when its meshes' material once was, so its name's drawn from the same dice)
            this.tied(color);
        }

        this.bake();
    }

    private tied(color: number)
    {
        this.piece({ geo: BAND, color, x: 0, y: 0, z: 0, cast: false, on: this.band }).rotation.x = Math.PI / 2;

        for (const scale2 of [-1, 1])
        {
            const end = this.piece({ geo: G.box, color, x: scale2 * 0.06, y: -0.08, z: -0.27, cast: false, on: this.band });
            end.scale.set(0.06, 0.16, 0.025);
            end.rotation.z = scale2 * 0.35;
        }
    }

    sew(mesh2: Mesh)
    {
        this.extras.push(mesh2);
        this.redress();
    }
}
