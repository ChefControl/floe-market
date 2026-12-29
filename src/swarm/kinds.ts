export interface Kind {
    head:   string;
    // The start of the names of its other faces, one for each mood it has.
    faces?: string;
    outfit: 'suit' | 'tracksuit';
    hands:  'hand' | 'fin';
    skin:   number;
    height: number;
}

export const KINDS: Kind[] = [
    { head: 'headSlick', faces: 'slickFace', outfit: 'suit', hands: 'hand', skin: 0xF3C9A4, height: 0.929 },
    { head: 'headPerm', faces: 'permFace', outfit: 'suit', hands: 'hand', skin: 0xC68B5E, height: 1.04 },
    { head: 'headBald', faces: 'baldFace', outfit: 'suit', hands: 'hand', skin: 0xF6D5BC, height: 1.027 },
    { head: 'headBun', faces: 'bunHeadFace', outfit: 'tracksuit', hands: 'hand', skin: 0x9A6440, height: 0.927 },
    { head: 'headBeanie', faces: 'beanieFace', outfit: 'tracksuit', hands: 'hand', skin: 0x6E4630, height: 1.054 },
    { head: 'headCap', faces: 'capFace', outfit: 'tracksuit', hands: 'hand', skin: 0xE2AD84, height: 0.958 },
    { head: 'headCod', outfit: 'suit', hands: 'fin', skin: 0x8A7A4A, height: 0.941 },
    { head: 'headTurtle', outfit: 'suit', hands: 'fin', skin: 0x6F9A55, height: 0.966 },
    { head: 'headSeal', outfit: 'suit', hands: 'fin', skin: 0x7D8794, height: 0.983 },
    { head: 'headFlounder', outfit: 'tracksuit', hands: 'fin', skin: 0xC9AB78, height: 0.954 },
    { head: 'headAngler', outfit: 'tracksuit', hands: 'fin', skin: 0x4A6A8C, height: 0.986 },
    { head: 'headButterfly', outfit: 'tracksuit', hands: 'fin', skin: 0xF2C14E, height: 0.927 },
];

export const LOOKS = KINDS.length;
