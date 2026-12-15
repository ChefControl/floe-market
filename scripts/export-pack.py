"""blender -b art/wardrobe.blend --python-exit-code 1 -P scripts/export-pack.py

Each collection is one moving part. Bake its modifiers and transforms into
model space, retaining material names for wardrobe dyes. The .blend stays editable.
"""
from pathlib import Path

import bpy
from mathutils import Vector


def export():
    root = Path(__file__).resolve().parents[1]
    source = Path(bpy.data.filepath).resolve()
    if source.parent != root / 'art' or source.name not in {
        name + '.blend' for name in ('wardrobe', 'service', 'market', 'farm', 'club', 'soup', 'arena')
    }:
        raise ValueError('Open an editable art pack in this worktree')
    target = root / 'src/models' / (source.stem + '.glb')
    if target.resolve().parent != root / 'src/models':
        raise ValueError('Unexpected output path')
    layer = bpy.context.view_layer
    for part in bpy.context.scene.collection.children:
        bpy.ops.object.select_all(action='DESELECT')
        offset = Vector(part['origin'])
        for obj in part.objects:
            obj.location -= offset
            obj.select_set(True)
        layer.objects.active = part.objects[0]
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.join()
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        layer.objects.active.name = part.name

    bpy.ops.export_scene.gltf(
        filepath=str(target), export_format='GLB', export_yup=True,
        export_texcoords=False, export_animations=False,
    )


export()
