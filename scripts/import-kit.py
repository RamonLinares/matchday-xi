"""Read the CC BY 4.0 PropShop 'Low Poly Soccer Player' FBX with Blender, no external scripts."""
from pathlib import Path
import bpy
import numpy as np
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(Path('.assets/prop/source/Cri.fbx').resolve()),use_anim=False)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
mesh=bpy.context.scene.objects[0].data
mesh.calc_loop_triangles()
faces=np.array([t.vertices[:] for t in mesh.loop_triangles])
loops=np.array([t.loops[:] for t in mesh.loop_triangles])
verts=np.array([a.co[:] for a in mesh.vertices])[:,[0,2,1]]*[.01,.01,-.01]
uv=np.array([a.uv[:] for a in mesh.uv_layers.active.data])
np.savez('.assets/prop.npz',v=verts,uv=uv,faces=np.stack([faces,loops],2))
print('Fab',len(verts),'vertices',len(faces),'triangles')
