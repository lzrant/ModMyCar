"""Run with Blender --background --factory-startup --python this-file -- --input car.glb --output NEW_FOLDER."""
import argparse
import json
from pathlib import Path
import sys
import bpy


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', required=True)
    parser.add_argument('--output', required=True)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:])
    source, output = Path(args.input).resolve(), Path(args.output).resolve()
    if not source.is_file() or source.suffix.lower() != '.glb':
        raise ValueError('Input must be an existing GLB.')
    if output.exists():
        raise ValueError('Choose a new output directory; existing work is never overwritten.')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source))
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']
    paint = [m for m in bpy.data.materials if 'paint' in m.name.lower()]
    if not meshes or not paint:
        raise ValueError('Require mesh objects and a dedicated body paint material.')
    for index, material in enumerate(paint):
        material.name = 'MMC_Paint' if index == 0 else f'MMC_Paint_{index}'
    # Keep texture nodes, separate parts and transforms intact.
    bpy.context.scene.unit_settings.system = 'METRIC'
    bpy.context.scene.unit_settings.scale_length = 1
    output.mkdir(parents=True)
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(output / 'car.blend'))
    bpy.ops.export_scene.gltf(filepath=str(output / 'car.glb'), export_format='GLB',
                              export_yup=True, export_animations=True, export_apply=False)
    report = {'source': str(source), 'blender_version': bpy.app.version_string,
              'mesh_count': len(meshes), 'paint_materials': [m.name for m in paint],
              'objects': [obj.name for obj in meshes],
              'review_required': ['Copy source attribution beside exports.',
                                  'Verify proportions, direction, textures and wheel mounts.']}
    (output / 'inspection.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
