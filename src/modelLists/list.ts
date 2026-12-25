export interface ModelList {
    folder:    'dock' | 'street' | 'yacht';
    models:    string[];
    // More paint jobs for a model's one shape, each called <model>-<paint>.
    paints:    string[];
    // Pictures that repeat without a seam, which the game lays out by the metre.
    repeating: string[];
}
