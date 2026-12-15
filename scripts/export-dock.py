"""blender -b art/dock.blend --python-exit-code 1 -P scripts/export-dock.py

Each collection is one moving part. Bake its modifiers and transforms into
model space, retaining material names for wardrobe dyes. The .blend stays editable.
"""
from pathlib import Path

import bpy
from mathutils import Vector


def export():
    target = Path(bpy.data.filepath).parents[1] / 'src/models/dock.glb'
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
