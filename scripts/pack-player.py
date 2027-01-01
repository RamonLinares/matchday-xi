"""Pack the clothed player, texture atlas and retargeted actions into a portable Blender file."""
import bpy
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(Path('src/footballer.glb').resolve()))
scene=bpy.context.scene
for part in scene.objects:
    if part.name in ('Hair1','Hair2','Hair3'):
        part.hide_viewport=True
        part.hide_render=True
scene.name='Matchday XI'
bpy.context.preferences.filepaths.save_version=0
skeleton=next(o for o in scene.objects if o.type=='ARMATURE')
skeleton.name='Matchday XI · Athlete'
skeleton.data.display_type='STICK'
credits=bpy.data.texts.new('Player credits')
credits.write(Path('docs/previous-player-credits.txt').read_text())
scene.render.fps=30
scene.render.fps_base=1
scene.frame_start=1
scene.frame_end=93
for image in bpy.data.images:
    if image.has_data and not image.packed_file:image.pack()
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.type='SOLID'
            space.shading.color_type='TEXTURE'
            space.overlay.show_overlays=False
            space.region_3d.view_distance=3.35
            space.region_3d.view_location=(0,0,1)
            space.region_3d.view_rotation=(.766,.643,0,0)
bpy.ops.object.select_all(action='DESELECT')
skeleton.select_set(True)
bpy.context.view_layer.objects.active=skeleton
print('Player rig',len(skeleton.data.bones),'bones',len(bpy.data.actions),'clips',sum(bool(im.packed_file) for im in bpy.data.images),'maps')
print('Styles',[(o.name,o.hide_get()) for o in scene.objects if 'Hair' in o.name])
assert len(skeleton.data.bones)>=50 and len(bpy.data.actions)>=4
bpy.ops.wm.save_as_mainfile(filepath=str(Path('artifacts/Matchday-Player.blend').resolve()),compress=True)
