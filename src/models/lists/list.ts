export interface ModelList {
    folder:       'dock' | 'street' | 'yacht' | 'people' | 'sushi' | 'farm' | 'beach' | 'wild' | 'arena' | 'cellar' | 'club';
    models:       string[];
    // Models whose pictures the game joins into one (onePicture.ts), so they stay as they are until then.
    joined?:      string[];
    // More paint jobs for a model's one shape, each called <model>-<paint>.
    paints:       string[];
    // Pictures that repeat without a seam, which the game lays out by the metre.
    repeating:    string[];
    // Lit by many lamps instead of the sun, so its models shine less.
    underground?: boolean;
}

export const shapeFile   = ({ folder }: ModelList, name: string) => `${folder}/${name}.glb`;
export const pictureFile = ({ folder }: ModelList, name: string) => `${folder}/${name}.jpg`;
